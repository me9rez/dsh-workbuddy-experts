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
			const body = selection === null ? {
				sessionId,
				kind: null,
				id: null
			} : {
				sessionId,
				kind: selection.kind,
				id: selection.id
			};
			return fetch(`${BASE}/select`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body)
			}).then((r) => parse(r));
		}
		// \0dsh-css:C:\Users\me9rez\orca\workspaces\dsh-workbuddy-experts\wolffish\src\client\ExpertSelect.module.css.mjs
		const css = ".zWzfdW_root{flex:none;min-width:0;display:inline-flex}.zWzfdW_trigger{max-width:min(220px,35cqw);height:28px;color:var(--dsw-alias-label-secondary,#5c6370);cursor:pointer;background:0 0;border:none;border-radius:24px;align-items:center;gap:6px;padding:0 6px 0 10px;font-size:13px;font-weight:500;line-height:20px;display:inline-flex}.zWzfdW_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,#f1f3f5)}.zWzfdW_trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-border-l3,#00000040)}.zWzfdW_triggerLabel{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}.zWzfdW_chevron{color:var(--dsw-alias-label-caption,#8a8f98);flex:none;transition:transform .12s}.zWzfdW_chevronOpen{transform:rotate(180deg)}.zWzfdW_menu{--wbe-menu-bg:#fff;--wbe-menu-border:#d9dee5;--wbe-menu-divider:#e8ebef;--wbe-menu-text:#1f1f1f;--wbe-menu-text-secondary:#5c6370;--wbe-menu-text-tertiary:#8a8f98;--wbe-menu-hover-bg:#f1f3f5;--wbe-menu-selected-bg:#e7f0ff;--wbe-menu-selected-hover-bg:#dce8ff;--wbe-menu-selected-text:#1466d6;--wbe-menu-tag-bg:#eef1f5;border:1px solid var(--wbe-menu-border);background-color:var(--wbe-menu-bg);width:max-content;min-width:300px;max-height:min(420px,100vh - 16px);color:var(--wbe-menu-text);isolation:isolate;border-radius:14px;flex-direction:column;padding:6px;display:flex;overflow:hidden;box-shadow:0 12px 32px #0f172a38,0 2px 8px #0f172a1a}body[data-ds-dark-theme] .zWzfdW_menu{--wbe-menu-bg:#2c2c2e;--wbe-menu-border:#4a4b50;--wbe-menu-divider:#3c3d41;--wbe-menu-text:#f5f7fa;--wbe-menu-text-secondary:#c9cdd4;--wbe-menu-text-tertiary:#9aa0aa;--wbe-menu-hover-bg:#353638;--wbe-menu-selected-bg:#23395d;--wbe-menu-selected-hover-bg:#2b456e;--wbe-menu-selected-text:#8cc2ff;--wbe-menu-tag-bg:#3a3b40}.zWzfdW_items{overscroll-behavior:contain;flex:auto;min-height:0;padding:2px;overflow-y:auto}.zWzfdW_group+.zWzfdW_group{border-top:1px solid var(--wbe-menu-divider);margin-top:6px;padding-top:4px}.zWzfdW_groupTitle{color:var(--wbe-menu-text-secondary);padding:6px 10px 4px;font-size:12px;font-weight:600;line-height:16px}.zWzfdW_option{background-color:var(--wbe-menu-bg);width:100%;min-height:32px;color:var(--wbe-menu-text);text-align:left;cursor:pointer;border:none;border-radius:8px;align-items:flex-start;gap:8px;padding:8px 10px;display:flex}.zWzfdW_option:hover{background-color:var(--wbe-menu-hover-bg)}.zWzfdW_option.zWzfdW_selected{background-color:var(--wbe-menu-selected-bg)}.zWzfdW_option.zWzfdW_selected:hover{background-color:var(--wbe-menu-selected-hover-bg)}.zWzfdW_optionCopy{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}.zWzfdW_option.zWzfdW_selected .zWzfdW_optionTitle{color:var(--wbe-menu-selected-text)}.zWzfdW_optionTitle{overflow-wrap:anywhere;font-size:13px;font-weight:600;line-height:18px}.zWzfdW_kindTag{background-color:var(--wbe-menu-tag-bg);color:var(--wbe-menu-text-secondary);vertical-align:1px;border-radius:4px;margin-left:6px;padding:0 5px;font-size:11px;font-weight:500;line-height:16px;display:inline-block}.zWzfdW_optionDesc{color:var(--wbe-menu-text-secondary);white-space:normal;overflow-wrap:anywhere;word-break:break-word;font-size:12px;line-height:17px}.zWzfdW_check{width:16px;height:16px;color:var(--wbe-menu-selected-text);flex:none;justify-content:center;align-items:center;margin-top:2px;display:inline-flex}.zWzfdW_empty,.zWzfdW_status{border-top:1px solid var(--wbe-menu-divider);background-color:var(--wbe-menu-bg);color:var(--wbe-menu-text-secondary);flex:none;padding:12px 10px;font-size:12px;line-height:18px}";
		const tagId = "@me9rez/dsh-workbuddy-experts/ExpertSelect.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@me9rez/dsh-workbuddy-experts";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var ExpertSelect_module_css_default = {
			"check": "zWzfdW_check",
			"chevron": "zWzfdW_chevron",
			"chevronOpen": "zWzfdW_chevronOpen",
			"empty": "zWzfdW_empty",
			"group": "zWzfdW_group",
			"groupTitle": "zWzfdW_groupTitle",
			"items": "zWzfdW_items",
			"kindTag": "zWzfdW_kindTag",
			"menu": "zWzfdW_menu",
			"option": "zWzfdW_option",
			"optionCopy": "zWzfdW_optionCopy",
			"optionDesc": "zWzfdW_optionDesc",
			"optionTitle": "zWzfdW_optionTitle",
			"root": "zWzfdW_root",
			"selected": "zWzfdW_selected",
			"status": "zWzfdW_status",
			"trigger": "zWzfdW_trigger",
			"triggerLabel": "zWzfdW_triggerLabel"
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
		// lib/client/index.js
		/**
		* Browser plugin for dsh-workbuddy-experts: injects the per-session expert
		* picker into the composer area. Every session renders its own control that
		* reads/writes the host's HTTP channel, so choosing an expert there tells the
		* host to (re)inject that expert's persona into the session.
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
		function apply(ctx) {
			ctx.slots.inject(EXPERT_SLOT, () => ctx.slots.register({
				name: EXPERT_SLOT,
				id: "workbuddy-experts",
				order: 10,
				inject: (sessionId) => ({ sessionId })
			}, ExpertSelect));
		}
		exports.EXPERT_SLOT = EXPERT_SLOT;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map