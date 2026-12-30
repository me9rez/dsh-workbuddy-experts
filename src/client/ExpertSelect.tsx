import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import {
  fetchCatalog, fetchCurrent, selectSelection,
  type ExpertSummary, type Selection, type TeamSummary,
} from './service.ts'
import css from './ExpertSelect.module.css'

/** Props injected by the slot for a specific session. */
export interface ExpertSelectProps {
  sessionId: string
}

/** Fixed-position geometry of the trigger, captured when the menu opens. */
interface Anchor {
  top: number
  left: number
  width: number
}

/** One selectable catalog row (single expert or team). */
interface CatalogChoice {
  kind: 'expert' | 'team'
  id: string
  displayName: string
  profession: string
  description: string
  memberCount?: number
  leadName?: string | null
}

function expertChoice(expert: ExpertSummary): CatalogChoice {
  return {
    kind: 'expert',
    id: expert.id,
    displayName: expert.displayName,
    profession: expert.profession,
    description: expert.description,
  }
}

function teamChoice(team: TeamSummary): CatalogChoice {
  return {
    kind: 'team',
    id: team.id,
    displayName: team.displayName,
    profession: team.profession,
    description: team.description,
    memberCount: team.memberCount,
    leadName: team.leadName ?? null,
  }
}

/**
 * The composer-adjacent expert/team picker for one session. The dropdown is
 * rendered through a portal to `document.body` at `position: fixed`, anchored
 * to the trigger's own bounding rect. Experts are grouped by profession; teams
 * appear first in their own group with a "团队" badge. Each option shows a bold
 * name plus a fully-wrapping description (no single-line ellipsis).
 */
