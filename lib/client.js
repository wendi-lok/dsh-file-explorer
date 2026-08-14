// dsh-file-explorer — browser half (hand-authored bundle, no build step).
//
// Registers two additive UI entries:
//   1. `sidebar.footer.action` (list slot) — a "文件目录" toggle button.
//   2. `shell.overlay` (list slot) — a bottom-anchored CARD that slides up the
//      left sidebar: half-height by default (just past the middle), a top bar
//      with a full-expand button (covers the whole sidebar), and:
//        - a TREE browser: click the arrow to expand/collapse subdirectories,
//          double-click a folder name to enter it, single-click a file to open;
//        - a drive-selection page ("此电脑") reached by "up" from any drive root;
//        - a full interactive breadcrumb path chain (wheel-scrollable when it
//          overflows), plus path editing, refresh, home, show-hidden, follow;
//        - the card's right edge tracks the sidebar column, so dragging the
//          sidebar resize handle resizes the card with it.
// Listings come from the host route POST /plugins/file-explorer/fs.
window.__ModuleLoader__.load({
	id: "dsh-file-explorer",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		let React = require("react");
		let ReactJsxRuntime = require("react/jsx-runtime");
		let Primitives = require("@deepseek-ai/dsh-client-ui-primitives");

		//#region styles
		const CSS = [
			// Card: bottom-anchored; width is set inline to track the sidebar column.
			// Closed state rides translateY(103%) off the frame (the frame clips it).
			".fe-card{position:absolute;left:0;bottom:0;height:58%;z-index:30;box-sizing:border-box;display:flex;flex-direction:column;background:var(--dsw-specific-sidebar-fill);border-top:1px solid var(--dsw-alias-border-l1);border-right:1px solid var(--dsw-alias-border-l1);box-shadow:0 -10px 28px rgba(0,0,0,.16);color:var(--dsw-alias-label-primary);font-size:13px;overflow:hidden;transform:translateY(103%);pointer-events:none;transition:transform .4s cubic-bezier(.22,1.2,.36,1),height .36s cubic-bezier(.34,1.3,.64,1)}",
			".fe-card.fe-open{transform:translateY(0);pointer-events:auto}",
			".fe-card.fe-full{height:100%}",
			// Top grab bar (横条): grip + title + expand/restore + close.
			".fe-bar{flex:none;display:flex;align-items:center;gap:6px;height:34px;padding:0 6px 0 10px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);cursor:default;user-select:none}",
			".fe-bar-title{flex:1;min-width:0;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:500;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
			".fe-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0;flex:none}",
			".fe-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".fe-icon-btn:disabled{opacity:.45;cursor:default}",
			".fe-icon-btn:disabled:hover{background:transparent;color:var(--dsw-alias-label-secondary)}",
			// Breadcrumb / navigation strip (wheel-scrollable chain).
			".fe-nav{flex:none;display:flex;align-items:center;gap:2px;padding:4px 6px;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0}",
			".fe-nav-scroll{flex:1;min-width:0;display:flex;align-items:center;gap:2px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none}",
			".fe-nav-scroll::-webkit-scrollbar{display:none}",
			".fe-crumb{display:inline-flex;align-items:center;max-width:140px;padding:2px 5px;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:inherit;flex:none}",
			".fe-crumb:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".fe-crumb.fe-here{color:var(--dsw-alias-label-primary);font-weight:500;cursor:default}",
			".fe-crumb.fe-here:hover{background:transparent}",
			".fe-crumb-sep{flex:none;color:var(--dsw-alias-label-caption);font-size:11px;pointer-events:none}",
			".fe-path-input{flex:1;min-width:0;height:24px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-input,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-size:12px;padding:0 8px;font-family:inherit}",
			".fe-path-input:focus{outline:none;border-color:var(--dsw-alias-state-business-primary)}",
			// Body: tree listing.
			".fe-body{flex:1;overflow:auto;padding:4px 0 8px;min-height:0}",
			".fe-row{cursor:default;user-select:none}",
			".fe-row-line{display:flex;align-items:center;gap:4px;height:26px;padding:0 6px;border-radius:6px;white-space:nowrap}",
			".fe-row-line:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".fe-arrow{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none;border:none;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;padding:0;border-radius:4px;transition:transform .18s cubic-bezier(.22,1,.36,1),color .12s linear}",
			".fe-arrow:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}",
			".fe-arrow.fe-open{transform:rotate(90deg)}",
			".fe-arrow-spacer{display:inline-flex;width:16px;height:16px;flex:none}",
			".fe-row-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-primary);cursor:pointer;line-height:26px}",
			".fe-row-dir:hover{color:var(--dsw-alias-state-business-primary)}",
			".fe-hint{padding:10px 12px;color:var(--dsw-alias-label-caption);font-size:12px}",
			".fe-error{padding:10px 12px;color:var(--dsw-alias-state-error-primary);font-size:12px;word-break:break-all}",
			// Footer: hidden toggle / refresh / follow.
			".fe-footer{flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding:6px 8px;border-top:1px solid var(--dsw-alias-border-l1)}",
			".fe-toggle{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 8px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:12px;font-family:inherit}",
			".fe-toggle:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".fe-toggle.fe-active{color:var(--dsw-alias-state-business-primary)}",
			".fe-toggle-label{white-space:nowrap}",
			".fe-rotate-180{transform:rotate(180deg)}",
			// Click-catcher over the blank sidebar area above the half card.
			".fe-catcher{position:absolute;left:0;top:0;bottom:42%;z-index:29;pointer-events:auto;cursor:pointer}"
		].join("");
		const tagId = "dsh-file-explorer/styles.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-file-explorer";
			tag.dataset.pluginCss = tagId;
			tag.textContent = CSS;
			document.head.appendChild(tag);
		}
		//#endregion

		//#region locales
		const NS = "file-explorer";
		const zh = {
			"panel.title": "文件目录",
			"panel.drives": "此电脑",
			"panel.close": "关闭文件目录",
			"panel.expand": "完全展开",
			"panel.restore": "收起",
			"panel.up": "上一级",
			"panel.home": "回到主目录",
			"panel.edit": "编辑路径",
			"panel.refresh": "刷新",
			"panel.loading": "加载中…",
			"panel.empty": "（空目录）",
			"panel.error": "无法读取目录：",
			"panel.truncated": "（目录项过多，仅显示前一部分）",
			"panel.hidden": "显示隐藏文件",
			"panel.follow": "跟随会话",
			"panel.session": "跟随当前会话的工作目录",
			"panel.dblenter": "双击进入文件夹，点击箭头展开",
			"toggle.label": "文件目录",
			"open.failed": "打开失败："
		};
		const en = {
			"panel.title": "Files",
			"panel.drives": "This PC",
			"panel.close": "Close file explorer",
			"panel.expand": "Expand",
			"panel.restore": "Restore",
			"panel.up": "Up one level",
			"panel.home": "Go to home directory",
			"panel.edit": "Edit path",
			"panel.refresh": "Refresh",
			"panel.loading": "Loading…",
			"panel.empty": "(empty)",
			"panel.error": "Cannot read directory: ",
			"panel.truncated": "(too many entries; showing the first part)",
			"panel.hidden": "Show hidden files",
			"panel.follow": "Follow session",
			"panel.session": "Follow the current session workspace",
			"panel.dblenter": "Double-click a folder to enter it; click the arrow to expand",
			"toggle.label": "File Explorer",
			"open.failed": "Open failed: "
		};
		//#endregion

		//#region shared panel state (open + expanded)
		const listeners = new Set();
		let openState = false;
		let expandedState = false;
		const panelStore = {
			getSnapshot: () => (openState ? (expandedState ? "full" : "half") : "closed"),
			subscribe: (fn) => {
				listeners.add(fn);
				return () => {
					listeners.delete(fn);
				};
			}
		};
		function setOpen(next) {
			if (openState === next) return;
			openState = next;
			if (next) expandedState = false;
			for (const fn of [...listeners]) fn();
		}
		function setExpanded(next) {
			if (!openState || expandedState === next) return;
			expandedState = next;
			for (const fn of [...listeners]) fn();
		}
		//#endregion

		//#region fs client (host route)
		const FS_ROUTE = "/plugins/file-explorer/fs";
		/** Sentinel for the drive-selection page. */
		const DRIVES = "\u0000drives";
		/** One request: {op:"drives"} or {path}. Resolves the view or throws. */
		async function fetchView(request, signal) {
			const response = await fetch(FS_ROUTE, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(request),
				signal
			});
			if (!response.ok) throw new Error("HTTP " + String(response.status));
			const data = await response.json();
			if (data && data.error) throw new Error(data.error);
			if (!data || typeof data !== "object") throw new Error("bad listing response");
			if (data.kind === "drives" && !Array.isArray(data.drives)) throw new Error("bad drives response");
			if (data.kind === "listing" && !Array.isArray(data.entries)) throw new Error("bad listing response");
			return data;
		}
		/** Fetch the current session's default root (cwd) listing, home when absent. */
		async function listRoot(path, signal) {
			return fetchView(path === void 0 ? {} : { path }, signal);
		}
		//#endregion

		//#region pure navigation helpers (unit-testable)
		/** Platform separator, inferred from the host home path (same heuristic as the built-in picker). */
		function separatorOf(home) {
			return typeof home === "string" && home.includes("\\") ? "\\" : "/";
		}
		/** Breadcrumb ancestry for an absolute path: [{name, path}] root-first. */
		function crumbsOf(path, home) {
			const sep = separatorOf(home);
			const unc = path.startsWith("\\\\");
			const posixRoot = !unc && path.startsWith("/");
			const segments = path.split(/[\\/]+/).filter(Boolean);
			if (unc && segments.length > 0) segments[0] = "\\\\" + segments[0];
			if (segments.length === 0) return [{ name: sep, path: sep }];
			const crumbs = [];
			let acc = null;
			for (const seg of segments) {
				acc = acc === null ? seg : acc + sep + seg;
				if (posixRoot && acc === seg) acc = sep + seg;
				crumbs.push({ name: seg, path: acc });
			}
			if (!/^[a-zA-Z]:$/.test(segments[0]) && !unc) crumbs.unshift({ name: sep, path: sep });
			return crumbs;
		}
		/** Parent of an absolute path (from its crumbs); undefined at the root. */
		function parentOf(listing) {
			const crumbs = crumbsOf(listing.path, listing.home);
			return crumbs.length > 1 ? crumbs[crumbs.length - 2].path : void 0;
		}
		/** Windows drive roots (e.g. "C:\\") have a single drive-letter crumb. */
		function atDriveRoot(listing) {
			const crumbs = crumbsOf(listing.path, listing.home);
			return crumbs.length === 1 && /^[a-zA-Z]:$/.test(crumbs[0].name);
		}
		//#endregion

		//#region WheelScroll
		/** Horizontally scrolls its content with the mouse wheel (non-passive). */
		function WheelScroll(props) {
			const ref = React.useRef(null);
			React.useEffect(() => {
				const el = ref.current;
				if (!el) return;
				const onWheel = (e) => {
					if (el.scrollWidth > el.clientWidth) {
						el.scrollLeft += e.deltaY + e.deltaX;
						e.preventDefault();
					}
				};
				el.addEventListener("wheel", onWheel, { passive: false });
				return () => el.removeEventListener("wheel", onWheel);
			}, []);
			return React.createElement("div", { ref, className: props.className }, props.children);
		}
		//#endregion

		//#region FooterToggle
		/** Sidebar footer action: toggles the file-explorer card. */
		function FooterToggle(props) {
			const wide = props.wide !== false;
			const t = props.t;
			const state = React.useSyncExternalStore(panelStore.subscribe, panelStore.getSnapshot);
			const open = state !== "closed";
			const button = React.createElement("button", {
				type: "button",
				className: "fe-toggle" + (open ? " fe-active" : ""),
				"aria-label": t("toggle.label"),
				"aria-pressed": open || void 0,
				title: wide ? t("toggle.label") : void 0,
				onClick: () => setOpen(!open)
			}, [
				React.createElement(Primitives.IconFolderOpenOutline16, { key: "i", size: wide ? 14 : 18 }),
				wide ? React.createElement("span", { key: "l", className: "fe-toggle-label" }, t("toggle.label")) : null
			]);
			if (wide) return button;
			return React.createElement(Primitives.Tooltip, {
				label: t("toggle.label"),
				delayMs: 500,
				disabled: open
			}, button);
		}
		//#endregion

		//#region FileCard
		/** One tree node: arrow toggle (dirs) + name (dblclick enters dirs, click opens files). */
		function TreeNode(props) {
			const { entry, depth, expanded, childrenMap, onToggle, onEnter, onOpen, t, showHidden } = props;
			const isDir = entry.kind === "dir";
			const isExpanded = isDir && expanded.has(entry.path);
			const children = childrenMap.get(entry.path);
			// Files open on single click, but a double-click would fire two single
			// clicks — delay the open and cancel it when the double-click lands.
			const openTimer = React.useRef(null);
			React.useEffect(() => () => {
				if (openTimer.current !== null) clearTimeout(openTimer.current);
			}, []);
			const scheduleOpen = () => {
				if (openTimer.current !== null) clearTimeout(openTimer.current);
				openTimer.current = setTimeout(() => {
					openTimer.current = null;
					onOpen(entry.path);
				}, 260);
			};
			const cancelOpen = () => {
				if (openTimer.current !== null) {
					clearTimeout(openTimer.current);
					openTimer.current = null;
				}
				onOpen(entry.path);
			};
			const line = React.createElement("div", { className: "fe-row-line", style: { paddingLeft: 6 + depth * 14 } }, [
				isDir
					? React.createElement("button", {
						key: "arrow",
						type: "button",
						className: "fe-arrow" + (isExpanded ? " fe-open" : ""),
						"aria-label": (isExpanded ? "collapse" : "expand") + " " + entry.name,
						onClick: () => onToggle(entry)
					}, React.createElement(Primitives.IconChevronRightOutline14, { size: 12 }))
					: React.createElement("span", { key: "arrow", className: "fe-arrow-spacer" }),
				React.createElement("span", {
					key: "name",
					className: "fe-row-name" + (isDir ? " fe-row-dir" : ""),
					title: entry.path + (isDir ? " — " + t("panel.dblenter") : ""),
					onClick: isDir ? void 0 : scheduleOpen,
					onDoubleClick: isDir ? () => onEnter(entry.path) : cancelOpen
				}, entry.name)
			]);
			if (!isDir || !isExpanded) {
				return React.createElement("div", { className: "fe-row" }, line);
			}
			return React.createElement("div", { className: "fe-row" }, [
				line,
				children === void 0
					? React.createElement("div", { key: "load", className: "fe-hint", style: { paddingLeft: 6 + (depth + 1) * 14 } }, t("panel.loading"))
					: React.createElement("div", { key: "kids", className: "fe-tree" },
						React.createElement(Level, {
							view: children,
							depth: depth + 1,
							expanded,
							childrenMap,
							onToggle,
							onEnter,
							onOpen,
							t,
							showHidden
						}))
			]);
		}

		/** One level of the tree (a listing's entries). */
		function Level(props) {
			const { view, depth, expanded, childrenMap, onToggle, onEnter, onOpen, t, showHidden } = props;
			const entries = showHidden ? view.entries : view.entries.filter((entry) => !entry.hidden);
			if (entries.length === 0) return React.createElement("div", { className: "fe-hint", style: { paddingLeft: 6 + depth * 14 } }, t("panel.empty"));
			return React.createElement("div", { className: "fe-level" },
				entries.map((entry) => React.createElement(TreeNode, {
					key: entry.path,
					entry,
					depth,
					expanded,
					childrenMap,
					onToggle,
					onEnter,
					onOpen,
					t
				})));
		}

		/** The sliding file-directory card (shell.overlay occupant). */
		function FileCard(props) {
			const t = props.t;
			const useSessions = props.useSessions;
			const useWorkspaces = props.useWorkspaces;
			const openPath = props.openPath;
			const expandSidebar = props.expandSidebar;
			const state = React.useSyncExternalStore(panelStore.subscribe, panelStore.getSnapshot);
			const open = state !== "closed";
			const full = state === "full";

			const sessionCwd = useSessions((s) => {
				const id = s.current;
				return id === void 0 ? void 0 : s.byId[id]?.cwd;
			});
			const recentWsPath = useWorkspaces((s) => {
				const recent = s.recentWorkspaceId;
				if (recent === void 0) return void 0;
				const ws = s.items.find((w) => w.workspaceId === recent);
				return ws === void 0 ? void 0 : ws.path;
			});

			const [view, setView] = React.useState(null); // {kind:"listing"|"drives", ...} | null
			const [childrenMap, setChildrenMap] = React.useState(() => new Map());
			const [expandedDirs, setExpandedDirs] = React.useState(() => new Set());
			const [pathOverride, setPathOverride] = React.useState(null);
			const [showHidden, setShowHidden] = React.useState(false);
			const [error, setError] = React.useState(null);
			const [editing, setEditing] = React.useState(false);
			const [draft, setDraft] = React.useState("");
			const [notice, setNotice] = React.useState(null);
			const [sidebarWidth, setSidebarWidth] = React.useState(280);
			const cardRef = React.useRef(null);
			const abortRef = React.useRef(null);
			const mountedRef = React.useRef(true);
			const expandAttempted = React.useRef(false);

			React.useEffect(() => {
				mountedRef.current = true;
				return () => {
					mountedRef.current = false;
					abortRef.current?.abort();
				};
			}, []);

			// Track the sidebar column width so the card stays flush with it. The
			// width is also written straight to the card element from the observer
			// (no React round-trip) so dragging the sidebar handle feels synchronous.
			React.useEffect(() => {
				const layer = typeof document === "undefined" ? null : document.querySelector("[data-shell-overlay]");
				const frame = layer === null ? null : layer.parentElement;
				const col = frame === null || frame.children.length === 0 ? null : frame.children[0];
				if (col === null) return;
				const measure = () => {
					const w = col.getBoundingClientRect().width;
					if (w <= 0) return;
					const rounded = Math.round(w);
					if (cardRef.current !== null) cardRef.current.style.width = rounded + "px";
					setSidebarWidth(rounded);
				};
				measure();
				const observer = new ResizeObserver(measure);
				observer.observe(col);
				return () => observer.disconnect();
			}, []);

			// Opening while the sidebar is collapsed to the rail expands it first.
			React.useEffect(() => {
				if (!open) {
					expandAttempted.current = false;
					return;
				}
				if (sidebarWidth <= 60 && !expandAttempted.current) {
					expandAttempted.current = true;
					expandSidebar?.();
				}
			}, [open, sidebarWidth, expandSidebar]);

			/** Fetch + adopt one view (undefined path → home; DRIVES → drive page). */
			const navigate = React.useCallback(async (target) => {
				abortRef.current?.abort();
				const controller = new AbortController();
				abortRef.current = controller;
				setError(null);
				setNotice(null);
				try {
					const next = target === DRIVES
						? await fetchView({ op: "drives" }, controller.signal)
						: await listRoot(target, controller.signal);
					if (!mountedRef.current || controller.signal.aborted) return;
					setView(next);
					setDraft(next.kind === "drives" ? "" : next.path);
				} catch (cause) {
					if (!mountedRef.current || controller.signal.aborted) return;
					setError(cause instanceof Error ? cause.message : String(cause));
				} finally {
					if (mountedRef.current && abortRef.current === controller) abortRef.current = null;
				}
			}, []);
			const navigateRef = React.useRef(navigate);
			navigateRef.current = navigate;

			// Follow mode: (re)load when the session/workspace root changes or the card opens.
			React.useEffect(() => {
				if (!open) return;
				if (pathOverride !== null) return;
				navigateRef.current(sessionCwd ?? recentWsPath);
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, [open, pathOverride, sessionCwd, recentWsPath]);

			// Navigate to an explicit target (breadcrumb, up, home, drive, path submit).
			const go = React.useCallback((target) => {
				setEditing(false);
				setPathOverride(target);
				navigateRef.current(target);
			}, []);

			const enterDir = React.useCallback((path) => go(path), [go]);
			const goDrives = React.useCallback(() => go(DRIVES), [go]);
			const goUp = React.useCallback(() => {
				if (view === null || view.kind !== "listing") return;
				const parent = parentOf(view);
				if (parent !== void 0) {
					go(parent);
					return;
				}
				// At a filesystem root: the "up" target is the drive-selection page.
				if (separatorOf(view.home) === "\\") goDrives();
			}, [view, go, goDrives]);
			const goHome = React.useCallback(() => {
				if (view === null) return;
				go(view.home);
			}, [view, go]);
			const followSession = React.useCallback(() => {
				setEditing(false);
				setPathOverride(null);
			}, []);
			const refresh = React.useCallback(() => {
				if (view === null) return;
				const target = view.kind === "drives" ? DRIVES : view.path;
				navigateRef.current(target);
			}, [view]);
			const onOpenFile = React.useCallback((path) => {
				openPath(path).catch((cause) => {
					setNotice(t("open.failed") + (cause instanceof Error ? cause.message : String(cause)));
				});
			}, [openPath, t]);
			const submitPath = React.useCallback(() => {
				const raw = draft.trim();
				if (raw === "") return;
				go(raw.replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1"));
			}, [draft, go]);
			const toggleExpand = React.useCallback((entry) => {
				const path = entry.path;
				setExpandedDirs((prev) => {
					const next = new Set(prev);
					if (next.has(path)) {
						next.delete(path);
					} else {
						next.add(path);
						if (!childrenMapRef.current.has(path)) {
							listRoot(path).then((listing) => {
								if (!mountedRef.current) return;
								setChildrenMap((map) => new Map(map).set(path, listing));
							}).catch(() => {});
						}
					}
					return next;
				});
			}, []);
			const childrenMapRef = React.useRef(childrenMap);
			childrenMapRef.current = childrenMap;

			const isWindows = view !== null && separatorOf(view.home) === "\\";
			const crumbs = view === null || view.kind === "drives"
				? []
				: crumbsOf(view.path, view.home);
			const atRoot = view !== null && view.kind === "listing" && parentOf(view) === void 0;

			// Top bar (横条): grip, title, expand/restore, close.
			const bar = React.createElement("div", { className: "fe-bar" }, [
				React.createElement("div", { key: "title", className: "fe-bar-title" }, [
					React.createElement(Primitives.IconFolderOpenOutline16, { key: "i", size: 14 }),
					React.createElement("span", { key: "t" }, t("panel.title"))
				]),
				React.createElement("button", {
					key: "expand",
					type: "button",
					className: "fe-icon-btn",
					"aria-label": full ? t("panel.restore") : t("panel.expand"),
					title: full ? t("panel.restore") : t("panel.expand"),
					onClick: () => setExpanded(!full)
				}, React.createElement(Primitives.IconFullscreenOutline16, {
					size: 14,
					className: full ? "fe-rotate-180" : void 0
				})),
				React.createElement("button", {
					key: "close",
					type: "button",
					className: "fe-icon-btn",
					"aria-label": t("panel.close"),
					title: t("panel.close"),
					onClick: () => setOpen(false)
				}, React.createElement(Primitives.IconCloseOutline16, { size: 14 }))
			]);

			// Navigation strip: full interactive path chain (wheel-scrollable).
			let nav;
			if (editing) {
				nav = React.createElement("div", { className: "fe-nav" }, [
					React.createElement("input", {
						key: "input",
						className: "fe-path-input",
						value: draft,
						onChange: (e) => setDraft(e.target.value),
						onKeyDown: (e) => {
							if (e.key === "Enter") submitPath();
							else if (e.key === "Escape") setEditing(false);
						},
						onBlur: () => setEditing(false),
						autoFocus: true,
						spellCheck: false,
						placeholder: view === null ? "" : (view.kind === "drives" ? t("panel.drives") : view.path)
					}),
					React.createElement("button", {
						key: "ok",
						type: "button",
						className: "fe-icon-btn",
						"aria-label": t("panel.edit"),
						title: t("panel.edit"),
						onMouseDown: (e) => e.preventDefault(),
						onClick: submitPath
					}, React.createElement(Primitives.IconCheckOutline14, { size: 14 }))
				]);
			} else {
				const crumbNodes = [];
				// "This PC" leading crumb (Windows): jumps to the drive-selection page.
				if (isWindows) {
					crumbNodes.push(React.createElement("button", {
						key: "pc",
						type: "button",
						className: "fe-crumb" + (view !== null && view.kind === "drives" ? " fe-here" : ""),
						title: t("panel.drives"),
						disabled: view !== null && view.kind === "drives",
						onClick: goDrives
					}, t("panel.drives")));
				}
				if (view !== null && view.kind === "listing") {
					crumbs.forEach((crumb, index) => {
						const last = index === crumbs.length - 1;
						crumbNodes.push(React.createElement("span", { key: "sep" + index, className: "fe-crumb-sep" }, "/"));
						crumbNodes.push(React.createElement("button", {
							key: crumb.path,
							type: "button",
							className: "fe-crumb" + (last ? " fe-here" : ""),
							title: crumb.path,
							disabled: last,
							onClick: () => go(crumb.path)
						}, crumb.name));
					});
				}
				nav = React.createElement("div", { className: "fe-nav" }, [
					React.createElement("button", {
						key: "home",
						type: "button",
						className: "fe-icon-btn",
						"aria-label": t("panel.home"),
						title: t("panel.home"),
						onClick: goHome,
						disabled: view === null
					}, React.createElement(Primitives.IconFolderOpenOutline16, { size: 14 })),
					React.createElement(WheelScroll, { key: "scroll", className: "fe-nav-scroll" }, crumbNodes),
					React.createElement("button", {
						key: "up",
						type: "button",
						className: "fe-icon-btn",
						"aria-label": t("panel.up"),
						title: t("panel.up"),
						onClick: goUp,
						disabled: view === null || (view.kind === "drives" || atRoot && !isWindows)
					}, React.createElement(Primitives.IconChevronUpOutline14, { size: 14 })),
					React.createElement("button", {
						key: "edit",
						type: "button",
						className: "fe-icon-btn",
						"aria-label": t("panel.edit"),
						title: t("panel.edit"),
						onClick: () => {
							setDraft(view === null ? "" : (view.kind === "drives" ? "" : view.path));
							setEditing(true);
						},
						disabled: view === null
					}, React.createElement(Primitives.IconListPenOutline16, { size: 14 }))
				]);
			}

			// Body: drives page or the tree.
			let body;
			if (error !== null) {
				body = React.createElement("div", { className: "fe-error" }, t("panel.error") + error);
			} else if (view === null) {
				body = React.createElement("div", { className: "fe-hint" }, t("panel.loading"));
			} else if (view.kind === "drives") {
				const visibleDrives = view.drives;
				body = visibleDrives.length === 0
					? React.createElement("div", { className: "fe-hint" }, t("panel.empty"))
					: React.createElement("div", { className: "fe-level" },
						visibleDrives.map((drive) => React.createElement(TreeNode, {
							key: drive.path,
							entry: drive,
							depth: 0,
							expanded: expandedDirs,
							childrenMap,
							onToggle: toggleExpand,
							onEnter: enterDir,
							onOpen: onOpenFile,
							t,
							showHidden
						})));
			} else {
				body = React.createElement(Level, {
					view,
					depth: 0,
					expanded: expandedDirs,
					childrenMap,
					onToggle: toggleExpand,
					onEnter: enterDir,
					onOpen: onOpenFile,
					t,
					showHidden
				});
			}

			const footer = React.createElement("div", { className: "fe-footer" }, [
				React.createElement("button", {
					key: "hidden",
					type: "button",
					className: "fe-toggle" + (showHidden ? " fe-active" : ""),
					"aria-pressed": showHidden || void 0,
					onClick: () => setShowHidden((v) => !v)
				}, t("panel.hidden")),
				React.createElement("button", {
					key: "refresh",
					type: "button",
					className: "fe-toggle",
					onClick: refresh,
					disabled: view === null
				}, t("panel.refresh")),
				pathOverride === null
					? React.createElement("button", {
						key: "follow",
						type: "button",
						className: "fe-toggle fe-active",
						title: t("panel.session"),
						onClick: followSession
					}, t("panel.follow"))
					: null
			]);

			return React.createElement("div", { "data-file-explorer": true }, [
				// Click-catcher over the blank sidebar area above the half card.
				open && !full
					? React.createElement("div", {
						key: "catcher",
						className: "fe-catcher",
						style: { width: sidebarWidth },
						title: t("panel.close"),
						onClick: () => setOpen(false)
					})
					: null,
				React.createElement("div", {
					key: "card",
					ref: cardRef,
					className: "fe-card" + (open ? " fe-open" : "") + (full ? " fe-full" : ""),
					style: { width: sidebarWidth }
				}, [
					bar,
					nav,
					React.createElement("div", { key: "body", className: "fe-body" }, body),
					notice !== null ? React.createElement("div", { key: "notice", className: "fe-error" }, notice) : null,
					footer
				])
			]);
		}
		//#endregion

		//#region plugin body
		/** Required services (cordis fiber inject). */
		const inject = ["slots", "workspaces", "locale", "layout"];
		/** Client plugin body: dictionaries + the two additive slot entries. */
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(NS, { zh, en }), "file-explorer: dictionaries");

			ctx.slots.inject("sidebar.footer.action", () => ctx.slots.register({
				name: "sidebar.footer.action",
				id: "file-explorer-toggle",
				order: 100,
				label: () => {
					try {
						return ctx.locale.bind(NS)("toggle.label");
					} catch {
						return "文件目录";
					}
				},
				locale: NS
			}, FooterToggle), "file-explorer: footer toggle");

			ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: "file-explorer-panel",
				locale: NS,
				inject: () => ({
					openPath: (path) => ctx.workspaces.openPath(path),
					expandSidebar: () => ctx.layout.toggleSidebar()
				})
			}, FileCard), "file-explorer: overlay card");
		}
		//#endregion

		exports.apply = apply;
		exports.inject = inject;
		exports.crumbsOf = crumbsOf;
		exports.separatorOf = separatorOf;
		exports.parentOf = parentOf;
		exports.atDriveRoot = atDriveRoot;
		return module.exports;
	}
});
