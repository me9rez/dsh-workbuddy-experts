import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Expert market panel: browses the WorkBuddy public expert catalog served by
 * the host (`/plugins/dsh-workbuddy-experts/market/*`), shows detail with team
 * members, and installs/uninstalls packages into the DSH-home market dir.
 * Installed entries join the regular /catalog and the composer picker.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchMarketCatalog, fetchMarketDetail, installMarketExpert, refreshMarket, uninstallMarketExpert, } from './service.js';
import css from './MarketPage.module.css';
const KIND_FILTERS = [
    { id: 'all', label: '全部' },
    { id: 'agent', label: '专家' },
    { id: 'team', label: '专家团' },
    { id: 'installed', label: '已安装' },
];
function errorText(cause) {
    return cause instanceof Error ? cause.message : String(cause);
}
/** Sidebar launcher glyph (rendered at the size the sidebar asks for). */
export function MarketPanelIcon({ size, active }) {
    return (_jsxs("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true", style: { opacity: active ? 1 : 0.82 }, children: [_jsx("path", { d: "M4 9.5 5.6 5h12.8L20 9.5", stroke: "currentColor", strokeWidth: "1.6", strokeLinejoin: "round" }), _jsx("path", { d: "M4.5 9.5h15V19a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V9.5Z", stroke: "currentColor", strokeWidth: "1.6", strokeLinejoin: "round" }), _jsx("path", { d: "M9 13.5h6", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round" })] }));
}
function Avatar({ src, name, large }) {
    const [failed, setFailed] = useState(false);
    return (_jsx("span", { className: css.avatar + (large ? ' ' + css.avatarLarge : ''), "aria-hidden": "true", children: src !== undefined && src.length > 0 && !failed
            ? _jsx("img", { src: src, alt: "", loading: "lazy", onError: () => setFailed(true) })
            : _jsx("span", { className: css.avatarFallback, children: name.slice(0, 1) }) }));
}
function KindBadge({ kind }) {
    return _jsx("span", { className: kind === 'team' ? css.badge + ' ' + css.badgeTeam : css.badge, children: kind === 'team' ? '专家团' : '专家' });
}
export function MarketPage() {
    const [entries, setEntries] = useState([]);
    const [categories, setCategories] = useState([]);
    const [status, setStatus] = useState('loading');
    const [error, setError] = useState(null);
    const [warning, setWarning] = useState(null);
    const [query, setQuery] = useState('');
    const [kindFilter, setKindFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [selectedId, setSelectedId] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailStatus, setDetailStatus] = useState('idle');
    const [detailError, setDetailError] = useState(null);
    const [detailToken, setDetailToken] = useState(0);
    const [busy, setBusy] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [notice, setNotice] = useState(null);
    const loadCatalog = useCallback(async () => {
        setStatus('loading');
        setError(null);
        try {
            const result = await fetchMarketCatalog();
            const list = result.entries ?? [];
            setEntries(list);
            setCategories(result.categories ?? []);
            setWarning(result.warning ?? null);
            setStatus('ready');
            setSelectedId((previous) => previous !== null && list.some((entry) => entry.id === previous)
                ? previous
                : (list[0]?.id ?? null));
            return list;
        }
        catch (cause) {
            setStatus('error');
            setError(errorText(cause));
            return [];
        }
    }, []);
    useEffect(() => {
        void loadCatalog();
    }, [loadCatalog]);
    useEffect(() => {
        if (selectedId === null) {
            setDetail(null);
            setDetailStatus('idle');
            return;
        }
        let cancelled = false;
        setDetailStatus('loading');
        setDetailError(null);
        fetchMarketDetail(selectedId)
            .then((result) => {
            if (cancelled)
                return;
            setDetail(result);
            setDetailStatus('ready');
        })
            .catch((cause) => {
            if (cancelled)
                return;
            setDetailStatus('error');
            setDetailError(errorText(cause));
        });
        return () => { cancelled = true; };
    }, [selectedId, detailToken]);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return entries.filter((entry) => {
            if (kindFilter === 'agent' && entry.kind !== 'agent')
                return false;
            if (kindFilter === 'team' && entry.kind !== 'team')
                return false;
            if (kindFilter === 'installed' && entry.installed !== true)
                return false;
            if (categoryFilter.length > 0 && entry.categoryId !== categoryFilter)
                return false;
            if (q.length > 0) {
                const haystack = [entry.id, entry.name, entry.profession, entry.description, ...(entry.tags ?? [])]
                    .join('\n')
                    .toLowerCase();
                if (!haystack.includes(q))
                    return false;
            }
            return true;
        });
    }, [entries, query, kindFilter, categoryFilter]);
    const reloadAll = useCallback(async () => {
        await loadCatalog();
        setDetailToken((token) => token + 1);
    }, [loadCatalog]);
    const handleRefresh = useCallback(async () => {
        setRefreshing(true);
        setNotice(null);
        try {
            const result = await refreshMarket();
            await reloadAll();
            setWarning(result.warning ?? null);
            const text = result.source === 'network'
                ? `目录已更新（共 ${result.total} 个专家/专家团）`
                : result.source === 'not-modified'
                    ? `目录无变化（共 ${result.total} 个专家/专家团）`
                    : `目录刷新失败，已使用本地缓存（共 ${result.total} 个专家/专家团）`;
            setNotice({ kind: 'ok', text });
        }
        catch (cause) {
            setNotice({ kind: 'error', text: `刷新失败：${errorText(cause)}` });
        }
        finally {
            setRefreshing(false);
        }
    }, [reloadAll]);
    const handleInstall = useCallback(async () => {
        if (selectedId === null)
            return;
        setBusy('install');
        setNotice(null);
        try {
            const result = await installMarketExpert(selectedId);
            const hint = result.warnings.length > 0 ? `（${result.warnings.length} 条提示）` : '';
            setNotice({ kind: 'ok', text: `已安装「${result.name}」，可在输入框「专家」选择器中选择使用${hint}` });
            await reloadAll();
        }
        catch (cause) {
            setNotice({ kind: 'error', text: `安装失败：${errorText(cause)}` });
        }
        finally {
            setBusy(null);
        }
    }, [selectedId, reloadAll]);
    const handleUninstall = useCallback(async () => {
        if (selectedId === null)
            return;
        setBusy('uninstall');
        setNotice(null);
        try {
            const result = await uninstallMarketExpert(selectedId);
            setNotice({ kind: 'ok', text: `已卸载「${result.plugin}」` });
            await reloadAll();
        }
        catch (cause) {
            setNotice({ kind: 'error', text: `卸载失败：${errorText(cause)}` });
        }
        finally {
            setBusy(null);
        }
    }, [selectedId, reloadAll]);
    const entry = detail?.entry ?? null;
    const installing = busy === 'install';
    const uninstalling = busy === 'uninstall';
    return (_jsxs("div", { className: css.page, children: [_jsxs("header", { className: css.header, children: [_jsxs("div", { children: [_jsx("h1", { className: css.title, children: "\u4E13\u5BB6\u5E02\u573A" }), _jsx("p", { className: css.subtitle, children: "\u4ECE WorkBuddy \u516C\u5F00\u4E13\u5BB6\u5E02\u573A\u4E0B\u8F7D\u4E13\u5BB6\u4E0E\u4E13\u5BB6\u56E2\uFF1B\u5B89\u88C5\u540E\u5373\u53EF\u5728\u8F93\u5165\u6846\u300C\u4E13\u5BB6\u300D\u9009\u62E9\u5668\u4E2D\u4F7F\u7528\u3002" })] }), _jsx("button", { type: "button", className: css.headerButton, onClick: () => { void handleRefresh(); }, disabled: refreshing, children: refreshing ? '刷新中…' : '刷新目录' })] }), notice !== null && (_jsx("div", { className: notice.kind === 'ok' ? css.notice + ' ' + css.noticeOk : css.notice + ' ' + css.noticeError, role: "status", children: notice.text })), warning !== null && notice === null && _jsx("div", { className: css.notice + ' ' + css.noticeWarn, children: warning }), _jsxs("div", { className: css.body, children: [_jsxs("aside", { className: css.filters, "aria-label": "\u7B5B\u9009", children: [_jsx("label", { className: css.searchLabel, htmlFor: "wbe-market-search", children: "\u641C\u7D22" }), _jsx("input", { id: "wbe-market-search", className: css.search, type: "search", placeholder: "\u641C\u7D22\u4E13\u5BB6\u3001\u804C\u4E1A\u3001\u6807\u7B7E\u2026", value: query, onChange: (event) => { setQuery(event.target.value); } }), _jsxs("div", { className: css.filterGroup, role: "group", "aria-label": "\u7C7B\u578B", children: [_jsx("div", { className: css.filterTitle, children: "\u7C7B\u578B" }), _jsx("div", { className: css.kindList, children: KIND_FILTERS.map((item) => (_jsx("button", { type: "button", "aria-pressed": kindFilter === item.id, className: kindFilter === item.id ? css.kindButton + ' ' + css.kindButtonActive : css.kindButton, onClick: () => { setKindFilter(item.id); }, children: item.label }, item.id))) })] }), _jsxs("div", { className: css.filterGroup, children: [_jsx("label", { className: css.filterTitle, htmlFor: "wbe-market-category", children: "\u5206\u7C7B" }), _jsxs("select", { id: "wbe-market-category", className: css.select, value: categoryFilter, onChange: (event) => { setCategoryFilter(event.target.value); }, children: [_jsx("option", { value: "", children: "\u5168\u90E8\u5206\u7C7B" }), categories.map((category) => (_jsx("option", { value: category.id, children: category.name }, category.id)))] })] }), _jsx("div", { className: css.count, children: status === 'ready' ? `共 ${filtered.length} / ${entries.length} 个` : '' })] }), _jsxs("section", { className: css.listPane, "aria-label": "\u4E13\u5BB6\u5217\u8868", children: [status === 'loading' && _jsx("div", { className: css.state, children: "\u52A0\u8F7D\u4E13\u5BB6\u5E02\u573A\u76EE\u5F55\u2026" }), status === 'error' && (_jsxs("div", { className: css.state, children: [_jsxs("div", { children: ["\u52A0\u8F7D\u5931\u8D25\uFF1A", error ?? '未知错误'] }), _jsx("button", { type: "button", className: css.retryButton, onClick: () => { void loadCatalog(); }, children: "\u91CD\u8BD5" })] })), status === 'ready' && filtered.length === 0 && _jsx("div", { className: css.state, children: "\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u4E13\u5BB6\u6216\u4E13\u5BB6\u56E2" }), status === 'ready' && filtered.length > 0 && (_jsx("div", { className: css.list, role: "listbox", "aria-label": "\u4E13\u5BB6\u5E02\u573A\u5217\u8868", children: filtered.map((item) => {
                                    const selected = item.id === selectedId;
                                    return (_jsxs("button", { type: "button", role: "option", "aria-selected": selected, className: selected ? css.row + ' ' + css.rowSelected : css.row, onClick: () => { setSelectedId(item.id); setNotice(null); }, children: [_jsx(Avatar, { src: item.avatar, name: item.name }), _jsxs("span", { className: css.rowCopy, children: [_jsxs("span", { className: css.rowTitle, children: [_jsx("span", { className: css.rowName, children: item.name }), _jsx(KindBadge, { kind: item.kind }), item.installed === true && _jsx("span", { className: css.badge + ' ' + css.badgeInstalled, children: "\u5DF2\u5B89\u88C5" })] }), item.profession.length > 0 && _jsx("span", { className: css.rowProfession, children: item.profession }), item.description.length > 0 && _jsx("span", { className: css.rowDesc, children: item.description })] })] }, item.id));
                                }) }))] }), _jsxs("section", { className: css.detailPane, "aria-label": "\u4E13\u5BB6\u8BE6\u60C5", children: [selectedId === null && _jsx("div", { className: css.state, children: "\u4ECE\u5DE6\u4FA7\u9009\u62E9\u4E00\u4E2A\u4E13\u5BB6\u6216\u4E13\u5BB6\u56E2\u67E5\u770B\u8BE6\u60C5" }), selectedId !== null && detailStatus === 'loading' && _jsx("div", { className: css.state, children: "\u52A0\u8F7D\u8BE6\u60C5\u2026" }), selectedId !== null && detailStatus === 'error' && (_jsxs("div", { className: css.state, children: [_jsxs("div", { children: ["\u52A0\u8F7D\u8BE6\u60C5\u5931\u8D25\uFF1A", detailError ?? '未知错误'] }), _jsx("button", { type: "button", className: css.retryButton, onClick: () => { setDetailToken((token) => token + 1); }, children: "\u91CD\u8BD5" })] })), selectedId !== null && detailStatus === 'ready' && entry !== null && (_jsxs("div", { className: css.detail, children: [_jsxs("div", { className: css.detailHead, children: [_jsx(Avatar, { src: entry.avatar, name: entry.name, large: true }), _jsxs("div", { className: css.detailHeadCopy, children: [_jsxs("div", { className: css.detailTitleRow, children: [_jsx("h2", { className: css.detailName, children: entry.name }), _jsx(KindBadge, { kind: entry.kind })] }), entry.profession.length > 0 && _jsx("div", { className: css.detailProfession, children: entry.profession }), _jsxs("div", { className: css.detailMeta, children: [entry.categoryName.length > 0 && _jsx("span", { children: entry.categoryName }), entry.kind === 'team' && _jsxs("span", { children: ["\u6210\u5458 ", entry.memberCount, " \u4EBA", entry.leadName ? ` · 主理人 ${entry.leadName}` : ''] })] })] })] }), entry.tags.length > 0 && (_jsx("div", { className: css.tags, children: entry.tags.map((tag) => _jsx("span", { className: css.tag, children: tag }, tag)) })), _jsxs("div", { className: css.section, children: [_jsx("h3", { className: css.sectionTitle, children: "\u7B80\u4ECB" }), _jsx("p", { className: css.description, children: entry.description || '暂无简介' })] }), entry.kind === 'team' && entry.members.length > 0 && (_jsxs("div", { className: css.section, children: [_jsxs("h3", { className: css.sectionTitle, children: ["\u56E2\u961F\u6210\u5458\uFF08", entry.members.length, " \u4EBA\uFF09"] }), _jsx("ul", { className: css.members, children: entry.members.map((member) => (_jsxs("li", { className: css.member, children: [_jsx(Avatar, { src: member.avatar, name: member.name }), _jsxs("span", { className: css.memberCopy, children: [_jsxs("span", { className: css.memberName, children: [member.name, member.role === 'lead' && _jsx("span", { className: css.badge + ' ' + css.badgeLead, children: "\u4E3B\u7406\u4EBA" })] }), member.profession.length > 0 && _jsx("span", { className: css.memberProfession, children: member.profession })] })] }, member.id))) })] })), _jsx("div", { className: css.actionBar, children: entry.installed === true
                                            ? (_jsxs(_Fragment, { children: [_jsx("span", { className: css.installedHint, children: "\u5DF2\u5B89\u88C5 \u00B7 \u53EF\u5728\u8F93\u5165\u6846\u300C\u4E13\u5BB6\u300D\u9009\u62E9\u5668\u4E2D\u9009\u62E9\u4F7F\u7528" }), _jsx("button", { type: "button", className: css.dangerButton, disabled: busy !== null || refreshing, onClick: () => { void handleUninstall(); }, children: uninstalling ? '卸载中…' : '卸载' })] }))
                                            : (_jsx("button", { type: "button", className: css.primaryButton, disabled: busy !== null || refreshing, onClick: () => { void handleInstall(); }, children: installing ? '安装中…' : '安装' })) }), detail?.installRecord !== null && detail?.installRecord !== undefined && detail.installRecord.warnings.length > 0 && (_jsx("div", { className: css.installWarnings, children: detail.installRecord.warnings.map((line) => _jsx("div", { children: line }, line)) }))] }))] })] })] }));
}