export function ExpertSelect({ sessionId }: ExpertSelectProps) {
  const [experts, setExperts] = useState<ExpertSummary[]>([])
  const [teams, setTeams] = useState<TeamSummary[]>([])
  const [current, setCurrent] = useState<Selection | null>(null)
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<Anchor | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchCatalog(), fetchCurrent(sessionId)])
      .then(([catalog, currentResult]) => {
        if (cancelled) return
        setExperts(catalog.experts ?? [])
        setTeams(catalog.teams ?? [])
        if (currentResult.kind === 'team' && typeof currentResult.teamId === 'string') {
          setCurrent({ kind: 'team', id: currentResult.teamId })
        } else if (currentResult.expertId !== null) {
          setCurrent({ kind: 'expert', id: currentResult.expertId })
        } else {
          setCurrent(null)
        }
        setStatus('ready')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setStatus('error')
        setError(cause instanceof Error ? cause.message : String(cause))
      })
    return () => { cancelled = true }
  }, [sessionId])

  // Teams first in their own group, then experts grouped by profession.
  const groups = useMemo(() => {
    const result: Array<{ title: string; items: CatalogChoice[] }> = []
    const teamItems = teams.map(teamChoice)
    if (teamItems.length > 0) result.push({ title: '专家团', items: teamItems })
    const byProf = new Map<string, CatalogChoice[]>()
    for (const item of experts.map(expertChoice)) {
      const key = item.profession || '专家'
      const list = byProf.get(key)
      if (list !== undefined) list.push(item)
      else byProf.set(key, [item])
    }
    for (const [title, items] of byProf.entries()) result.push({ title, items })
    return result
  }, [experts, teams])

  // Close when clicking/tapping outside the trigger AND outside the open menu.
  // The menu is portaled to document.body, so it is NOT a child of the trigger
  // wrapper — clicks on an option would fall through as "outside" and close
  // the menu on `mousedown`, swallowing the option's `onClick` and making
  // switching experts unreliable. Both refs are checked before closing.
  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node
      const inTrigger = triggerRef.current !== null && triggerRef.current.contains(target)
      const inMenu = menuRef.current !== null && menuRef.current.contains(target)
      if (inTrigger || inMenu) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  // Capture the trigger rect each time the menu opens; keep it fresh on
  // resize/scroll so the fixed menu stays glued to the trigger.
  useLayoutEffect(() => {
    if (!open) return
    const el = triggerRef.current
    if (el === null) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      setAnchor({ top: rect.top, left: rect.left, width: rect.width })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open])

  // Escape closes the menu and returns focus to the trigger.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  const choose = useCallback((selection: Selection | null) => {
    setOpen(false)
    selectSelection(sessionId, selection)
      .then((result) => {
        if (result.ok) { setCurrent(selection); setError(null) }
        else setError(result.error ?? '选择失败')
      })
      .catch((cause) => { setError(cause instanceof Error ? cause.message : String(cause)) })
  }, [sessionId])

  const currentLabel = current === null
    ? null
    : current.kind === 'team'
      ? (teams.find((team) => team.id === current.id)?.displayName ?? current.id)
      : (experts.find((expert) => expert.id === current.id)?.displayName ?? current.id)
  const chevronClass = css.chevron + (open ? ' ' + css.chevronOpen : '')

  // Menu's right edge aligns to the trigger's right edge; its bottom sits 8px
  // above the trigger's top; clamped inside the viewport. The portal mounts on
  // document.body; z-index stays above DSH menus/overlays (max 1101), and the
  // fixed position cannot be clipped by the composer's overflow containers.
  const menuStyle: CSSProperties | undefined = anchor === null ? undefined : {
    position: 'fixed',
    right: Math.max(8, window.innerWidth - (anchor.left + anchor.width)),
    bottom: Math.max(8, window.innerHeight - anchor.top + 8),
    zIndex: 1200,
    maxHeight: 'min(420px, calc(100vh - 16px))',
    maxWidth: 'min(420px, calc(100vw - 16px))',
  }

  return (
    <div className={css.root}>
      <button
        ref={triggerRef}
        type="button"
        className={css.trigger}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={error ?? currentLabel ?? '选择专家'}
      >
        <span className={css.triggerLabel}>{currentLabel ?? '专家'}</span>
        <svg className={chevronClass} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && createPortal(
        <div ref={menuRef} className={css.menu} style={menuStyle} role="listbox">
          <div className={css.items}>
            <button
              type="button"
              role="option"
              aria-selected={current === null}
              className={css.option + (current === null ? ' ' + css.selected : '')}
              onClick={() => { void choose(null) }}
            >
              <span className={css.optionTitle}>无（不使用专家）</span>
            </button>

            {groups.map((group) => (
              <section key={group.title} role="group" aria-label={group.title} className={css.group}>
                <div className={css.groupTitle}>{group.title}</div>
                {group.items.map((item) => {
                  const selected = current !== null && current.kind === item.kind && current.id === item.id
                  const meta = item.kind === 'team' && item.memberCount !== undefined
                    ? `成员 ${item.memberCount} 人${item.leadName ? ` · 主理人 ${item.leadName}` : ''}`
                    : ''
                  const description = [meta, item.description].filter((part) => part.length > 0).join(' · ')
                  return (
                    <button
                      key={`${item.kind}:${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={css.option + (selected ? ' ' + css.selected : '')}
                      onClick={() => { void choose({ kind: item.kind, id: item.id }) }}
                    >
                      <span className={css.optionCopy}>
                        <span className={css.optionTitle}>
                          {item.displayName}
                          {item.kind === 'team' ? <span className={css.kindTag}>团队</span> : null}
                        </span>
                        {description ? <span className={css.optionDesc}>{description}</span> : null}
                      </span>
                      <span className={css.check} aria-hidden="true">
                        {selected ? <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
                      </span>
                    </button>
                  )
                })}
              </section>
            ))}
          </div>
          {status === 'loading' && <div className={css.status}>加载专家…</div>}
          {status === 'error' && <div className={css.status}>加载失败：{error}</div>}
        </div>,
        document.body,
      )}
    </div>
  )
}
