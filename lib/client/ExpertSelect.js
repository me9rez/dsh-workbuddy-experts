import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchCatalog, fetchCurrent, selectExpert } from './service.js';
import css from './ExpertSelect.module.css';
/**
 * The composer-adjacent expert picker for one session. The dropdown is rendered
 * through a portal to `document.body` at `position: fixed`, anchored to the
 * trigger's own bounding rect. The panel follows the model-picker (ModelSelect)
 * presentation: the list groups experts by profession and each option shows a
 * bold name plus a fully-wrapping description (no single-line ellipsis), so
 * long descriptions are displayed in full.
 */
export function ExpertSelect({ sessionId }) {
    const [experts, setExperts] = useState([]);
    const [current, setCurrent] = useState(null);
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState('loading');
    const [error, setError] = useState(null);
    const triggerRef = useRef(null);
    const menuRef = useRef(null);
    const [anchor, setAnchor] = useState(null);
    useEffect(() => {
        let cancelled = false;
        Promise.all([fetchCatalog(), fetchCurrent(sessionId)])
            .then(([catalog, currentResult]) => {
            if (cancelled)
                return;
            setExperts(catalog.experts);
            setCurrent(currentResult.expertId);
            setStatus('ready');
        })
            .catch((cause) => {
            if (cancelled)
                return;
            setStatus('error');
            setError(cause instanceof Error ? cause.message : String(cause));
        });
        return () => { cancelled = true; };
    }, [sessionId]);
    // Group experts by profession, mirroring the model picker's provider groups.
    const groups = useMemo(() => {
        const byProf = new Map();
        for (const expert of experts) {
            const key = expert.profession || '专家';
            const list = byProf.get(key);
            if (list !== undefined)
                list.push(expert);
            else
                byProf.set(key, [expert]);
        }
        return [...byProf.entries()].map(([title, list]) => ({ title, list }));
    }, [experts]);
    // Close when clicking/tapping outside the trigger AND outside the open menu.
    // The menu is portaled to document.body, so it is NOT a child of the trigger
    // wrapper — clicks on an option would fall through as "outside" and close
    // the menu on `mousedown`, swallowing the option's `onClick` and making
    // switching experts unreliable. Both refs are checked before closing.
    useEffect(() => {
        if (!open)
            return;
        const onPointer = (event) => {
            const target = event.target;
            const inTrigger = triggerRef.current !== null && triggerRef.current.contains(target);
            const inMenu = menuRef.current !== null && menuRef.current.contains(target);
            if (inTrigger || inMenu)
                return;
            setOpen(false);
        };
        document.addEventListener('mousedown', onPointer);
        return () => document.removeEventListener('mousedown', onPointer);
    }, [open]);
    // Capture the trigger rect each time the menu opens; keep it fresh on
    // resize/scroll so the fixed menu stays glued to the trigger.
    useLayoutEffect(() => {
        if (!open)
            return;
        const el = triggerRef.current;
        if (el === null)
            return;
        const update = () => {
            const rect = el.getBoundingClientRect();
            setAnchor({ top: rect.top, left: rect.left, width: rect.width });
        };
        update();
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        return () => {
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
        };
    }, [open]);
    const choose = useCallback((expertId) => {
        setOpen(false);
        selectExpert(sessionId, expertId)
            .then((result) => {
            if (result.ok) {
                setCurrent(expertId);
                setError(null);
            }
            else
                setError(result.error ?? '选择失败');
        })
            .catch((cause) => { setError(cause instanceof Error ? cause.message : String(cause)); });
    }, [sessionId]);
    const currentLabel = experts.find((e) => e.id === current)?.displayName ?? current ?? null;
    const chevronClass = css.chevron + (open ? ' ' + css.chevronOpen : '');
    // Menu's right edge aligns to the trigger's right edge; its bottom sits 8px
    // above the trigger's top; clamped inside the viewport.
    const menuStyle = anchor === null ? undefined : {
        position: 'fixed',
        right: Math.max(8, window.innerWidth - (anchor.left + anchor.width)),
        bottom: Math.max(8, window.innerHeight - anchor.top + 8),
        zIndex: 40,
        maxHeight: 'min(420px, calc(100vh - 16px))',
        maxWidth: 'min(400px, calc(100vw - 16px))',
    };
    return (_jsxs("div", { className: css.root, children: [_jsxs("button", { ref: triggerRef, type: "button", className: css.trigger, onClick: () => setOpen((o) => !o), "aria-haspopup": "listbox", "aria-expanded": open, title: error ?? currentLabel ?? '选择专家', children: [_jsx("span", { className: css.triggerLabel, children: currentLabel ?? '专家' }), _jsx("svg", { className: chevronClass, width: "14", height: "14", viewBox: "0 0 14 14", "aria-hidden": "true", children: _jsx("path", { d: "M3 5l4 4 4-4", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" }) })] }), open && createPortal(_jsxs("div", { ref: menuRef, className: css.menu, style: menuStyle, role: "listbox", children: [_jsxs("div", { className: css.items, children: [_jsx("button", { type: "button", role: "option", "aria-selected": current === null, className: css.option + (current === null ? ' ' + css.selected : ''), onClick: () => { void choose(null); }, children: _jsx("span", { className: css.optionTitle, children: "\u65E0\uFF08\u4E0D\u4F7F\u7528\u4E13\u5BB6\uFF09" }) }), groups.map((group) => (_jsxs("section", { role: "group", "aria-label": group.title, className: css.group, children: [_jsx("div", { className: css.groupTitle, children: group.title }), group.list.map((e) => {
                                        const selected = current === e.id;
                                        return (_jsxs("button", { type: "button", role: "option", "aria-selected": selected, className: css.option + (selected ? ' ' + css.selected : ''), onClick: () => { void choose(e.id); }, children: [_jsxs("span", { className: css.optionCopy, children: [_jsx("span", { className: css.optionTitle, children: e.displayName }), e.description ? _jsx("span", { className: css.optionDesc, children: e.description }) : null] }), _jsx("span", { className: css.check, "aria-hidden": "true", children: selected ? _jsx("svg", { width: "16", height: "16", viewBox: "0 0 16 16", children: _jsx("path", { d: "M3 8.5l3.2 3.2L13 5", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }) }) : null })] }, e.id));
                                    })] }, group.title)))] }), status === 'loading' && _jsx("div", { className: css.status, children: "\u52A0\u8F7D\u4E13\u5BB6\u2026" }), status === 'error' && _jsxs("div", { className: css.status, children: ["\u52A0\u8F7D\u5931\u8D25\uFF1A", error] })] }), document.body)] }));
}
