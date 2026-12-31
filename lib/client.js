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
		/** Fetch one local skill's SKILL.md content and attachment list for preview. */
		function fetchMarketSkill(plugin, skill) {
			const query = `plugin=${encodeURIComponent(plugin)}&skill=${encodeURIComponent(skill)}`;
			return fetch(`${BASE}/market/skill?${query}`).then((r) => parse(r));
		}
		/** Fetch one text attachment inside a skill for preview. */
		function fetchMarketSkillFile(plugin, skill, path) {
			const query = `plugin=${encodeURIComponent(plugin)}&skill=${encodeURIComponent(skill)}&path=${encodeURIComponent(path)}`;
			return fetch(`${BASE}/market/skill-file?${query}`).then((r) => parse(r));
		}
		/** Fetch one team member's persona markdown (omit member for a single expert's primary persona). */
		function fetchMarketMember(plugin, member) {
			const query = `plugin=${encodeURIComponent(plugin)}${member ? `&member=${encodeURIComponent(member)}` : ""}`;
			return fetch(`${BASE}/market/member?${query}`).then((r) => parse(r));
		}
		// \0dsh-css:C:\Users\me9rez\orca\workspaces\dsh-workbuddy-experts\snapper\src\client\ExpertSelect.module.css.mjs
		const css$1 = ".sDzOqW_root{flex:none;min-width:0;display:inline-flex}.sDzOqW_trigger{max-width:min(220px,35cqw);height:28px;color:var(--dsw-alias-label-secondary,#5c6370);cursor:pointer;background:0 0;border:none;border-radius:24px;align-items:center;gap:6px;padding:0 6px 0 10px;font-size:13px;font-weight:500;line-height:20px;display:inline-flex}.sDzOqW_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,#f1f3f5)}.sDzOqW_trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-border-l3,#00000040)}.sDzOqW_triggerLabel{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}.sDzOqW_chevron{color:var(--dsw-alias-label-caption,#8a8f98);flex:none;transition:transform .12s}.sDzOqW_chevronOpen{transform:rotate(180deg)}.sDzOqW_menu{--wbe-menu-bg:#fff;--wbe-menu-border:#d9dee5;--wbe-menu-divider:#e8ebef;--wbe-menu-text:#1f1f1f;--wbe-menu-text-secondary:#5c6370;--wbe-menu-text-tertiary:#8a8f98;--wbe-menu-hover-bg:#f1f3f5;--wbe-menu-selected-bg:#e7f0ff;--wbe-menu-selected-hover-bg:#dce8ff;--wbe-menu-selected-text:#1466d6;--wbe-menu-tag-bg:#eef1f5;border:1px solid var(--wbe-menu-border);background-color:var(--wbe-menu-bg);width:max-content;min-width:300px;max-height:min(420px,100vh - 16px);color:var(--wbe-menu-text);isolation:isolate;border-radius:14px;flex-direction:column;padding:6px;display:flex;overflow:hidden;box-shadow:0 12px 32px #0f172a38,0 2px 8px #0f172a1a}body[data-ds-dark-theme] .sDzOqW_menu{--wbe-menu-bg:#2c2c2e;--wbe-menu-border:#4a4b50;--wbe-menu-divider:#3c3d41;--wbe-menu-text:#f5f7fa;--wbe-menu-text-secondary:#c9cdd4;--wbe-menu-text-tertiary:#9aa0aa;--wbe-menu-hover-bg:#353638;--wbe-menu-selected-bg:#23395d;--wbe-menu-selected-hover-bg:#2b456e;--wbe-menu-selected-text:#8cc2ff;--wbe-menu-tag-bg:#3a3b40}.sDzOqW_items{overscroll-behavior:contain;flex:auto;min-height:0;padding:2px;overflow-y:auto}.sDzOqW_group+.sDzOqW_group{border-top:1px solid var(--wbe-menu-divider);margin-top:6px;padding-top:4px}.sDzOqW_groupTitle{color:var(--wbe-menu-text-secondary);padding:6px 10px 4px;font-size:12px;font-weight:600;line-height:16px}.sDzOqW_option{background-color:var(--wbe-menu-bg);width:100%;min-height:32px;color:var(--wbe-menu-text);text-align:left;cursor:pointer;border:none;border-radius:8px;align-items:flex-start;gap:8px;padding:8px 10px;display:flex}.sDzOqW_option:hover{background-color:var(--wbe-menu-hover-bg)}.sDzOqW_option.sDzOqW_selected{background-color:var(--wbe-menu-selected-bg)}.sDzOqW_option.sDzOqW_selected:hover{background-color:var(--wbe-menu-selected-hover-bg)}.sDzOqW_optionCopy{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}.sDzOqW_option.sDzOqW_selected .sDzOqW_optionTitle{color:var(--wbe-menu-selected-text)}.sDzOqW_optionTitle{overflow-wrap:anywhere;font-size:13px;font-weight:600;line-height:18px}.sDzOqW_kindTag{background-color:var(--wbe-menu-tag-bg);color:var(--wbe-menu-text-secondary);vertical-align:1px;border-radius:4px;margin-left:6px;padding:0 5px;font-size:11px;font-weight:500;line-height:16px;display:inline-block}.sDzOqW_optionDesc{color:var(--wbe-menu-text-secondary);white-space:normal;overflow-wrap:anywhere;word-break:break-word;font-size:12px;line-height:17px}.sDzOqW_check{width:16px;height:16px;color:var(--wbe-menu-selected-text);flex:none;justify-content:center;align-items:center;margin-top:2px;display:inline-flex}.sDzOqW_empty,.sDzOqW_status{border-top:1px solid var(--wbe-menu-divider);background-color:var(--wbe-menu-bg);color:var(--wbe-menu-text-secondary);flex:none;padding:12px 10px;font-size:12px;line-height:18px}";
		const tagId$1 = "@me9rez/dsh-workbuddy-experts/ExpertSelect.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$1) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@me9rez/dsh-workbuddy-experts";
			tag.dataset.pluginCss = tagId$1;
			tag.textContent = css$1;
			document.head.appendChild(tag);
		}
		var ExpertSelect_module_css_default = {
			"check": "sDzOqW_check",
			"chevron": "sDzOqW_chevron",
			"chevronOpen": "sDzOqW_chevronOpen",
			"empty": "sDzOqW_empty",
			"group": "sDzOqW_group",
			"groupTitle": "sDzOqW_groupTitle",
			"items": "sDzOqW_items",
			"kindTag": "sDzOqW_kindTag",
			"menu": "sDzOqW_menu",
			"option": "sDzOqW_option",
			"optionCopy": "sDzOqW_optionCopy",
			"optionDesc": "sDzOqW_optionDesc",
			"optionTitle": "sDzOqW_optionTitle",
			"root": "sDzOqW_root",
			"selected": "sDzOqW_selected",
			"status": "sDzOqW_status",
			"trigger": "sDzOqW_trigger",
			"triggerLabel": "sDzOqW_triggerLabel"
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
		// \0dsh-css:C:\Users\me9rez\orca\workspaces\dsh-workbuddy-experts\snapper\src\client\MarketPage.module.css.mjs
		const css = ".ulSiSa_page,.ulSiSa_modalOverlay{--wbe-page-bg:var(--dsw-alias-bg-base,#fff);--wbe-surface:var(--dsw-alias-bg-layer-3,#fff);--wbe-surface-muted:#f6f7f9;--wbe-border:var(--dsw-alias-border-l3,#d9dee5);--wbe-border-strong:var(--dsw-alias-border-l4,#c4cad3);--wbe-text:var(--dsw-alias-label-primary,#1f1f1f);--wbe-text-secondary:var(--dsw-alias-label-secondary,#5c6370);--wbe-text-tertiary:var(--dsw-alias-label-tertiary,#8a8f98);--wbe-hover:var(--dsw-alias-interactive-bg-hover,#f1f3f5);--wbe-accent:var(--dsw-alias-state-business-primary,#1466d6);--wbe-accent-soft:#e7f0ff;--wbe-success:var(--dsw-alias-state-success-primary,#1a7f37);--wbe-success-soft:#e8f5ec;--wbe-danger:var(--dsw-alias-state-error-primary,#c62828);--wbe-danger-soft:#fdecec;--wbe-warn:var(--dsw-alias-state-warn-primary,#8a5a00);--wbe-warn-soft:#fff6e0}body[data-ds-dark-theme] .ulSiSa_page,body[data-ds-dark-theme] .ulSiSa_modalOverlay{--wbe-page-bg:#1e1f21;--wbe-surface:#2c2c2e;--wbe-surface-muted:#262729;--wbe-border:#3c3d41;--wbe-border-strong:#4a4b50;--wbe-text:#f5f7fa;--wbe-text-secondary:#c9cdd4;--wbe-text-tertiary:#9aa0aa;--wbe-hover:#353638;--wbe-accent:#8cc2ff;--wbe-accent-soft:#23395d;--wbe-success:#7ddb9a;--wbe-success-soft:#1f3a29;--wbe-danger:#ff8c8c;--wbe-danger-soft:#442424;--wbe-warn:#f0c36a;--wbe-warn-soft:#3d3219}.ulSiSa_page{box-sizing:border-box;background:var(--wbe-page-bg);height:100%;min-height:0;color:var(--wbe-text);flex-direction:column;padding:22px clamp(16px,3vw,32px) 0;font-size:13px;line-height:20px;display:flex}.ulSiSa_header{border-bottom:1px solid var(--wbe-border);justify-content:space-between;align-items:flex-start;gap:16px;padding-bottom:16px;display:flex}.ulSiSa_title{margin:0;font-size:22px;font-weight:600;line-height:30px}.ulSiSa_subtitle{color:var(--wbe-text-secondary);margin:4px 0 0}.ulSiSa_headerButton,.ulSiSa_retryButton,.ulSiSa_primaryButton,.ulSiSa_dangerButton{border:1px solid var(--wbe-border-strong);background:var(--wbe-surface);color:var(--wbe-text);cursor:pointer;border-radius:8px;flex:none;padding:6px 14px;font-size:13px;font-weight:500;line-height:20px}.ulSiSa_headerButton:hover:not(:disabled),.ulSiSa_retryButton:hover:not(:disabled),.ulSiSa_dangerButton:hover:not(:disabled),.ulSiSa_primaryButton:hover:not(:disabled){background:var(--wbe-hover)}.ulSiSa_headerButton:disabled,.ulSiSa_retryButton:disabled,.ulSiSa_primaryButton:disabled,.ulSiSa_dangerButton:disabled{opacity:.55;cursor:default}.ulSiSa_primaryButton{border-color:var(--wbe-accent);background:var(--wbe-accent);color:#fff}.ulSiSa_primaryButton:hover:not(:disabled){background:var(--wbe-accent);filter:brightness(1.06)}.ulSiSa_dangerButton{border-color:var(--wbe-danger);color:var(--wbe-danger)}.ulSiSa_dangerButton:hover:not(:disabled){background:var(--wbe-danger-soft)}.ulSiSa_notice{border:1px solid #0000;border-radius:8px;margin-top:12px;padding:8px 12px;font-size:13px}.ulSiSa_noticeOk{background:var(--wbe-success-soft);border-color:var(--wbe-success);color:var(--wbe-success)}.ulSiSa_noticeError{background:var(--wbe-danger-soft);border-color:var(--wbe-danger);color:var(--wbe-danger)}.ulSiSa_noticeWarn{background:var(--wbe-warn-soft);border-color:var(--wbe-warn);color:var(--wbe-warn)}.ulSiSa_body{flex:1;grid-template-columns:204px minmax(250px,1fr) minmax(340px,1.2fr);gap:18px;min-height:0;padding:18px 0 22px;display:grid}.ulSiSa_filters{border:1px solid var(--wbe-border);background:var(--wbe-surface);border-radius:12px;flex-direction:column;gap:12px;min-height:0;padding:14px;display:flex}.ulSiSa_searchLabel,.ulSiSa_filterTitle{color:var(--wbe-text-secondary);font-size:12px;font-weight:600}.ulSiSa_filterGroup{flex-direction:column;gap:6px;display:flex}.ulSiSa_search,.ulSiSa_select{box-sizing:border-box;border:1px solid var(--wbe-border-strong);background:var(--wbe-surface);width:100%;height:32px;color:var(--wbe-text);border-radius:8px;padding:0 10px;font-size:13px}.ulSiSa_search:focus-visible,.ulSiSa_select:focus-visible{outline:2px solid var(--wbe-accent);outline-offset:1px}.ulSiSa_kindList{flex-wrap:wrap;gap:6px;display:flex}.ulSiSa_kindButton{border:1px solid var(--wbe-border);background:var(--wbe-surface);color:var(--wbe-text-secondary);cursor:pointer;border-radius:999px;padding:4px 10px;font-size:12px;line-height:18px}.ulSiSa_kindButton:hover{background:var(--wbe-hover)}.ulSiSa_kindButtonActive{border-color:var(--wbe-accent);background:var(--wbe-accent-soft);color:var(--wbe-accent);font-weight:600}.ulSiSa_count{color:var(--wbe-text-tertiary);margin-top:2px;font-size:12px}.ulSiSa_listPane,.ulSiSa_detailPane{border:1px solid var(--wbe-border);background:var(--wbe-surface);border-radius:12px;flex-direction:column;min-height:0;display:flex;overflow:hidden}.ulSiSa_list{overscroll-behavior:contain;flex:1;min-height:0;padding:6px;overflow-y:auto}.ulSiSa_row{box-sizing:border-box;width:100%;color:inherit;text-align:left;cursor:pointer;background:0 0;border:1px solid #0000;border-radius:10px;align-items:flex-start;gap:10px;padding:11px 10px;transition:background-color .12s,border-color .12s;display:flex}.ulSiSa_row+.ulSiSa_row{margin-top:3px}.ulSiSa_row:hover{background:var(--wbe-hover);border-color:var(--wbe-border)}.ulSiSa_row:focus-visible{outline:2px solid var(--wbe-accent);outline-offset:1px}.ulSiSa_rowSelected,.ulSiSa_rowSelected:hover{border-color:var(--wbe-accent);background:var(--wbe-accent-soft)}.ulSiSa_rowCopy{flex-direction:column;gap:2px;min-width:0;display:flex}.ulSiSa_rowTitle{flex-wrap:wrap;align-items:center;gap:6px;display:flex}.ulSiSa_rowName{font-size:14px;font-weight:600}.ulSiSa_rowProfession{color:var(--wbe-text-secondary);font-size:12px}.ulSiSa_rowDesc{color:var(--wbe-text-tertiary);-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:12px;display:-webkit-box;overflow:hidden}.ulSiSa_rowMeta{color:var(--wbe-text-tertiary);font-size:12px}.ulSiSa_avatar{background:var(--wbe-hover);width:32px;height:32px;color:var(--wbe-text-secondary);border-radius:8px;flex:none;justify-content:center;align-items:center;font-weight:600;display:inline-flex;overflow:hidden}.ulSiSa_avatar img{object-fit:cover;width:100%;height:100%;display:block}.ulSiSa_avatarLarge{border-radius:12px;width:56px;height:56px;font-size:22px}.ulSiSa_avatarFallback{font-size:14px}.ulSiSa_badge{background:var(--wbe-hover);color:var(--wbe-text-secondary);border-radius:4px;align-items:center;padding:1px 6px;font-size:11px;font-weight:500;line-height:16px;display:inline-flex}.ulSiSa_badgeTeam{background:var(--wbe-accent-soft);color:var(--wbe-accent)}.ulSiSa_badgeInstalled{background:var(--wbe-success-soft);color:var(--wbe-success)}.ulSiSa_badgeLead{background:var(--wbe-accent-soft);color:var(--wbe-accent);margin-left:6px}.ulSiSa_detail{overscroll-behavior:contain;flex-direction:column;flex:1;gap:16px;min-height:0;padding:22px;display:flex;overflow-y:auto}.ulSiSa_detailHead{align-items:flex-start;gap:14px;display:flex}.ulSiSa_detailHeadCopy{flex-direction:column;gap:3px;min-width:0;display:flex}.ulSiSa_detailTitleRow{flex-wrap:wrap;align-items:center;gap:8px;display:flex}.ulSiSa_detailName{margin:0;font-size:18px;font-weight:600;line-height:26px}.ulSiSa_detailProfession{color:var(--wbe-text-secondary)}.ulSiSa_detailMeta{color:var(--wbe-text-tertiary);flex-wrap:wrap;gap:4px 12px;font-size:12px;display:flex}.ulSiSa_tags{flex-wrap:wrap;gap:6px;display:flex}.ulSiSa_tag{background:var(--wbe-surface-muted);border:1px solid var(--wbe-border);color:var(--wbe-text-secondary);border-radius:999px;padding:2px 8px;font-size:12px;line-height:18px}.ulSiSa_section{flex-direction:column;gap:8px;display:flex}.ulSiSa_section+.ulSiSa_section{border-top:1px solid var(--wbe-border);padding-top:16px}.ulSiSa_sectionHead{flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:12px;display:flex}.ulSiSa_sectionTitle{color:var(--wbe-text-secondary);margin:0;font-size:13px;font-weight:600}.ulSiSa_sectionHint{color:var(--wbe-text-tertiary);font-size:12px}.ulSiSa_description{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.ulSiSa_members,.ulSiSa_skills,.ulSiSa_attachList{flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;display:flex}.ulSiSa_memberCard,.ulSiSa_skillCard{box-sizing:border-box;border:1px solid var(--wbe-border);background:var(--wbe-surface-muted);width:100%;color:inherit;text-align:left;cursor:pointer;border-radius:10px;align-items:center;gap:10px;padding:10px 12px;transition:border-color .12s,background-color .12s,box-shadow .12s;display:flex}.ulSiSa_memberCard:hover,.ulSiSa_skillCard:hover{border-color:var(--wbe-accent);background:var(--wbe-surface);box-shadow:0 1px 6px #00000014}.ulSiSa_memberCard:focus-visible,.ulSiSa_skillCard:focus-visible{outline:2px solid var(--wbe-accent);outline-offset:1px}.ulSiSa_skillCard{background:var(--wbe-surface);align-items:flex-start}.ulSiSa_skillCopy{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}.ulSiSa_skillName{overflow-wrap:anywhere;font-size:13px;font-weight:600}.ulSiSa_skillDesc{color:var(--wbe-text-secondary);overflow-wrap:anywhere;font-size:12px;line-height:18px}.ulSiSa_skillHint{color:var(--wbe-text-tertiary);white-space:nowrap;flex:none;align-items:center;gap:4px;margin-left:auto;font-size:12px;display:inline-flex}.ulSiSa_memberCard:hover .ulSiSa_skillHint,.ulSiSa_skillCard:hover .ulSiSa_skillHint{color:var(--wbe-accent)}.ulSiSa_skillArrow{transition:transform .12s;display:inline-block}.ulSiSa_memberCard:hover .ulSiSa_skillArrow,.ulSiSa_skillCard:hover .ulSiSa_skillArrow{transform:translate(2px)}.ulSiSa_memberCopy{flex-direction:column;flex:1;min-width:0;display:flex}.ulSiSa_memberName{flex-wrap:wrap;align-items:center;font-weight:500;display:flex}.ulSiSa_memberProfession{color:var(--wbe-text-tertiary);font-size:12px}.ulSiSa_actionBar{border-top:1px solid var(--wbe-border);justify-content:space-between;align-items:center;gap:12px;padding-top:12px;display:flex}.ulSiSa_installedHint{color:var(--wbe-success);font-size:12px}.ulSiSa_installWarnings{background:var(--wbe-warn-soft);color:var(--wbe-warn);border-radius:8px;padding:8px 10px;font-size:12px}.ulSiSa_state{color:var(--wbe-text-secondary);text-align:center;flex-direction:column;flex:1;justify-content:center;align-items:center;gap:10px;padding:24px;display:flex}.ulSiSa_modalOverlay{z-index:1300;box-sizing:border-box;color:var(--wbe-text);background:#0c0f1694;justify-content:center;align-items:center;padding:24px;font-size:13px;line-height:20px;display:flex;position:fixed;inset:0}.ulSiSa_modal{border:1px solid var(--wbe-border-strong);background:var(--wbe-surface);border-radius:14px;flex-direction:column;width:min(940px,100vw - 32px);height:min(86vh,860px);max-height:calc(100vh - 32px);display:flex;overflow:hidden;box-shadow:0 18px 60px #00000059}.ulSiSa_modalHeader{border-bottom:1px solid var(--wbe-border);background:var(--wbe-surface);justify-content:space-between;align-items:flex-start;gap:16px;padding:18px 20px 14px;display:flex}.ulSiSa_modalHeadCopy{flex-direction:column;gap:6px;min-width:0;display:flex}.ulSiSa_modalEyebrow{color:var(--wbe-accent);letter-spacing:.02em;font-size:12px;font-weight:600}.ulSiSa_modalTitle{overflow-wrap:anywhere;margin:0;font-size:19px;font-weight:600;line-height:26px}.ulSiSa_modalDesc{color:var(--wbe-text-secondary);white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.ulSiSa_modalMeta{flex-wrap:wrap;gap:6px;display:flex}.ulSiSa_modalClose{border:1px solid var(--wbe-border);background:var(--wbe-surface);width:32px;height:32px;color:var(--wbe-text-secondary);cursor:pointer;border-radius:8px;flex:none;justify-content:center;align-items:center;display:inline-flex}.ulSiSa_modalClose:hover{background:var(--wbe-hover);color:var(--wbe-text)}.ulSiSa_modalClose:focus-visible{outline:2px solid var(--wbe-accent);outline-offset:1px}.ulSiSa_modalBody{overscroll-behavior:contain;background:var(--wbe-surface);flex:1;min-height:0;padding:20px;overflow-y:auto}.ulSiSa_modalState{min-height:180px;color:var(--wbe-text-secondary);text-align:center;justify-content:center;align-items:center;padding:24px;display:flex}.ulSiSa_modalEmpty{color:var(--wbe-text-tertiary);font-size:12px}.ulSiSa_skillPreview{flex-direction:column;gap:20px;display:flex}.ulSiSa_previewSection{flex-direction:column;gap:10px;display:flex}.ulSiSa_previewSection+.ulSiSa_previewSection{border-top:1px solid var(--wbe-border);padding-top:18px}.ulSiSa_previewSectionTitle{color:var(--wbe-text-secondary);margin:0;font-size:12px;font-weight:600}.ulSiSa_markdown{color:var(--wbe-text);overflow-wrap:anywhere;font-size:13px;line-height:1.75}.ulSiSa_markdown>:first-child{margin-top:0}.ulSiSa_markdown>:last-child{margin-bottom:0}.ulSiSa_mdH1{border-bottom:1px solid var(--wbe-border);margin:18px 0 8px;padding-bottom:6px;font-size:18px;font-weight:600;line-height:26px}.ulSiSa_mdH2{margin:16px 0 6px;font-size:15px;font-weight:600;line-height:24px}.ulSiSa_mdH3{color:var(--wbe-text-secondary);margin:12px 0 4px;font-size:13px;font-weight:600;line-height:21px}.ulSiSa_mdP{margin:8px 0}.ulSiSa_mdList{flex-direction:column;gap:3px;margin:8px 0;padding-left:22px;display:flex}.ulSiSa_mdQuote{border-left:3px solid var(--wbe-border-strong);color:var(--wbe-text-secondary);margin:10px 0;padding:4px 12px}.ulSiSa_mdQuote p{margin:4px 0}.ulSiSa_mdHr{border:0;border-top:1px solid var(--wbe-border);margin:14px 0}.ulSiSa_mdInlineCode{border:1px solid var(--wbe-border);background:var(--wbe-surface-muted);border-radius:4px;padding:1px 5px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,Liberation Mono,monospace;font-size:12px}.ulSiSa_mdCodeBlock{border:1px solid var(--wbe-border);background:var(--wbe-surface-muted);border-radius:10px;margin:10px 0;overflow:hidden}.ulSiSa_mdCodeLang{border-bottom:1px solid var(--wbe-border);color:var(--wbe-text-tertiary);letter-spacing:.04em;text-transform:uppercase;padding:4px 10px;font-size:11px}.ulSiSa_mdPre{white-space:pre;margin:0;padding:12px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,Liberation Mono,monospace;font-size:12px;line-height:1.65;overflow-x:auto}.ulSiSa_mdPre code{font-family:inherit}.ulSiSa_attachItem{box-sizing:border-box;border:1px solid var(--wbe-border);background:var(--wbe-surface-muted);width:100%;color:inherit;text-align:left;cursor:pointer;border-radius:8px;align-items:center;gap:12px;padding:9px 12px;transition:border-color .12s,background-color .12s;display:flex}.ulSiSa_attachItem:hover{border-color:var(--wbe-accent);background:var(--wbe-hover)}.ulSiSa_attachItem:focus-visible{outline:2px solid var(--wbe-accent);outline-offset:1px}.ulSiSa_attachPath{overflow-wrap:anywhere;flex:1;min-width:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,Liberation Mono,monospace;font-size:12px}.ulSiSa_attachMeta{color:var(--wbe-text-tertiary);white-space:nowrap;flex:none;font-size:12px}.ulSiSa_attachArrow{color:var(--wbe-text-tertiary)}.ulSiSa_attachItem:hover .ulSiSa_attachArrow{color:var(--wbe-accent)}.ulSiSa_fileView{flex-direction:column;gap:12px;display:flex}.ulSiSa_fileHead{border-bottom:1px solid var(--wbe-border);flex-wrap:wrap;align-items:center;gap:12px;padding-bottom:10px;display:flex}.ulSiSa_fileBack{border:1px solid var(--wbe-border-strong);background:var(--wbe-surface);color:var(--wbe-text);cursor:pointer;border-radius:8px;flex:none;padding:4px 10px;font-size:12px;line-height:18px}.ulSiSa_fileBack:hover{background:var(--wbe-hover)}.ulSiSa_fileBack:focus-visible{outline:2px solid var(--wbe-accent);outline-offset:1px}.ulSiSa_fileTitle{overflow-wrap:anywhere;flex:1;min-width:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,Liberation Mono,monospace;font-size:12px}.ulSiSa_fileMeta{color:var(--wbe-text-tertiary);flex:none;font-size:12px}.ulSiSa_filePre{border:1px solid var(--wbe-border);background:var(--wbe-surface-muted);white-space:pre;border-radius:10px;margin:0;padding:14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,Liberation Mono,monospace;font-size:12px;line-height:1.65;overflow-x:auto}@media (width<=900px){.ulSiSa_body{grid-template-columns:1fr;overflow-y:auto}.ulSiSa_filters{flex-flow:wrap;align-items:flex-end}.ulSiSa_searchLabel{display:none}.ulSiSa_filters>*{min-width:140px}.ulSiSa_listPane,.ulSiSa_detailPane{max-height:50vh}.ulSiSa_modalOverlay{padding:10px}.ulSiSa_modal{width:calc(100vw - 20px);height:calc(100vh - 20px);max-height:none}.ulSiSa_modalHeader{padding:14px 16px 12px}.ulSiSa_modalBody{padding:16px}}";
		const tagId = "@me9rez/dsh-workbuddy-experts/MarketPage.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@me9rez/dsh-workbuddy-experts";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var MarketPage_module_css_default = {
			"actionBar": "ulSiSa_actionBar",
			"attachArrow": "ulSiSa_attachArrow",
			"attachItem": "ulSiSa_attachItem",
			"attachList": "ulSiSa_attachList",
			"attachMeta": "ulSiSa_attachMeta",
			"attachPath": "ulSiSa_attachPath",
			"avatar": "ulSiSa_avatar",
			"avatarFallback": "ulSiSa_avatarFallback",
			"avatarLarge": "ulSiSa_avatarLarge",
			"badge": "ulSiSa_badge",
			"badgeInstalled": "ulSiSa_badgeInstalled",
			"badgeLead": "ulSiSa_badgeLead",
			"badgeTeam": "ulSiSa_badgeTeam",
			"body": "ulSiSa_body",
			"count": "ulSiSa_count",
			"dangerButton": "ulSiSa_dangerButton",
			"description": "ulSiSa_description",
			"detail": "ulSiSa_detail",
			"detailHead": "ulSiSa_detailHead",
			"detailHeadCopy": "ulSiSa_detailHeadCopy",
			"detailMeta": "ulSiSa_detailMeta",
			"detailName": "ulSiSa_detailName",
			"detailPane": "ulSiSa_detailPane",
			"detailProfession": "ulSiSa_detailProfession",
			"detailTitleRow": "ulSiSa_detailTitleRow",
			"fileBack": "ulSiSa_fileBack",
			"fileHead": "ulSiSa_fileHead",
			"fileMeta": "ulSiSa_fileMeta",
			"filePre": "ulSiSa_filePre",
			"fileTitle": "ulSiSa_fileTitle",
			"fileView": "ulSiSa_fileView",
			"filterGroup": "ulSiSa_filterGroup",
			"filterTitle": "ulSiSa_filterTitle",
			"filters": "ulSiSa_filters",
			"header": "ulSiSa_header",
			"headerButton": "ulSiSa_headerButton",
			"installWarnings": "ulSiSa_installWarnings",
			"installedHint": "ulSiSa_installedHint",
			"kindButton": "ulSiSa_kindButton",
			"kindButtonActive": "ulSiSa_kindButtonActive",
			"kindList": "ulSiSa_kindList",
			"list": "ulSiSa_list",
			"listPane": "ulSiSa_listPane",
			"markdown": "ulSiSa_markdown",
			"mdCodeBlock": "ulSiSa_mdCodeBlock",
			"mdCodeLang": "ulSiSa_mdCodeLang",
			"mdH1": "ulSiSa_mdH1",
			"mdH2": "ulSiSa_mdH2",
			"mdH3": "ulSiSa_mdH3",
			"mdHr": "ulSiSa_mdHr",
			"mdInlineCode": "ulSiSa_mdInlineCode",
			"mdList": "ulSiSa_mdList",
			"mdP": "ulSiSa_mdP",
			"mdPre": "ulSiSa_mdPre",
			"mdQuote": "ulSiSa_mdQuote",
			"memberCard": "ulSiSa_memberCard",
			"memberCopy": "ulSiSa_memberCopy",
			"memberName": "ulSiSa_memberName",
			"memberProfession": "ulSiSa_memberProfession",
			"members": "ulSiSa_members",
			"modal": "ulSiSa_modal",
			"modalBody": "ulSiSa_modalBody",
			"modalClose": "ulSiSa_modalClose",
			"modalDesc": "ulSiSa_modalDesc",
			"modalEmpty": "ulSiSa_modalEmpty",
			"modalEyebrow": "ulSiSa_modalEyebrow",
			"modalHeadCopy": "ulSiSa_modalHeadCopy",
			"modalHeader": "ulSiSa_modalHeader",
			"modalMeta": "ulSiSa_modalMeta",
			"modalOverlay": "ulSiSa_modalOverlay",
			"modalState": "ulSiSa_modalState",
			"modalTitle": "ulSiSa_modalTitle",
			"notice": "ulSiSa_notice",
			"noticeError": "ulSiSa_noticeError",
			"noticeOk": "ulSiSa_noticeOk",
			"noticeWarn": "ulSiSa_noticeWarn",
			"page": "ulSiSa_page",
			"previewSection": "ulSiSa_previewSection",
			"previewSectionTitle": "ulSiSa_previewSectionTitle",
			"primaryButton": "ulSiSa_primaryButton",
			"retryButton": "ulSiSa_retryButton",
			"row": "ulSiSa_row",
			"rowCopy": "ulSiSa_rowCopy",
			"rowDesc": "ulSiSa_rowDesc",
			"rowMeta": "ulSiSa_rowMeta",
			"rowName": "ulSiSa_rowName",
			"rowProfession": "ulSiSa_rowProfession",
			"rowSelected": "ulSiSa_rowSelected",
			"rowTitle": "ulSiSa_rowTitle",
			"search": "ulSiSa_search",
			"searchLabel": "ulSiSa_searchLabel",
			"section": "ulSiSa_section",
			"sectionHead": "ulSiSa_sectionHead",
			"sectionHint": "ulSiSa_sectionHint",
			"sectionTitle": "ulSiSa_sectionTitle",
			"select": "ulSiSa_select",
			"skillArrow": "ulSiSa_skillArrow",
			"skillCard": "ulSiSa_skillCard",
			"skillCopy": "ulSiSa_skillCopy",
			"skillDesc": "ulSiSa_skillDesc",
			"skillHint": "ulSiSa_skillHint",
			"skillName": "ulSiSa_skillName",
			"skillPreview": "ulSiSa_skillPreview",
			"skills": "ulSiSa_skills",
			"state": "ulSiSa_state",
			"subtitle": "ulSiSa_subtitle",
			"tag": "ulSiSa_tag",
			"tags": "ulSiSa_tags",
			"title": "ulSiSa_title"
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
		function formatBytes(size) {
			if (size < 1024) return `${size} B`;
			if (size < 1048576) return `${(size / 1024).toFixed(1)} KB`;
			return `${(size / 1048576).toFixed(1)} MB`;
		}
		function stripFrontmatter(text) {
			return text.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
		}
		function inlineMarkdown(text) {
			const nodes = [];
			const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g;
			let last = 0;
			let match;
			let key = 0;
			while ((match = pattern.exec(text)) !== null) {
				if (match.index > last) nodes.push(text.slice(last, match.index));
				const token = match[0];
				if (token.startsWith("`")) nodes.push((0, react_jsx_runtime.jsx)("code", {
					className: MarketPage_module_css_default.mdInlineCode,
					children: token.slice(1, -1)
				}, key++));
				else nodes.push((0, react_jsx_runtime.jsx)("strong", { children: token.slice(2, -2) }, key++));
				last = match.index + token.length;
			}
			if (last < text.length) nodes.push(text.slice(last));
			return nodes;
		}
		/** Minimal safe Markdown renderer: headings, lists, quotes, fenced code, inline code/bold. */
		function MarkdownView({ content }) {
			const lines = stripFrontmatter(content).replace(/\r\n?/g, "\n").split("\n");
			const blocks = [];
			let index = 0;
			let key = 0;
			const isListLine = (line) => /^\s*([-*+]|\d+[.)])\s+/.test(line);
			const isRuleLine = (line) => /^\s*([-*_])(\s*\1){2,}\s*$/.test(line);
			const isBlockStart = (line) => line.trim() === "" || /^\s*(```|~~~)/.test(line) || /^#{1,6}\s+/.test(line) || isListLine(line) || /^\s*>\s?/.test(line) || isRuleLine(line);
			while (index < lines.length) {
				const line = lines[index] ?? "";
				if (line.trim() === "") {
					index += 1;
					continue;
				}
				const fence = /^\s*(```|~~~)\s*([\w-]*)\s*$/.exec(line);
				if (fence !== null) {
					const marker = fence[1] ?? "```";
					const lang = fence[2] ?? "";
					const codeLines = [];
					index += 1;
					while (index < lines.length && !(lines[index] ?? "").trim().startsWith(marker)) {
						codeLines.push(lines[index] ?? "");
						index += 1;
					}
					if (index < lines.length) index += 1;
					blocks.push((0, react_jsx_runtime.jsxs)("div", {
						className: MarketPage_module_css_default.mdCodeBlock,
						children: [lang.length > 0 && (0, react_jsx_runtime.jsx)("div", {
							className: MarketPage_module_css_default.mdCodeLang,
							children: lang
						}), (0, react_jsx_runtime.jsx)("pre", {
							className: MarketPage_module_css_default.mdPre,
							children: (0, react_jsx_runtime.jsx)("code", { children: codeLines.join("\n") })
						})]
					}, key++));
					continue;
				}
				const heading = /^(#{1,6})\s+(.*)$/.exec(line);
				if (heading !== null) {
					const level = (heading[1] ?? "#").length;
					const text = heading[2] ?? "";
					if (level === 1) blocks.push((0, react_jsx_runtime.jsx)("h2", {
						className: MarketPage_module_css_default.mdH1,
						children: inlineMarkdown(text)
					}, key++));
					else if (level === 2) blocks.push((0, react_jsx_runtime.jsx)("h3", {
						className: MarketPage_module_css_default.mdH2,
						children: inlineMarkdown(text)
					}, key++));
					else blocks.push((0, react_jsx_runtime.jsx)("h4", {
						className: MarketPage_module_css_default.mdH3,
						children: inlineMarkdown(text)
					}, key++));
					index += 1;
					continue;
				}
				if (isRuleLine(line)) {
					blocks.push((0, react_jsx_runtime.jsx)("hr", { className: MarketPage_module_css_default.mdHr }, key++));
					index += 1;
					continue;
				}
				if (isListLine(line)) {
					const items = [];
					while (index < lines.length && isListLine(lines[index] ?? "")) {
						items.push((lines[index] ?? "").replace(/^\s*([-*+]|\d+[.)])\s+/, ""));
						index += 1;
					}
					blocks.push((0, react_jsx_runtime.jsx)("ul", {
						className: MarketPage_module_css_default.mdList,
						children: items.map((item, itemIndex) => (0, react_jsx_runtime.jsx)("li", { children: inlineMarkdown(item) }, itemIndex))
					}, key++));
					continue;
				}
				if (/^\s*>\s?/.test(line)) {
					const quoteLines = [];
					while (index < lines.length && /^\s*>\s?/.test(lines[index] ?? "")) {
						quoteLines.push((lines[index] ?? "").replace(/^\s*>\s?/, ""));
						index += 1;
					}
					blocks.push((0, react_jsx_runtime.jsx)("blockquote", {
						className: MarketPage_module_css_default.mdQuote,
						children: quoteLines.map((quoteLine, quoteIndex) => (0, react_jsx_runtime.jsx)("p", { children: inlineMarkdown(quoteLine) }, quoteIndex))
					}, key++));
					continue;
				}
				const paragraph = [];
				while (index < lines.length && !isBlockStart(lines[index] ?? "")) {
					paragraph.push((lines[index] ?? "").trim());
					index += 1;
				}
				if (paragraph.length === 0) {
					index += 1;
					continue;
				}
				blocks.push((0, react_jsx_runtime.jsx)("p", {
					className: MarketPage_module_css_default.mdP,
					children: inlineMarkdown(paragraph.join(" "))
				}, key++));
			}
			return (0, react_jsx_runtime.jsx)("div", {
				className: MarketPage_module_css_default.markdown,
				children: blocks
			});
		}
		/** Shared opaque, portaled preview dialog shell (portal to body, z-index above overlays). */
		function PreviewDialog({ eyebrow, title, description, meta, status, error, loadingText, errorPrefix, onClose, children }) {
			const closeRef = (0, react.useRef)(null);
			const titleId = (0, react.useId)();
			(0, react.useEffect)(() => {
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					event.stopPropagation();
					onClose();
				};
				document.addEventListener("keydown", onKeyDown);
				const previousOverflow = document.body.style.overflow;
				document.body.style.overflow = "hidden";
				closeRef.current?.focus();
				return () => {
					document.removeEventListener("keydown", onKeyDown);
					document.body.style.overflow = previousOverflow;
				};
			}, [onClose]);
			return (0, react_dom.createPortal)((0, react_jsx_runtime.jsx)("div", {
				className: MarketPage_module_css_default.modalOverlay,
				onMouseDown: (event) => {
					if (event.target === event.currentTarget) onClose();
				},
				children: (0, react_jsx_runtime.jsxs)("div", {
					className: MarketPage_module_css_default.modal,
					role: "dialog",
					"aria-modal": "true",
					"aria-labelledby": titleId,
					children: [(0, react_jsx_runtime.jsxs)("header", {
						className: MarketPage_module_css_default.modalHeader,
						children: [(0, react_jsx_runtime.jsxs)("div", {
							className: MarketPage_module_css_default.modalHeadCopy,
							children: [
								(0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.modalEyebrow,
									children: eyebrow
								}),
								(0, react_jsx_runtime.jsx)("h2", {
									id: titleId,
									className: MarketPage_module_css_default.modalTitle,
									children: title
								}),
								description !== void 0 && description.length > 0 && (0, react_jsx_runtime.jsx)("p", {
									className: MarketPage_module_css_default.modalDesc,
									children: description
								}),
								(0, react_jsx_runtime.jsx)("div", {
									className: MarketPage_module_css_default.modalMeta,
									children: meta
								})
							]
						}), (0, react_jsx_runtime.jsx)("button", {
							ref: closeRef,
							type: "button",
							className: MarketPage_module_css_default.modalClose,
							onClick: onClose,
							"aria-label": "关闭预览",
							children: (0, react_jsx_runtime.jsx)("svg", {
								width: "18",
								height: "18",
								viewBox: "0 0 18 18",
								"aria-hidden": "true",
								children: (0, react_jsx_runtime.jsx)("path", {
									d: "M4 4l10 10M14 4L4 14",
									stroke: "currentColor",
									strokeWidth: "1.8",
									strokeLinecap: "round"
								})
							})
						})]
					}), (0, react_jsx_runtime.jsxs)("div", {
						className: MarketPage_module_css_default.modalBody,
						children: [
							status === "loading" && (0, react_jsx_runtime.jsx)("div", {
								className: MarketPage_module_css_default.modalState,
								children: loadingText
							}),
							status === "error" && (0, react_jsx_runtime.jsxs)("div", {
								className: MarketPage_module_css_default.modalState,
								children: [errorPrefix, error ?? "未知错误"]
							}),
							status === "ready" && children
						]
					})]
				})
			}), document.body);
		}
		function SkillPreviewDialog({ plugin, skill, entryName, onClose }) {
			const [detail, setDetail] = (0, react.useState)(null);
			const [status, setStatus] = (0, react.useState)("loading");
			const [error, setError] = (0, react.useState)(null);
			const [filePath, setFilePath] = (0, react.useState)(null);
			const [fileStatus, setFileStatus] = (0, react.useState)("idle");
			const [fileError, setFileError] = (0, react.useState)(null);
			const [fileContent, setFileContent] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				let cancelled = false;
				setStatus("loading");
				setError(null);
				setDetail(null);
				fetchMarketSkill(plugin, skill).then((result) => {
					if (cancelled) return;
					setDetail(result);
					setStatus("ready");
				}).catch((cause) => {
					if (cancelled) return;
					setStatus("error");
					setError(errorText(cause));
				});
				return () => {
					cancelled = true;
				};
			}, [plugin, skill]);
			(0, react.useEffect)(() => {
				if (filePath === null) {
					setFileStatus("idle");
					setFileError(null);
					setFileContent(null);
					return;
				}
				let cancelled = false;
				setFileStatus("loading");
				setFileError(null);
				setFileContent(null);
				fetchMarketSkillFile(plugin, skill, filePath).then((result) => {
					if (cancelled) return;
					setFileContent(result);
					setFileStatus("ready");
				}).catch((cause) => {
					if (cancelled) return;
					setFileStatus("error");
					setFileError(errorText(cause));
				});
				return () => {
					cancelled = true;
				};
			}, [
				plugin,
				skill,
				filePath
			]);
			const fileIsMarkdown = filePath !== null && /\.(md|markdown)$/i.test(filePath);
			const meta = (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				(0, react_jsx_runtime.jsxs)("span", {
					className: MarketPage_module_css_default.tag,
					children: ["所属专家：", entryName]
				}),
				(0, react_jsx_runtime.jsxs)("span", {
					className: MarketPage_module_css_default.tag,
					children: ["Plugin：", plugin]
				}),
				(0, react_jsx_runtime.jsx)("span", {
					className: MarketPage_module_css_default.tag,
					children: "来源：本地 WorkBuddy"
				})
			] });
			return (0, react_jsx_runtime.jsx)(PreviewDialog, {
				eyebrow: "技能预览",
				title: detail?.name ?? skill,
				description: detail?.description ?? "",
				meta,
				status,
				error,
				loadingText: "加载技能内容…",
				errorPrefix: "加载技能失败：",
				onClose,
				children: filePath !== null ? (0, react_jsx_runtime.jsxs)("div", {
					className: MarketPage_module_css_default.fileView,
					children: [
						(0, react_jsx_runtime.jsxs)("div", {
							className: MarketPage_module_css_default.fileHead,
							children: [
								(0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: MarketPage_module_css_default.fileBack,
									onClick: () => {
										setFilePath(null);
									},
									children: "← 返回技能说明"
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: MarketPage_module_css_default.fileTitle,
									children: filePath
								}),
								fileContent !== null && (0, react_jsx_runtime.jsx)("span", {
									className: MarketPage_module_css_default.fileMeta,
									children: formatBytes(fileContent.size)
								})
							]
						}),
						fileStatus === "loading" && (0, react_jsx_runtime.jsx)("div", {
							className: MarketPage_module_css_default.modalState,
							children: "加载文件内容…"
						}),
						fileStatus === "error" && (0, react_jsx_runtime.jsxs)("div", {
							className: MarketPage_module_css_default.modalState,
							children: ["加载文件失败：", fileError ?? "未知错误"]
						}),
						fileStatus === "ready" && fileContent !== null && (fileContent.content.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
							className: MarketPage_module_css_default.modalState,
							children: "文件内容为空"
						}) : fileIsMarkdown ? (0, react_jsx_runtime.jsx)(MarkdownView, { content: fileContent.content }) : (0, react_jsx_runtime.jsx)("pre", {
							className: MarketPage_module_css_default.filePre,
							children: fileContent.content
						}))
					]
				}) : detail !== null ? (0, react_jsx_runtime.jsxs)("div", {
					className: MarketPage_module_css_default.skillPreview,
					children: [(0, react_jsx_runtime.jsxs)("section", {
						className: MarketPage_module_css_default.previewSection,
						"aria-label": "技能说明",
						children: [(0, react_jsx_runtime.jsx)("h3", {
							className: MarketPage_module_css_default.previewSectionTitle,
							children: "技能说明 · SKILL.md"
						}), detail.content.trim().length === 0 ? (0, react_jsx_runtime.jsx)("div", {
							className: MarketPage_module_css_default.modalState,
							children: "SKILL.md 内容为空"
						}) : (0, react_jsx_runtime.jsx)(MarkdownView, { content: detail.content })]
					}), (0, react_jsx_runtime.jsxs)("section", {
						className: MarketPage_module_css_default.previewSection,
						"aria-label": "附件文件",
						children: [
							(0, react_jsx_runtime.jsxs)("h3", {
								className: MarketPage_module_css_default.previewSectionTitle,
								children: [
									"附件文件（",
									detail.attachments.length,
									detail.attachmentsTruncated ? "+" : "",
									" 个）"
								]
							}),
							detail.attachments.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: MarketPage_module_css_default.modalEmpty,
								children: "该技能没有其他附件文件"
							}) : (0, react_jsx_runtime.jsx)("ul", {
								className: MarketPage_module_css_default.attachList,
								children: detail.attachments.map((file) => (0, react_jsx_runtime.jsx)("li", { children: (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: MarketPage_module_css_default.attachItem,
									onClick: () => {
										setFilePath(file.path);
									},
									children: [(0, react_jsx_runtime.jsx)("span", {
										className: MarketPage_module_css_default.attachPath,
										children: file.path
									}), (0, react_jsx_runtime.jsxs)("span", {
										className: MarketPage_module_css_default.attachMeta,
										children: [
											formatBytes(file.size),
											" ",
											(0, react_jsx_runtime.jsx)("span", {
												className: MarketPage_module_css_default.attachArrow,
												"aria-hidden": "true",
												children: "→"
											})
										]
									})]
								}) }, file.path))
							}),
							detail.attachmentsTruncated && (0, react_jsx_runtime.jsxs)("div", {
								className: MarketPage_module_css_default.modalEmpty,
								children: [
									"附件较多，仅显示前 ",
									detail.attachments.length,
									" 个文件。"
								]
							})
						]
					})]
				}) : null
			});
		}
		const ROLE_LABELS = {
			lead: "主理人",
			member: "成员",
			expert: "专家"
		};
		function MemberPreviewDialog({ plugin, member, entryName, memberName, profession, roleLabel, onClose }) {
			const [detail, setDetail] = (0, react.useState)(null);
			const [status, setStatus] = (0, react.useState)("loading");
			const [error, setError] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				let cancelled = false;
				setStatus("loading");
				setError(null);
				setDetail(null);
				fetchMarketMember(plugin, member).then((result) => {
					if (cancelled) return;
					setDetail(result);
					setStatus("ready");
				}).catch((cause) => {
					if (cancelled) return;
					setStatus("error");
					setError(errorText(cause));
				});
				return () => {
					cancelled = true;
				};
			}, [plugin, member]);
			const resolvedRole = ROLE_LABELS[detail?.role ?? ""] ?? roleLabel;
			const meta = (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				(0, react_jsx_runtime.jsxs)("span", {
					className: MarketPage_module_css_default.tag,
					children: ["所属专家：", entryName]
				}),
				(0, react_jsx_runtime.jsxs)("span", {
					className: MarketPage_module_css_default.tag,
					children: ["Plugin：", plugin]
				}),
				(0, react_jsx_runtime.jsxs)("span", {
					className: MarketPage_module_css_default.tag,
					children: ["角色：", resolvedRole]
				}),
				detail !== null && detail.path.length > 0 && (0, react_jsx_runtime.jsxs)("span", {
					className: MarketPage_module_css_default.tag,
					children: ["来源：", detail.path]
				})
			] });
			return (0, react_jsx_runtime.jsx)(PreviewDialog, {
				eyebrow: `${roleLabel}人设预览`,
				title: detail?.name ?? memberName,
				description: detail?.profession ?? profession,
				meta,
				status,
				error,
				loadingText: "加载人设内容…",
				errorPrefix: "加载人设失败：",
				onClose,
				children: detail !== null && (detail.content.trim().length === 0 ? (0, react_jsx_runtime.jsx)("div", {
					className: MarketPage_module_css_default.modalState,
					children: "人设文件内容为空"
				}) : (0, react_jsx_runtime.jsx)(MarkdownView, { content: detail.content }))
			});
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
			const [preview, setPreview] = (0, react.useState)(null);
			const previewTriggerRef = (0, react.useRef)(null);
			const closePreview = (0, react.useCallback)(() => {
				setPreview(null);
				previewTriggerRef.current?.focus();
			}, []);
			const openPreview = (0, react.useCallback)((target, trigger) => {
				previewTriggerRef.current = trigger;
				setPreview(target);
			}, []);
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
			return (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsxs)("div", {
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
										entry.kind === "agent" && (0, react_jsx_runtime.jsxs)("div", {
											className: MarketPage_module_css_default.section,
											children: [(0, react_jsx_runtime.jsx)("h3", {
												className: MarketPage_module_css_default.sectionTitle,
												children: "专家人设"
											}), (0, react_jsx_runtime.jsxs)("button", {
												type: "button",
												className: MarketPage_module_css_default.skillCard,
												"aria-haspopup": "dialog",
												onClick: (event) => {
													openPreview({
														kind: "member",
														plugin: entry.plugin,
														member: null,
														entryName: entry.name,
														memberName: entry.name,
														profession: entry.profession,
														roleLabel: "专家"
													}, event.currentTarget);
												},
												children: [(0, react_jsx_runtime.jsxs)("span", {
													className: MarketPage_module_css_default.skillCopy,
													children: [(0, react_jsx_runtime.jsxs)("span", {
														className: MarketPage_module_css_default.skillName,
														children: [entry.name, " · 人设"]
													}), (0, react_jsx_runtime.jsx)("span", {
														className: MarketPage_module_css_default.skillDesc,
														children: "预览本地专家包中的 agents 人设 Markdown 原文"
													})]
												}), (0, react_jsx_runtime.jsxs)("span", {
													className: MarketPage_module_css_default.skillHint,
													"aria-hidden": "true",
													children: ["预览 ", (0, react_jsx_runtime.jsx)("span", {
														className: MarketPage_module_css_default.skillArrow,
														children: "→"
													})]
												})]
											})]
										}),
										entry.kind === "team" && entry.members.length > 0 && (0, react_jsx_runtime.jsxs)("div", {
											className: MarketPage_module_css_default.section,
											children: [(0, react_jsx_runtime.jsxs)("div", {
												className: MarketPage_module_css_default.sectionHead,
												children: [(0, react_jsx_runtime.jsxs)("h3", {
													className: MarketPage_module_css_default.sectionTitle,
													children: [
														"团队成员（",
														entry.members.length,
														" 人）"
													]
												}), (0, react_jsx_runtime.jsx)("span", {
													className: MarketPage_module_css_default.sectionHint,
													children: "点击成员可预览人设原文"
												})]
											}), (0, react_jsx_runtime.jsx)("ul", {
												className: MarketPage_module_css_default.members,
												children: entry.members.map((member) => (0, react_jsx_runtime.jsx)("li", { children: (0, react_jsx_runtime.jsxs)("button", {
													type: "button",
													className: MarketPage_module_css_default.memberCard,
													"aria-haspopup": "dialog",
													onClick: (event) => {
														openPreview({
															kind: "member",
															plugin: entry.plugin,
															member: member.id,
															entryName: entry.name,
															memberName: member.name,
															profession: member.profession,
															roleLabel: member.role === "lead" ? "主理人" : "成员"
														}, event.currentTarget);
													},
													children: [
														(0, react_jsx_runtime.jsx)(Avatar, {
															src: member.avatar,
															name: member.name
														}),
														(0, react_jsx_runtime.jsxs)("span", {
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
														}),
														(0, react_jsx_runtime.jsxs)("span", {
															className: MarketPage_module_css_default.skillHint,
															"aria-hidden": "true",
															children: ["预览 ", (0, react_jsx_runtime.jsx)("span", {
																className: MarketPage_module_css_default.skillArrow,
																children: "→"
															})]
														})
													]
												}) }, member.id))
											})]
										}),
										(0, react_jsx_runtime.jsxs)("div", {
											className: MarketPage_module_css_default.section,
											children: [(0, react_jsx_runtime.jsxs)("div", {
												className: MarketPage_module_css_default.sectionHead,
												children: [(0, react_jsx_runtime.jsxs)("h3", {
													className: MarketPage_module_css_default.sectionTitle,
													children: [
														"技能（",
														entry.skills.length,
														" 个）"
													]
												}), entry.skills.length > 0 && (0, react_jsx_runtime.jsx)("span", {
													className: MarketPage_module_css_default.sectionHint,
													children: "点击技能可预览 SKILL.md 与附件"
												})]
											}), entry.skills.length === 0 ? (0, react_jsx_runtime.jsx)("p", {
												className: MarketPage_module_css_default.description,
												children: "该条目未附带技能"
											}) : (0, react_jsx_runtime.jsx)("ul", {
												className: MarketPage_module_css_default.skills,
												children: entry.skills.map((skill) => (0, react_jsx_runtime.jsx)("li", { children: (0, react_jsx_runtime.jsxs)("button", {
													type: "button",
													className: MarketPage_module_css_default.skillCard,
													"aria-haspopup": "dialog",
													onClick: (event) => {
														openPreview({
															kind: "skill",
															plugin: entry.plugin,
															skill: skill.name,
															entryName: entry.name
														}, event.currentTarget);
													},
													children: [(0, react_jsx_runtime.jsxs)("span", {
														className: MarketPage_module_css_default.skillCopy,
														children: [(0, react_jsx_runtime.jsx)("span", {
															className: MarketPage_module_css_default.skillName,
															children: skill.name
														}), skill.description.length > 0 && (0, react_jsx_runtime.jsx)("span", {
															className: MarketPage_module_css_default.skillDesc,
															children: skill.description
														})]
													}), (0, react_jsx_runtime.jsxs)("span", {
														className: MarketPage_module_css_default.skillHint,
														"aria-hidden": "true",
														children: ["预览 ", (0, react_jsx_runtime.jsx)("span", {
															className: MarketPage_module_css_default.skillArrow,
															children: "→"
														})]
													})]
												}) }, skill.name))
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
			}), preview !== null && (preview.kind === "skill" ? (0, react_jsx_runtime.jsx)(SkillPreviewDialog, {
				plugin: preview.plugin,
				skill: preview.skill,
				entryName: preview.entryName,
				onClose: closePreview
			}) : (0, react_jsx_runtime.jsx)(MemberPreviewDialog, {
				plugin: preview.plugin,
				member: preview.member,
				entryName: preview.entryName,
				memberName: preview.memberName,
				profession: preview.profession,
				roleLabel: preview.roleLabel,
				onClose: closePreview
			}))] });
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