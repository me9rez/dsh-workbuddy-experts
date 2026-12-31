import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Local expert library panel: read-only view of the WorkBuddy experts and
 * teams already downloaded under the local `root` (projected by the host from
 * the catalog scan via `/plugins/dsh-workbuddy-experts/market/*`). No network,
 * no install/uninstall/refresh.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchMarketCatalog, fetchMarketDetail, fetchMarketSkill, fetchMarketSkillFile, fetchMarketMember, } from './service.js';
import css from './MarketPage.module.css';
const KIND_FILTERS = [
    { id: 'all', label: '全部' },
    { id: 'agent', label: '专家' },
    { id: 'team', label: '专家团' },
];
function errorText(cause) {
    return cause instanceof Error ? cause.message : String(cause);
}
function formatBytes(size) {
    if (size < 1024)
        return `${size} B`;
    if (size < 1024 * 1024)
        return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
function stripFrontmatter(text) {
    return text.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
}
function inlineMarkdown(text) {
    const nodes = [];
    const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g;
    let last = 0;
    let match;
    let key = 0;
    while ((match = pattern.exec(text)) !== null) {
        if (match.index > last)
            nodes.push(text.slice(last, match.index));
        const token = match[0];
        if (token.startsWith('`')) {
            nodes.push(_jsx("code", { className: css.mdInlineCode, children: token.slice(1, -1) }, key++));
        }
        else {
            nodes.push(_jsx("strong", { children: token.slice(2, -2) }, key++));
        }
        last = match.index + token.length;
    }
    if (last < text.length)
        nodes.push(text.slice(last));
    return nodes;
}
/** Minimal safe Markdown renderer: headings, lists, quotes, fenced code, inline code/bold. */
function MarkdownView({ content }) {
    const lines = stripFrontmatter(content).replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    let index = 0;
    let key = 0;
    const isListLine = (line) => /^\s*([-*+]|\d+[.)])\s+/.test(line);
    const isRuleLine = (line) => /^\s*([-*_])(\s*\1){2,}\s*$/.test(line);
    const isBlockStart = (line) => line.trim() === '' ||
        /^\s*(```|~~~)/.test(line) ||
        /^#{1,6}\s+/.test(line) ||
        isListLine(line) ||
        /^\s*>\s?/.test(line) ||
        isRuleLine(line);
    while (index < lines.length) {
        const line = lines[index] ?? '';
        if (line.trim() === '') {
            index += 1;
            continue;
        }
        const fence = /^\s*(```|~~~)\s*([\w-]*)\s*$/.exec(line);
        if (fence !== null) {
            const marker = fence[1] ?? '```';
            const lang = fence[2] ?? '';
            const codeLines = [];
            index += 1;
            while (index < lines.length && !(lines[index] ?? '').trim().startsWith(marker)) {
                codeLines.push(lines[index] ?? '');
                index += 1;
            }
            if (index < lines.length)
                index += 1;
            blocks.push(_jsxs("div", { className: css.mdCodeBlock, children: [lang.length > 0 && _jsx("div", { className: css.mdCodeLang, children: lang }), _jsx("pre", { className: css.mdPre, children: _jsx("code", { children: codeLines.join('\n') }) })] }, key++));
            continue;
        }
        const heading = /^(#{1,6})\s+(.*)$/.exec(line);
        if (heading !== null) {
            const level = (heading[1] ?? '#').length;
            const text = heading[2] ?? '';
            if (level === 1)
                blocks.push(_jsx("h2", { className: css.mdH1, children: inlineMarkdown(text) }, key++));
            else if (level === 2)
                blocks.push(_jsx("h3", { className: css.mdH2, children: inlineMarkdown(text) }, key++));
            else
                blocks.push(_jsx("h4", { className: css.mdH3, children: inlineMarkdown(text) }, key++));
            index += 1;
            continue;
        }
        if (isRuleLine(line)) {
            blocks.push(_jsx("hr", { className: css.mdHr }, key++));
            index += 1;
            continue;
        }
        if (isListLine(line)) {
            const items = [];
            while (index < lines.length && isListLine(lines[index] ?? '')) {
                items.push((lines[index] ?? '').replace(/^\s*([-*+]|\d+[.)])\s+/, ''));
                index += 1;
            }
            blocks.push(_jsx("ul", { className: css.mdList, children: items.map((item, itemIndex) => _jsx("li", { children: inlineMarkdown(item) }, itemIndex)) }, key++));
            continue;
        }
        if (/^\s*>\s?/.test(line)) {
            const quoteLines = [];
            while (index < lines.length && /^\s*>\s?/.test(lines[index] ?? '')) {
                quoteLines.push((lines[index] ?? '').replace(/^\s*>\s?/, ''));
                index += 1;
            }
            blocks.push(_jsx("blockquote", { className: css.mdQuote, children: quoteLines.map((quoteLine, quoteIndex) => _jsx("p", { children: inlineMarkdown(quoteLine) }, quoteIndex)) }, key++));
            continue;
        }
        const paragraph = [];
        while (index < lines.length && !isBlockStart(lines[index] ?? '')) {
            paragraph.push((lines[index] ?? '').trim());
            index += 1;
        }
        if (paragraph.length === 0) {
            index += 1;
            continue;
        }
        blocks.push(_jsx("p", { className: css.mdP, children: inlineMarkdown(paragraph.join(' ')) }, key++));
    }
    return _jsx("div", { className: css.markdown, children: blocks });
}
/** Shared opaque, portaled preview dialog shell (portal to body, z-index above overlays). */
function PreviewDialog({ eyebrow, title, description, meta, status, error, loadingText, errorPrefix, onClose, children, }) {
    const closeRef = useRef(null);
    const titleId = useId();
    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key !== 'Escape')
                return;
            event.stopPropagation();
            onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [onClose]);
    return createPortal(_jsx("div", { className: css.modalOverlay, onMouseDown: (event) => { if (event.target === event.currentTarget)
            onClose(); }, children: _jsxs("div", { className: css.modal, role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, children: [_jsxs("header", { className: css.modalHeader, children: [_jsxs("div", { className: css.modalHeadCopy, children: [_jsx("div", { className: css.modalEyebrow, children: eyebrow }), _jsx("h2", { id: titleId, className: css.modalTitle, children: title }), description !== undefined && description.length > 0 && _jsx("p", { className: css.modalDesc, children: description }), _jsx("div", { className: css.modalMeta, children: meta })] }), _jsx("button", { ref: closeRef, type: "button", className: css.modalClose, onClick: onClose, "aria-label": "\u5173\u95ED\u9884\u89C8", children: _jsx("svg", { width: "18", height: "18", viewBox: "0 0 18 18", "aria-hidden": "true", children: _jsx("path", { d: "M4 4l10 10M14 4L4 14", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round" }) }) })] }), _jsxs("div", { className: css.modalBody, children: [status === 'loading' && _jsx("div", { className: css.modalState, children: loadingText }), status === 'error' && _jsxs("div", { className: css.modalState, children: [errorPrefix, error ?? '未知错误'] }), status === 'ready' && children] })] }) }), document.body);
}
function SkillPreviewDialog({ plugin, skill, entryName, onClose }) {
    const [detail, setDetail] = useState(null);
    const [status, setStatus] = useState('loading');
    const [error, setError] = useState(null);
    const [filePath, setFilePath] = useState(null);
    const [fileStatus, setFileStatus] = useState('idle');
    const [fileError, setFileError] = useState(null);
    const [fileContent, setFileContent] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setStatus('loading');
        setError(null);
        setDetail(null);
        fetchMarketSkill(plugin, skill)
            .then((result) => {
            if (cancelled)
                return;
            setDetail(result);
            setStatus('ready');
        })
            .catch((cause) => {
            if (cancelled)
                return;
            setStatus('error');
            setError(errorText(cause));
        });
        return () => { cancelled = true; };
    }, [plugin, skill]);
    useEffect(() => {
        if (filePath === null) {
            setFileStatus('idle');
            setFileError(null);
            setFileContent(null);
            return;
        }
        let cancelled = false;
        setFileStatus('loading');
        setFileError(null);
        setFileContent(null);
        fetchMarketSkillFile(plugin, skill, filePath)
            .then((result) => {
            if (cancelled)
                return;
            setFileContent(result);
            setFileStatus('ready');
        })
            .catch((cause) => {
            if (cancelled)
                return;
            setFileStatus('error');
            setFileError(errorText(cause));
        });
        return () => { cancelled = true; };
    }, [plugin, skill, filePath]);
    const fileIsMarkdown = filePath !== null && /\.(md|markdown)$/i.test(filePath);
    const meta = (_jsxs(_Fragment, { children: [_jsxs("span", { className: css.tag, children: ["\u6240\u5C5E\u4E13\u5BB6\uFF1A", entryName] }), _jsxs("span", { className: css.tag, children: ["Plugin\uFF1A", plugin] }), _jsx("span", { className: css.tag, children: "\u6765\u6E90\uFF1A\u672C\u5730 WorkBuddy" })] }));
    return (_jsx(PreviewDialog, { eyebrow: "\u6280\u80FD\u9884\u89C8", title: detail?.name ?? skill, description: detail?.description ?? '', meta: meta, status: status, error: error, loadingText: "\u52A0\u8F7D\u6280\u80FD\u5185\u5BB9\u2026", errorPrefix: "\u52A0\u8F7D\u6280\u80FD\u5931\u8D25\uFF1A", onClose: onClose, children: filePath !== null ? (_jsxs("div", { className: css.fileView, children: [_jsxs("div", { className: css.fileHead, children: [_jsx("button", { type: "button", className: css.fileBack, onClick: () => { setFilePath(null); }, children: "\u2190 \u8FD4\u56DE\u6280\u80FD\u8BF4\u660E" }), _jsx("span", { className: css.fileTitle, children: filePath }), fileContent !== null && _jsx("span", { className: css.fileMeta, children: formatBytes(fileContent.size) })] }), fileStatus === 'loading' && _jsx("div", { className: css.modalState, children: "\u52A0\u8F7D\u6587\u4EF6\u5185\u5BB9\u2026" }), fileStatus === 'error' && _jsxs("div", { className: css.modalState, children: ["\u52A0\u8F7D\u6587\u4EF6\u5931\u8D25\uFF1A", fileError ?? '未知错误'] }), fileStatus === 'ready' && fileContent !== null && (fileContent.content.length === 0
                    ? _jsx("div", { className: css.modalState, children: "\u6587\u4EF6\u5185\u5BB9\u4E3A\u7A7A" })
                    : fileIsMarkdown
                        ? _jsx(MarkdownView, { content: fileContent.content })
                        : _jsx("pre", { className: css.filePre, children: fileContent.content }))] })) : detail !== null ? (_jsxs("div", { className: css.skillPreview, children: [_jsxs("section", { className: css.previewSection, "aria-label": "\u6280\u80FD\u8BF4\u660E", children: [_jsx("h3", { className: css.previewSectionTitle, children: "\u6280\u80FD\u8BF4\u660E \u00B7 SKILL.md" }), detail.content.trim().length === 0
                            ? _jsx("div", { className: css.modalState, children: "SKILL.md \u5185\u5BB9\u4E3A\u7A7A" })
                            : _jsx(MarkdownView, { content: detail.content })] }), _jsxs("section", { className: css.previewSection, "aria-label": "\u9644\u4EF6\u6587\u4EF6", children: [_jsxs("h3", { className: css.previewSectionTitle, children: ["\u9644\u4EF6\u6587\u4EF6\uFF08", detail.attachments.length, detail.attachmentsTruncated ? '+' : '', " \u4E2A\uFF09"] }), detail.attachments.length === 0
                            ? _jsx("div", { className: css.modalEmpty, children: "\u8BE5\u6280\u80FD\u6CA1\u6709\u5176\u4ED6\u9644\u4EF6\u6587\u4EF6" })
                            : (_jsx("ul", { className: css.attachList, children: detail.attachments.map((file) => (_jsx("li", { children: _jsxs("button", { type: "button", className: css.attachItem, onClick: () => { setFilePath(file.path); }, children: [_jsx("span", { className: css.attachPath, children: file.path }), _jsxs("span", { className: css.attachMeta, children: [formatBytes(file.size), " ", _jsx("span", { className: css.attachArrow, "aria-hidden": "true", children: "\u2192" })] })] }) }, file.path))) })), detail.attachmentsTruncated && (_jsxs("div", { className: css.modalEmpty, children: ["\u9644\u4EF6\u8F83\u591A\uFF0C\u4EC5\u663E\u793A\u524D ", detail.attachments.length, " \u4E2A\u6587\u4EF6\u3002"] }))] })] })) : null }));
}
const ROLE_LABELS = { lead: '主理人', member: '成员', expert: '专家' };
function MemberPreviewDialog({ plugin, member, entryName, memberName, profession, roleLabel, onClose, }) {
    const [detail, setDetail] = useState(null);
    const [status, setStatus] = useState('loading');
    const [error, setError] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setStatus('loading');
        setError(null);
        setDetail(null);
        fetchMarketMember(plugin, member)
            .then((result) => {
            if (cancelled)
                return;
            setDetail(result);
            setStatus('ready');
        })
            .catch((cause) => {
            if (cancelled)
                return;
            setStatus('error');
            setError(errorText(cause));
        });
        return () => { cancelled = true; };
    }, [plugin, member]);
    const resolvedRole = ROLE_LABELS[detail?.role ?? ''] ?? roleLabel;
    const meta = (_jsxs(_Fragment, { children: [_jsxs("span", { className: css.tag, children: ["\u6240\u5C5E\u4E13\u5BB6\uFF1A", entryName] }), _jsxs("span", { className: css.tag, children: ["Plugin\uFF1A", plugin] }), _jsxs("span", { className: css.tag, children: ["\u89D2\u8272\uFF1A", resolvedRole] }), detail !== null && detail.path.length > 0 && _jsxs("span", { className: css.tag, children: ["\u6765\u6E90\uFF1A", detail.path] })] }));
    return (_jsx(PreviewDialog, { eyebrow: `${roleLabel}人设预览`, title: detail?.name ?? memberName, description: detail?.profession ?? profession, meta: meta, status: status, error: error, loadingText: "\u52A0\u8F7D\u4EBA\u8BBE\u5185\u5BB9\u2026", errorPrefix: "\u52A0\u8F7D\u4EBA\u8BBE\u5931\u8D25\uFF1A", onClose: onClose, children: detail !== null && (detail.content.trim().length === 0
            ? _jsx("div", { className: css.modalState, children: "\u4EBA\u8BBE\u6587\u4EF6\u5185\u5BB9\u4E3A\u7A7A" })
            : _jsx(MarkdownView, { content: detail.content })) }));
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
    const [status, setStatus] = useState('loading');
    const [error, setError] = useState(null);
    const [query, setQuery] = useState('');
    const [kindFilter, setKindFilter] = useState('all');
    const [selectedId, setSelectedId] = useState(null);
    const [detail, setDetail] = useState(null);
    const [detailStatus, setDetailStatus] = useState('idle');
    const [detailError, setDetailError] = useState(null);
    const [detailToken, setDetailToken] = useState(0);
    const [preview, setPreview] = useState(null);
    const previewTriggerRef = useRef(null);
    const closePreview = useCallback(() => {
        setPreview(null);
        previewTriggerRef.current?.focus();
    }, []);
    const openPreview = useCallback((target, trigger) => {
        previewTriggerRef.current = trigger;
        setPreview(target);
    }, []);
    const loadCatalog = useCallback(async () => {
        setStatus('loading');
        setError(null);
        try {
            const result = await fetchMarketCatalog();
            const list = result.entries ?? [];
            setEntries(list);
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
            if (q.length > 0) {
                const haystack = [entry.id, entry.name, entry.profession, entry.description, entry.categoryName, ...(entry.tags ?? [])]
                    .join('\n')
                    .toLowerCase();
                if (!haystack.includes(q))
                    return false;
            }
            return true;
        });
    }, [entries, query, kindFilter]);
    const entry = detail?.entry ?? null;
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: css.page, children: [_jsx("header", { className: css.header, children: _jsxs("div", { children: [_jsx("h1", { className: css.title, children: "\u672C\u5730\u4E13\u5BB6" }), _jsx("p", { className: css.subtitle, children: "\u5C55\u793A\u672C\u673A WorkBuddy \u5DF2\u4E0B\u8F7D\u7684\u4E13\u5BB6\u4E0E\u4E13\u5BB6\u56E2\uFF1B\u5728 WorkBuddy \u4E2D\u4E0B\u8F7D/\u5B89\u88C5\u540E\uFF0C\u5373\u53EF\u5728\u8F93\u5165\u6846\u300C\u4E13\u5BB6\u300D\u9009\u62E9\u5668\u4E2D\u4F7F\u7528\u3002" })] }) }), _jsxs("div", { className: css.body, children: [_jsxs("aside", { className: css.filters, "aria-label": "\u7B5B\u9009", children: [_jsx("label", { className: css.searchLabel, htmlFor: "wbe-market-search", children: "\u641C\u7D22" }), _jsx("input", { id: "wbe-market-search", className: css.search, type: "search", placeholder: "\u641C\u7D22\u4E13\u5BB6\u3001\u804C\u4E1A\u3001\u6807\u7B7E\u2026", value: query, onChange: (event) => { setQuery(event.target.value); } }), _jsxs("div", { className: css.filterGroup, role: "group", "aria-label": "\u7C7B\u578B", children: [_jsx("div", { className: css.filterTitle, children: "\u7C7B\u578B" }), _jsx("div", { className: css.kindList, children: KIND_FILTERS.map((item) => (_jsx("button", { type: "button", "aria-pressed": kindFilter === item.id, className: kindFilter === item.id ? css.kindButton + ' ' + css.kindButtonActive : css.kindButton, onClick: () => { setKindFilter(item.id); }, children: item.label }, item.id))) })] }), _jsx("div", { className: css.count, children: status === 'ready' ? `共 ${filtered.length} / ${entries.length} 个` : '' })] }), _jsxs("section", { className: css.listPane, "aria-label": "\u4E13\u5BB6\u5217\u8868", children: [status === 'loading' && _jsx("div", { className: css.state, children: "\u52A0\u8F7D\u672C\u5730\u4E13\u5BB6\u2026" }), status === 'error' && (_jsxs("div", { className: css.state, children: [_jsxs("div", { children: ["\u52A0\u8F7D\u5931\u8D25\uFF1A", error ?? '未知错误'] }), _jsx("button", { type: "button", className: css.retryButton, onClick: () => { void loadCatalog(); }, children: "\u91CD\u8BD5" })] })), status === 'ready' && entries.length === 0 && (_jsx("div", { className: css.state, children: "\u672A\u53D1\u73B0\u672C\u5730 WorkBuddy \u4E13\u5BB6\uFF0C\u8BF7\u5148\u5728 WorkBuddy \u4E2D\u4E0B\u8F7D/\u5B89\u88C5\u4E13\u5BB6" })), status === 'ready' && entries.length > 0 && filtered.length === 0 && _jsx("div", { className: css.state, children: "\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u4E13\u5BB6\u6216\u4E13\u5BB6\u56E2" }), status === 'ready' && filtered.length > 0 && (_jsx("div", { className: css.list, role: "listbox", "aria-label": "\u672C\u5730\u4E13\u5BB6\u5217\u8868", children: filtered.map((item) => {
                                            const selected = item.id === selectedId;
                                            const meta = [];
                                            if (item.kind === 'team')
                                                meta.push(`成员 ${item.memberCount} 人`);
                                            meta.push(`技能 ${item.skillCount} 个`);
                                            return (_jsxs("button", { type: "button", role: "option", "aria-selected": selected, className: selected ? css.row + ' ' + css.rowSelected : css.row, onClick: () => { setSelectedId(item.id); }, children: [_jsx(Avatar, { src: item.avatar, name: item.name }), _jsxs("span", { className: css.rowCopy, children: [_jsxs("span", { className: css.rowTitle, children: [_jsx("span", { className: css.rowName, children: item.name }), _jsx(KindBadge, { kind: item.kind })] }), item.profession.length > 0 && _jsx("span", { className: css.rowProfession, children: item.profession }), item.description.length > 0 && _jsx("span", { className: css.rowDesc, children: item.description }), _jsx("span", { className: css.rowMeta, children: meta.join(' · ') })] })] }, item.id));
                                        }) }))] }), _jsxs("section", { className: css.detailPane, "aria-label": "\u4E13\u5BB6\u8BE6\u60C5", children: [selectedId === null && _jsx("div", { className: css.state, children: "\u4ECE\u5DE6\u4FA7\u9009\u62E9\u4E00\u4E2A\u4E13\u5BB6\u6216\u4E13\u5BB6\u56E2\u67E5\u770B\u8BE6\u60C5" }), selectedId !== null && detailStatus === 'loading' && _jsx("div", { className: css.state, children: "\u52A0\u8F7D\u8BE6\u60C5\u2026" }), selectedId !== null && detailStatus === 'error' && (_jsxs("div", { className: css.state, children: [_jsxs("div", { children: ["\u52A0\u8F7D\u8BE6\u60C5\u5931\u8D25\uFF1A", detailError ?? '未知错误'] }), _jsx("button", { type: "button", className: css.retryButton, onClick: () => { setDetailToken((token) => token + 1); }, children: "\u91CD\u8BD5" })] })), selectedId !== null && detailStatus === 'ready' && entry !== null && (_jsxs("div", { className: css.detail, children: [_jsxs("div", { className: css.detailHead, children: [_jsx(Avatar, { src: entry.avatar, name: entry.name, large: true }), _jsxs("div", { className: css.detailHeadCopy, children: [_jsxs("div", { className: css.detailTitleRow, children: [_jsx("h2", { className: css.detailName, children: entry.name }), _jsx(KindBadge, { kind: entry.kind })] }), entry.profession.length > 0 && _jsx("div", { className: css.detailProfession, children: entry.profession }), _jsxs("div", { className: css.detailMeta, children: [entry.categoryName.length > 0 && _jsx("span", { children: entry.categoryName }), entry.kind === 'team' && _jsxs("span", { children: ["\u6210\u5458 ", entry.memberCount, " \u4EBA", entry.leadName ? ` · 主理人 ${entry.leadName}` : ''] }), _jsxs("span", { children: ["\u6280\u80FD ", entry.skillCount, " \u4E2A"] })] })] })] }), entry.tags.length > 0 && (_jsx("div", { className: css.tags, children: entry.tags.map((tag) => _jsx("span", { className: css.tag, children: tag }, tag)) })), _jsxs("div", { className: css.section, children: [_jsx("h3", { className: css.sectionTitle, children: "\u7B80\u4ECB" }), _jsx("p", { className: css.description, children: entry.description || '暂无简介' })] }), entry.kind === 'agent' && (_jsxs("div", { className: css.section, children: [_jsx("h3", { className: css.sectionTitle, children: "\u4E13\u5BB6\u4EBA\u8BBE" }), _jsxs("button", { type: "button", className: css.skillCard, "aria-haspopup": "dialog", onClick: (event) => {
                                                            openPreview({
                                                                kind: 'member', plugin: entry.plugin, member: null, entryName: entry.name,
                                                                memberName: entry.name, profession: entry.profession, roleLabel: '专家',
                                                            }, event.currentTarget);
                                                        }, children: [_jsxs("span", { className: css.skillCopy, children: [_jsxs("span", { className: css.skillName, children: [entry.name, " \u00B7 \u4EBA\u8BBE"] }), _jsx("span", { className: css.skillDesc, children: "\u9884\u89C8\u672C\u5730\u4E13\u5BB6\u5305\u4E2D\u7684 agents \u4EBA\u8BBE Markdown \u539F\u6587" })] }), _jsxs("span", { className: css.skillHint, "aria-hidden": "true", children: ["\u9884\u89C8 ", _jsx("span", { className: css.skillArrow, children: "\u2192" })] })] })] })), entry.kind === 'team' && entry.members.length > 0 && (_jsxs("div", { className: css.section, children: [_jsxs("div", { className: css.sectionHead, children: [_jsxs("h3", { className: css.sectionTitle, children: ["\u56E2\u961F\u6210\u5458\uFF08", entry.members.length, " \u4EBA\uFF09"] }), _jsx("span", { className: css.sectionHint, children: "\u70B9\u51FB\u6210\u5458\u53EF\u9884\u89C8\u4EBA\u8BBE\u539F\u6587" })] }), _jsx("ul", { className: css.members, children: entry.members.map((member) => (_jsx("li", { children: _jsxs("button", { type: "button", className: css.memberCard, "aria-haspopup": "dialog", onClick: (event) => {
                                                                    openPreview({
                                                                        kind: 'member', plugin: entry.plugin, member: member.id, entryName: entry.name,
                                                                        memberName: member.name, profession: member.profession,
                                                                        roleLabel: member.role === 'lead' ? '主理人' : '成员',
                                                                    }, event.currentTarget);
                                                                }, children: [_jsx(Avatar, { src: member.avatar, name: member.name }), _jsxs("span", { className: css.memberCopy, children: [_jsxs("span", { className: css.memberName, children: [member.name, member.role === 'lead' && _jsx("span", { className: css.badge + ' ' + css.badgeLead, children: "\u4E3B\u7406\u4EBA" })] }), member.profession.length > 0 && _jsx("span", { className: css.memberProfession, children: member.profession })] }), _jsxs("span", { className: css.skillHint, "aria-hidden": "true", children: ["\u9884\u89C8 ", _jsx("span", { className: css.skillArrow, children: "\u2192" })] })] }) }, member.id))) })] })), _jsxs("div", { className: css.section, children: [_jsxs("div", { className: css.sectionHead, children: [_jsxs("h3", { className: css.sectionTitle, children: ["\u6280\u80FD\uFF08", entry.skills.length, " \u4E2A\uFF09"] }), entry.skills.length > 0 && _jsx("span", { className: css.sectionHint, children: "\u70B9\u51FB\u6280\u80FD\u53EF\u9884\u89C8 SKILL.md \u4E0E\u9644\u4EF6" })] }), entry.skills.length === 0
                                                        ? _jsx("p", { className: css.description, children: "\u8BE5\u6761\u76EE\u672A\u9644\u5E26\u6280\u80FD" })
                                                        : (_jsx("ul", { className: css.skills, children: entry.skills.map((skill) => (_jsx("li", { children: _jsxs("button", { type: "button", className: css.skillCard, "aria-haspopup": "dialog", onClick: (event) => {
                                                                        openPreview({
                                                                            kind: 'skill', plugin: entry.plugin, skill: skill.name, entryName: entry.name,
                                                                        }, event.currentTarget);
                                                                    }, children: [_jsxs("span", { className: css.skillCopy, children: [_jsx("span", { className: css.skillName, children: skill.name }), skill.description.length > 0 && _jsx("span", { className: css.skillDesc, children: skill.description })] }), _jsxs("span", { className: css.skillHint, "aria-hidden": "true", children: ["\u9884\u89C8 ", _jsx("span", { className: css.skillArrow, children: "\u2192" })] })] }) }, skill.name))) }))] }), _jsx("div", { className: css.section, children: _jsx("p", { className: css.description, children: "\u53EF\u5728\u8F93\u5165\u6846\u300C\u4E13\u5BB6\u300D\u9009\u62E9\u5668\u4E2D\u9009\u62E9\u4F7F\u7528\uFF1B\u5982\u9700\u66F4\u65B0\u6216\u79FB\u9664\uFF0C\u8BF7\u5728 WorkBuddy \u4E2D\u64CD\u4F5C\u3002" }) })] }))] })] })] }), preview !== null && (preview.kind === 'skill' ? (_jsx(SkillPreviewDialog, { plugin: preview.plugin, skill: preview.skill, entryName: preview.entryName, onClose: closePreview })) : (_jsx(MemberPreviewDialog, { plugin: preview.plugin, member: preview.member, entryName: preview.entryName, memberName: preview.memberName, profession: preview.profession, roleLabel: preview.roleLabel, onClose: closePreview })))] }));
}
