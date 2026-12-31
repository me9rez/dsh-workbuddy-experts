/**
 * Expert market panel: browses the WorkBuddy public expert catalog served by
 * the host (`/plugins/dsh-workbuddy-experts/market/*`), shows detail with team
 * members, and installs/uninstalls packages into the DSH-home market dir.
 * Installed entries join the regular /catalog and the composer picker.
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  fetchMarketCatalog, fetchMarketDetail, installMarketExpert, refreshMarket, uninstallMarketExpert,
  type MarketCategory, type MarketDetailResult, type MarketListItem,
} from './service.ts'
import css from './MarketPage.module.css'

type KindFilter = 'all' | 'agent' | 'team' | 'installed'

const KIND_FILTERS: ReadonlyArray<{ id: KindFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'agent', label: '专家' },
  { id: 'team', label: '专家团' },
  { id: 'installed', label: '已安装' },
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
  const [categories, setCategories] = useState<MarketCategory[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<MarketDetailResult | null>(null)
  const [detailStatus, setDetailStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [detailError, setDetailError] = useState<string | null>(null)
  const [detailToken, setDetailToken] = useState(0)
  const [busy, setBusy] = useState<'install' | 'uninstall' | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const loadCatalog = useCallback(async (): Promise<MarketListItem[]> => {
    setStatus('loading')
    setError(null)
    try {
      const result = await fetchMarketCatalog()
      const list = result.entries ?? []
      setEntries(list)
      setCategories(result.categories ?? [])
      setWarning(result.warning ?? null)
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
      if (kindFilter === 'installed' && entry.installed !== true) return false
      if (categoryFilter.length > 0 && entry.categoryId !== categoryFilter) return false
      if (q.length > 0) {
        const haystack = [entry.id, entry.name, entry.profession, entry.description, ...(entry.tags ?? [])]
          .join('\n')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [entries, query, kindFilter, categoryFilter])

  const reloadAll = useCallback(async () => {
    await loadCatalog()
    setDetailToken((token) => token + 1)
  }, [loadCatalog])

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    setNotice(null)
    try {
      const result = await refreshMarket()
      await reloadAll()
      setWarning(result.warning ?? null)
      const text = result.source === 'network'
        ? `目录已更新（共 ${result.total} 个专家/专家团）`
        : result.source === 'not-modified'
          ? `目录无变化（共 ${result.total} 个专家/专家团）`
          : `目录刷新失败，已使用本地缓存（共 ${result.total} 个专家/专家团）`
      setNotice({ kind: 'ok', text })
    } catch (cause) {
      setNotice({ kind: 'error', text: `刷新失败：${errorText(cause)}` })
    } finally {
      setRefreshing(false)
    }
  }, [reloadAll])

  const handleInstall = useCallback(async () => {
    if (selectedId === null) return
    setBusy('install')
    setNotice(null)
    try {
      const result = await installMarketExpert(selectedId)
      const hint = result.warnings.length > 0 ? `（${result.warnings.length} 条提示）` : ''
      setNotice({ kind: 'ok', text: `已安装「${result.name}」，可在输入框「专家」选择器中选择使用${hint}` })
      await reloadAll()
    } catch (cause) {
      setNotice({ kind: 'error', text: `安装失败：${errorText(cause)}` })
    } finally {
      setBusy(null)
    }
  }, [selectedId, reloadAll])

  const handleUninstall = useCallback(async () => {
    if (selectedId === null) return
    setBusy('uninstall')
    setNotice(null)
    try {
      const result = await uninstallMarketExpert(selectedId)
      setNotice({ kind: 'ok', text: `已卸载「${result.plugin}」` })
      await reloadAll()
    } catch (cause) {
      setNotice({ kind: 'error', text: `卸载失败：${errorText(cause)}` })
    } finally {
      setBusy(null)
    }
  }, [selectedId, reloadAll])

  const entry = detail?.entry ?? null
  const installing = busy === 'install'
  const uninstalling = busy === 'uninstall'

  return (
    <div className={css.page}>
      <header className={css.header}>
        <div>
          <h1 className={css.title}>专家市场</h1>
          <p className={css.subtitle}>从 WorkBuddy 公开专家市场下载专家与专家团；安装后即可在输入框「专家」选择器中使用。</p>
        </div>
        <button type="button" className={css.headerButton} onClick={() => { void handleRefresh() }} disabled={refreshing}>
          {refreshing ? '刷新中…' : '刷新目录'}
        </button>
      </header>

      {notice !== null && (
        <div className={notice.kind === 'ok' ? css.notice + ' ' + css.noticeOk : css.notice + ' ' + css.noticeError} role="status">
          {notice.text}
        </div>
      )}
      {warning !== null && notice === null && <div className={css.notice + ' ' + css.noticeWarn}>{warning}</div>}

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
          <div className={css.filterGroup}>
            <label className={css.filterTitle} htmlFor="wbe-market-category">分类</label>
            <select
              id="wbe-market-category"
              className={css.select}
              value={categoryFilter}
              onChange={(event) => { setCategoryFilter(event.target.value) }}
            >
              <option value="">全部分类</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
          <div className={css.count}>{status === 'ready' ? `共 ${filtered.length} / ${entries.length} 个` : ''}</div>
        </aside>

        <section className={css.listPane} aria-label="专家列表">
          {status === 'loading' && <div className={css.state}>加载专家市场目录…</div>}
          {status === 'error' && (
            <div className={css.state}>
              <div>加载失败：{error ?? '未知错误'}</div>
              <button type="button" className={css.retryButton} onClick={() => { void loadCatalog() }}>重试</button>
            </div>
          )}
          {status === 'ready' && filtered.length === 0 && <div className={css.state}>没有符合条件的专家或专家团</div>}
          {status === 'ready' && filtered.length > 0 && (
            <div className={css.list} role="listbox" aria-label="专家市场列表">
              {filtered.map((item) => {
                const selected = item.id === selectedId
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={selected ? css.row + ' ' + css.rowSelected : css.row}
                    onClick={() => { setSelectedId(item.id); setNotice(null) }}
                  >
                    <Avatar src={item.avatar} name={item.name} />
                    <span className={css.rowCopy}>
                      <span className={css.rowTitle}>
                        <span className={css.rowName}>{item.name}</span>
                        <KindBadge kind={item.kind} />
                        {item.installed === true && <span className={css.badge + ' ' + css.badgeInstalled}>已安装</span>}
                      </span>
                      {item.profession.length > 0 && <span className={css.rowProfession}>{item.profession}</span>}
                      {item.description.length > 0 && <span className={css.rowDesc}>{item.description}</span>}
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

              <div className={css.actionBar}>
                {entry.installed === true
                  ? (
                    <>
                      <span className={css.installedHint}>已安装 · 可在输入框「专家」选择器中选择使用</span>
                      <button
                        type="button"
                        className={css.dangerButton}
                        disabled={busy !== null || refreshing}
                        onClick={() => { void handleUninstall() }}
                      >
                        {uninstalling ? '卸载中…' : '卸载'}
                      </button>
                    </>
                  )
                  : (
                    <button
                      type="button"
                      className={css.primaryButton}
                      disabled={busy !== null || refreshing}
                      onClick={() => { void handleInstall() }}
                    >
                      {installing ? '安装中…' : '安装'}
                    </button>
                  )}
              </div>
              {detail?.installRecord !== null && detail?.installRecord !== undefined && detail.installRecord.warnings.length > 0 && (
                <div className={css.installWarnings}>
                  {detail.installRecord.warnings.map((line) => <div key={line}>{line}</div>)}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
