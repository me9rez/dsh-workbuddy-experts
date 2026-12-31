/**
 * Local expert library panel: read-only view of the WorkBuddy experts and
 * teams already downloaded under the local `root` (projected by the host from
 * the catalog scan via `/plugins/dsh-workbuddy-experts/market/*`). No network,
 * no install/uninstall/refresh.
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  fetchMarketCatalog, fetchMarketDetail,
  type MarketDetailResult, type MarketListItem,
} from './service.ts'
import css from './MarketPage.module.css'

type KindFilter = 'all' | 'agent' | 'team'

const KIND_FILTERS: ReadonlyArray<{ id: KindFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'agent', label: '专家' },
  { id: 'team', label: '专家团' },
]

function errorText(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

/** Sidebar launcher glyph (rendered at the size the sidebar asks for). */
export function MarketPanelIcon({ size, active }: { size: number; active: boolean }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ opacity: active ? 1 : 0.82 }}>
      <path d="M4 9.5 5.6 5h12.8L20 9.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M4.5 9.5h15V19a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V9.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 13.5h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function Avatar({ src, name, large }: { src?: string; name: string; large?: boolean }): ReactNode {
  const [failed, setFailed] = useState(false)
  return (
    <span className={css.avatar + (large ? ' ' + css.avatarLarge : '')} aria-hidden="true">
      {src !== undefined && src.length > 0 && !failed
        ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
        : <span className={css.avatarFallback}>{name.slice(0, 1)}</span>}
    </span>
  )
}

function KindBadge({ kind }: { kind: 'agent' | 'team' }): ReactNode {
  return <span className={kind === 'team' ? css.badge + ' ' + css.badgeTeam : css.badge}>{kind === 'team' ? '专家团' : '专家'}</span>
}

