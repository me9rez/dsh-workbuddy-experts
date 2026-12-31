/**
 * Local expert library panel: read-only view of the WorkBuddy experts and
 * teams already downloaded under the local `root` (projected by the host from
 * the catalog scan via `/plugins/dsh-workbuddy-experts/market/*`). No network,
 * no install/uninstall/refresh.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  fetchMarketCatalog, fetchMarketDetail, fetchMarketSkill, fetchMarketSkillFile, fetchMarketMember,
  type MarketDetailResult, type MarketListItem, type MarketSkillDetail, type MarketSkillFileContent,
  type MarketMemberDetail,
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

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function stripFrontmatter(text: string): string {
  return text.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
}

function inlineMarkdown(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g
  let last = 0
  let match: RegExpExecArray | null
  let key = 0
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    if (token.startsWith('`')) {
      nodes.push(<code key={key++} className={css.mdInlineCode}>{token.slice(1, -1)}</code>)
    } else {
      nodes.push(<strong key={key++}>{token.slice(2, -2)}</strong>)
    }
    last = match.index + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/** Minimal safe Markdown renderer: headings, lists, quotes, fenced code, inline code/bold. */
function MarkdownView({ content }: { content: string }): ReactNode {
  const lines = stripFrontmatter(content).replace(/\r\n?/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let index = 0
  let key = 0
  const isListLine = (line: string): boolean => /^\s*([-*+]|\d+[.)])\s+/.test(line)
  const isRuleLine = (line: string): boolean => /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)
  const isBlockStart = (line: string): boolean =>
    line.trim() === '' ||
    /^\s*(```|~~~)/.test(line) ||
    /^#{1,6}\s+/.test(line) ||
    isListLine(line) ||
    /^\s*>\s?/.test(line) ||
    isRuleLine(line)

  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (line.trim() === '') {
      index += 1
      continue
    }
    const fence = /^\s*(```|~~~)\s*([\w-]*)\s*$/.exec(line)
    if (fence !== null) {
      const marker = fence[1] ?? '```'
      const lang = fence[2] ?? ''
      const codeLines: string[] = []
      index += 1
      while (index < lines.length && !(lines[index] ?? '').trim().startsWith(marker)) {
        codeLines.push(lines[index] ?? '')
        index += 1
      }
      if (index < lines.length) index += 1
      blocks.push(
        <div key={key++} className={css.mdCodeBlock}>
          {lang.length > 0 && <div className={css.mdCodeLang}>{lang}</div>}
          <pre className={css.mdPre}><code>{codeLines.join('\n')}</code></pre>
        </div>,
      )
      continue
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading !== null) {
      const level = (heading[1] ?? '#').length
      const text = heading[2] ?? ''
      if (level === 1) blocks.push(<h2 key={key++} className={css.mdH1}>{inlineMarkdown(text)}</h2>)
      else if (level === 2) blocks.push(<h3 key={key++} className={css.mdH2}>{inlineMarkdown(text)}</h3>)
      else blocks.push(<h4 key={key++} className={css.mdH3}>{inlineMarkdown(text)}</h4>)
      index += 1
      continue
    }
    if (isRuleLine(line)) {
      blocks.push(<hr key={key++} className={css.mdHr} />)
      index += 1
      continue
    }
    if (isListLine(line)) {
      const items: string[] = []
      while (index < lines.length && isListLine(lines[index] ?? '')) {
        items.push((lines[index] ?? '').replace(/^\s*([-*+]|\d+[.)])\s+/, ''))
        index += 1
      }
      blocks.push(
        <ul key={key++} className={css.mdList}>
          {items.map((item, itemIndex) => <li key={itemIndex}>{inlineMarkdown(item)}</li>)}
        </ul>,
      )
      continue
    }
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = []
      while (index < lines.length && /^\s*>\s?/.test(lines[index] ?? '')) {
        quoteLines.push((lines[index] ?? '').replace(/^\s*>\s?/, ''))
        index += 1
      }
      blocks.push(
        <blockquote key={key++} className={css.mdQuote}>
          {quoteLines.map((quoteLine, quoteIndex) => <p key={quoteIndex}>{inlineMarkdown(quoteLine)}</p>)}
        </blockquote>,
      )
      continue
    }
    const paragraph: string[] = []
    while (index < lines.length && !isBlockStart(lines[index] ?? '')) {
      paragraph.push((lines[index] ?? '').trim())
      index += 1
    }
    if (paragraph.length === 0) {
      index += 1
      continue
    }
    blocks.push(<p key={key++} className={css.mdP}>{inlineMarkdown(paragraph.join(' '))}</p>)
  }
  return <div className={css.markdown}>{blocks}</div>
}

