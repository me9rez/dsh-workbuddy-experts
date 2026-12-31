window.__ModuleLoader__.load({
	id: "@me9rez/dsh-workbuddy-experts",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		let react_dom = require("react-dom");
		// lib/client/service.js
		/**
		* Browser-side client for the workbuddy-experts HTTP channel. The client talks
		* to the host through the web server's `/plugins/dsh-workbuddy-experts/*`
		* routes (the same relative-fetch channel dsh-agent-teams uses for its panel).
		*/
		function postJson(path, body) {
			return fetch(`${BASE}${path}`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body)
			}).then((r) => parse(r));
		}
		const BASE = "/plugins/dsh-workbuddy-experts";
		async function parse(res) {
			if (!res.ok) {
				let message = `HTTP ${res.status}`;
				try {
					const body = await res.json();
					if (body?.error) message = body.error;
				} catch {}
				throw new Error(message);
			}
			return await res.json();
		}
		/** Fetch the expert and team catalog (metadata only). */
		function fetchCatalog() {
			return fetch(`${BASE}/catalog`).then((r) => parse(r));
		}
		/** Fetch the currently selected expert/team for a session. */
		function fetchCurrent(sessionId) {
			return fetch(`${BASE}/current?id=${encodeURIComponent(sessionId)}`).then((r) => parse(r));
		}
		/** Select (or clear, with null) an expert/team for a session. */
		function selectSelection(sessionId, selection) {
			return postJson("/select", selection === null ? {
				sessionId,
				kind: null,
				id: null
			} : {
				sessionId,
				kind: selection.kind,
				id: selection.id
			});
		}
		/** Fetch the local expert library catalog (all entries; filtering happens in the page). */
		function fetchMarketCatalog() {
			return fetch(`${BASE}/market/catalog`).then((r) => parse(r));
		}
		/** Fetch one local entry's detail (metadata + team members + skills, no persona bodies). */
		function fetchMarketDetail(id) {
			return fetch(`${BASE}/market/detail?id=${encodeURIComponent(id)}`).then((r) => parse(r));
		}
		// \0dsh-css:C:\Users\me9rez\orca\workspaces\dsh-workbuddy-experts\leatherjacket\src\client\ExpertSelect.module.css.mjs
		const css$1 = ".IDpf8W_root{flex:none;min-width:0;display:inline-flex}.IDpf8W_trigger{max-width:min(220px,35cqw);height:28px;color:var(--dsw-alias-label-secondary,#5c6370);cursor:pointer;background:0 0;border:none;border-radius:24px;align-items:center;gap:6px;padding:0 6px 0 10px;font-size:13px;font-weight:500;line-height:20px;display:inline-flex}.IDpf8W_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,#f1f3f5)}.IDpf8W_trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-border-l3,#00000040)}.IDpf8W_triggerLabel{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}.IDpf8W_chevron{color:var(--dsw-alias-label-caption,#8a8f98);flex:none;transition:transform .12s}.IDpf8W_chevronOpen{transform:rotate(180deg)}.IDpf8W_menu{--wbe-menu-bg:#fff;--wbe-menu-border:#d9dee5;--wbe-menu-divider:#e8ebef;--wbe-menu-text:#1f1f1f;--wbe-menu-text-secondary:#5c6370;--wbe-menu-text-tertiary:#8a8f98;--wbe-menu-hover-bg:#f1f3f5;--wbe-menu-selected-bg:#e7f0ff;--wbe-menu-selected-hover-bg:#dce8ff;--wbe-menu-selected-text:#1466d6;--wbe-menu-tag-bg:#eef1f5;border:1px solid var(--wbe-menu-border);background-color:var(--wbe-menu-bg);width:max-content;min-width:300px;max-height:min(420px,100vh - 16px);color:var(--wbe-menu-text);isolation:isolate;border-radius:14px;flex-direction:column;padding:6px;display:flex;overflow:hidden;box-shadow:0 12px 32px #0f172a38,0 2px 8px #0f172a1a}body[data-ds-dark-theme] .IDpf8W_menu{--wbe-menu-bg:#2c2c2e;--wbe-menu-border:#4a4b50;--wbe-menu-divider:#3c3d41;--wbe-menu-text:#f5f7fa;--wbe-menu-text-secondary:#c9cdd4;--wbe-menu-text-tertiary:#9aa0aa;--wbe-menu-hover-bg:#353638;--wbe-menu-selected-bg:#23395d;--wbe-menu-selected-hover-bg:#2b456e;--wbe-menu-selected-text:#8cc2ff;--wbe-menu-tag-bg:#3a3b40}.IDpf8W_items{overscroll-behavior:contain;flex:auto;min-height:0;padding:2px;overflow-y:auto}.IDpf8W_group+.IDpf8W_group{border-top:1px solid var(--wbe-menu-divider);margin-top:6px;padding-top:4px}.IDpf8W_groupTitle{color:var(--wbe-menu-text-secondary);padding:6px 10px 4px;font-size:12px;font-weight:600;line-height:16px}.IDpf8W_option{background-color:var(--wbe-menu-bg);width:100%;min-height:32px;color:var(--wbe-menu-text);text-align:left;cursor:pointer;border:none;border-radius:8px;align-items:flex-start;gap:8px;padding:8px 10px;display:flex}.IDpf8W_option:hover{background-color:var(--wbe-menu-hover-bg)}.IDpf8W_option.IDpf8W_selected{background-color:var(--wbe-menu-selected-bg)}.IDpf8W_option.IDpf8W_selected:hover{background-color:var(--wbe-menu-selected-hover-bg)}.IDpf8W_optionCopy{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}.IDpf8W_option.IDpf8W_selected .IDpf8W_optionTitle{color:var(--wbe-menu-selected-text)}.IDpf8W_optionTitle{overflow-wrap:anywhere;font-size:13px;font-weight:600;line-height:18px}.IDpf8W_kindTag{background-color:var(--wbe-menu-tag-bg);color:var(--wbe-menu-text-secondary);vertical-align:1px;border-radius:4px;margin-left:6px;padding:0 5px;font-size:11px;font-weight:500;line-height:16px;display:inline-block}.IDpf8W_optionDesc{color:var(--wbe-menu-text-secondary);white-space:normal;overflow-wrap:anywhere;word-break:break-word;font-size:12px;line-height:17px}.IDpf8W_check{width:16px;height:16px;color:var(--wbe-menu-selected-text);flex:none;justify-content:center;align-items:center;margin-top:2px;display:inline-flex}.IDpf8W_empty,.IDpf8W_status{border-top:1px solid var(--wbe-menu-divider);background-color:var(--wbe-menu-bg);color:var(--wbe-menu-text-secondary);flex:none;padding:12px 10px;font-size:12px;line-height:18px}";
		const tagId$1 = "@me9rez/dsh-workbuddy-experts/ExpertSelect.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$1) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@me9rez/dsh-workbuddy-experts";
			tag.dataset.pluginCss = tagId$1;
			tag.textContent = css$1;
			document.head.appendChild(tag);
		}
		var ExpertSelect_module_css_default = {
			"check": "IDpf8W_check",
			"chevron": "IDpf8W_chevron",
			"chevronOpen": "IDpf8W_chevronOpen",
			"empty": "IDpf8W_empty",
			"group": "IDpf8W_group",
			"groupTitle": "IDpf8W_groupTitle",
			"items": "IDpf8W_items",
			"kindTag": "IDpf8W_kindTag",
			"menu": "IDpf8W_menu",
			"option": "IDpf8W_option",
			"optionCopy": "IDpf8W_optionCopy",
			"optionDesc": "IDpf8W_optionDesc",
			"optionTitle": "IDpf8W_optionTitle",
			"root": "IDpf8W_root",
			"selected": "IDpf8W_selected",
			"status": "IDpf8W_status",
			"trigger": "IDpf8W_trigger",
			"triggerLabel": "IDpf8W_triggerLabel"
		};
		// lib/client/ExpertSelect.js
		function expertChoice(expert) {
			return {
				kind: "expert",
				id: expert.id,
				displayName: expert.displayName,
				profession: expert.profession,
				description: expert.description
			};
		}
		function teamChoice(team) {
			return {
				kind: "team",
				id: team.id,
				displayName: team.displayName,
				profession: team.profession,
				description: team.description,
				memberCount: team.memberCount,
				leadName: team.leadName ?? null
			};
		}
		/**
		* The composer-adjacent expert/team picker for one session. The dropdown is
		* rendered through a portal to `document.body` at `position: fixed`, anchored
		* to the trigger's own bounding rect. Experts are grouped by profession; teams
		* appear first in their own group with a "团队" badge. Each option shows a bold
		* name plus a fully-wrapping description (no single-line ellipsis).
		*/
		function ExpertSelect({ sessionId }) {
			const [experts, setExperts] = (0, react.useState)([]);
			const [teams, setTeams] = (0, react.useState)([]);
			const [current, setCurrent] = (0, react.useState)(null);
			const [open, setOpen] = (0, react.useState)(false);
			const [status, setStatus] = (0, react.useState)("loading");
			const [error, setError] = (0, react.useState)(null);
			const triggerRef = (0, react.useRef)(null);
			const menuRef = (0, react.useRef)(null);
			const [anchor, setAnchor] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				let cancelled = false;
				Promise.all([fetchCatalog(), fetchCurrent(sessionId)]).then(([catalog, currentResult]) => {
					if (cancelled) return;
					setExperts(catalog.experts ?? []);
					setTeams(catalog.teams ?? []);
					if (currentResult.kind === "team" && typeof currentResult.teamId === "string") setCurrent({
						kind: "team",
						id: currentResult.teamId
					});
					else if (currentResult.expertId !== null) setCurrent({
						kind: "expert",
						id: currentResult.expertId
					});
					else setCurrent(null);
					setStatus("ready");
				}).catch((cause) => {
					if (cancelled) return;
					setStatus("error");
					setError(cause instanceof Error ? cause.message : String(cause));
				});
				return () => {
					cancelled = true;
				};
			}, [sessionId]);
			const groups = (0, react.useMemo)(() => {
				const result = [];
				const teamItems = teams.map(teamChoice);
				if (teamItems.length > 0) result.push({
					title: "专家团",
					items: teamItems
				});
				const byProf = /* @__PURE__ */ new Map();
				for (const item of experts.map(expertChoice)) {
					const key = item.profession || "专家";
					const list = byProf.get(key);
					if (list !== void 0) list.push(item);
					else byProf.set(key, [item]);
				}
				for (const [title, items] of byProf.entries()) result.push({
					title,
					items
				});
				return result;
			}, [experts, teams]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onPointer = (event) => {
					const target = event.target;
					const inTrigger = triggerRef.current !== null && triggerRef.current.contains(target);
					const inMenu = menuRef.current !== null && menuRef.current.contains(target);
					if (inTrigger || inMenu) return;
					setOpen(false);
				};
				document.addEventListener("mousedown", onPointer);
				return () => document.removeEventListener("mousedown", onPointer);
			}, [open]);
			(0, react.useLayoutEffect)(() => {
				if (!open) return;
				const el = triggerRef.current;
				if (el === null) return;
				const update = () => {
					const rect = el.getBoundingClientRect();
					setAnchor({
						top: rect.top,
						left: rect.left,
						width: rect.width
					});
				};
				update();
				window.addEventListener("resize", update);
				window.addEventListener("scroll", update, true);
				return () => {
					window.removeEventListener("resize", update);
					window.removeEventListener("scroll", update, true);
				};
			}, [open]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					event.stopPropagation();
					setOpen(false);
					triggerRef.current?.focus();
				};
				document.addEventListener("keydown", onKeyDown);
				return () => document.removeEventListener("keydown", onKeyDown);
			}, [open]);
			const choose = (0, react.useCallback)((selection) => {
				setOpen(false);
				selectSelection(sessionId, selection).then((result) => {
					if (result.ok) {
						setCurrent(selection);
						setError(null);
					} else setError(result.error ?? "选择失败");
				}).catch((cause) => {
					setError(cause instanceof Error ? cause.message : String(cause));
				});
			}, [sessionId]);
			const currentLabel = current === null ? null : current.kind === "team" ? teams.find((team) => team.id === current.id)?.displayName ?? current.id : experts.find((expert) => expert.id === current.id)?.displayName ?? current.id;
			const chevronClass = ExpertSelect_module_css_default.chevron + (open ? " " + ExpertSelect_module_css_default.chevronOpen : "");
			const menuStyle = anchor === null ? void 0 : {
				position: "fixed",
				right: Math.max(8, window.innerWidth - (anchor.left + anchor.width)),
				bottom: Math.max(8, window.innerHeight - anchor.top + 8),
				zIndex: 1200,
				maxHeight: "min(420px, calc(100vh - 16px))",
				maxWidth: "min(420px, calc(100vw - 16px))"
			};
			return (0, react_jsx_runtime.jsxs)("div", {
				className: ExpertSelect_module_css_default.root,
				children: [(0, react_jsx_runtime.jsxs)("button", {
					ref: triggerRef,
					type: "button",
					className: ExpertSelect_module_css_default.trigger,
					onClick: () => setOpen((o) => !o),
					"aria-haspopup": "listbox",
					"aria-expanded": open,
					title: error ?? currentLabel ?? "选择专家",
					children: [(0, react_jsx_runtime.jsx)("span", {
						className: ExpertSelect_module_css_default.triggerLabel,
						children: currentLabel ?? "专家"
					}), (0, react_jsx_runtime.jsx)("svg", {
						className: chevronClass,
						width: "14",
						height: "14",
						viewBox: "0 0 14 14",
						"aria-hidden": "true",
						children: (0, react_jsx_runtime.jsx)("path", {
							d: "M3 5l4 4 4-4",
							fill: "none",
							stroke: "currentColor",
							strokeWidth: "1.5",
							strokeLinecap: "round",
							strokeLinejoin: "round"
						})
					})]
				}), open && (0, react_dom.createPortal)((0, react_jsx_runtime.jsxs)("div", {
					ref: menuRef,
					className: ExpertSelect_module_css_default.menu,
					style: menuStyle,
					role: "listbox",
					children: [
						(0, react_jsx_runtime.jsxs)("div", {
							className: ExpertSelect_module_css_default.items,
							children: [(0, react_jsx_runtime.jsx)("button", {
								type: "button",
								role: "option",
								"aria-selected": current === null,
								className: ExpertSelect_module_css_default.option + (current === null ? " " + ExpertSelect_module_css_default.selected : ""),
								onClick: () => {
									choose(null);
								},
								children: (0, react_jsx_runtime.jsx)("span", {
									className: ExpertSelect_module_css_default.optionTitle,
									children: "无（不使用专家）"
								})
							}), groups.map((group) => (0, react_jsx_runtime.jsxs)("section", {
								role: "group",
								"aria-label": group.title,
								className: ExpertSelect_module_css_default.group,
								children: [(0, react_jsx_runtime.jsx)("div", {
									className: ExpertSelect_module_css_default.groupTitle,
									children: group.title
								}), group.items.map((item) => {
									const selected = current !== null && current.kind === item.kind && current.id === item.id;
									const description = [item.kind === "team" && item.memberCount !== void 0 ? `成员 ${item.memberCount} 人${item.leadName ? ` · 主理人 ${item.leadName}` : ""}` : "", item.description].filter((part) => part.length > 0).join(" · ");
									return (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										role: "option",
										"aria-selected": selected,
										className: ExpertSelect_module_css_default.option + (selected ? " " + ExpertSelect_module_css_default.selected : ""),
										onClick: () => {
											choose({
												kind: item.kind,
												id: item.id
											});
										},
										children: [(0, react_jsx_runtime.jsxs)("span", {
											className: ExpertSelect_module_css_default.optionCopy,
											children: [(0, react_jsx_runtime.jsxs)("span", {
												className: ExpertSelect_module_css_default.optionTitle,
												children: [item.displayName, item.kind === "team" ? (0, react_jsx_runtime.jsx)("span", {
													className: ExpertSelect_module_css_default.kindTag,
													children: "团队"
												}) : null]
											}), description ? (0, react_jsx_runtime.jsx)("span", {
												className: ExpertSelect_module_css_default.optionDesc,
												children: description
											}) : null]
										}), (0, react_jsx_runtime.jsx)("span", {
											className: ExpertSelect_module_css_default.check,
											"aria-hidden": "true",
											children: selected ? (0, react_jsx_runtime.jsx)("svg", {
												width: "16",
												height: "16",
												viewBox: "0 0 16 16",
												children: (0, react_jsx_runtime.jsx)("path", {
													d: "M3 8.5l3.2 3.2L13 5",
													fill: "none",
													stroke: "currentColor",
													strokeWidth: "1.8",
													strokeLinecap: "round",
													strokeLinejoin: "round"
												})
											}) : null
										})]
									}, `${item.kind}:${item.id}`);
								})]
							}, group.title))]
						}),
						status === "loading" && (0, react_jsx_runtime.jsx)("div", {
							className: ExpertSelect_module_css_default.status,
							children: "加载专家…"
						}),
						status === "error" && (0, react_jsx_runtime.jsxs)("div", {
							className: ExpertSelect_module_css_default.status,
							children: ["加载失败：", error]
						})
					]
				}), document.body)]
			});
		}
		// \0dsh-css:C:\Users\me9rez\orca\workspaces\dsh-workbuddy-experts\leatherjacket\src\client\MarketPage.module.css.mjs
		const css = ".io_xla_page{--wbe-page-bg:var(--dsw-alias-bg-base,#fff);--wbe-surface:var(--dsw-alias-bg-layer-3,#fff);--wbe-surface-muted:#f6f7f9;--wbe-border:var(--dsw-alias-border-l3,#d9dee5);--wbe-border-strong:var(--dsw-alias-border-l4,#c4cad3);--wbe-text:var(--dsw-alias-label-primary,#1f1f1f);--wbe-text-secondary:var(--dsw-alias-label-secondary,#5c6370);--wbe-text-tertiary:var(--dsw-alias-label-tertiary,#8a8f98);--wbe-hover:var(--dsw-alias-interactive-bg-hover,#f1f3f5);--wbe-accent:var(--dsw-alias-state-business-primary,#1466d6);--wbe-accent-soft:#e7f0ff;--wbe-success:var(--dsw-alias-state-success-primary,#1a7f37);--wbe-success-soft:#e8f5ec;--wbe-danger:var(--dsw-alias-state-error-primary,#c62828);--wbe-danger-soft:#fdecec;--wbe-warn:var(--dsw-alias-state-warn-primary,#8a5a00);--wbe-warn-soft:#fff6e0;box-sizing:border-box;background:var(--wbe-page-bg);height:100%;min-height:0;color:var(--wbe-text);flex-direction:column;padding:24px clamp(16px,3vw,36px) 0;font-size:13px;line-height:20px;display:flex}body[data-ds-dark-theme] .io_xla_page{--wbe-page-bg:#1e1f21;--wbe-surface:#2c2c2e;--wbe-surface-muted:#262729;--wbe-border:#3c3d41;--wbe-border-strong:#4a4b50;--wbe-text:#f5f7fa;--wbe-text-secondary:#c9cdd4;--wbe-text-tertiary:#9aa0aa;--wbe-hover:#353638;--wbe-accent:#8cc2ff;--wbe-accent-soft:#23395d;--wbe-success:#7ddb9a;--wbe-success-soft:#1f3a29;--wbe-danger:#ff8c8c;--wbe-danger-soft:#442424;--wbe-warn:#f0c36a;--wbe-warn-soft:#3d3219}.io_xla_header{border-bottom:1px solid var(--wbe-border);justify-content:space-between;align-items:flex-start;gap:16px;padding-bottom:16px;display:flex}.io_xla_title{margin:0;font-size:22px;font-weight:600;line-height:30px}.io_xla_subtitle{color:var(--wbe-text-secondary);margin:4px 0 0}.io_xla_headerButton,.io_xla_retryButton,.io_xla_primaryButton,.io_xla_dangerButton{border:1px solid var(--wbe-border-strong);background:var(--wbe-surface);color:var(--wbe-text);cursor:pointer;border-radius:8px;flex:none;padding:6px 14px;font-size:13px;font-weight:500;line-height:20px}.io_xla_headerButton:hover:not(:disabled),.io_xla_retryButton:hover:not(:disabled),.io_xla_dangerButton:hover:not(:disabled),.io_xla_primaryButton:hover:not(:disabled){background:var(--wbe-hover)}.io_xla_headerButton:disabled,.io_xla_retryButton:disabled,.io_xla_primaryButton:disabled,.io_xla_dangerButton:disabled{opacity:.55;cursor:default}.io_xla_primaryButton{border-color:var(--wbe-accent);background:var(--wbe-accent);color:#fff}.io_xla_primaryButton:hover:not(:disabled){background:var(--wbe-accent);filter:brightness(1.06)}.io_xla_dangerButton{border-color:var(--wbe-danger);color:var(--wbe-danger)}.io_xla_dangerButton:hover:not(:disabled){background:var(--wbe-danger-soft)}.io_xla_notice{border:1px solid #0000;border-radius:8px;margin-top:12px;padding:8px 12px;font-size:13px}.io_xla_noticeOk{background:var(--wbe-success-soft);border-color:var(--wbe-success);color:var(--wbe-success)}.io_xla_noticeError{background:var(--wbe-danger-soft);border-color:var(--wbe-danger);color:var(--wbe-danger)}.io_xla_noticeWarn{background:var(--wbe-warn-soft);border-color:var(--wbe-warn);color:var(--wbe-warn)}.io_xla_body{flex:1;grid-template-columns:200px minmax(240px,1fr) minmax(320px,1.15fr);gap:16px;min-height:0;padding:16px 0 20px;display:grid}.io_xla_filters{flex-direction:column;gap:10px;min-height:0;display:flex}.io_xla_searchLabel,.io_xla_filterTitle{color:var(--wbe-text-secondary);font-size:12px;font-weight:600}.io_xla_filterGroup{flex-direction:column;gap:6px;display:flex}.io_xla_search,.io_xla_select{box-sizing:border-box;border:1px solid var(--wbe-border-strong);background:var(--wbe-surface);width:100%;height:32px;color:var(--wbe-text);border-radius:8px;padding:0 10px;font-size:13px}.io_xla_search:focus-visible,.io_xla_select:focus-visible{outline:2px solid var(--wbe-accent);outline-offset:1px}.io_xla_kindList{flex-wrap:wrap;gap:6px;display:flex}.io_xla_kindButton{border:1px solid var(--wbe-border);background:var(--wbe-surface);color:var(--wbe-text-secondary);cursor:pointer;border-radius:999px;padding:4px 10px;font-size:12px;line-height:18px}.io_xla_kindButton:hover{background:var(--wbe-hover)}.io_xla_kindButtonActive{border-color:var(--wbe-accent);background:var(--wbe-accent-soft);color:var(--wbe-accent);font-weight:600}.io_xla_count{color:var(--wbe-text-tertiary);margin-top:2px;font-size:12px}.io_xla_listPane,.io_xla_detailPane{border:1px solid var(--wbe-border);background:var(--wbe-surface);border-radius:12px;flex-direction:column;min-height:0;display:flex;overflow:hidden}.io_xla_list{overscroll-behavior:contain;flex:1;min-height:0;padding:6px;overflow-y:auto}.io_xla_row{box-sizing:border-box;width:100%;color:inherit;text-align:left;cursor:pointer;background:0 0;border:1px solid #0000;border-radius:10px;align-items:flex-start;gap:10px;padding:10px;display:flex}.io_xla_row+.io_xla_row{margin-top:2px}.io_xla_row:hover{background:var(--wbe-hover)}.io_xla_rowSelected,.io_xla_rowSelected:hover{border-color:var(--wbe-accent);background:var(--wbe-accent-soft)}.io_xla_rowCopy{flex-direction:column;gap:2px;min-width:0;display:flex}.io_xla_rowTitle{flex-wrap:wrap;align-items:center;gap:6px;display:flex}.io_xla_rowName{font-size:14px;font-weight:600}.io_xla_rowProfession{color:var(--wbe-text-secondary);font-size:12px}.io_xla_rowDesc{color:var(--wbe-text-tertiary);-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:12px;display:-webkit-box;overflow:hidden}.io_xla_rowMeta{color:var(--wbe-text-tertiary);font-size:12px}.io_xla_avatar{background:var(--wbe-hover);width:32px;height:32px;color:var(--wbe-text-secondary);border-radius:8px;flex:none;justify-content:center;align-items:center;font-weight:600;display:inline-flex;overflow:hidden}.io_xla_avatar img{object-fit:cover;width:100%;height:100%;display:block}.io_xla_avatarLarge{border-radius:12px;width:56px;height:56px;font-size:22px}.io_xla_avatarFallback{font-size:14px}.io_xla_badge{background:var(--wbe-hover);color:var(--wbe-text-secondary);border-radius:4px;align-items:center;padding:1px 6px;font-size:11px;font-weight:500;line-height:16px;display:inline-flex}.io_xla_badgeTeam{background:var(--wbe-accent-soft);color:var(--wbe-accent)}.io_xla_badgeInstalled{background:var(--wbe-success-soft);color:var(--wbe-success)}.io_xla_badgeLead{background:var(--wbe-accent-soft);color:var(--wbe-accent);margin-left:6px}.io_xla_detail{overscroll-behavior:contain;flex-direction:column;flex:1;gap:14px;min-height:0;padding:18px;display:flex;overflow-y:auto}.io_xla_detailHead{align-items:flex-start;gap:14px;display:flex}.io_xla_detailHeadCopy{flex-direction:column;gap:3px;min-width:0;display:flex}.io_xla_detailTitleRow{flex-wrap:wrap;align-items:center;gap:8px;display:flex}.io_xla_detailName{margin:0;font-size:18px;font-weight:600;line-height:26px}.io_xla_detailProfession{color:var(--wbe-text-secondary)}.io_xla_detailMeta{color:var(--wbe-text-tertiary);flex-wrap:wrap;gap:4px 12px;font-size:12px;display:flex}.io_xla_tags{flex-wrap:wrap;gap:6px;display:flex}.io_xla_tag{background:var(--wbe-surface-muted);border:1px solid var(--wbe-border);color:var(--wbe-text-secondary);border-radius:999px;padding:2px 8px;font-size:12px;line-height:18px}.io_xla_section{flex-direction:column;gap:6px;display:flex}.io_xla_sectionTitle{color:var(--wbe-text-secondary);margin:0;font-size:13px;font-weight:600}.io_xla_description{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.io_xla_members{flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;display:flex}.io_xla_member{border:1px solid var(--wbe-border);background:var(--wbe-surface-muted);border-radius:10px;align-items:center;gap:10px;padding:8px 10px;display:flex}.io_xla_memberCopy{flex-direction:column;min-width:0;display:flex}.io_xla_memberName{flex-wrap:wrap;align-items:center;font-weight:500;display:flex}.io_xla_memberProfession{color:var(--wbe-text-tertiary);font-size:12px}.io_xla_actionBar{border-top:1px solid var(--wbe-border);justify-content:space-between;align-items:center;gap:12px;padding-top:12px;display:flex}.io_xla_installedHint{color:var(--wbe-success);font-size:12px}.io_xla_installWarnings{background:var(--wbe-warn-soft);color:var(--wbe-warn);border-radius:8px;padding:8px 10px;font-size:12px}.io_xla_state{color:var(--wbe-text-secondary);text-align:center;flex-direction:column;flex:1;justify-content:center;align-items:center;gap:10px;padding:24px;display:flex}@media (width<=900px){.io_xla_body{grid-template-columns:1fr;overflow-y:auto}.io_xla_filters{flex-flow:wrap;align-items:flex-end}.io_xla_searchLabel{display:none}.io_xla_filters>*{min-width:140px}.io_xla_listPane,.io_xla_detailPane{max-height:50vh}}";
		const tagId = "@me9rez/dsh-workbuddy-experts/MarketPage.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@me9rez/dsh-workbuddy-experts";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var MarketPage_module_css_default = {
			"actionBar": "io_xla_actionBar",
			"avatar": "io_xla_avatar",
			"avatarFallback": "io_xla_avatarFallback",
			"avatarLarge": "io_xla_avatarLarge",
			"badge": "io_xla_badge",
			"badgeInstalled": "io_xla_badgeInstalled",
			"badgeLead": "io_xla_badgeLead",
			"badgeTeam": "io_xla_badgeTeam",
			"body": "io_xla_body",
			"count": "io_xla_count",
			"dangerButton": "io_xla_dangerButton",
			"description": "io_xla_description",
			"detail": "io_xla_detail",
			"detailHead": "io_xla_detailHead",
			"detailHeadCopy": "io_xla_detailHeadCopy",
			"detailMeta": "io_xla_detailMeta",
			"detailName": "io_xla_detailName",
			"detailPane": "io_xla_detailPane",
			"detailProfession": "io_xla_detailProfession",
			"detailTitleRow": "io_xla_detailTitleRow",
			"filterGroup": "io_xla_filterGroup",
			"filterTitle": "io_xla_filterTitle",
			"filters": "io_xla_filters",
			"header": "io_xla_header",
			"headerButton": "io_xla_headerButton",
			"installWarnings": "io_xla_installWarnings",
			"installedHint": "io_xla_installedHint",
			"kindButton": "io_xla_kindButton",
			"kindButtonActive": "io_xla_kindButtonActive",
			"kindList": "io_xla_kindList",
			"list": "io_xla_list",
			"listPane": "io_xla_listPane",
			"member": "io_xla_member",
			"memberCopy": "io_xla_memberCopy",
			"memberName": "io_xla_memberName",
			"memberProfession": "io_xla_memberProfession",
			"members": "io_xla_members",
			"notice": "io_xla_notice",
			"noticeError": "io_xla_noticeError",
			"noticeOk": "io_xla_noticeOk",
			"noticeWarn": "io_xla_noticeWarn",
			"page": "io_xla_page",
			"primaryButton": "io_xla_primaryButton",
			"retryButton": "io_xla_retryButton",
			"row": "io_xla_row",
			"rowCopy": "io_xla_rowCopy",
			"rowDesc": "io_xla_rowDesc",
			"rowMeta": "io_xla_rowMeta",
			"rowName": "io_xla_rowName",
			"rowProfession": "io_xla_rowProfession",
			"rowSelected": "io_xla_rowSelected",
			"rowTitle": "io_xla_rowTitle",
			"search": "io_xla_search",
			"searchLabel": "io_xla_searchLabel",
			"section": "io_xla_section",
			"sectionTitle": "io_xla_sectionTitle",
			"select": "io_xla_select",
			"state": "io_xla_state",
			"subtitle": "io_xla_subtitle",
			"tag": "io_xla_tag",
			"tags": "io_xla_tags",
			"title": "io_xla_title"
		};
		// lib/client/MarketPage.js
		/**
		* Local expert library panel: read-only view of the WorkBuddy experts and
		* teams already downloaded under the local `root` (projected by the host from
		* the catalog scan via `/plugins/dsh-workbuddy-experts/market/*`). No network,
		* no install/uninstall/refresh.
		*/
		const KIND_FILTERS = [
			{
				id: "all",
				label: "全部"
			},
			{
				id: "agent",
				label: "专家"
			},
			{
				id: "team",
				label: "专家团"
			}
		];
		function errorText(cause) {
			return cause instanceof Error ? cause.message : String(cause);
		}
		/** Sidebar launcher glyph (rendered at the size the sidebar asks for). */
		function MarketPanelIcon({ size, active }) {
			return (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 24 24",
				fill: "none",
				"aria-hidden": "true",
				style: { opacity: active ? 1 : .82 },
				children: [
					(0, react_jsx_runtime.jsx)("path", {
						d: "M4 9.5 5.6 5h12.8L20 9.5",
						stroke: "currentColor",
						strokeWidth: "1.6",
						strokeLinejoin: "round"
					}),
					(0, react_jsx_runtime.jsx)("path", {
						d: "M4.5 9.5h15V19a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V9.5Z",
						stroke: "currentColor",
						strokeWidth: "1.6",
						strokeLinejoin: "round"
					}),
					(0, react_jsx_runtime.jsx)("path", {
						d: "M9 13.5h6",
						stroke: "currentColor",
						strokeWidth: "1.6",
						strokeLinecap: "round"
					})
				]
			});
		}
		function Avatar({ src, name, large }) {
			const [failed, setFailed] = (0, react.useState)(false);
			return (0, react_jsx_runtime.jsx)("span", {
				className: MarketPage_module_css_default.avatar + (large ? " " + MarketPage_module_css_default.avatarLarge : ""),
				"aria-hidden": "true",
				children: src !== void 0 && src.length > 0 && !failed ? (0, react_jsx_runtime.jsx)("img", {
					src,
					alt: "",
					loading: "lazy",
					onError: () => setFailed(true)
				}) : (0, react_jsx_runtime.jsx)("span", {
					className: MarketPage_module_css_default.avatarFallback,
					children: name.slice(0, 1)
				})
			});
		}
		function KindBadge({ kind }) {
			return (0, react_jsx_runtime.jsx)("span", {
				className: kind === "team" ? MarketPage_module_css_default.badge + " " + MarketPage_module_css_default.badgeTeam : MarketPage_module_css_default.badge,
				children: kind === "team" ? "专家团" : "专家"
			});
		}
		function MarketPage() {
			const [entries, setEntries] = (0, react.useState)([]);
			const [status, setStatus] = (0, react.useState)("loading");
			const [error, setError] = (0, react.useState)(null);
			const [query, setQuery] = (0, react.useState)("");
			const [kindFilter, setKindFilter] = (0, react.useState)("all");
			const [selectedId, setSelectedId] = (0, react.useState)(null);
			const [detail, setDetail] = (0, react.useState)(null);
			const [detailStatus, setDetailStatus] = (0, react.useState)("idle");
			const [detailError, setDetailError] = (0, react.useState)(null);
			const [detailToken, setDetailToken] = (0, react.useState)(0);
			const loadCatalog = (0, react.useCallback)(async () => {
				setStatus("loading");
				setError(null);
				try {
					const list = (await fetchMarketCatalog()).entries ?? [];
					setEntries(list);
					setStatus("ready");
					setSelectedId((previous) => previous !== null && list.some((entry) => entry.id === previous) ? previous : list[0]?.id ?? null);
					return list;
				} catch (cause) {
					setStatus("error");
					setError(errorText(cause));
					return [];
				}
			}, []);
			(0, react.useEffect)(() => {
				loadCatalog();
			}, [loadCatalog]);
			(0, react.useEffect)(() => {
				if (selectedId === null) {
					setDetail(null);
					setDetailStatus("idle");
					return;
				}
				let cancelled = false;
				setDetailStatus("loading");
				setDetailError(null);
				fetchMarketDetail(selectedId).then((result) => {
					if (cancelled) return;
					setDetail(result);
					setDetailStatus("ready");
				}).catch((cause) => {
					if (cancelled) return;
					setDetailStatus("error");
					setDetailError(errorText(cause));
				});
				return () => {
					cancelled = true;
				};
			}, [selectedId, detailToken]);
			const filtered = (0, react.useMemo)(() => {
				const q = query.trim().toLowerCase();
				return entries.filter((entry) => {
					if (kindFilter === "agent" && entry.kind !== "agent") return false;
					if (kindFilter === "team" && entry.kind !== "team") return false;
					if (q.length > 0) {
						if (![
							entry.id,
							entry.name,
							entry.profession,
							entry.description,
							entry.categoryName,
							...entry.tags ?? []
						].join("\n").toLowerCase().includes(q)) return false;
					}
					return true;
				});
			}, [
				entries,
				query,
				kindFilter
			]);
			const entry = detail?.entry ?? null;
			return (0, react_jsx_runtime.jsxs)("div", {
				className: MarketPage_module_css_default.page,
				children: [(0, react_jsx_runtime.jsx)("header", {
					className: MarketPage_module_css_default.header,
					children: (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("h1", {
						className: MarketPage_module_css_default.title,
						children: "本地专家"
					}), (0, react_jsx_runtime.jsx)("p", {
						className: MarketPage_module_css_default.subtitle,
						children: "展示本机 WorkBuddy 已下载的专家与专家团；在 WorkBuddy 中下载/安装后，即可在输入框「专家」选择器中使用。"
					})] })
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: MarketPage_module_css_default.body,
					children: [
						(0, react_jsx_runtime.jsxs)("aside", {
							className: MarketPage_module_css_default.filters,
							"aria-label": "筛选",
							children: [
								(0, react_jsx_runtime.jsx)("label", {
									className: MarketPage_module_css_default.searchLabel,
									htmlFor: "wbe-market-search",
									children: "搜索"
								}),
								(0, react_jsx_runtime.jsx)("input", {
									id: "wbe-market-search",
									className: MarketPage_module_css_default.search,
									type: "search",
									placeholder: "搜索专家、职业、标签…",
									value: query,
									onChange: (event) => {
										setQuery(event.target.value);
									}
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: MarketPage_module_css_default.filterGroup,
									role: "group",
									"aria-label": "类型",
									children: [(0, react_jsx_runtime.jsx)("div", {
										className: MarketPage_module_css_default.filterTitle,
										children: "类型"
									}), (0, react_jsx_runtime.jsx)("div", {
										className: MarketPage_module_css_default.kindList,
										children: KIND_FILTERS.map((item) => (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											"aria-pressed": kindFilter === item.id,
											className: kindFilter === item.id ? MarketPage_module_css_default.kindButton + " " + MarketPage_module_css_default.kindButtonActive : MarketPage_module_css_default.kindButton,
											onClick: () => {
												setKindFilter(item.id);
											},
											children: item.label
										}, item.id))
									})]
								}),
								(0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.count,
									children: status === "ready" ? `共 ${filtered.length} / ${entries.length} 个` : ""
								})
							]
						}),
						(0, react_jsx_runtime.jsxs)("section", {
							className: MarketPage_module_css_default.listPane,
							"aria-label": "专家列表",
							children: [
								status === "loading" && (0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.state,
									children: "加载本地专家…"
								}),
								status === "error" && (0, react_jsx_runtime.jsxs)("div", {
									className: MarketPage_module_css_default.state,
									children: [(0, react_jsx_runtime.jsxs)("div", { children: ["加载失败：", error ?? "未知错误"] }), (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: MarketPage_module_css_default.retryButton,
										onClick: () => {
											loadCatalog();
										},
										children: "重试"
									})]
								}),
								status === "ready" && entries.length === 0 && (0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.state,
									children: "未发现本地 WorkBuddy 专家，请先在 WorkBuddy 中下载/安装专家"
								}),
								status === "ready" && entries.length > 0 && filtered.length === 0 && (0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.state,
									children: "没有符合条件的专家或专家团"
								}),
								status === "ready" && filtered.length > 0 && (0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.list,
									role: "listbox",
									"aria-label": "本地专家列表",
									children: filtered.map((item) => {
										const selected = item.id === selectedId;
										const meta = [];
										if (item.kind === "team") meta.push(`成员 ${item.memberCount} 人`);
										meta.push(`技能 ${item.skillCount} 个`);
										return (0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											role: "option",
											"aria-selected": selected,
											className: selected ? MarketPage_module_css_default.row + " " + MarketPage_module_css_default.rowSelected : MarketPage_module_css_default.row,
											onClick: () => {
												setSelectedId(item.id);
											},
											children: [(0, react_jsx_runtime.jsx)(Avatar, {
												src: item.avatar,
												name: item.name
											}), (0, react_jsx_runtime.jsxs)("span", {
												className: MarketPage_module_css_default.rowCopy,
												children: [
													(0, react_jsx_runtime.jsxs)("span", {
														className: MarketPage_module_css_default.rowTitle,
														children: [(0, react_jsx_runtime.jsx)("span", {
															className: MarketPage_module_css_default.rowName,
															children: item.name
														}), (0, react_jsx_runtime.jsx)(KindBadge, { kind: item.kind })]
													}),
													item.profession.length > 0 && (0, react_jsx_runtime.jsx)("span", {
														className: MarketPage_module_css_default.rowProfession,
														children: item.profession
													}),
													item.description.length > 0 && (0, react_jsx_runtime.jsx)("span", {
														className: MarketPage_module_css_default.rowDesc,
														children: item.description
													}),
													(0, react_jsx_runtime.jsx)("span", {
														className: MarketPage_module_css_default.rowMeta,
														children: meta.join(" · ")
													})
												]
											})]
										}, item.id);
									})
								})
							]
						}),
						(0, react_jsx_runtime.jsxs)("section", {
							className: MarketPage_module_css_default.detailPane,
							"aria-label": "专家详情",
							children: [
								selectedId === null && (0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.state,
									children: "从左侧选择一个专家或专家团查看详情"
								}),
								selectedId !== null && detailStatus === "loading" && (0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.state,
									children: "加载详情…"
								}),
								selectedId !== null && detailStatus === "error" && (0, react_jsx_runtime.jsxs)("div", {
									className: MarketPage_module_css_default.state,
									children: [(0, react_jsx_runtime.jsxs)("div", { children: ["加载详情失败：", detailError ?? "未知错误"] }), (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: MarketPage_module_css_default.retryButton,
										onClick: () => {
											setDetailToken((token) => token + 1);
										},
										children: "重试"
									})]
								}),
								selectedId !== null && detailStatus === "ready" && entry !== null && (0, react_jsx_runtime.jsxs)("div", {
									className: MarketPage_module_css_default.detail,
									children: [
										(0, react_jsx_runtime.jsxs)("div", {
											className: MarketPage_module_css_default.detailHead,
											children: [(0, react_jsx_runtime.jsx)(Avatar, {
												src: entry.avatar,
												name: entry.name,
												large: true
											}), (0, react_jsx_runtime.jsxs)("div", {
												className: MarketPage_module_css_default.detailHeadCopy,
												children: [
													(0, react_jsx_runtime.jsxs)("div", {
														className: MarketPage_module_css_default.detailTitleRow,
														children: [(0, react_jsx_runtime.jsx)("h2", {
															className: MarketPage_module_css_default.detailName,
															children: entry.name
														}), (0, react_jsx_runtime.jsx)(KindBadge, { kind: entry.kind })]
													}),
													entry.profession.length > 0 && (0, react_jsx_runtime.jsx)("div", {
														className: MarketPage_module_css_default.detailProfession,
														children: entry.profession
													}),
													(0, react_jsx_runtime.jsxs)("div", {
														className: MarketPage_module_css_default.detailMeta,
														children: [
															entry.categoryName.length > 0 && (0, react_jsx_runtime.jsx)("span", { children: entry.categoryName }),
															entry.kind === "team" && (0, react_jsx_runtime.jsxs)("span", { children: [
																"成员 ",
																entry.memberCount,
																" 人",
																entry.leadName ? ` · 主理人 ${entry.leadName}` : ""
															] }),
															(0, react_jsx_runtime.jsxs)("span", { children: [
																"技能 ",
																entry.skillCount,
																" 个"
															] })
														]
													})
												]
											})]
										}),
										entry.tags.length > 0 && (0, react_jsx_runtime.jsx)("div", {
											className: MarketPage_module_css_default.tags,
											children: entry.tags.map((tag) => (0, react_jsx_runtime.jsx)("span", {
												className: MarketPage_module_css_default.tag,
												children: tag
											}, tag))
										}),
										(0, react_jsx_runtime.jsxs)("div", {
											className: MarketPage_module_css_default.section,
											children: [(0, react_jsx_runtime.jsx)("h3", {
												className: MarketPage_module_css_default.sectionTitle,
												children: "简介"
											}), (0, react_jsx_runtime.jsx)("p", {
												className: MarketPage_module_css_default.description,
												children: entry.description || "暂无简介"
											})]
										}),
										entry.kind === "team" && entry.members.length > 0 && (0, react_jsx_runtime.jsxs)("div", {
											className: MarketPage_module_css_default.section,
											children: [(0, react_jsx_runtime.jsxs)("h3", {
												className: MarketPage_module_css_default.sectionTitle,
												children: [
													"团队成员（",
													entry.members.length,
													" 人）"
												]
											}), (0, react_jsx_runtime.jsx)("ul", {
												className: MarketPage_module_css_default.members,
												children: entry.members.map((member) => (0, react_jsx_runtime.jsxs)("li", {
													className: MarketPage_module_css_default.member,
													children: [(0, react_jsx_runtime.jsx)(Avatar, {
														src: member.avatar,
														name: member.name
													}), (0, react_jsx_runtime.jsxs)("span", {
														className: MarketPage_module_css_default.memberCopy,
														children: [(0, react_jsx_runtime.jsxs)("span", {
															className: MarketPage_module_css_default.memberName,
															children: [member.name, member.role === "lead" && (0, react_jsx_runtime.jsx)("span", {
																className: MarketPage_module_css_default.badge + " " + MarketPage_module_css_default.badgeLead,
																children: "主理人"
															})]
														}), member.profession.length > 0 && (0, react_jsx_runtime.jsx)("span", {
															className: MarketPage_module_css_default.memberProfession,
															children: member.profession
														})]
													})]
												}, member.id))
											})]
										}),
										(0, react_jsx_runtime.jsxs)("div", {
											className: MarketPage_module_css_default.section,
											children: [(0, react_jsx_runtime.jsxs)("h3", {
												className: MarketPage_module_css_default.sectionTitle,
												children: [
													"技能（",
													entry.skills.length,
													" 个）"
												]
											}), entry.skills.length === 0 ? (0, react_jsx_runtime.jsx)("p", {
												className: MarketPage_module_css_default.description,
												children: "该条目未附带技能"
											}) : (0, react_jsx_runtime.jsx)("ul", {
												className: MarketPage_module_css_default.members,
												children: entry.skills.map((skill) => (0, react_jsx_runtime.jsx)("li", {
													className: MarketPage_module_css_default.member,
													children: (0, react_jsx_runtime.jsxs)("span", {
														className: MarketPage_module_css_default.memberCopy,
														children: [(0, react_jsx_runtime.jsx)("span", {
															className: MarketPage_module_css_default.memberName,
															children: skill.name
														}), skill.description.length > 0 && (0, react_jsx_runtime.jsx)("span", {
															className: MarketPage_module_css_default.memberProfession,
															children: skill.description
														})]
													})
												}, skill.name))
											})]
										}),
										(0, react_jsx_runtime.jsx)("div", {
											className: MarketPage_module_css_default.section,
											children: (0, react_jsx_runtime.jsx)("p", {
												className: MarketPage_module_css_default.description,
												children: "可在输入框「专家」选择器中选择使用；如需更新或移除，请在 WorkBuddy 中操作。"
											})
										})
									]
								})
							]
						})
					]
				})]
			});
		}
		// lib/client/index.js
		/**
		* Browser plugin for dsh-workbuddy-experts: injects the per-session expert
		* picker into the composer area and the read-only "本地专家" sidebar entry +
		* page (local WorkBuddy experts only). Every session renders its own control
		* that reads/writes the host's HTTP channel, so choosing an expert there tells
		* the host to (re)inject that expert's persona into the session.
		*/
		/** Required client service: the UI slot registry. */
		const inject = ["slots"];
		/**
		* Composer slot for the expert picker. `conversation.input.right` is a dock on
		* the right side INSIDE the composer card (alongside the `conversation.input.model`
		* seat); `conversation.input.dock` was the full-width strip above the composer.
		* Change this constant if a profile exposes a different in-input slot.
		*/
		const EXPERT_SLOT = "conversation.input.right";
		/** Shared main-panel key and sidebar launcher id for the local expert library page. */
		const MARKET_PANEL_ID = "workbuddy-expert-market";
		function apply(ctx) {
			ctx.slots.inject(EXPERT_SLOT, () => ctx.slots.register({
				name: EXPERT_SLOT,
				id: "workbuddy-experts",
				order: 10,
				inject: (sessionId) => ({ sessionId })
			}, ExpertSelect));
			ctx.slots.inject("main", () => ctx.slots.register({
				name: "main",
				key: MARKET_PANEL_ID
			}, MarketPage));
			ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
				name: "sidebar.panellist",
				id: MARKET_PANEL_ID,
				order: 20,
				label: "本地专家"
			}, MarketPanelIcon));
		}
		exports.EXPERT_SLOT = EXPERT_SLOT;
		exports.MARKET_PANEL_ID = MARKET_PANEL_ID;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map