export function MarketPage(): ReactNode {
  const [entries, setEntries] = useState<MarketListItem[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<MarketDetailResult | null>(null)
  const [detailStatus, setDetailStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [detailError, setDetailError] = useState<string | null>(null)
  const [detailToken, setDetailToken] = useState(0)

  const loadCatalog = useCallback(async (): Promise<MarketListItem[]> => {
    setStatus('loading')
    setError(null)
    try {
      const result = await fetchMarketCatalog()
      const list = result.entries ?? []
      setEntries(list)
      setStatus('ready')
      setSelectedId((previous) => previous !== null && list.some((entry) => entry.id === previous)
        ? previous
        : (list[0]?.id ?? null))
      return list
    } catch (cause) {
      setStatus('error')
      setError(errorText(cause))
      return []
    }
  }, [])

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  useEffect(() => {
    if (selectedId === null) {
      setDetail(null)
      setDetailStatus('idle')
      return
    }
    let cancelled = false
    setDetailStatus('loading')
    setDetailError(null)
    fetchMarketDetail(selectedId)
      .then((result) => {
        if (cancelled) return
        setDetail(result)
        setDetailStatus('ready')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setDetailStatus('error')
        setDetailError(errorText(cause))
      })
    return () => { cancelled = true }
  }, [selectedId, detailToken])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((entry) => {
      if (kindFilter === 'agent' && entry.kind !== 'agent') return false
      if (kindFilter === 'team' && entry.kind !== 'team') return false
      if (q.length > 0) {
        const haystack = [entry.id, entry.name, entry.profession, entry.description, entry.categoryName, ...(entry.tags ?? [])]
          .join('\n')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [entries, query, kindFilter])

  const entry = detail?.entry ?? null

  return (
    <div className={css.page}>
      <header className={css.header}>
        <div>
          <h1 className={css.title}>本地专家</h1>
          <p className={css.subtitle}>展示本机 WorkBuddy 已下载的专家与专家团；在 WorkBuddy 中下载/安装后，即可在输入框「专家」选择器中使用。</p>
        </div>
      </header>

      <div className={css.body}>
        <aside className={css.filters} aria-label="筛选">
          <label className={css.searchLabel} htmlFor="wbe-market-search">搜索</label>
          <input
            id="wbe-market-search"
            className={css.search}
            type="search"
            placeholder="搜索专家、职业、标签…"
            value={query}
            onChange={(event) => { setQuery(event.target.value) }}
          />
          <div className={css.filterGroup} role="group" aria-label="类型">
            <div className={css.filterTitle}>类型</div>
            <div className={css.kindList}>
              {KIND_FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={kindFilter === item.id}
                  className={kindFilter === item.id ? css.kindButton + ' ' + css.kindButtonActive : css.kindButton}
                  onClick={() => { setKindFilter(item.id) }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className={css.count}>{status === 'ready' ? `共 ${filtered.length} / ${entries.length} 个` : ''}</div>
        </aside>

        <section className={css.listPane} aria-label="专家列表">
          {status === 'loading' && <div className={css.state}>加载本地专家…</div>}
          {status === 'error' && (
            <div className={css.state}>
              <div>加载失败：{error ?? '未知错误'}</div>
              <button type="button" className={css.retryButton} onClick={() => { void loadCatalog() }}>重试</button>
            </div>
          )}
          {status === 'ready' && entries.length === 0 && (
            <div className={css.state}>未发现本地 WorkBuddy 专家，请先在 WorkBuddy 中下载/安装专家</div>
          )}
          {status === 'ready' && entries.length > 0 && filtered.length === 0 && <div className={css.state}>没有符合条件的专家或专家团</div>}
          {status === 'ready' && filtered.length > 0 && (
            <div className={css.list} role="listbox" aria-label="本地专家列表">
              {filtered.map((item) => {
                const selected = item.id === selectedId
                const meta: string[] = []
                if (item.kind === 'team') meta.push(`成员 ${item.memberCount} 人`)
                meta.push(`技能 ${item.skillCount} 个`)
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={selected ? css.row + ' ' + css.rowSelected : css.row}
                    onClick={() => { setSelectedId(item.id) }}
                  >
                    <Avatar src={item.avatar} name={item.name} />
                    <span className={css.rowCopy}>
                      <span className={css.rowTitle}>
                        <span className={css.rowName}>{item.name}</span>
                        <KindBadge kind={item.kind} />
                      </span>
                      {item.profession.length > 0 && <span className={css.rowProfession}>{item.profession}</span>}
                      {item.description.length > 0 && <span className={css.rowDesc}>{item.description}</span>}
                      <span className={css.rowMeta}>{meta.join(' · ')}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <section className={css.detailPane} aria-label="专家详情">
          {selectedId === null && <div className={css.state}>从左侧选择一个专家或专家团查看详情</div>}
          {selectedId !== null && detailStatus === 'loading' && <div className={css.state}>加载详情…</div>}
          {selectedId !== null && detailStatus === 'error' && (
            <div className={css.state}>
              <div>加载详情失败：{detailError ?? '未知错误'}</div>
              <button type="button" className={css.retryButton} onClick={() => { setDetailToken((token) => token + 1) }}>重试</button>
            </div>
          )}
          {selectedId !== null && detailStatus === 'ready' && entry !== null && (
            <div className={css.detail}>
              <div className={css.detailHead}>
                <Avatar src={entry.avatar} name={entry.name} large />
                <div className={css.detailHeadCopy}>
                  <div className={css.detailTitleRow}>
                    <h2 className={css.detailName}>{entry.name}</h2>
                    <KindBadge kind={entry.kind} />
                  </div>
                  {entry.profession.length > 0 && <div className={css.detailProfession}>{entry.profession}</div>}
                  <div className={css.detailMeta}>
                    {entry.categoryName.length > 0 && <span>{entry.categoryName}</span>}
                    {entry.kind === 'team' && <span>成员 {entry.memberCount} 人{entry.leadName ? ` · 主理人 ${entry.leadName}` : ''}</span>}
                    <span>技能 {entry.skillCount} 个</span>
                  </div>
                </div>
              </div>

              {entry.tags.length > 0 && (
                <div className={css.tags}>
                  {entry.tags.map((tag) => <span key={tag} className={css.tag}>{tag}</span>)}
                </div>
              )}

              <div className={css.section}>
                <h3 className={css.sectionTitle}>简介</h3>
                <p className={css.description}>{entry.description || '暂无简介'}</p>
              </div>

              {entry.kind === 'team' && entry.members.length > 0 && (
                <div className={css.section}>
                  <h3 className={css.sectionTitle}>团队成员（{entry.members.length} 人）</h3>
                  <ul className={css.members}>
                    {entry.members.map((member) => (
                      <li key={member.id} className={css.member}>
                        <Avatar src={member.avatar} name={member.name} />
                        <span className={css.memberCopy}>
                          <span className={css.memberName}>
                            {member.name}
                            {member.role === 'lead' && <span className={css.badge + ' ' + css.badgeLead}>主理人</span>}
                          </span>
                          {member.profession.length > 0 && <span className={css.memberProfession}>{member.profession}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className={css.section}>
                <h3 className={css.sectionTitle}>技能（{entry.skills.length} 个）</h3>
                {entry.skills.length === 0
                  ? <p className={css.description}>该条目未附带技能</p>
                  : (
                    <ul className={css.members}>
                      {entry.skills.map((skill) => (
                        <li key={skill.name} className={css.member}>
                          <span className={css.memberCopy}>
                            <span className={css.memberName}>{skill.name}</span>
                            {skill.description.length > 0 && <span className={css.memberProfession}>{skill.description}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>

              <div className={css.section}>
                <p className={css.description}>可在输入框「专家」选择器中选择使用；如需更新或移除，请在 WorkBuddy 中操作。</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