interface PreviewDialogProps {
  eyebrow: string
  title: string
  description?: string
  meta: ReactNode
  status: 'loading' | 'ready' | 'error'
  error: string | null
  loadingText: string
  errorPrefix: string
  onClose: () => void
  children: ReactNode
}

/** Shared opaque, portaled preview dialog shell (portal to body, z-index above overlays). */
function PreviewDialog({
  eyebrow, title, description, meta, status, error, loadingText, errorPrefix, onClose, children,
}: PreviewDialogProps): ReactNode {
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  return createPortal(
    <div
      className={css.modalOverlay}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className={css.modal} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className={css.modalHeader}>
          <div className={css.modalHeadCopy}>
            <div className={css.modalEyebrow}>{eyebrow}</div>
            <h2 id={titleId} className={css.modalTitle}>{title}</h2>
            {description !== undefined && description.length > 0 && <p className={css.modalDesc}>{description}</p>}
            <div className={css.modalMeta}>{meta}</div>
          </div>
          <button ref={closeRef} type="button" className={css.modalClose} onClick={onClose} aria-label="关闭预览">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className={css.modalBody}>
          {status === 'loading' && <div className={css.modalState}>{loadingText}</div>}
          {status === 'error' && <div className={css.modalState}>{errorPrefix}{error ?? '未知错误'}</div>}
          {status === 'ready' && children}
        </div>
      </div>
    </div>,
    document.body,
  )
}

interface SkillPreviewProps {
  plugin: string
  skill: string
  entryName: string
  onClose: () => void
}

