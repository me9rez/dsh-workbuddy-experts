window.__ModuleLoader__.load({
	id: "@me9rez/dsh-workbuddy-experts",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		let react_dom = require("react-dom");
		//#region lib/client/service.js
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
		/** Fetch the expert catalog (metadata only). */
		function fetchCatalog() {
			return fetch(`${BASE}/catalog`).then((r) => parse(r));
		}
		/** Fetch the currently selected expert for a session. */
		function fetchCurrent(sessionId) {
			return fetch(`${BASE}/current?id=${encodeURIComponent(sessionId)}`).then((r) => parse(r));
		}
		/** Select (or clear, with null) an expert for a session. */
		function selectExpert(sessionId, expertId) {
			return fetch(`${BASE}/select`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					sessionId,
					expertId
				})
			}).then((r) => parse(r));
		}
		//#endregion
		//#region \0dsh-css:C:\workspace\dsh-workbuddy-experts\src\client\ExpertSelect.module.css.mjs
		const css = ".k_mj5a_root{flex:none;min-width:0;display:inline-flex}.k_mj5a_trigger{max-width:min(220px,35cqw);height:28px;color:var(--dsw-alias-label-secondary,#666);cursor:pointer;background:0 0;border:none;border-radius:24px;align-items:center;gap:6px;padding:0 6px 0 10px;font-size:13px;font-weight:500;line-height:20px;display:inline-flex}.k_mj5a_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#8080801f)}.k_mj5a_trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-border-l3,#00000040)}.k_mj5a_triggerLabel{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}.k_mj5a_chevron{color:var(--dsw-alias-label-caption,#999);flex:none;transition:transform .12s}.k_mj5a_chevronOpen{transform:rotate(180deg)}.k_mj5a_menu{border:1px solid var(--dsw-alias-border-inverted,#0000001f);background:var(--dsw-specific-menu,#fff);width:max-content;min-width:280px;box-shadow:var(--dsw-shadow-lv3,0 8px 28px #0000002e);color:var(--dsw-alias-label-primary,#1f1f1f);border-radius:12px;flex-direction:column;padding:4px;display:flex;overflow:hidden}.k_mj5a_items{padding:2px;overflow-y:auto}.k_mj5a_group+.k_mj5a_group{margin-top:2px}.k_mj5a_groupTitle{color:var(--dsw-alias-label-tertiary,#999);padding:6px 8px 2px;font-size:12px;font-weight:600;line-height:16px}.k_mj5a_option{text-align:left;cursor:pointer;background:0 0;border:none;border-radius:8px;align-items:flex-start;gap:8px;width:100%;padding:7px 8px;display:flex}.k_mj5a_option:hover{background:var(--dsw-alias-interactive-bg-hover,#8080801f)}.k_mj5a_optionCopy{flex-direction:column;flex:1;gap:1px;min-width:0;display:flex}.k_mj5a_option.k_mj5a_selected .k_mj5a_optionTitle{color:var(--dsw-alias-state-primary,#1677ff)}.k_mj5a_optionTitle{overflow-wrap:anywhere;font-size:13px;font-weight:600;line-height:18px}.k_mj5a_optionDesc{color:var(--dsw-alias-label-caption,#999);white-space:normal;overflow-wrap:anywhere;word-break:break-word;font-size:12px;line-height:17px}.k_mj5a_check{width:16px;height:16px;color:var(--dsw-alias-state-primary,#1677ff);flex:none;justify-content:center;align-items:center;margin-top:2px;display:inline-flex}.k_mj5a_empty,.k_mj5a_status{color:var(--dsw-alias-label-tertiary,#bbb);padding:10px;font-size:13px;line-height:20px}";
		const tagId = "@me9rez/dsh-workbuddy-experts/ExpertSelect.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "@me9rez/dsh-workbuddy-experts";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var ExpertSelect_module_css_default = {
			"check": "k_mj5a_check",
			"chevron": "k_mj5a_chevron",
			"chevronOpen": "k_mj5a_chevronOpen",
			"empty": "k_mj5a_empty",
			"group": "k_mj5a_group",
			"groupTitle": "k_mj5a_groupTitle",
			"items": "k_mj5a_items",
			"menu": "k_mj5a_menu",
			"option": "k_mj5a_option",
			"optionCopy": "k_mj5a_optionCopy",
			"optionDesc": "k_mj5a_optionDesc",
			"optionTitle": "k_mj5a_optionTitle",
			"root": "k_mj5a_root",
			"selected": "k_mj5a_selected",
			"status": "k_mj5a_status",
			"trigger": "k_mj5a_trigger",
			"triggerLabel": "k_mj5a_triggerLabel"
		};
		//#endregion
		//#region lib/client/ExpertSelect.js
		/**
		* The composer-adjacent expert picker for one session. The dropdown is rendered
		* through a portal to `document.body` at `position: fixed`, anchored to the
		* trigger's own bounding rect. The panel follows the model-picker (ModelSelect)
		* presentation: the list groups experts by profession and each option shows a
		* bold name plus a fully-wrapping description (no single-line ellipsis), so
		* long descriptions are displayed in full.
		*/
		function ExpertSelect({ sessionId }) {
			const [experts, setExperts] = (0, react.useState)([]);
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
					setExperts(catalog.experts);
					setCurrent(currentResult.expertId);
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
				const byProf = /* @__PURE__ */ new Map();
				for (const expert of experts) {
					const key = expert.profession || "专家";
					const list = byProf.get(key);
					if (list !== void 0) list.push(expert);
					else byProf.set(key, [expert]);
				}
				return [...byProf.entries()].map(([title, list]) => ({
					title,
					list
				}));
			}, [experts]);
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
			const choose = (0, react.useCallback)((expertId) => {
				setOpen(false);
				selectExpert(sessionId, expertId).then((result) => {
					if (result.ok) {
						setCurrent(expertId);
						setError(null);
					} else setError(result.error ?? "选择失败");
				}).catch((cause) => {
					setError(cause instanceof Error ? cause.message : String(cause));
				});
			}, [sessionId]);
			const currentLabel = experts.find((e) => e.id === current)?.displayName ?? current ?? null;
			const chevronClass = ExpertSelect_module_css_default.chevron + (open ? " " + ExpertSelect_module_css_default.chevronOpen : "");
			const menuStyle = anchor === null ? void 0 : {
				position: "fixed",
				right: Math.max(8, window.innerWidth - (anchor.left + anchor.width)),
				bottom: Math.max(8, window.innerHeight - anchor.top + 8),
				zIndex: 40,
				maxHeight: "min(420px, calc(100vh - 16px))",
				maxWidth: "min(400px, calc(100vw - 16px))"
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
								}), group.list.map((e) => {
									const selected = current === e.id;
									return (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										role: "option",
										"aria-selected": selected,
										className: ExpertSelect_module_css_default.option + (selected ? " " + ExpertSelect_module_css_default.selected : ""),
										onClick: () => {
											choose(e.id);
										},
										children: [(0, react_jsx_runtime.jsxs)("span", {
											className: ExpertSelect_module_css_default.optionCopy,
											children: [(0, react_jsx_runtime.jsx)("span", {
												className: ExpertSelect_module_css_default.optionTitle,
												children: e.displayName
											}), e.description ? (0, react_jsx_runtime.jsx)("span", {
												className: ExpertSelect_module_css_default.optionDesc,
												children: e.description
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
									}, e.id);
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
		//#endregion
		//#region lib/client/index.js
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
		//#endregion
		exports.EXPERT_SLOT = EXPERT_SLOT;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map