function SkillPreviewDialog({ plugin, skill, entryName, onClose }: SkillPreviewProps): ReactNode {
  const [detail, setDetail] = useState<MarketSkillDetail | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [filePath, setFilePath] = useState<string | null>(null)
  const [fileStatus, setFileStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [fileError, setFileError] = useState<string | null>(null)
  const [fileContent, setFileContent] = useState<MarketSkillFileContent | null>(null)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)
    setDetail(null)
    fetchMarketSkill(plugin, skill)
      .then((result) => {
        if (cancelled) return
        setDetail(result)
        setStatus('ready')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setStatus('error')
        setError(errorText(cause))
      })
    return () => { cancelled = true }
  }, [plugin, skill])

  useEffect(() => {
    if (filePath === null) {
      setFileStatus('idle')
      setFileError(null)
      setFileContent(null)
      return
    }
    let cancelled = false
    setFileStatus('loading')
    setFileError(null)
    setFileContent(null)
    fetchMarketSkillFile(plugin, skill, filePath)
      .then((result) => {
        if (cancelled) return
        setFileContent(result)
        setFileStatus('ready')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setFileStatus('error')
        setFileError(errorText(cause))
      })
    return () => { cancelled = true }
  }, [plugin, skill, filePath])

  const fileIsMarkdown = filePath !== null && /\.(md|markdown)$/i.test(filePath)
  const meta = (
    <>
      <span className={css.tag}>所属专家：{entryName}</span>
      <span className={css.tag}>Plugin：{plugin}</span>
      <span className={css.tag}>来源：本地 WorkBuddy</span>
    </>
  )

  return (
    <PreviewDialog
      eyebrow="技能预览"
      title={detail?.name ?? skill}
      description={detail?.description ?? ''}
      meta={meta}
      status={status}
      error={error}
      loadingText="加载技能内容…"
      errorPrefix="加载技能失败："
      onClose={onClose}
    >
      {filePath !== null ? (
        <div className={css.fileView}>
          <div className={css.fileHead}>
            <button type="button" className={css.fileBack} onClick={() => { setFilePath(null) }}>← 返回技能说明</button>
            <span className={css.fileTitle}>{filePath}</span>
            {fileContent !== null && <span className={css.fileMeta}>{formatBytes(fileContent.size)}</span>}
          </div>
          {fileStatus === 'loading' && <div className={css.modalState}>加载文件内容…</div>}
          {fileStatus === 'error' && <div className={css.modalState}>加载文件失败：{fileError ?? '未知错误'}</div>}
          {fileStatus === 'ready' && fileContent !== null && (
            fileContent.content.length === 0
              ? <div className={css.modalState}>文件内容为空</div>
              : fileIsMarkdown
                ? <MarkdownView content={fileContent.content} />
                : <pre className={css.filePre}>{fileContent.content}</pre>
          )}
        </div>
      ) : detail !== null ? (
        <div className={css.skillPreview}>
          <section className={css.previewSection} aria-label="技能说明">
            <h3 className={css.previewSectionTitle}>技能说明 · SKILL.md</h3>
            {detail.content.trim().length === 0
              ? <div className={css.modalState}>SKILL.md 内容为空</div>
              : <MarkdownView content={detail.content} />}
          </section>
          <section className={css.previewSection} aria-label="附件文件">
            <h3 className={css.previewSectionTitle}>
              附件文件（{detail.attachments.length}{detail.attachmentsTruncated ? '+' : ''} 个）
            </h3>
            {detail.attachments.length === 0
              ? <div className={css.modalEmpty}>该技能没有其他附件文件</div>
              : (
                <ul className={css.attachList}>
                  {detail.attachments.map((file) => (
                    <li key={file.path}>
                      <button type="button" className={css.attachItem} onClick={() => { setFilePath(file.path) }}>
                        <span className={css.attachPath}>{file.path}</span>
                        <span className={css.attachMeta}>
                          {formatBytes(file.size)} <span className={css.attachArrow} aria-hidden="true">→</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            {detail.attachmentsTruncated && (
              <div className={css.modalEmpty}>附件较多，仅显示前 {detail.attachments.length} 个文件。</div>
            )}
          </section>
        </div>
      ) : null}
    </PreviewDialog>
  )
}

interface MemberPreviewProps {
  plugin: string
  member: string | null
  entryName: string
  memberName: string
  profession: string
  roleLabel: string
  onClose: () => void
}

const ROLE_LABELS: Record<string, string> = { lead: '主理人', member: '成员', expert: '专家' }

function MemberPreviewDialog({
  plugin, member, entryName, memberName, profession, roleLabel, onClose,
}: MemberPreviewProps): ReactNode {
  const [detail, setDetail] = useState<MarketMemberDetail | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)
    setDetail(null)
    fetchMarketMember(plugin, member)
      .then((result) => {
        if (cancelled) return
        setDetail(result)
        setStatus('ready')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setStatus('error')
        setError(errorText(cause))
      })
    return () => { cancelled = true }
  }, [plugin, member])

  const resolvedRole = ROLE_LABELS[detail?.role ?? ''] ?? roleLabel
  const meta = (
    <>
      <span className={css.tag}>所属专家：{entryName}</span>
      <span className={css.tag}>Plugin：{plugin}</span>
      <span className={css.tag}>角色：{resolvedRole}</span>
      {detail !== null && detail.path.length > 0 && <span className={css.tag}>来源：{detail.path}</span>}
    </>
  )

  return (
    <PreviewDialog
      eyebrow={`${roleLabel}人设预览`}
      title={detail?.name ?? memberName}
      description={detail?.profession ?? profession}
      meta={meta}
      status={status}
      error={error}
      loadingText="加载人设内容…"
      errorPrefix="加载人设失败："
      onClose={onClose}
    >
      {detail !== null && (
        detail.content.trim().length === 0
          ? <div className={css.modalState}>人设文件内容为空</div>
          : <MarkdownView content={detail.content} />
      )}
    </PreviewDialog>
  )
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

type PreviewTarget =
  | { kind: 'skill'; plugin: string; skill: string; entryName: string }
  | {
      kind: 'member'
      plugin: string
      member: string | null
      entryName: string
      memberName: string
      profession: string
      roleLabel: string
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
  const [preview, setPreview] = useState<PreviewTarget | null>(null)
  const previewTriggerRef = useRef<HTMLButtonElement | null>(null)

  const closePreview = useCallback(() => {
    setPreview(null)
    previewTriggerRef.current?.focus()
  }, [])

  const openPreview = useCallback((target: PreviewTarget, trigger: HTMLButtonElement | null) => {
    previewTriggerRef.current = trigger
    setPreview(target)
  }, [])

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
    <>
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

              {entry.kind === 'agent' && (
                <div className={css.section}>
                  <h3 className={css.sectionTitle}>专家人设</h3>
                  <button
                    type="button"
                    className={css.skillCard}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      openPreview({
                        kind: 'member', plugin: entry.plugin, member: null, entryName: entry.name,
                        memberName: entry.name, profession: entry.profession, roleLabel: '专家',
                      }, event.currentTarget)
                    }}
                  >
                    <span className={css.skillCopy}>
                      <span className={css.skillName}>{entry.name} · 人设</span>
                      <span className={css.skillDesc}>预览本地专家包中的 agents 人设 Markdown 原文</span>
                    </span>
                    <span className={css.skillHint} aria-hidden="true">预览 <span className={css.skillArrow}>→</span></span>
                  </button>
                </div>
              )}

              {entry.kind === 'team' && entry.members.length > 0 && (
                <div className={css.section}>
                  <div className={css.sectionHead}>
                    <h3 className={css.sectionTitle}>团队成员（{entry.members.length} 人）</h3>
                    <span className={css.sectionHint}>点击成员可预览人设原文</span>
                  </div>
                  <ul className={css.members}>
                    {entry.members.map((member) => (
                      <li key={member.id}>
                        <button
                          type="button"
                          className={css.memberCard}
                          aria-haspopup="dialog"
                          onClick={(event) => {
                            openPreview({
                              kind: 'member', plugin: entry.plugin, member: member.id, entryName: entry.name,
                              memberName: member.name, profession: member.profession,
                              roleLabel: member.role === 'lead' ? '主理人' : '成员',
                            }, event.currentTarget)
                          }}
                        >
                          <Avatar src={member.avatar} name={member.name} />
                          <span className={css.memberCopy}>
                            <span className={css.memberName}>
                              {member.name}
                              {member.role === 'lead' && <span className={css.badge + ' ' + css.badgeLead}>主理人</span>}
                            </span>
                            {member.profession.length > 0 && <span className={css.memberProfession}>{member.profession}</span>}
                          </span>
                          <span className={css.skillHint} aria-hidden="true">预览 <span className={css.skillArrow}>→</span></span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className={css.section}>
                <div className={css.sectionHead}>
                  <h3 className={css.sectionTitle}>技能（{entry.skills.length} 个）</h3>
                  {entry.skills.length > 0 && <span className={css.sectionHint}>点击技能可预览 SKILL.md 与附件</span>}
                </div>
                {entry.skills.length === 0
                  ? <p className={css.description}>该条目未附带技能</p>
                  : (
                    <ul className={css.skills}>
                      {entry.skills.map((skill) => (
                        <li key={skill.name}>
                          <button
                            type="button"
                            className={css.skillCard}
                            aria-haspopup="dialog"
                            onClick={(event) => {
                              openPreview({
                                kind: 'skill', plugin: entry.plugin, skill: skill.name, entryName: entry.name,
                              }, event.currentTarget)
                            }}
                          >
                            <span className={css.skillCopy}>
                              <span className={css.skillName}>{skill.name}</span>
                              {skill.description.length > 0 && <span className={css.skillDesc}>{skill.description}</span>}
                            </span>
                            <span className={css.skillHint} aria-hidden="true">
                              预览 <span className={css.skillArrow}>→</span>
                            </span>
                          </button>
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
    {preview !== null && (preview.kind === 'skill' ? (
      <SkillPreviewDialog
        plugin={preview.plugin}
        skill={preview.skill}
        entryName={preview.entryName}
        onClose={closePreview}
      />
    ) : (
      <MemberPreviewDialog
        plugin={preview.plugin}
        member={preview.member}
        entryName={preview.entryName}
        memberName={preview.memberName}
        profession={preview.profession}
        roleLabel={preview.roleLabel}
        onClose={closePreview}
      />
    ))}
    </>
  )
}
