window.__ModuleLoader__.load({
  id: 'dsh-panel',
  factory(__hostRequire) {
var __dshPanelPlugin = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // dsh-host-react:react
  var require_react = __commonJS({
    "dsh-host-react:react"(exports, module) {
      module.exports = __hostRequire("react");
    }
  });

  // src/client/index.js
  var index_exports = {};
  __export(index_exports, {
    default: () => index_default
  });
  var import_react18 = __toESM(require_react(), 1);

  // src/client/constants.js
  var panel = "dsh-panel";
  var route = "/api/dsh-panel";
  var creationRoute = `${route}/creation`;
  var editorRoute = `${route}/editor`;
  var gitRoute = `${route}/git`;
  var runtimeRoute = `${route}/runtime`;
  var activeStates = ["waiting", "running", "failed", "unread"];
  var memoryKey = (workspaceId) => `dsh-panel.last-session:${workspaceId}`;
  var legacyMemoryKey = (workspaceId) => `dsh.devdesk-workspace-cards.last-session:${workspaceId}`;
  var cardPinsKey = "dsh-panel.pinned";
  var recentCollapsedKey = "dsh-panel.recent-collapsed";
  var legacyCardPinsKey = "dsh.devdesk-workspace-cards.pinned";
  var preferredEditorKey = "dsh-panel.preferred-editor";
  var globalFollowKey = "dsh-panel.editor-follow";
  var workspaceFollowKey = (workspaceId) => `dsh-panel.editor-follow:${workspaceId}`;
  var followKey = (editor, workspaceId) => `dsh-panel.${editor}-follow:${workspaceId}`;
  var legacyFollowKey = (editor, workspaceId) => `dsh.devdesk-workspace-cards.${editor}-follow:${workspaceId}`;
  var gitTargetKey = (workspaceId) => `dsh-panel.git-target:${workspaceId}`;

  // src/client/editor-follow.js
  var import_react2 = __toESM(require_react(), 1);

  // src/client/icons.js
  var import_react = __toESM(require_react(), 1);
  var symbols = {
    board: "M4 4h16v6H4zM4 14h6v6H4zM14 14h6v6h-6z",
    folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
    next: "m9 6 6 6-6 6",
    search: "M20 20l-4-4m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
    refresh: "M20 4v5h-5M4 20v-5h5m11-3a8 8 0 0 0-14-5l-2 2m16 6-2 2a8 8 0 0 1-14-5",
    list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
    pin: "m12 16-5-5m5 5 3-3 4-1 2-2-7-7-2 2-1 4-4 4 5 5m0-2-7 7",
    unpin: "m3 3 18 18M9 9l-5 2 9 9 2-5M10 5l2-2 9 9-2 2M9 15l-6 6",
    details: "M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3",
    editor: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
    link: "M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 0 0 7 7l1.7-1.7",
    unlink: "M8 9l-4 4a5 5 0 0 0 7 7l4-4M16 15l4-4a5 5 0 0 0-7-7L9 8M3 3l18 18",
    chat: "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z",
    activity: "M4 20V10m8 10V4m8 16V8",
    external: "M14 4h6v6m0-6L10 14M9 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-4",
    plus: "M12 5v14M5 12h14",
    copy: "M8 8h12v12H8zM16 8V4H4v12h4",
    chevronDown: "m6 9 6 6 6-6",
    check: "m4 12 5 5L20 6",
    info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9v.3",
    close: "M18 6 6 18M6 6l12 12",
    branch: "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a9 9 0 0 1-9 9",
    play: "M7 5l12 7-12 7V5Z",
    stop: "M6 6h12v12H6Z",
    trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
  };
  function Icon({ name, size = 16 }) {
    return (0, import_react.createElement)("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.6,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true
    }, (0, import_react.createElement)("path", { d: symbols[name] }));
  }

  // src/client/editor-follow.js
  function globalFollow() {
    try {
      const saved = window.localStorage.getItem(globalFollowKey);
      if (saved === null || saved === "0") return false;
      if (saved === "1") return true;
    } catch {
    }
    return null;
  }
  function FollowSwitch({ ctx, t }) {
    const [enabled, setEnabled] = (0, import_react2.useState)(globalFollow);
    (0, import_react2.useEffect)(() => {
      const sync = (event) => {
        if (event.key === globalFollowKey || event.key === null) setEnabled(globalFollow());
      };
      window.addEventListener("storage", sync);
      return () => window.removeEventListener("storage", sync);
    }, []);
    function toggle() {
      try {
        window.localStorage.setItem(globalFollowKey, enabled ? "0" : "1");
      } catch {
        ctx.contextMenus.notify(t("globalFollowFailed"));
        return;
      }
      setEnabled(!enabled);
    }
    const hint = t(enabled === null ? "followUnavailable" : "globalFollowHint");
    return (0, import_react2.createElement)(
      "button",
      {
        type: "button",
        className: "ddw-control ddw-follow",
        role: "switch",
        "aria-checked": enabled === true,
        "aria-label": t("globalFollow"),
        "aria-description": hint,
        title: hint,
        disabled: enabled === null,
        onClick: toggle
      },
      t("globalFollow"),
      (0, import_react2.createElement)("span", { className: "ddw-editor-label" }, t(enabled === null ? "followUnavailable" : "extendedOnly")),
      (0, import_react2.createElement)("span", { className: "ddw-switch-track", "aria-hidden": true })
    );
  }
  function EditorButton({ ctx, editorNavigation, editor, workspaceId, compact, t }) {
    const [opening, setOpening] = (0, import_react2.useState)(false);
    const label = opening ? t("opening") : t("openInEditor", { editor: editor.name });
    async function openEditor() {
      setOpening(true);
      try {
        await editorNavigation.open(workspaceId);
      } catch {
        if (editorNavigation.open) ctx.contextMenus.notify(t("openInEditorFailed", { editor: editor.name }));
      } finally {
        setOpening(false);
      }
    }
    return (0, import_react2.createElement)("button", {
      type: "button",
      disabled: opening,
      onClick: openEditor,
      "aria-busy": opening,
      ...compact ? { className: "ddw-card-editor", title: label, "aria-label": label } : { "data-ddw-environment-editor": true }
    }, (0, import_react2.createElement)(Icon, { name: compact ? "editor" : "folder", size: compact ? 16 : 13 }), !compact && label);
  }
  function followWorkspaceInEditor(ctx, t, editorNavigation, editorPreference) {
    if (!ctx.connection.isLoopback) {
      editorPreference.reset();
      return;
    }
    const sessions = ctx.sessions.list;
    const workspaces = ctx.workspaces.list;
    const layout = ctx.layout.panelInfo;
    const lifetime = new AbortController();
    const isMac = navigator.platform.startsWith("Mac");
    async function editorRequest(body, signal) {
      const response = await fetch(editorRoute, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal
      });
      if (!response.ok) throw new Error(`Editor request failed: HTTP ${response.status}`);
      return response.json();
    }
    const installed = isMac ? editorRequest({ action: "capabilities" }, lifetime.signal).then((data) => (Array.isArray(data?.editors) ? data.editors : []).map((item) => ({ id: item.id, name: item.name || item.id, canFollow: item.canFollow === true }))).catch(() => []) : fetch("open-in-app/apps", { signal: lifetime.signal }).then((response) => response.ok ? response.json() : null).then((data) => Array.isArray(data?.apps) ? data.apps.filter((id) => id === "zed").map((id) => ({ id, name: "Zed", canFollow: false, openViaNative: true })) : [], () => []);
    function followMode(workspaceId2) {
      try {
        const unified = window.localStorage.getItem(workspaceFollowKey(workspaceId2));
        if (unified === "1") return "on";
        if (unified === "0") return "off";
        if (unified !== null) return null;
        const { available } = editorPreference.getSnapshot();
        let mode = "inherit";
        for (const { id } of available) {
          const saved = window.localStorage.getItem(followKey(id, workspaceId2)) ?? window.localStorage.getItem(legacyFollowKey(id, workspaceId2));
          if (saved === "1") return "on";
          if (saved === "0") mode = "off";
        }
        return mode;
      } catch {
        return null;
      }
    }
    function following(mode, defaultOn = globalFollow()) {
      return mode === "on" || mode === "inherit" && defaultOn === true;
    }
    function setFollowing(workspaceId2, mode) {
      if (mode !== "inherit") window.localStorage.setItem(workspaceFollowKey(workspaceId2), mode === "on" ? "1" : "0");
      const { available } = editorPreference.getSnapshot();
      for (const { id } of available) {
        window.localStorage.removeItem(followKey(id, workspaceId2));
        window.localStorage.removeItem(legacyFollowKey(id, workspaceId2));
      }
      if (mode === "inherit") window.localStorage.removeItem(workspaceFollowKey(workspaceId2));
    }
    function selectedEditor() {
      const { available, selected } = editorPreference.getSnapshot();
      return available.find((item) => item.id === selected) ?? null;
    }
    async function open(editorItem, workspaceId2, signal) {
      if (!editorItem.openViaNative) {
        return editorRequest({ action: "open", editor: editorItem.id, workspaceId: workspaceId2 }, signal);
      }
      const workspace = workspaces.getSnapshot().items.find((item) => item.workspaceId === workspaceId2);
      if (!workspace) throw new Error("Workspace no longer registered");
      const response = await fetch("open-in-app/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app: editorItem.id, path: workspace.path }),
        signal
      });
      if (!response.ok) throw new Error(`${editorItem.name} launch failed: HTTP ${response.status}`);
    }
    let removeMenu;
    void installed.then((available) => {
      if (lifetime.signal.aborted) return;
      editorPreference.setAvailable(available);
      if (available.length === 0) return;
      removeMenu = ctx.contextMenus.register({
        id: `${panel}-editors`,
        target: panel,
        order: 10,
        resolve: ({ workspaceId: workspaceId2 }) => {
          if (!workspaceId2) return [];
          const chosen = selectedEditor();
          if (!chosen) return [];
          const { id: editor, name, canFollow } = chosen;
          const variables = { editor: name };
          const items = [{
            id: `open-in-${editor}`,
            label: t("openInEditor", variables),
            separatorBefore: true,
            icon: { key: `${panel}.editor` },
            failureLabel: t("openInEditorFailed", variables),
            run: () => open(chosen, workspaceId2, lifetime.signal)
          }];
          if (canFollow) {
            const mode = followMode(workspaceId2);
            const global = globalFollow();
            const labels = {
              inherit: t(global === null ? "followUnavailable" : global ? "inheritFollowOn" : "inheritFollowOff"),
              on: t("enableEditorFollow"),
              off: t("disableEditorFollow")
            };
            items.push({
              id: `${editor}-follow`,
              label: t("followMenu", { mode: mode ? labels[mode] : t("followUnavailable") }),
              icon: { key: `${panel}.${following(mode, global) ? "link" : "unlink"}` },
              disabled: mode === null,
              children: Object.entries(labels).map(([id, label]) => ({
                id,
                label,
                disabled: id === mode || id === "inherit" && global === null,
                icon: id === mode ? { key: `${panel}.check` } : void 0,
                failureLabel: t("editorPreferenceFailed", variables),
                run: () => {
                  setFollowing(workspaceId2, id);
                  ctx.contextMenus.notify(t("followSaved", { mode: label }), true);
                }
              }))
            });
          }
          return items;
        }
      });
    });
    let sessionId;
    let workspaceId;
    let userSwitch = false;
    let cardEntry;
    let pending;
    let scheduled = false;
    function reconcile() {
      scheduled = false;
      if (lifetime.signal.aborted) return;
      const inConversation = layout.getSnapshot().activePanelId === null;
      const nextSession = Object.values(sessions.getSnapshot().byId).find((row) => (row.retainedBy.mainView ?? 0) > 0);
      const sessionChanged = nextSession?.id !== sessionId;
      if (sessionChanged) {
        sessionId = nextSession?.id;
        userSwitch = inConversation && document.hasFocus() && navigator.userActivation.isActive;
      }
      if (!inConversation) userSwitch = false;
      if (cardEntry && Date.now() - cardEntry.at > 2e3) cardEntry = void 0;
      const enteredWorkspaceId = inConversation && cardEntry && cardEntry.sessionId === sessionId ? cardEntry.workspaceId : void 0;
      if (enteredWorkspaceId !== void 0 || inConversation && sessionChanged && cardEntry && cardEntry.sessionId !== sessionId) {
        cardEntry = void 0;
      }
      const nextWorkspaceId = enteredWorkspaceId ?? (nextSession && workspaces.getSnapshot().items.find((item) => item.sessionIds.includes(nextSession.id))?.workspaceId);
      if (!inConversation || (nextWorkspaceId === void 0 ? sessionChanged : nextWorkspaceId !== workspaceId)) pending?.abort();
      if (nextWorkspaceId === void 0) return;
      const shouldOpen = inConversation && (enteredWorkspaceId !== void 0 || userSwitch && nextWorkspaceId !== workspaceId);
      workspaceId = nextWorkspaceId;
      userSwitch = false;
      const pref = editorPreference.getSnapshot();
      const current = pref.available.find((item) => item.id === pref.selected);
      if (!shouldOpen || pref.ready && (!current?.canFollow || !following(followMode(nextWorkspaceId)))) return;
      pending?.abort();
      const request = new AbortController();
      pending = request;
      void installed.then(async () => {
        if (request.signal.aborted) return;
        const chosen = selectedEditor();
        if (chosen?.canFollow && following(followMode(nextWorkspaceId))) {
          await editorRequest({ action: "follow", workspaceId: nextWorkspaceId, editors: [chosen.id] }, request.signal);
        }
      }).catch(() => {
        if (!request.signal.aborted) ctx.contextMenus.notify(t("editorFollowFailed"));
      }).finally(() => {
        if (pending === request) pending = void 0;
      });
    }
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(reconcile);
    }
    const initial = Object.values(sessions.getSnapshot().byId).find((row) => (row.retainedBy.mainView ?? 0) > 0);
    sessionId = initial?.id;
    reconcile();
    const stops = [sessions.subscribe(schedule), workspaces.subscribe(schedule), layout.subscribe(schedule)];
    editorNavigation.enter = (nextWorkspaceId, nextSessionId) => {
      cardEntry = { workspaceId: nextWorkspaceId, sessionId: nextSessionId, at: Date.now() };
      schedule();
    };
    editorNavigation.cancel = () => {
      cardEntry = void 0;
    };
    editorNavigation.open = async (nextWorkspaceId) => {
      const chosen = selectedEditor();
      if (!chosen) throw new Error("No editor selected");
      return open(chosen, nextWorkspaceId, lifetime.signal);
    };
    return () => {
      editorNavigation.enter = null;
      editorNavigation.cancel = null;
      editorNavigation.open = null;
      lifetime.abort();
      pending?.abort();
      removeMenu?.();
      editorPreference.reset();
      for (const stop of stops) stop();
    };
  }

  // src/client/environment.js
  var import_react8 = __toESM(require_react(), 1);

  // src/client/environment.css
  var environment_default = ".ddw-environment { display: grid; min-width: 0; gap: 8px; padding: 2px 6px 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }\n.ddw-environment ul { display: grid; gap: 6px; list-style: none; margin: 0; padding: 0; }\n.ddw-environment li, .ddw-env-actions, .ddw-env-flags { display: flex; align-items: center; flex-wrap: wrap; gap: 2px 8px; }\n.ddw-environment strong { color: var(--dsw-alias-label-primary); font-weight: 550; }\n.ddw-env-head, .ddw-env-head > span, .ddw-env-branch, .ddw-environment button { display: flex; align-items: center; gap: 4px; }\n.ddw-env-head { justify-content: space-between; }\n.ddw-env-head progress { width: 32px; height: 4px; accent-color: var(--dsw-alias-brand-primary); }\n.ddw-environment svg { flex: none; }\n.ddw-env-flags { flex-basis: 100%; font-size: 11px; }\n.ddw-env-commit { display: flex; align-items: baseline; gap: 5px; flex-basis: 100%; min-width: 0; font-size: 11px; color: var(--dsw-alias-label-secondary); }\n.ddw-env-commit code { flex: none; font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 10.5px; padding: 0 4px; border-radius: 4px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }\n.ddw-env-commit-subject { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.ddw-env-commit time { flex: none; font-variant-numeric: tabular-nums; opacity: .85; }\n.ddw-env-dirty { color: var(--dsw-alias-state-warn-primary); }\n.ddw-env-error { color: var(--dsw-alias-state-error-primary); }\n.ddw-environment button { border: 0; border-radius: 6px; background: transparent; padding: 5px; color: inherit; font: inherit; cursor: pointer; }\n.ddw-env-actions { gap: 6px; }\n.ddw-env-actions button { border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-primary); padding: 4px 7px; }\n.ddw-environment button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }\n.ddw-environment button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }\n.ddw-environment button:disabled { opacity: .6; cursor: wait; }\n.ddw-env-dialog { display: contents; color: var(--dsw-alias-label-primary); }\n.ddw-runtime { display: grid; gap: 6px; padding-top: 8px; margin-top: 4px; border-top: 1px solid var(--dsw-alias-border-l1); }\n.ddw-runtime-title, .ddw-runtime-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; }\n.ddw-runtime-meta { font-size: 11px; }\n.ddw-runtime-badge { display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 500; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }\n.ddw-runtime-state-running { color: var(--dsw-alias-state-success-primary, #22c55e); background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 12%, transparent); }\n.ddw-runtime-state-starting { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); }\n.ddw-runtime-state-failed, .ddw-runtime-state-unavailable { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }\n.ddw-runtime-reachable { color: var(--dsw-alias-state-success-primary, #15803d); }\n.ddw-runtime-note, .ddw-runtime-project { margin: 0; font-size: 11px; }\n.ddw-runtime-error { display: grid; gap: 4px; padding: 6px 8px; border-radius: 6px; background: var(--dsw-alias-bg-layer-2); }\n.ddw-runtime-error p { margin: 0; }\n.ddw-runtime-detail { margin: 0; padding: 6px; max-height: 120px; overflow: auto; font-size: 11px; line-height: 1.4; border-radius: 4px; background: var(--dsw-alias-bg-base); white-space: pre-wrap; word-break: break-all; }\n.ddw-runtime-link { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; padding: 4px 7px; color: var(--dsw-alias-label-primary); text-decoration: none; font: inherit; }\n.ddw-runtime-link:hover { background: var(--dsw-alias-bg-layer-2); }\n.ddw-runtime-confirm, .ddw-runtime-bind-panel { display: grid; gap: 6px; padding: 8px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }\n.ddw-runtime-confirm p { margin: 0; font-size: 11px; }\n.ddw-runtime-danger { border-color: var(--dsw-alias-state-error-primary) !important; color: var(--dsw-alias-state-error-primary) !important; }\n.ddw-runtime-bind-form { display: grid; gap: 6px; }\n.ddw-runtime-bind-form label { display: grid; gap: 3px; font-size: 11px; }\n.ddw-runtime-bind-form :is(select, input) { padding: 4px 6px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; }\n.ddw-runtime-mounts { display: grid; gap: 4px; }\n.ddw-runtime-mounts li { justify-content: space-between; font-size: 11px; }\n.ddw-runtime-mount-name { color: var(--dsw-alias-label-primary); font-weight: 500; }\n.ddw-runtime-tag { padding: 1px 5px; border-radius: 4px; border: 1px solid var(--dsw-alias-border-l1); font-size: 10px; }\n.ddw-runtime-tag-wt { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); }\n";

  // src/client/git-panel.js
  var import_react6 = __toESM(require_react(), 1);

  // src/client/delivery.js
  var import_react3 = __toESM(require_react(), 1);
  function report(data, action, t) {
    if (data.state === "choose-remote") return { tone: "warn", text: t("batchSkipRemote") };
    if (data.state !== "ready") {
      const unknown = ["network", "response"].includes(data.code);
      return { tone: "error", text: data.message || t(unknown ? "gitResultUnknown" : "gitActionFailed") };
    }
    if (action === "delivery-status") {
      const { mr, remoteSourceBranch, targetBranch } = data;
      const text = `${remoteSourceBranch} \u2192 ${targetBranch} \xB7 ` + (mr ? [
        `!${mr.iid} ${mr.state}`,
        mr.conflicts && t("deliveryConflict"),
        mr.pipeline ? `CI: ${mr.pipeline.status}` : t("pipelineMissing")
      ].filter(Boolean).join(" \xB7 ") : t("noMR"));
      return { text, mr, tone: mr?.conflicts || mr?.pipeline?.status === "failed" ? "warn" : "ok" };
    }
    if (data.preview) {
      const p = data.preview;
      if (action === "sync-base-preview") {
        const modeLabel = p.alreadyUpToDate ? t("syncAlreadyLatest") : t(p.mode === "fast-forward" ? "syncModeFastForward" : "syncModeMerge");
        const countLabel = !p.alreadyUpToDate && p.commitsTotal > 0 ? t("syncCommitCount", { n: p.commitsTotal }) : "";
        const text2 = [`${p.remote}/${p.baseBranch} \xB7 ${p.baseCommit.slice(0, 8)} \u2192 ${p.sourceBranch}`, modeLabel, countLabel].filter(Boolean).join(" \xB7 ");
        return { text: text2, preview: p.alreadyUpToDate ? void 0 : p, tone: p.alreadyUpToDate ? "skipped" : "ok" };
      }
      const merge = action === "merge-preview";
      if (merge && typeof p.alreadyUpToDate !== "boolean") return { tone: "error", text: t("simulationMissing") };
      const details = merge ? [t(p.alreadyUpToDate ? "noMerge" : "simulated"), p.dirty && t("localOnly")] : [
        p.ahead === null ? t("gitPushNoComparison") : t("gitPushAhead", { n: p.ahead }),
        p.behind > 0 && t("gitBehind", { n: p.behind }),
        p.upstreamNew && t("gitSetUpstream", { branch: `${p.remote}/${p.targetBranch}` })
      ];
      const text = [`${p.sourceBranch} \xB7 ${p.sourceCommit.slice(0, 8)} \u2192 ${p.remote}/${p.targetBranch}`, ...details].filter(Boolean).join(" \xB7 ");
      return { text, preview: p.alreadyUpToDate ? void 0 : p, tone: p.alreadyUpToDate ? "skipped" : "ok" };
    }
    const r = data.result;
    if (action === "fetch") return { tone: "ok", text: t("gitFetched", { remote: r.remote }) };
    if (action === "sync-base") {
      return {
        tone: r.alreadyUpToDate ? "skipped" : "ok",
        text: r.alreadyUpToDate ? t("syncUpToDate", { remote: r.remote, branch: r.baseBranch }) : t(r.mode === "fast-forward" ? "syncDoneFastForward" : "syncDoneMerge", {
          remote: r.remote,
          base: r.baseBranch,
          source: r.sourceBranch,
          commit: r.headCommit
        })
      };
    }
    if (action === "push") return {
      tone: r.upstreamError ? "warn" : "ok",
      text: [t("gitPushed", { remote: r.remote, branch: r.targetBranch }), r.upstreamError].filter(Boolean).join(" \xB7 ")
    };
    return { tone: "ok", text: t(r.alreadyUpToDate ? "mergeUpToDate" : "mergeDone", {
      remote: r.remote,
      source: r.sourceBranch,
      target: r.targetBranch,
      commit: r.targetCommit
    }) };
  }
  function BatchLine({ row }) {
    return (0, import_react3.createElement)(
      "li",
      { "data-tone": row.tone },
      (0, import_react3.createElement)("strong", null, row.label),
      (0, import_react3.createElement)("span", null, row.text),
      row.mr && (0, import_react3.createElement)("a", { href: row.mr.url, target: "_blank", rel: "noopener noreferrer" }, `!${row.mr.iid}`),
      row.mr?.pipeline?.url && (0, import_react3.createElement)("a", { href: row.mr.pipeline.url, target: "_blank", rel: "noopener noreferrer" }, "CI")
    );
  }
  function Delivery({ card, repositories, repositoryLabel, target, request, busy, loading, onStart, onEnd, onChanged, t }) {
    const { workspaceId } = card.workspace;
    const [excluded, setExcluded] = (0, import_react3.useState)(() => /* @__PURE__ */ new Set());
    const [round, setRound] = (0, import_react3.useState)(null);
    const [checks, setChecks] = (0, import_react3.useState)(() => /* @__PURE__ */ new Map());
    const [copy, setCopy] = (0, import_react3.useState)(null);
    const mounted = (0, import_react3.useRef)(true);
    (0, import_react3.useEffect)(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
      };
    }, []);
    const available = repositories.filter((repo) => !repo.unavailable);
    const selected = available.filter((repo) => !excluded.has(repo.repositoryId));
    const running = busy?.action === "batch";
    const locked = Boolean(busy) || loading;
    const rows = round?.rows ?? [];
    const isPreview = round?.action === "push-preview" || round?.action === "merge-preview" || round?.action === "sync-base-preview";
    const stale = (isPreview || round?.action === "delivery-status") && (round.source !== repositories || round.action === "merge-preview" && target !== round.target);
    const currentCopy = copy && copy.source === repositories && copy.target === target && copy.excluded === excluded;
    const confirmed = isPreview && !stale ? rows.filter((row) => row.preview && !excluded.has(row.id)) : [];
    if (!available.length && !round && !copy) return null;
    function select(ids) {
      setExcluded(new Set(ids));
      setCopy(null);
    }
    async function run(action) {
      if (locked) return;
      const writing = action === "push" || action === "merge" || action === "sync-base";
      const queue = writing ? confirmed : selected.map((repo) => ({ id: repo.repositoryId, label: repositoryLabel(repo), repo }));
      if (!queue.length) return;
      const current = {
        action,
        target,
        source: repositories,
        total: queue.length,
        done: 0,
        rows: (writing ? rows : queue).map((row) => ({
          ...row,
          preview: void 0,
          ...writing && !row.preview ? {} : queue.includes(row) ? { tone: "pending", text: t("batchPending") } : { tone: "skipped", text: t("batchSkipped") }
        }))
      };
      const publish = () => setRound({ ...current, rows: [...current.rows] });
      setCopy(null);
      onStart();
      publish();
      try {
        for (const item of queue) {
          if (!mounted.current) return;
          const { id, label, repo, preview } = item;
          const index = current.rows.findIndex((row) => row.id === id);
          const update = (patch) => {
            current.rows[index] = { ...current.rows[index], ...patch };
            publish();
          };
          current.name = label;
          const args = { action, workspaceId, repositoryId: id };
          if (writing) Object.assign(args, { remote: preview.remote, token: preview.token });
          if (action === "sync-base") args.baseBranch = preview.baseBranch;
          if (action === "merge" || action === "merge-preview") args.targetBranch = target;
          if (action === "merge-preview") args.simulate = true;
          if (action === "delivery-status") args.expectedBranch = repo.branch;
          const data = await request(args, (event) => {
            if (mounted.current) update({ text: t(`gitProgress.${event.step}`, event.params) });
          });
          if (!mounted.current) return;
          const result = report(data, action, t);
          current.done++;
          update(result);
          if (action === "delivery-status") setChecks((previous) => new Map(previous).set(id, { ...result, repo }));
        }
      } finally {
        if (mounted.current) {
          onEnd();
          if (writing || action === "fetch") onChanged();
        }
      }
    }
    async function copyReport() {
      const lines = selected.map((repo) => {
        const check = checks.get(repo.repositoryId);
        const valid = check?.repo === repo;
        return [
          repositoryLabel(repo),
          repo.branch ?? t("gitDetached"),
          repo.dirty && t("gitDirty"),
          valid ? check.text : t("notChecked"),
          valid && check.mr?.url,
          valid && check.mr?.pipeline?.url
        ].filter(Boolean).join(" \xB7 ");
      });
      const text = [card.title, `${t("gitTarget")}: ${target}`, ...lines].join("\n");
      const context = { source: repositories, target, excluded };
      try {
        await navigator.clipboard.writeText(text);
        setCopy({ ...context, ok: true });
      } catch {
        setCopy({ ...context, ok: false, text });
      }
    }
    const counts = { ok: 0, errors: 0, skipped: 0 };
    for (const row of rows) counts[row.tone === "ok" || row.tone === "skipped" ? row.tone : "errors"]++;
    const button = (action, label) => (0, import_react3.createElement)("button", {
      type: "button",
      className: "ddw-control ddw-control-sm",
      "data-ddw-batch": action,
      disabled: locked || !selected.length,
      onClick: () => {
        void run(action);
      }
    }, label);
    return (0, import_react3.createElement)(
      "details",
      { className: "ddw-delivery" },
      (0, import_react3.createElement)("summary", null, t("delivery")),
      (0, import_react3.createElement)(
        "div",
        { className: "ddw-actions", role: "group", "aria-label": t("selectRepos") },
        (0, import_react3.createElement)("label", null, (0, import_react3.createElement)("input", {
          type: "checkbox",
          disabled: locked || !available.length,
          checked: selected.length > 0 && selected.length === available.length,
          onChange: (event) => select(event.target.checked ? [] : available.map((item) => item.repositoryId))
        }), t("selectAllRepos")),
        available.map((repo) => (0, import_react3.createElement)("label", { key: repo.repositoryId }, (0, import_react3.createElement)("input", {
          type: "checkbox",
          disabled: locked,
          checked: !excluded.has(repo.repositoryId),
          "data-ddw-batch-repo": repo.repositoryId,
          onChange: (event) => {
            const next = new Set(excluded);
            if (event.target.checked) next.delete(repo.repositoryId);
            else next.add(repo.repositoryId);
            select(next);
          }
        }), repositoryLabel(repo)))
      ),
      (0, import_react3.createElement)(
        "div",
        { className: "ddw-actions" },
        button("fetch", t("batchFetch")),
        button("sync-base-preview", t("batchSyncBase")),
        button("push-preview", t("batchPush")),
        button("merge-preview", t("batchMerge", { branch: target })),
        button("delivery-status", t("checkDelivery")),
        (0, import_react3.createElement)("button", {
          type: "button",
          className: "ddw-control ddw-control-sm",
          disabled: locked || !selected.length,
          onClick: copyReport
        }, t("copyDelivery"))
      ),
      currentCopy && (0, import_react3.createElement)(
        "div",
        { role: "status" },
        t(copy.ok ? "copyDone" : "copyFailed"),
        !copy.ok && (0, import_react3.createElement)("textarea", { readOnly: true, value: copy.text, "aria-label": t("copyDelivery") })
      ),
      round && (0, import_react3.createElement)(
        "div",
        { role: "status", tabIndex: -1, "data-ddw-batch-result": true },
        running && (0, import_react3.createElement)("progress", { value: round.done, max: round.total }),
        t(running ? "batchProgress" : stale ? isPreview ? "deliveryStale" : "checkStale" : isPreview ? "batchDone" : "batchComplete", running || isPreview ? {
          name: round.name ?? "",
          done: round.done,
          total: round.total
        } : counts)
      ),
      !stale && rows.length > 0 && (0, import_react3.createElement)("ul", null, rows.map((row) => (0, import_react3.createElement)(BatchLine, { row, key: row.id }))),
      confirmed.length > 0 && !running && (0, import_react3.createElement)(
        "div",
        { className: "ddw-actions" },
        (0, import_react3.createElement)("span", { className: "ddw-meta" }, t("batchHint")),
        (0, import_react3.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", disabled: locked, onClick: () => setRound(null) }, t("gitCancel")),
        (0, import_react3.createElement)(
          "button",
          {
            type: "button",
            className: "ddw-control ddw-control-sm ddw-primary",
            disabled: locked,
            "data-ddw-confirm-batch": true,
            onClick: () => {
              const next = round.action === "push-preview" ? "push" : round.action === "sync-base-preview" ? "sync-base" : "merge";
              void run(next);
            }
          },
          t(round.action === "push-preview" ? "batchConfirmPush" : round.action === "sync-base-preview" ? "batchConfirmSyncBase" : "batchConfirmMerge", { n: confirmed.length })
        )
      )
    );
  }

  // src/client/git-history.js
  var import_react4 = __toESM(require_react(), 1);
  var actions = /* @__PURE__ */ new Map([["fetch", "gitFetch"], ["sync-base", "historySyncBase"], ["push", "gitPush"], ["merge", "historyMerge"], ["mr-open-or-create", "mrOpenOrCreate"]]);
  var outcomes = ["ok", "partial", "failed", "unknown", "created", "found", "unchanged"];
  function readHistory(key) {
    const raw = window.localStorage.getItem(key);
    const items = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(items) || !items.every((item) => actions.has(item?.action) && outcomes.includes(item.outcome) && Number.isFinite(item.time) && Number.isFinite(new Date(item.time).valueOf()) && typeof item.name === "string" && typeof item.detail === "string")) {
      throw new Error("Invalid Git history");
    }
    return items;
  }
  function summarize({ action }, data, name) {
    if (!actions.has(action) || data.preview || data.state === "choose-remote") return null;
    const { result, mr } = data;
    const outcome = data.state !== "ready" ? ["network", "response", "cancelled"].includes(data.code) ? "unknown" : "failed" : mr ? mr.created ? "created" : "found" : result.upstreamError ? "partial" : result.alreadyUpToDate ? "unchanged" : "ok";
    const detail = mr ? `!${mr.iid} \u2192 ${mr.target}` : action === "sync-base" && result ? `${[result.remote, result.baseBranch].filter(Boolean).join("/")} \u2192 ${result.sourceBranch}` : result ? [result.remote, result.targetBranch].filter(Boolean).join("/") : "";
    return { time: Date.now(), action, name, outcome, detail };
  }
  function useGitHistory(workspaceId) {
    const key = `dsh-panel.history:${workspaceId}`;
    const [history, setHistory] = (0, import_react4.useState)(() => {
      try {
        return { items: readHistory(key) };
      } catch {
        return { items: [], error: true };
      }
    });
    function record(body, data, name) {
      const entry = summarize(body, data, name);
      if (!entry) return;
      try {
        const items = [entry, ...readHistory(key)];
        window.localStorage.setItem(key, JSON.stringify(items));
        setHistory({ items });
      } catch {
        setHistory((previous) => ({ ...previous, error: true }));
      }
    }
    return { history, record };
  }
  function GitHistory({ history, t }) {
    return (0, import_react4.createElement)(
      "div",
      { className: "ddw-history" },
      history.error && (0, import_react4.createElement)("p", { role: "alert", className: "ddw-warn" }, t("historyStorageError")),
      history.items.length > 0 && (0, import_react4.createElement)(
        "details",
        { className: "ddw-delivery" },
        (0, import_react4.createElement)("summary", null, t("historyTitle", { n: history.items.length })),
        (0, import_react4.createElement)("ul", null, history.items.map(({ action, name, detail, outcome, time }, index) => (0, import_react4.createElement)(
          "li",
          {
            key: index,
            "data-tone": outcome === "failed" ? "error" : ["partial", "unknown"].includes(outcome) ? "warn" : "ok"
          },
          (0, import_react4.createElement)("strong", null, name),
          (0, import_react4.createElement)("span", null, [t(actions.get(action)), detail, t(`outcome.${outcome}`)].filter(Boolean).join(" \xB7 ")),
          (0, import_react4.createElement)("time", { dateTime: new Date(time).toISOString() }, new Date(time).toLocaleString())
        )))
      )
    );
  }

  // src/client/git-status.js
  var import_react5 = __toESM(require_react(), 1);
  function readStoredTarget(workspaceId) {
    try {
      return window.localStorage.getItem(gitTargetKey(workspaceId))?.trim() || "test";
    } catch {
      return "test";
    }
  }
  function formatChangeSummary(changes, t) {
    if (!changes) return "";
    return [
      changes.conflicted > 0 && t("gitConflictedCount", { n: changes.conflicted }),
      changes.staged > 0 && t("gitStagedCount", { n: changes.staged }),
      changes.unstaged > 0 && t("gitUnstagedCount", { n: changes.unstaged }),
      changes.untracked > 0 && t("gitUntrackedCount", { n: changes.untracked })
    ].filter(Boolean).join(" \xB7 ");
  }
  function formatCommitTime(iso, t, now = Date.now()) {
    if (!iso) return "";
    const at = Date.parse(iso);
    if (!Number.isFinite(at)) return "";
    const minutes = Math.max(0, Math.floor((now - at) / 6e4));
    if (minutes < 1) return t("recentTime.now");
    if (minutes < 60) return t("recentTime.minutes", { n: minutes });
    if (minutes < 24 * 60) return t("recentTime.hours", { n: Math.floor(minutes / 60) });
    const days = Math.floor(minutes / (24 * 60));
    if (days < 30) return t("recentTime.days", { n: days });
    if (days < 365) return t("recentTime.months", { n: Math.floor(days / 30) });
    return t("recentTime.years", { n: Math.floor(days / 365) });
  }
  async function readStatuses(workspaceId, signal, fresh = true, targetBranch) {
    const payload = { action: "status", workspaceId, fresh };
    if (workspaceId && targetBranch) payload.targetBranch = targetBranch;
    const response = await fetch(gitRoute, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal
    });
    const data = response.ok && await response.json();
    if (data?.state !== "ready" || !Array.isArray(data.repositories)) throw new Error("Git status unavailable");
    return workspaceId ? data.repositories.filter((item) => item.workspaceId === workspaceId) : data.repositories;
  }
  function useBoardGit(workspaces, ready) {
    const [states, setStates] = (0, import_react5.useState)(() => /* @__PURE__ */ new Map());
    const requests = (0, import_react5.useRef)(/* @__PURE__ */ new Map());
    const paths = (0, import_react5.useRef)(null);
    const registryKey = JSON.stringify(workspaces.map(({ workspaceId, path }) => [workspaceId, path]));
    async function refresh(workspaceId, fresh = true, targetBranch) {
      const ids = workspaceId ? [workspaceId] : workspaces.map((item) => item.workspaceId);
      if (!ids.length) return;
      const request = new AbortController();
      requests.current.get(workspaceId)?.abort();
      requests.current.set(workspaceId, request);
      setStates((previous) => {
        const next = new Map(previous);
        for (const id of ids) next.set(id, { rows: previous.get(id)?.rows, loading: true, request });
        return next;
      });
      let rows;
      try {
        rows = await readStatuses(workspaceId, request.signal, fresh, targetBranch);
      } catch {
        if (request.signal.aborted) return;
      }
      if (request.signal.aborted) return;
      requests.current.delete(workspaceId);
      const groups = new Map(ids.map((id) => [id, []]));
      for (const row of rows ?? []) groups.get(row.workspaceId)?.push(row);
      setStates((previous) => {
        const next = new Map(previous);
        for (const id of ids) {
          if (previous.get(id)?.request === request) next.set(id, rows ? { rows: groups.get(id) } : { error: true });
        }
        return next;
      });
    }
    (0, import_react5.useEffect)(() => () => {
      for (const request of requests.current.values()) request.abort();
      requests.current.clear();
      paths.current = null;
    }, []);
    (0, import_react5.useEffect)(() => {
      if (!ready) return;
      const old = paths.current;
      const current = new Map(workspaces.map((item) => [item.workspaceId, item.path]));
      paths.current = current;
      if (!old) {
        void refresh(void 0, false);
        return;
      }
      setStates((previous) => new Map([...previous].filter(([id]) => current.has(id) && current.get(id) === old.get(id))));
      for (const [id, path] of current) if (path !== old.get(id)) void refresh(id);
    }, [ready, registryKey]);
    return { states, refresh, loading: [...states.values()].some((entry) => entry.loading) };
  }

  // src/client/git-panel.js
  var progressType = "application/x-ndjson";
  var incompleteResponse = { state: "error", code: "response" };
  async function gitRequest(body, onProgress) {
    try {
      const response = await fetch(gitRoute, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: progressType },
        body: JSON.stringify(body)
      });
      if (!response.ok) {
        const error = await response.json();
        return error?.state === "error" ? error : incompleteResponse;
      }
      if (response.headers.get("content-type")?.split(";")[0] !== progressType || !response.body) return incompleteResponse;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) return incompleteResponse;
          pending += decoder.decode(value, { stream: true });
          const lines = pending.split("\n");
          pending = lines.pop();
          for (const line of lines) {
            const event = JSON.parse(line);
            if (event?.type === "progress" && typeof event.step === "string") onProgress(event);
            else if (event?.type === "result" && typeof event.data?.state === "string") return event.data;
            else return incompleteResponse;
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch {
      return { state: "error", code: "network" };
    }
  }
  async function gitReadRequest(body, signal) {
    try {
      const response = await fetch(gitRoute, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
        signal
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) return data?.state === "error" ? data : incompleteResponse;
      return data?.state === "ready" ? data : incompleteResponse;
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) return { state: "aborted" };
      return { state: "error", code: "network" };
    }
  }
  function CopyButton({ value, label, copiedLabel, children, className = "ddw-git-copy" }) {
    const [copied, setCopied] = (0, import_react6.useState)(false);
    const timerRef = (0, import_react6.useRef)(null);
    (0, import_react6.useEffect)(() => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    }, []);
    async function copy(event) {
      event.stopPropagation();
      try {
        await navigator.clipboard?.writeText?.(value);
        setCopied(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopied(false), 1500);
      } catch {
      }
    }
    const title = copied ? copiedLabel : label;
    return (0, import_react6.createElement)(
      "button",
      {
        type: "button",
        className,
        title,
        "aria-label": title,
        onClick: copy
      },
      children ?? (0, import_react6.createElement)(Icon, { name: copied ? "check" : "copy", size: 12 }),
      children && (0, import_react6.createElement)(Icon, { name: copied ? "check" : "copy", size: 11 })
    );
  }
  function CommitSummaryLine({ commit, t, copyLabel, copiedLabel }) {
    const age = formatCommitTime(commit.committedAt, t);
    const detailTitle = [commit.hash, commit.subject, commit.author, commit.committedAt].filter(Boolean).join(" \xB7 ");
    return (0, import_react6.createElement)(
      "div",
      { className: "ddw-git-commit-line", title: detailTitle },
      (0, import_react6.createElement)(CopyButton, {
        value: commit.shortHash,
        label: copyLabel,
        copiedLabel,
        className: "ddw-git-hash-btn"
      }, (0, import_react6.createElement)("code", null, commit.shortHash)),
      (0, import_react6.createElement)("span", { className: "ddw-git-commit-subject" }, commit.subject || t("gitNoSubject")),
      commit.author && (0, import_react6.createElement)("span", { className: "ddw-meta ddw-git-commit-author" }, commit.author),
      age && (0, import_react6.createElement)("time", { className: "ddw-meta ddw-git-commit-time", dateTime: commit.committedAt }, age)
    );
  }
  function PreviewCommits({ preview, kind, t }) {
    const isPush = kind === "push";
    const isSync = kind === "sync";
    const { commits, commitsTotal, headCommit } = preview;
    if (Array.isArray(commits)) {
      if (commits.length === 0) {
        return (0, import_react6.createElement)(
          "p",
          { className: "ddw-meta ddw-git-preview-empty" },
          t(isSync ? "syncUpToDateHint" : isPush ? "gitPreviewNoNewCommits" : "mergePreviewUpToDate")
        );
      }
      const total = commitsTotal ?? commits.length;
      const titleKey = isSync ? "syncPreviewCommits" : isPush ? "gitPreviewPushCommits" : "gitPreviewMergeCommits";
      return (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-preview-commits" },
        (0, import_react6.createElement)(
          "div",
          { className: "ddw-git-preview-commits-head" },
          (0, import_react6.createElement)("span", { className: "ddw-meta" }, t(titleKey, { n: total })),
          total > commits.length && (0, import_react6.createElement)(
            "span",
            { className: "ddw-meta" },
            t("gitPreviewCommitsCapped", { shown: commits.length, total })
          )
        ),
        (0, import_react6.createElement)("ul", { className: "ddw-git-commit-ul" }, ...commits.map((commit) => {
          const age = formatCommitTime(commit.committedAt, t);
          return (0, import_react6.createElement)(
            "li",
            { key: commit.hash, className: "ddw-git-commit-row" },
            (0, import_react6.createElement)("code", { title: commit.hash }, commit.shortHash),
            (0, import_react6.createElement)("span", { className: "ddw-git-commit-subject", title: commit.subject }, commit.subject || t("gitNoSubject")),
            commit.author && (0, import_react6.createElement)("span", { className: "ddw-meta" }, commit.author),
            age && (0, import_react6.createElement)("time", { className: "ddw-meta", dateTime: commit.committedAt }, age)
          );
        }))
      );
    }
    if (!headCommit && (isPush || isSync)) return null;
    return (0, import_react6.createElement)(
      "div",
      { className: "ddw-git-preview-commits" },
      headCommit && (0, import_react6.createElement)(CommitSummaryLine, {
        commit: headCommit,
        t,
        copyLabel: t("gitCopyHash"),
        copiedLabel: t("gitCopied")
      }),
      !isPush && !isSync && commits === null && (0, import_react6.createElement)("p", { className: "ddw-meta ddw-git-preview-empty" }, t("mergePreviewTargetNotLocal"))
    );
  }
  function CommitFilesList({ workspaceId, repositoryId, hash, cache, onLoaded, t }) {
    const entry = cache[hash];
    (0, import_react6.useEffect)(() => {
      if (entry) return;
      const controller = new AbortController();
      onLoaded(hash, { state: "loading" });
      void gitReadRequest({ action: "commit-files", workspaceId, repositoryId, commit: hash }, controller.signal).then((data) => {
        if (controller.signal.aborted || data.state === "aborted") return;
        if (data.state === "ready") onLoaded(hash, { state: "ready", files: data.files ?? [] });
        else onLoaded(hash, { state: "error", message: data.message || t("gitCommitFilesFailed") });
      });
      return () => controller.abort();
    }, [workspaceId, repositoryId, hash, entry]);
    if (!entry || entry.state === "loading") {
      return (0, import_react6.createElement)("p", { className: "ddw-meta ddw-git-substatus", role: "status" }, t("gitLoadingFiles"));
    }
    if (entry.state === "error") {
      return (0, import_react6.createElement)("p", { className: "ddw-error ddw-git-substatus", role: "alert" }, entry.message);
    }
    if (!entry.files.length) {
      return (0, import_react6.createElement)("p", { className: "ddw-meta ddw-git-substatus" }, t("gitCommitNoFiles"));
    }
    return (0, import_react6.createElement)("ul", { className: "ddw-git-file-list ddw-git-commit-files" }, ...entry.files.map((file, index) => (0, import_react6.createElement)(
      "li",
      { key: `${file.path}:${index}`, className: "ddw-git-file-row" },
      (0, import_react6.createElement)("span", { className: `ddw-git-file-badge ddw-git-status-${file.status.toLowerCase()}` }, file.status),
      (0, import_react6.createElement)(
        "span",
        { className: "ddw-git-file-path", title: file.origPath ? `${file.origPath} \u2192 ${file.path}` : file.path },
        file.origPath ? `${file.origPath} \u2192 ${file.path}` : file.path
      ),
      file.binary ? (0, import_react6.createElement)("span", { className: "ddw-meta ddw-git-file-stat" }, t("gitBinaryFile")) : (0, import_react6.createElement)(
        "span",
        { className: "ddw-git-file-stat" },
        file.additions > 0 && (0, import_react6.createElement)("span", { className: "ddw-git-stat-add" }, `+${file.additions}`),
        file.deletions > 0 && (0, import_react6.createElement)("span", { className: "ddw-git-stat-del" }, `-${file.deletions}`)
      )
    )));
  }
  function RepoCommitsView({ workspaceId, repository, t }) {
    const { repositoryId } = repository;
    const refreshKey = `${repository.branch ?? ""}:${repository.headCommit?.hash ?? ""}:${repository.ahead ?? ""}:${repository.behind ?? ""}`;
    const [state, setState] = (0, import_react6.useState)({ status: "loading" });
    const [tab, setTab] = (0, import_react6.useState)("recent");
    const [expanded, setExpanded] = (0, import_react6.useState)(() => /* @__PURE__ */ new Set());
    const [filesCache, setFilesCache] = (0, import_react6.useState)({});
    (0, import_react6.useEffect)(() => {
      const controller = new AbortController();
      setState({ status: "loading" });
      void gitReadRequest({ action: "commits", workspaceId, repositoryId, limit: 20 }, controller.signal).then((data) => {
        if (controller.signal.aborted || data.state === "aborted") return;
        if (data.state === "ready") setState({ status: "ready", data });
        else setState({ status: "error", message: data.message || t("gitCommitsFailed") });
      });
      return () => controller.abort();
    }, [workspaceId, repositoryId, refreshKey]);
    function toggleCommit(hash) {
      setExpanded((previous) => {
        const next = new Set(previous);
        if (next.has(hash)) next.delete(hash);
        else next.add(hash);
        return next;
      });
    }
    function cacheFiles(hash, value) {
      setFilesCache((previous) => ({ ...previous, [hash]: value }));
    }
    if (state.status === "loading") {
      return (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-inspector", "data-ddw-commits": repositoryId },
        (0, import_react6.createElement)("p", { className: "ddw-meta ddw-git-substatus", role: "status" }, t("gitLoadingCommits"))
      );
    }
    if (state.status === "error") {
      return (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-inspector", "data-ddw-commits": repositoryId },
        (0, import_react6.createElement)("p", { className: "ddw-error ddw-git-substatus", role: "alert" }, state.message)
      );
    }
    const { recent = [], branchCommits } = state.data;
    const activeTab = tab === "branch" && branchCommits ? "branch" : "recent";
    const list = activeTab === "branch" ? branchCommits.commits : recent;
    return (0, import_react6.createElement)(
      "div",
      { className: "ddw-git-inspector", "data-ddw-commits": repositoryId },
      (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-inspector-head" },
        (0, import_react6.createElement)(
          "div",
          { className: "ddw-git-tabs", role: "tablist", "aria-label": t("gitCommits") },
          (0, import_react6.createElement)("button", {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === "recent",
            className: `ddw-git-tab${activeTab === "recent" ? " is-active" : ""}`,
            onClick: () => setTab("recent")
          }, t("gitRecentCommits", { n: recent.length })),
          branchCommits && (0, import_react6.createElement)("button", {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === "branch",
            className: `ddw-git-tab${activeTab === "branch" ? " is-active" : ""}`,
            onClick: () => setTab("branch")
          }, t("gitBranchCommits", { base: branchCommits.baseRef, n: branchCommits.total }))
        ),
        activeTab === "branch" && branchCommits.total > branchCommits.commits.length && (0, import_react6.createElement)("span", { className: "ddw-meta" }, t("gitPreviewCommitsCapped", {
          shown: branchCommits.commits.length,
          total: branchCommits.total
        }))
      ),
      list.length === 0 ? (0, import_react6.createElement)(
        "p",
        { className: "ddw-meta ddw-git-substatus" },
        t(activeTab === "branch" ? "gitNoBranchCommits" : "gitNoCommits")
      ) : (0, import_react6.createElement)("ul", { className: "ddw-git-commit-ul" }, ...list.map((commit) => {
        const isOpen = expanded.has(commit.hash);
        const age = formatCommitTime(commit.committedAt, t);
        return (0, import_react6.createElement)(
          "li",
          { key: commit.hash, className: "ddw-git-commit-item" },
          (0, import_react6.createElement)(
            "div",
            { className: "ddw-git-commit-row" },
            (0, import_react6.createElement)(
              "button",
              {
                type: "button",
                className: "ddw-git-commit-toggle",
                "aria-expanded": isOpen,
                "data-ddw-commit-toggle": commit.shortHash,
                onClick: () => toggleCommit(commit.hash)
              },
              (0, import_react6.createElement)("code", { title: commit.hash }, commit.shortHash),
              (0, import_react6.createElement)("span", { className: "ddw-git-commit-subject", title: commit.subject }, commit.subject || t("gitNoSubject")),
              commit.pushed === false && (0, import_react6.createElement)("span", { className: "ddw-git-chip ddw-warn" }, t("gitUnpushed")),
              commit.author && (0, import_react6.createElement)("span", { className: "ddw-meta ddw-git-commit-author" }, commit.author),
              age && (0, import_react6.createElement)("time", { className: "ddw-meta ddw-git-commit-time", dateTime: commit.committedAt }, age)
            ),
            (0, import_react6.createElement)(CopyButton, {
              value: commit.shortHash,
              label: t("gitCopyHash"),
              copiedLabel: t("gitCopied")
            })
          ),
          isOpen && (0, import_react6.createElement)(CommitFilesList, {
            workspaceId,
            repositoryId,
            hash: commit.hash,
            cache: filesCache,
            onLoaded: cacheFiles,
            t
          })
        );
      }))
    );
  }
  function changeBadges(file, t) {
    const badges = [];
    if (file.conflicted) {
      badges.push({ key: "conflicted", text: t("gitFileConflicted"), cls: "ddw-git-status-u" });
    } else if (file.untracked) {
      badges.push({ key: "untracked", text: t("gitFileUntracked"), cls: "ddw-git-status-q" });
    } else {
      if (file.staged) {
        badges.push({ key: "staged", text: `${t("gitFileStaged")} ${file.indexStatus}`, cls: "ddw-git-status-a" });
      }
      if (file.unstaged) {
        badges.push({ key: "unstaged", text: `${t("gitFileUnstaged")} ${file.worktreeStatus}`, cls: "ddw-git-status-m" });
      }
    }
    return badges;
  }
  function RepoChangesView({ workspaceId, repository, t }) {
    const { repositoryId } = repository;
    const refreshKey = JSON.stringify([repository.dirty, repository.changes, repository.headCommit?.hash]);
    const [state, setState] = (0, import_react6.useState)({ status: "loading" });
    (0, import_react6.useEffect)(() => {
      const controller = new AbortController();
      setState({ status: "loading" });
      void gitReadRequest({ action: "changes", workspaceId, repositoryId }, controller.signal).then((data) => {
        if (controller.signal.aborted || data.state === "aborted") return;
        if (data.state === "ready") setState({ status: "ready", data });
        else setState({ status: "error", message: data.message || t("gitChangesFailed") });
      });
      return () => controller.abort();
    }, [workspaceId, repositoryId, refreshKey]);
    if (state.status === "loading") {
      return (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-inspector", "data-ddw-changes": repositoryId },
        (0, import_react6.createElement)("p", { className: "ddw-meta ddw-git-substatus", role: "status" }, t("gitLoadingChanges"))
      );
    }
    if (state.status === "error") {
      return (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-inspector", "data-ddw-changes": repositoryId },
        (0, import_react6.createElement)("p", { className: "ddw-error ddw-git-substatus", role: "alert" }, state.message)
      );
    }
    const { files = [], summary } = state.data;
    const summaryText = formatChangeSummary(summary, t);
    return (0, import_react6.createElement)(
      "div",
      { className: "ddw-git-inspector", "data-ddw-changes": repositoryId },
      (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-inspector-head" },
        (0, import_react6.createElement)("strong", null, t("gitChangedFiles", { n: files.length })),
        summaryText && (0, import_react6.createElement)("span", { className: "ddw-meta" }, summaryText)
      ),
      files.length === 0 ? (0, import_react6.createElement)("p", { className: "ddw-meta ddw-git-substatus" }, t("gitClean")) : (0, import_react6.createElement)("ul", { className: "ddw-git-file-list" }, ...files.map((file, index) => (0, import_react6.createElement)(
        "li",
        { key: `${file.path}:${index}`, className: "ddw-git-file-row" },
        (0, import_react6.createElement)("span", { className: "ddw-git-file-badges" }, ...changeBadges(file, t).map((badge) => (0, import_react6.createElement)("span", { key: badge.key, className: `ddw-git-file-badge ${badge.cls}` }, badge.text))),
        (0, import_react6.createElement)(
          "span",
          { className: "ddw-git-file-path", title: file.origPath ? `${file.origPath} \u2192 ${file.path}` : file.path },
          file.origPath ? `${file.origPath} \u2192 ${file.path}` : file.path
        )
      )))
    );
  }
  var progressByAction = {
    fetch: "gitFetching",
    "push-preview": "gitPreflighting",
    push: "gitPushing",
    "sync-base-preview": "gitPreflighting",
    "sync-base": "gitSyncing",
    "mr-open-or-create": "mrWorking",
    "merge-preview": "gitPreflighting",
    merge: "mergeRunning"
  };
  function GitProgressLog({ trace, busy, showRepository = false, t }) {
    const logRef = (0, import_react6.useRef)(null);
    const active = Boolean(busy);
    (0, import_react6.useEffect)(() => {
      const log = logRef.current;
      if (!log) return;
      log.scrollTop = log.scrollHeight;
      if (active) log.scrollIntoView({ block: "nearest" });
    }, [active, trace.entries.length]);
    const title = showRepository ? `${trace.repository} \xB7 ${t("gitProgressLog")}` : t("gitProgressLog");
    return (0, import_react6.createElement)(
      "div",
      { className: "ddw-git-log" },
      (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-log-header" },
        (0, import_react6.createElement)("strong", null, title),
        (0, import_react6.createElement)(
          "span",
          { className: "ddw-git-progress", role: "status" },
          busy ? (0, import_react6.createElement)("progress", { "aria-label": t("gitBusy") }) : null,
          t(busy ? progressByAction[busy.action] : "ended")
        )
      ),
      (0, import_react6.createElement)(
        "ol",
        { className: "ddw-git-log-list", ref: logRef, role: "log", "aria-label": title },
        ...trace.entries.map(({ step, params, tone, at }, index) => (0, import_react6.createElement)(
          "li",
          {
            key: index,
            className: tone === "warn" ? "ddw-warn" : void 0
          },
          (0, import_react6.createElement)("time", { dateTime: new Date(at).toISOString() }, new Date(at).toLocaleTimeString([], { hour12: false })),
          (0, import_react6.createElement)("span", null, t(`gitProgress.${step}`, params))
        ))
      )
    );
  }
  function RemoteChoice({ action, remotes, onRequest, onCancel, t }) {
    const [remote, setRemote] = (0, import_react6.useState)("");
    return (0, import_react6.createElement)(
      "form",
      {
        className: "ddw-git-detail ddw-git-detail-actions",
        onSubmit: (event) => {
          event.preventDefault();
          if (remote) onRequest(action, { remote });
        }
      },
      (0, import_react6.createElement)(
        "label",
        { className: "ddw-git-target" },
        t("gitChooseRemote"),
        (0, import_react6.createElement)(
          "select",
          { value: remote, onChange: (event) => setRemote(event.target.value) },
          (0, import_react6.createElement)("option", { value: "", disabled: true }, t("gitSelectRemote")),
          ...remotes.map((name) => (0, import_react6.createElement)("option", { key: name, value: name }, name))
        )
      ),
      (0, import_react6.createElement)(
        "button",
        { type: "submit", className: "ddw-control ddw-control-sm", disabled: !remote },
        t(action === "fetch" ? "gitFetch" : action === "sync-base-preview" ? "syncPreflight" : "gitPreflightPush")
      ),
      (0, import_react6.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", onClick: onCancel }, t("gitCancel"))
    );
  }
  function GitPreview({ action, preview, onRequest, onCancel, title, t }) {
    const { sourceBranch, sourceCommit, targetBranch, remote, token } = preview;
    if (action === "mr-open-or-create") {
      return (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-detail", role: "group", "aria-label": t("mrReview") },
        (0, import_react6.createElement)("strong", { className: "ddw-warn" }, t("mrReview")),
        (0, import_react6.createElement)("div", { className: "ddw-git-preview-refs" }, `${remote}/${preview.remoteSourceBranch} \u2192 ${targetBranch}`),
        (0, import_react6.createElement)("div", null, t("gitProgress.mrRemoteDiffers", { localCommit: sourceCommit.slice(0, 8), remoteCommit: preview.remoteCommit.slice(0, 8) })),
        (0, import_react6.createElement)(
          "div",
          { className: "ddw-git-detail-actions" },
          (0, import_react6.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", onClick: onCancel }, t("gitCancel")),
          (0, import_react6.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", onClick: () => onRequest("push-preview") }, t("gitPreflightPush")),
          (0, import_react6.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-control-sm ddw-primary",
            onClick: () => onRequest(action, { expectedBranch: sourceBranch, title, token })
          }, t("mrUseRemote"))
        )
      );
    }
    if (action === "sync-base-preview") {
      const baseRef = `${remote}/${preview.baseBranch}`;
      const modeHint = preview.mode === "up-to-date" ? t("syncUpToDateHint") : preview.mode === "fast-forward" ? t("syncFastForwardHint", { ref: baseRef }) : t("syncMergeHint", { ref: baseRef });
      return (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-detail", role: "group", "aria-label": t("syncPreflight") },
        (0, import_react6.createElement)("strong", null, t("syncPreflight")),
        (0, import_react6.createElement)(
          "div",
          { className: "ddw-git-preview-refs" },
          baseRef,
          " \xB7 ",
          (0, import_react6.createElement)("code", { title: preview.baseCommit }, preview.baseCommit.slice(0, 8)),
          " \u2192 ",
          sourceBranch
        ),
        (0, import_react6.createElement)("div", { className: "ddw-meta" }, modeHint),
        !preview.alreadyUpToDate && (0, import_react6.createElement)(PreviewCommits, { preview, kind: "sync", t }),
        (0, import_react6.createElement)(
          "div",
          { className: "ddw-git-detail-actions" },
          !preview.alreadyUpToDate && (0, import_react6.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-control-sm ddw-primary",
            onClick: () => onRequest("sync-base", { remote, baseBranch: preview.baseBranch, token })
          }, t("syncConfirm")),
          (0, import_react6.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", onClick: onCancel }, t("gitCancel"))
        )
      );
    }
    const target = `${remote}/${targetBranch}`;
    const isPush = action === "push-preview";
    const confirmAction = isPush ? "push" : "merge";
    const confirmArgs = isPush ? { remote, token } : { targetBranch, remote, token };
    return (0, import_react6.createElement)(
      "div",
      { className: "ddw-git-detail", role: "group", "aria-label": t("gitPreflight") },
      (0, import_react6.createElement)("strong", null, t(isPush ? "gitPreflightPush" : "mergePreflight")),
      (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-preview-refs" },
        sourceBranch,
        " \xB7 ",
        (0, import_react6.createElement)("code", { title: sourceCommit }, sourceCommit.slice(0, 8)),
        " \u2192 ",
        target
      ),
      isPush && (0, import_react6.createElement)(
        "div",
        { className: "ddw-meta" },
        preview.ahead === null ? t("gitPushNoComparison") : t("gitPushAhead", { n: preview.ahead }),
        preview.behind > 0 ? ` \xB7 ${t("gitBehind", { n: preview.behind })}` : null
      ),
      isPush && preview.upstreamNew && (0, import_react6.createElement)("div", null, t("gitSetUpstream", { branch: target })),
      !isPush && (0, import_react6.createElement)(
        "div",
        { className: preview.dirty ? "ddw-warn" : "ddw-meta" },
        t(preview.dirty ? "mergeDirtyHint" : "mergeCommittedHint")
      ),
      (0, import_react6.createElement)(PreviewCommits, { preview, kind: isPush ? "push" : "merge", t }),
      (0, import_react6.createElement)(
        "div",
        { className: "ddw-git-detail-actions" },
        (0, import_react6.createElement)("button", {
          type: "button",
          className: "ddw-control ddw-control-sm ddw-primary",
          onClick: () => onRequest(confirmAction, confirmArgs)
        }, t(isPush ? "gitPushConfirm" : "mergeConfirm")),
        (0, import_react6.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", onClick: onCancel }, t("gitCancel"))
      )
    );
  }
  function ActionNotice({ notice, showRepository = false, t }) {
    const { tone, repository, text, mrURL } = notice;
    const color = tone === "error" ? "ddw-error" : tone === "warn" ? "ddw-warn" : "ddw-meta";
    return (0, import_react6.createElement)(
      "p",
      { role: tone === "error" ? "alert" : "status", className: `ddw-git-message ${color}` },
      showRepository ? `${repository}: ` : null,
      text,
      mrURL && (0, import_react6.createElement)("button", {
        type: "button",
        className: "ddw-control ddw-control-sm",
        onClick: () => window.open(mrURL, "_blank", "noopener")
      }, t("mrOpen"))
    );
  }
  function GitPanel({ card, statuses, loading, statusError, onClose, onChanged, t }) {
    const workspaceId = card.workspace.workspaceId;
    const [targetBranch, setTargetBranch] = (0, import_react6.useState)(() => {
      try {
        return window.localStorage.getItem(gitTargetKey(workspaceId)) || "test";
      } catch {
        return "test";
      }
    });
    const [busy, setBusy] = (0, import_react6.useState)(null);
    const [trace, setTrace] = (0, import_react6.useState)(null);
    const [notice, setNotice] = (0, import_react6.useState)(null);
    const [requests, setRequests] = (0, import_react6.useState)({});
    const [followUp, setFollowUp] = (0, import_react6.useState)(null);
    const [inspectors, setInspectors] = (0, import_react6.useState)({});
    const dialogRef = (0, import_react6.useRef)(null);
    const closeRef = (0, import_react6.useRef)(null);
    const followUpRef = (0, import_react6.useRef)(null);
    const triggerRef = (0, import_react6.useRef)(null);
    const batchFocus = (0, import_react6.useRef)(false);
    const repositories = statuses ?? [];
    const target = targetBranch.trim() || "test";
    const failed = statusError === true && repositories.length === 0;
    const { history, record } = useGitHistory(workspaceId);
    function toggleInspector(repositoryId, panelKind) {
      setInspectors((previous) => ({
        ...previous,
        [repositoryId]: previous[repositoryId] === panelKind ? null : panelKind
      }));
    }
    async function request(body, onProgress) {
      const repository = repositories.find((item) => item.repositoryId === body.repositoryId);
      const data = await gitRequest(body, onProgress);
      record(body, data, repositoryLabel(repository));
      return data;
    }
    function repositoryLabel(repository) {
      return repositories.some((item) => item.name === repository.name && item.repositoryId !== repository.repositoryId) ? `${repository.name} (${repository.repositoryId})` : repository.name;
    }
    function updateTargetBranch(value) {
      setTargetBranch(value);
      if (followUp?.action === "merge-preview") {
        triggerRef.current = null;
        setFollowUp(null);
      }
      try {
        const trimmed = value.trim();
        if (trimmed && trimmed !== "test") window.localStorage.setItem(gitTargetKey(workspaceId), trimmed);
        else window.localStorage.removeItem(gitTargetKey(workspaceId));
      } catch {
      }
    }
    (0, import_react6.useEffect)(() => {
      if (busy) dialogRef.current?.focus();
      else if (batchFocus.current) {
        batchFocus.current = false;
        dialogRef.current?.querySelector("[data-ddw-batch-result]")?.focus();
      } else if (followUp) followUpRef.current?.focus();
      else if (triggerRef.current?.isConnected) triggerRef.current.focus();
      else if (!dialogRef.current?.contains(document.activeElement) || document.activeElement === dialogRef.current) closeRef.current?.focus();
    }, [busy, followUp]);
    (0, import_react6.useEffect)(() => {
      if (!dialogRef.current?.contains(document.activeElement)) dialogRef.current?.focus();
    }, [loading, statuses]);
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.stopPropagation();
        if (!busy) {
          if (followUp) setFollowUp(null);
          else onClose();
        }
        return;
      }
      if (event.key !== "Tab") return;
      const controls = [...event.currentTarget.querySelectorAll("button:enabled, input:enabled, select:enabled, summary, a[href], textarea:enabled")].filter((element) => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls.at(-1);
      const active = document.activeElement;
      if (!first || active === event.currentTarget || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        const next = event.shiftKey ? last : first;
        next?.focus();
      }
    }
    async function runAction(repository, action, args = {}, continuation = false) {
      const { repositoryId } = repository;
      const label = repositoryLabel(repository);
      if (!continuation) setTrace({ repositoryId, repository: label, entries: [] });
      setBusy({ repositoryId, action });
      setNotice(null);
      setFollowUp(null);
      const data = await request({ action, workspaceId, repositoryId, ...args }, (event) => {
        const entry = { ...event, at: Date.now() };
        setTrace((current) => ({ ...current, entries: [...current.entries, entry] }));
      });
      setBusy(null);
      const show = (tone, text, mrURL) => setNotice({ repositoryId, repository: label, tone, text, mrURL });
      if (data.state === "choose-remote") {
        setFollowUp({ repositoryId, action, remotes: data.remotes });
        return;
      }
      if (data.state !== "ready") {
        const unknown = data.code === "network" || data.code === "response";
        show("error", data.message || t(unknown ? "gitResultUnknown" : "gitActionFailed"));
        if (["source_changed", "preview_stale", "metadata_unavailable"].includes(data.code)) onChanged?.(target);
        return;
      }
      if (data.preview) {
        setFollowUp({ repositoryId, action, preview: data.preview });
        if (data.preview.sourceBranch !== repository.branch) onChanged?.(target);
        return;
      }
      if (action === "mr-open-or-create") {
        setRequests((current) => ({ ...current, [repositoryId]: { branch: data.sourceBranch, mr: data.mr } }));
        const text = t(data.mr.created ? "mrCreated" : "mrFound", { iid: data.mr.iid });
        show("ok", `${text} \xB7 ${t("mrBranchUsed", { branch: data.sourceBranch })}`, data.mr.url);
        window.open(data.mr.url, "_blank", "noopener");
        onChanged?.(target);
        return;
      }
      const result = data.result;
      if (action === "fetch") {
        show("ok", t("gitFetched", { remote: result.remote }));
      } else if (action === "push") {
        const text = t("gitPushed", { remote: result.remote, branch: result.targetBranch });
        show(result.upstreamError ? "warn" : "ok", result.upstreamError ? `${text} ${result.upstreamError}` : text);
      } else if (action === "sync-base") {
        show("ok", result.alreadyUpToDate ? t("syncUpToDate", { remote: result.remote, branch: result.baseBranch }) : t(result.mode === "fast-forward" ? "syncDoneFastForward" : "syncDoneMerge", {
          remote: result.remote,
          base: result.baseBranch,
          source: result.sourceBranch,
          commit: result.headCommit
        }));
      } else if (action === "merge") {
        show("ok", result.alreadyUpToDate ? t("mergeUpToDate", { remote: result.remote, target: result.targetBranch }) : t("mergeDone", { source: result.sourceBranch, remote: result.remote, target: result.targetBranch, commit: result.targetCommit }));
      }
      onChanged?.(target);
    }
    function statusLine(status) {
      if (status.unavailable) return status.reason || t("gitUnavailable");
      return status.branch ?? t("gitDetached");
    }
    const title = t("gitPanelTitle");
    const dirtyCount = repositories.filter((item) => !item.unavailable && item.dirty).length;
    const missingTraceRow = trace && !repositories.some((item) => item.repositoryId === trace.repositoryId);
    return (0, import_react6.createElement)(
      "div",
      {
        className: "ddw-overlay",
        // 会话面板以 document 上的 pointerdown 判断点击外部；弹窗通过 Portal 挂在面板外，
        // 阻止指针事件继续冒泡，避免操作弹窗时同时关闭会话面板及其中的 Git 弹窗。
        onPointerDown: (event) => {
          event.stopPropagation();
        },
        onClick: (event) => {
          if (event.target === event.currentTarget && !busy) onClose();
        }
      },
      (0, import_react6.createElement)(
        "section",
        {
          ref: dialogRef,
          className: "ddw-git-dialog",
          role: "dialog",
          "aria-modal": true,
          "aria-label": title,
          "data-ddw-git": true,
          tabIndex: -1,
          onKeyDown: handleKeyDown
        },
        (0, import_react6.createElement)(
          "header",
          { className: "ddw-git-header" },
          (0, import_react6.createElement)(
            "div",
            { className: "ddw-git-title-group" },
            (0, import_react6.createElement)(
              "div",
              { className: "ddw-git-title-row" },
              (0, import_react6.createElement)("h2", null, title),
              (0, import_react6.createElement)("span", { className: "ddw-git-workspace-pill" }, card.title)
            ),
            (0, import_react6.createElement)("p", { className: "ddw-meta" }, [
              t("repos", { n: repositories.length }),
              dirtyCount > 0 ? `${dirtyCount} ${t("gitDirty")}` : void 0
            ].filter(Boolean).join(" \xB7 "))
          ),
          (0, import_react6.createElement)(
            "button",
            { type: "button", ref: closeRef, className: "ddw-control ddw-icon-btn", "aria-label": t("gitClose"), title: t("gitClose"), disabled: Boolean(busy), onClick: onClose },
            (0, import_react6.createElement)(Icon, { name: "close", size: 15 })
          )
        ),
        (0, import_react6.createElement)(
          "div",
          { className: "ddw-git-toolbar" },
          (0, import_react6.createElement)(
            "label",
            { className: "ddw-git-target" },
            (0, import_react6.createElement)(Icon, { name: "branch", size: 14 }),
            (0, import_react6.createElement)("span", null, t("gitTarget")),
            (0, import_react6.createElement)("input", {
              value: targetBranch,
              spellCheck: false,
              disabled: Boolean(busy),
              onChange: (event) => updateTargetBranch(event.target.value)
            })
          ),
          (0, import_react6.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-control-sm",
            disabled: Boolean(busy) || loading,
            onClick: () => {
              triggerRef.current = null;
              setFollowUp(null);
              onChanged?.(target);
            }
          }, (0, import_react6.createElement)(Icon, { name: "refresh", size: 13 }), t("gitRefresh"))
        ),
        (0, import_react6.createElement)(
          "div",
          { className: "ddw-git-body" },
          (0, import_react6.createElement)(Delivery, {
            card,
            repositories,
            repositoryLabel,
            target,
            request,
            busy,
            loading,
            onChanged: () => onChanged?.(target),
            t,
            onStart: () => {
              triggerRef.current = null;
              setBusy({ action: "batch" });
              setFollowUp(null);
              setNotice(null);
              setTrace(null);
            },
            onEnd: () => {
              batchFocus.current = true;
              setBusy(null);
            }
          }),
          (0, import_react6.createElement)(GitHistory, { history, t }),
          missingTraceRow && (0, import_react6.createElement)(GitProgressLog, { trace, busy, showRepository: true, t }),
          notice && !repositories.some((item) => item.repositoryId === notice.repositoryId) && (0, import_react6.createElement)(ActionNotice, { notice, showRepository: true, t }),
          loading && repositories.length === 0 ? (0, import_react6.createElement)("p", { className: "ddw-empty", role: "status" }, t("gitLoading")) : failed ? (0, import_react6.createElement)("p", { className: "ddw-empty ddw-error", role: "alert" }, t("gitUnavailable")) : repositories.length === 0 && (0, import_react6.createElement)("p", { className: "ddw-empty" }, t("gitNoRepos")),
          repositories.length > 0 && (0, import_react6.createElement)("ul", { className: "ddw-git-list" }, ...repositories.map((repository) => {
            const { repositoryId } = repository;
            const checked = requests[repositoryId];
            const request2 = checked?.branch === repository.branch ? checked?.mr : void 0;
            const rowBusy = busy?.repositoryId === repositoryId ? busy : null;
            const rowTrace = trace?.repositoryId === repositoryId ? trace : null;
            const rowNotice = notice?.repositoryId === repositoryId ? notice : null;
            const step = followUp?.repositoryId === repositoryId ? followUp : null;
            const activeInspector = inspectors[repositoryId];
            const blocked = Boolean(busy) || loading || repository.unavailable;
            const noBranch = repository.branch === null;
            const changeDetail = repository.dirty ? formatChangeSummary(repository.changes, t) : "";
            const onRequest = (action, args) => {
              void runAction(repository, action, args, true);
            };
            const begin = (action, args) => (event) => {
              triggerRef.current = event.currentTarget;
              void runAction(repository, action, args);
            };
            const onCancel = () => setFollowUp(null);
            return (0, import_react6.createElement)(
              "li",
              { key: repository.repositoryId, className: "ddw-git-repo" },
              (0, import_react6.createElement)(
                "div",
                { className: "ddw-git-row" },
                (0, import_react6.createElement)(
                  "div",
                  { className: "ddw-git-info" },
                  (0, import_react6.createElement)(
                    "div",
                    { className: "ddw-git-head" },
                    (0, import_react6.createElement)("strong", null, repositoryLabel(repository)),
                    (0, import_react6.createElement)(
                      "span",
                      { className: `ddw-git-branch${repository.unavailable ? " ddw-error" : ""}` },
                      (0, import_react6.createElement)(Icon, { name: "branch", size: 12 }),
                      statusLine(repository)
                    ),
                    !repository.unavailable && repository.branch && (0, import_react6.createElement)(CopyButton, {
                      value: repository.branch,
                      label: t("gitCopyBranch"),
                      copiedLabel: t("gitCopied")
                    })
                  ),
                  !repository.unavailable && (0, import_react6.createElement)(
                    "div",
                    { className: "ddw-git-flags" },
                    (0, import_react6.createElement)(
                      "span",
                      { className: repository.dirty ? "ddw-git-flag ddw-warn" : "ddw-git-flag ddw-meta" },
                      (0, import_react6.createElement)("span", { className: "ddw-git-flag-dot", "aria-hidden": true }),
                      changeDetail || t(repository.dirty ? "gitDirty" : "gitClean")
                    ),
                    (0, import_react6.createElement)("span", { className: "ddw-meta" }, repository.upstream ? t("gitUpstream", { branch: repository.upstream }) : t("gitNoUpstream")),
                    repository.ahead > 0 && (0, import_react6.createElement)("span", { className: "ddw-git-chip" }, t("gitAhead", { n: repository.ahead })),
                    repository.behind > 0 && (0, import_react6.createElement)("span", { className: "ddw-git-chip" }, t("gitBehind", { n: repository.behind })),
                    repository.baseBehind > 0 && repository.baseTrackingRef && (0, import_react6.createElement)("span", {
                      className: "ddw-git-chip ddw-warn"
                    }, t("gitBaseBehind", { ref: repository.baseTrackingRef, n: repository.baseBehind })),
                    typeof repository.targetMerged === "boolean" && repository.targetRef && (0, import_react6.createElement)("span", {
                      className: `ddw-git-chip${repository.targetMerged ? " ddw-git-chip-ok" : " ddw-warn"}`
                    }, t(repository.targetMerged ? "gitTargetMerged" : "gitTargetUnmerged", { ref: repository.targetRef })),
                    repository.metadataError ? (0, import_react6.createElement)("span", { className: "ddw-error" }, t("mrMetadataError")) : (0, import_react6.createElement)("span", { className: "ddw-meta" }, t("mrBase", { branch: repository.mrTarget || t("mrDefaultTarget") }))
                  ),
                  !repository.unavailable && repository.headCommit && (0, import_react6.createElement)(CommitSummaryLine, {
                    commit: repository.headCommit,
                    t,
                    copyLabel: t("gitCopyHash"),
                    copiedLabel: t("gitCopied")
                  }),
                  !repository.unavailable && repository.headCommit === null && (0, import_react6.createElement)("div", { className: "ddw-meta ddw-git-commit-line" }, t("gitNoCommits")),
                  !repository.unavailable && (0, import_react6.createElement)(
                    "div",
                    { className: "ddw-git-inspect-bar" },
                    (0, import_react6.createElement)("button", {
                      type: "button",
                      className: `ddw-git-link-btn${activeInspector === "commits" ? " is-active" : ""}`,
                      "aria-expanded": activeInspector === "commits",
                      "data-ddw-inspect-commits": repositoryId,
                      disabled: repository.headCommit === null,
                      onClick: () => toggleInspector(repositoryId, "commits")
                    }, (0, import_react6.createElement)(Icon, { name: "list", size: 12 }), t("gitCommits")),
                    repository.dirty && (0, import_react6.createElement)("button", {
                      type: "button",
                      className: `ddw-git-link-btn${activeInspector === "changes" ? " is-active" : ""}`,
                      "aria-expanded": activeInspector === "changes",
                      "data-ddw-inspect-changes": repositoryId,
                      onClick: () => toggleInspector(repositoryId, "changes")
                    }, (0, import_react6.createElement)(Icon, { name: "details", size: 12 }), t("gitViewChanges"))
                  ),
                  repository.unavailable && (0, import_react6.createElement)("p", { className: "ddw-error ddw-git-reason" }, repository.reason)
                ),
                (0, import_react6.createElement)(
                  "div",
                  { className: "ddw-git-actions" },
                  (0, import_react6.createElement)("button", {
                    type: "button",
                    className: "ddw-control ddw-control-sm",
                    disabled: blocked,
                    onClick: begin("fetch")
                  }, (0, import_react6.createElement)(Icon, { name: "refresh", size: 13 }), t("gitFetch")),
                  (0, import_react6.createElement)(
                    "button",
                    {
                      type: "button",
                      className: "ddw-control ddw-control-sm",
                      "data-ddw-sync-base": repositoryId,
                      disabled: blocked || noBranch || repository.metadataError || Boolean(repository.mrTarget) && repository.branch === repository.mrTarget,
                      title: t(repository.metadataError ? "mrMetadataError" : "syncBaseHint"),
                      onClick: begin("sync-base-preview")
                    },
                    (0, import_react6.createElement)(Icon, { name: "branch", size: 13 }),
                    repository.mrTarget ? t("syncBaseAction", { branch: repository.mrTarget }) : t("syncBaseDefaultAction")
                  ),
                  (0, import_react6.createElement)("button", {
                    type: "button",
                    className: "ddw-control ddw-control-sm",
                    disabled: blocked || noBranch,
                    onClick: begin("push-preview")
                  }, t("gitPush")),
                  (0, import_react6.createElement)("button", {
                    type: "button",
                    className: "ddw-control ddw-control-sm",
                    disabled: blocked || noBranch || repository.metadataError,
                    title: t(repository.metadataError ? "mrMetadataError" : "mrOpenOrCreateHint"),
                    onClick: begin("mr-open-or-create", { expectedBranch: repository.branch, title: card.title })
                  }, (0, import_react6.createElement)(Icon, { name: "search", size: 13 }), t("mrOpenOrCreate")),
                  (0, import_react6.createElement)("button", {
                    type: "button",
                    className: "ddw-control ddw-control-sm",
                    disabled: blocked || noBranch,
                    onClick: begin("merge-preview", { targetBranch: target })
                  }, (0, import_react6.createElement)(Icon, { name: "branch", size: 13 }), t("mergeAction", { branch: target }))
                )
              ),
              !repository.unavailable && activeInspector === "commits" && (0, import_react6.createElement)(RepoCommitsView, { workspaceId, repository, t }),
              !repository.unavailable && activeInspector === "changes" && (0, import_react6.createElement)(RepoChangesView, { workspaceId, repository, t }),
              rowTrace && (0, import_react6.createElement)(GitProgressLog, { trace: rowTrace, busy: rowBusy, t }),
              rowNotice && (!rowNotice.mrURL || !request2) && (0, import_react6.createElement)(ActionNotice, { notice: rowNotice, t }),
              request2 && (0, import_react6.createElement)(
                "div",
                { className: "ddw-git-mr" },
                (0, import_react6.createElement)(
                  "div",
                  { className: "ddw-git-mr-meta" },
                  (0, import_react6.createElement)("span", { className: "ddw-git-mr-id" }, t(request2.created ? "mrCreated" : "mrFound", { iid: request2.iid })),
                  (0, import_react6.createElement)("span", { className: "ddw-meta" }, t("mrTarget", { branch: request2.target }))
                ),
                (0, import_react6.createElement)(
                  "button",
                  { type: "button", className: "ddw-control ddw-control-sm", onClick: () => window.open(request2.url, "_blank", "noopener") },
                  t("mrOpen")
                )
              ),
              step && (0, import_react6.createElement)("div", { ref: followUpRef, tabIndex: -1 }, step.remotes ? (0, import_react6.createElement)(RemoteChoice, { action: step.action, remotes: step.remotes, onRequest, onCancel, t }) : (0, import_react6.createElement)(GitPreview, { action: step.action, preview: step.preview, title: card.title, onRequest, onCancel, t }))
            );
          }))
        ),
        (0, import_react6.createElement)(
          "footer",
          { className: "ddw-git-footer" },
          (0, import_react6.createElement)("p", { className: "ddw-meta" }, t("gitHint"))
        )
      )
    );
  }

  // src/client/runtime-panel.js
  var import_react7 = __toESM(require_react(), 1);
  async function runtimeRequest(body, signal) {
    const response = await fetch(runtimeRoute, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal
    });
    if (response.status === 401 || response.status === 403) return { state: "error", code: "forbidden" };
    return response.json();
  }
  function validPortInput(value) {
    const trimmed = String(value ?? "").trim();
    if (!/^\d+$/.test(trimmed)) return false;
    const num = Number(trimmed);
    return Number.isInteger(num) && num >= 1024 && num <= 65535;
  }
  function MountList({ mounts, t }) {
    if (!mounts?.length) return null;
    return (0, import_react7.createElement)(
      "ul",
      { className: "ddw-runtime-mounts", "aria-label": t("runtimeMountsTitle") },
      mounts.map((item) => (0, import_react7.createElement)(
        "li",
        { key: item.variable },
        (0, import_react7.createElement)("span", { className: "ddw-runtime-mount-name" }, item.name),
        (0, import_react7.createElement)(
          "span",
          { className: item.source === "worktree" ? "ddw-runtime-tag ddw-runtime-tag-wt" : "ddw-runtime-tag" },
          t(item.source === "worktree" ? "runtimeMountWorktree" : "runtimeMountBase")
        )
      ))
    );
  }
  function RuntimeSection({ workspaceId, t }) {
    const [view, setView] = (0, import_react7.useState)({ loading: true });
    const [revision, setRevision] = (0, import_react7.useState)(0);
    const [busyAction, setBusyAction] = (0, import_react7.useState)(null);
    const [actionError, setActionError] = (0, import_react7.useState)(null);
    const [confirmRemove, setConfirmRemove] = (0, import_react7.useState)(false);
    const [bindPanel, setBindPanel] = (0, import_react7.useState)(null);
    const mounted = (0, import_react7.useRef)(true);
    (0, import_react7.useEffect)(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
      };
    }, []);
    (0, import_react7.useEffect)(() => {
      const request = new AbortController();
      void runtimeRequest({ action: "runtime-status", workspaceId }, request.signal).then((result) => {
        if (request.signal.aborted) return;
        if (result?.state === "ready" && result.runtime) setView({ runtime: result.runtime });
        else setView({ error: true });
      }, () => {
        if (!request.signal.aborted) setView({ error: true });
      });
      return () => request.abort();
    }, [workspaceId, revision]);
    function refresh() {
      setActionError(null);
      setConfirmRemove(false);
      setView((current) => ({ ...current, loading: true }));
      setRevision((value) => value + 1);
    }
    async function runAction(action, extra = {}) {
      if (busyAction) return;
      setBusyAction(action);
      setActionError(null);
      setConfirmRemove(false);
      try {
        const result = await runtimeRequest({ action, workspaceId, ...extra });
        if (!mounted.current) return;
        if (result?.state === "ready" && result.runtime) {
          setView({ runtime: result.runtime });
          if (action === "runtime-bind") setBindPanel(null);
        } else {
          setActionError({
            message: result?.message || t("runtimeActionFailed"),
            projectName: result?.projectName,
            detail: result?.detail
          });
          setRevision((value) => value + 1);
        }
      } catch {
        if (mounted.current) setActionError({ message: t("runtimeActionFailed") });
      } finally {
        if (mounted.current) setBusyAction(null);
      }
    }
    async function openBindPanel() {
      setActionError(null);
      setConfirmRemove(false);
      setBindPanel({ loading: true });
      try {
        const result = await runtimeRequest({ action: "runtime-preview", workspaceId });
        if (!mounted.current) return;
        if (result?.state !== "ready") {
          setBindPanel({ error: result?.message || t("runtimePreviewFailed") });
          return;
        }
        const existing = result.currentBinding;
        const chosen = existing?.templateId && result.candidates.some((c) => c.id === existing.templateId) ? existing.templateId : result.recommendedId ?? "";
        const port = existing?.port ?? result.suggestedPort ?? "";
        setBindPanel({
          preview: result,
          templateId: chosen,
          port: port === "" ? "" : String(port)
        });
      } catch {
        if (mounted.current) setBindPanel({ error: t("runtimePreviewFailed") });
      }
    }
    const runtime = view.runtime;
    const state = runtime?.state ?? "unbound";
    const effectiveBusy = busyAction ?? runtime?.busyAction ?? null;
    const binding2 = runtime?.binding;
    const isRunning = state === "running";
    const canStart = Boolean(binding2) && state !== "unavailable" && !isRunning && !effectiveBusy;
    const canStop = Boolean(binding2) && (isRunning || runtime?.hasContainers) && !effectiveBusy;
    const canRemove = Boolean(binding2) && (runtime?.hasContainers || isRunning) && !effectiveBusy;
    const canRebind = !isRunning && !effectiveBusy;
    const primaryEntry = binding2?.entries?.[0];
    const workingKey = effectiveBusy === "runtime-start" || effectiveBusy === "starting" ? "runtimeWorkingStart" : effectiveBusy === "runtime-stop" || effectiveBusy === "stopping" ? "runtimeWorkingStop" : effectiveBusy === "runtime-remove" || effectiveBusy === "removing" ? "runtimeWorkingRemove" : effectiveBusy === "runtime-bind" || effectiveBusy === "binding" ? "runtimeWorkingBind" : null;
    const activeError = actionError ?? (runtime?.configError ? {
      message: runtime.configError.message,
      projectName: binding2?.projectName
    } : runtime?.lastError ? {
      message: runtime.lastError.message,
      projectName: runtime.lastError.projectName ?? binding2?.projectName,
      detail: runtime.lastError.detail
    } : runtime?.dockerError ? {
      message: runtime.dockerError.message,
      projectName: binding2?.projectName,
      detail: runtime.dockerError.detail
    } : null);
    const selectedBindCandidate = bindPanel?.preview?.candidates?.find((item) => item.id === bindPanel.templateId);
    const bindPortInvalid = Boolean(bindPanel?.templateId) && !validPortInput(bindPanel.port);
    return (0, import_react7.createElement)(
      "div",
      { className: "ddw-runtime", "data-ddw-runtime": state },
      (0, import_react7.createElement)(
        "div",
        { className: "ddw-env-head" },
        view.loading && !runtime ? (0, import_react7.createElement)("span", { role: "status" }, (0, import_react7.createElement)("progress", { "aria-label": t("runtimeLoading") }), t("runtimeLoading")) : view.error ? (0, import_react7.createElement)("span", { role: "alert", className: "ddw-env-error" }, t("runtimeStatusError")) : (0, import_react7.createElement)(
          "span",
          { className: "ddw-runtime-title" },
          (0, import_react7.createElement)("strong", null, binding2 ? binding2.templateName : t("runtimeSection")),
          (0, import_react7.createElement)(
            "span",
            { className: `ddw-runtime-badge ddw-runtime-state-${state}`, "data-ddw-runtime-state": state },
            t(`runtimeState.${state}`)
          )
        ),
        (0, import_react7.createElement)("button", {
          type: "button",
          disabled: Boolean(view.loading || effectiveBusy),
          title: t("runtimeRefresh"),
          "aria-label": t("runtimeRefresh"),
          onClick: refresh
        }, (0, import_react7.createElement)(Icon, { name: "refresh", size: 13 }))
      ),
      binding2 && (0, import_react7.createElement)(
        "div",
        { className: "ddw-runtime-meta" },
        (0, import_react7.createElement)("span", null, t("runtimePortSummary", { port: binding2.port })),
        runtime.containers?.length > 0 && (0, import_react7.createElement)(
          "span",
          null,
          t("runtimeContainersSummary", { running: runtime.runningCount ?? 0, total: runtime.containers.length })
        ),
        isRunning && runtime.entryReachable !== null && (0, import_react7.createElement)("span", {
          className: runtime.entryReachable ? "ddw-runtime-reachable" : "ddw-env-dirty"
        }, t(runtime.entryReachable ? "runtimeEntryReachable" : "runtimeEntryUnreachable"))
      ),
      binding2?.portConflicts?.length > 0 && (0, import_react7.createElement)(
        "p",
        { className: "ddw-env-dirty ddw-runtime-note", role: "status" },
        t("runtimePortConflictWarn", { names: binding2.portConflicts.join("\u3001") })
      ),
      workingKey && (0, import_react7.createElement)("p", { role: "status", className: "ddw-runtime-note" }, t(workingKey)),
      activeError && (0, import_react7.createElement)(
        "div",
        { role: "alert", className: "ddw-runtime-error" },
        (0, import_react7.createElement)("p", { className: "ddw-env-error" }, activeError.message),
        activeError.projectName && (0, import_react7.createElement)(
          "p",
          { className: "ddw-runtime-project" },
          t("runtimeProjectLabel", { project: activeError.projectName })
        ),
        activeError.detail && (0, import_react7.createElement)("pre", { className: "ddw-runtime-detail" }, activeError.detail)
      ),
      !view.error && (0, import_react7.createElement)(
        "div",
        { className: "ddw-env-actions" },
        binding2 && (0, import_react7.createElement)("button", {
          type: "button",
          disabled: !canStart,
          "data-ddw-runtime-start": true,
          onClick: () => {
            void runAction("runtime-start");
          }
        }, (0, import_react7.createElement)(Icon, { name: "play", size: 12 }), t("runtimeStart")),
        binding2 && (0, import_react7.createElement)("button", {
          type: "button",
          disabled: !canStop,
          "data-ddw-runtime-stop": true,
          onClick: () => {
            void runAction("runtime-stop");
          }
        }, (0, import_react7.createElement)(Icon, { name: "stop", size: 12 }), t("runtimeStop")),
        primaryEntry && (0, import_react7.createElement)("a", {
          className: "ddw-runtime-link",
          href: primaryEntry.url,
          target: "_blank",
          rel: "noopener noreferrer",
          "data-ddw-runtime-open": true
        }, (0, import_react7.createElement)(Icon, { name: "external", size: 12 }), t("runtimeOpenSite")),
        !binding2 && (0, import_react7.createElement)("button", {
          type: "button",
          disabled: Boolean(effectiveBusy),
          "data-ddw-runtime-bind-open": true,
          onClick: () => {
            void openBindPanel();
          }
        }, (0, import_react7.createElement)(Icon, { name: "link", size: 12 }), t("runtimeBindAction")),
        binding2 && canRebind && (0, import_react7.createElement)("button", {
          type: "button",
          "data-ddw-runtime-rebind-open": true,
          onClick: () => {
            void openBindPanel();
          }
        }, t("runtimeRebindAction")),
        canRemove && !confirmRemove && (0, import_react7.createElement)("button", {
          type: "button",
          "data-ddw-runtime-remove": true,
          onClick: () => setConfirmRemove(true)
        }, (0, import_react7.createElement)(Icon, { name: "trash", size: 12 }), t("runtimeRemoveAction"))
      ),
      confirmRemove && binding2 && (0, import_react7.createElement)(
        "div",
        { className: "ddw-runtime-confirm", role: "alert" },
        (0, import_react7.createElement)("p", null, t("runtimeRemoveHint", { project: binding2.projectName })),
        (0, import_react7.createElement)(
          "div",
          { className: "ddw-env-actions" },
          (0, import_react7.createElement)("button", {
            type: "button",
            className: "ddw-runtime-danger",
            "data-ddw-runtime-remove-confirm": true,
            disabled: Boolean(effectiveBusy),
            onClick: () => {
              void runAction("runtime-remove");
            }
          }, t("runtimeRemoveConfirm")),
          (0, import_react7.createElement)("button", { type: "button", onClick: () => setConfirmRemove(false) }, t("runtimeCancel"))
        )
      ),
      bindPanel && (0, import_react7.createElement)(
        "div",
        { className: "ddw-runtime-bind-panel", "data-ddw-runtime-bind-panel": true },
        bindPanel.loading ? (0, import_react7.createElement)("p", { role: "status" }, t("runtimePreviewLoading")) : bindPanel.error ? (0, import_react7.createElement)("p", { role: "alert", className: "ddw-env-error" }, bindPanel.error) : (0, import_react7.createElement)(
          "div",
          { className: "ddw-runtime-bind-form" },
          bindPanel.preview.status === "none" ? (0, import_react7.createElement)("p", { className: "ddw-runtime-note" }, t("runtimeNoMatch")) : bindPanel.preview.status === "ambiguous" && !bindPanel.templateId ? (0, import_react7.createElement)("p", { className: "ddw-env-dirty ddw-runtime-note" }, t("runtimeAmbiguous")) : null,
          (0, import_react7.createElement)(
            "label",
            null,
            t("runtimeTemplateLabel"),
            (0, import_react7.createElement)(
              "select",
              {
                value: bindPanel.templateId,
                "data-ddw-runtime-template-select": true,
                onChange: (event) => setBindPanel((current) => ({ ...current, templateId: event.target.value }))
              },
              (0, import_react7.createElement)("option", { value: "" }, t("runtimeUnboundOption")),
              bindPanel.preview.candidates.map((item) => (0, import_react7.createElement)(
                "option",
                { key: item.id, value: item.id },
                `${item.name} (${t(item.isMinimal ? "runtimeRecommendedTag" : "runtimeSupersetTag")})`
              ))
            )
          ),
          bindPanel.templateId && (0, import_react7.createElement)(
            "label",
            null,
            t("runtimePortLabel"),
            (0, import_react7.createElement)("input", {
              type: "number",
              min: 1024,
              max: 65535,
              value: bindPanel.port,
              "data-ddw-runtime-port-input": true,
              onChange: (event) => setBindPanel((current) => ({ ...current, port: event.target.value }))
            })
          ),
          bindPortInvalid && (0, import_react7.createElement)("p", { className: "ddw-env-error", role: "alert" }, t("runtimePortInvalid")),
          selectedBindCandidate && !selectedBindCandidate.staticPathsReady && (0, import_react7.createElement)(
            "p",
            { className: "ddw-env-dirty", role: "status" },
            t("runtimeStaticMissing", { vars: selectedBindCandidate.missingStaticPaths.map((item) => item.variable).join("\u3001") })
          ),
          selectedBindCandidate && (0, import_react7.createElement)(MountList, { mounts: selectedBindCandidate.mounts, t }),
          (0, import_react7.createElement)(
            "div",
            { className: "ddw-env-actions" },
            (0, import_react7.createElement)("button", {
              type: "button",
              "data-ddw-runtime-bind-save": true,
              disabled: Boolean(effectiveBusy) || bindPortInvalid,
              onClick: () => {
                void runAction("runtime-bind", {
                  templateId: bindPanel.templateId || null,
                  port: bindPanel.templateId ? Number(bindPanel.port) : void 0
                });
              }
            }, t("runtimeSaveBinding")),
            (0, import_react7.createElement)("button", { type: "button", onClick: () => setBindPanel(null) }, t("runtimeCancel"))
          )
        )
      )
    );
  }

  // src/client/styles.css
  var styles_default = `.ddw-panel { flex: 1; min-height: 0; overflow: auto; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); }
.ddw-content { box-sizing: border-box; width: 100%; max-width: 1320px; margin-inline: auto; padding: 32px clamp(14px, 3vw, 40px) 44px; }
.ddw-header,.ddw-toolbar,.ddw-section-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 16px; }
.ddw-header { margin-bottom: 22px; }
.ddw-panel h1 { font-size: clamp(21px, 2vw, 25px); font-weight: 650; line-height: 1.3; margin: 0; overflow-wrap: anywhere; }
.ddw-panel h2 { font-size: 15px; font-weight: 650; margin: 0; overflow-wrap: anywhere; }
.ddw-panel p { margin: 6px 0 0; }
.ddw-meta,.ddw-total,.ddw-latest { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.ddw-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ddw-control,.ddw-card { font: inherit; color: inherit; cursor: pointer; }
.ddw-control { box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 0 11px; height: 34px; line-height: 1; white-space: nowrap; background: var(--dsw-alias-bg-layer-1); font-size: 12px; }
.ddw-control-sm { height: 30px; padding: 0 10px; border-radius: 7px; }
.ddw-icon-btn { width: 32px; height: 32px; padding: 0; justify-content: center; border-radius: 8px; color: var(--dsw-alias-label-secondary); }
.ddw-icon-btn:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
.ddw-control:hover:not(:disabled):not([data-disabled]) { background: var(--dsw-alias-bg-layer-2); }
.ddw-control:disabled { opacity: .6; cursor: wait; }
.ddw-control:focus-visible,.ddw-card:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.ddw-editor-select { gap: 6px; padding: 0 8px 0 10px; }
.ddw-editor-select[data-disabled] { cursor: default; }
.ddw-editor-label { color: var(--dsw-alias-label-secondary); }
.ddw-editor-field { position: relative; display: inline-flex; align-items: center; }
.ddw-editor-select select { appearance: none; -webkit-appearance: none; border: 0; outline: 0; margin: 0; padding: 0 16px 0 2px; height: 32px; line-height: 32px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
.ddw-editor-select select:disabled { padding-inline-end: 2px; opacity: 1; cursor: default; }
.ddw-editor-caret { position: absolute; inset-inline-end: 0; display: inline-flex; color: var(--dsw-alias-label-secondary); pointer-events: none; }
.ddw-editor-select:has(select:focus-visible) { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.ddw-follow:disabled { cursor: not-allowed; }
.ddw-follow .ddw-editor-label { font-size: 11px; }
.ddw-switch-track { display: flex; align-items: center; width: 28px; height: 16px; padding: 2px; box-sizing: border-box; border-radius: 10px; background: var(--dsw-alias-label-secondary); }
.ddw-switch-track::before { content: ''; width: 12px; height: 12px; border-radius: 50%; background: var(--dsw-alias-bg-base); }
.ddw-follow[aria-checked=true] .ddw-switch-track { justify-content: flex-end; background: var(--dsw-alias-button-primary-fill); }
.ddw-follow[aria-checked=true] .ddw-switch-track::before { background: var(--dsw-alias-label-primary-foreground); }
.ddw-search { box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: min(100%, 340px); min-height: 36px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); }
.ddw-search:focus-within { border-color: var(--dsw-alias-brand-primary); }
.ddw-search input { width: 100%; min-width: 0; padding: 8px 0; border: 0; outline: 0; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; }
.ddw-search input::placeholder { color: var(--dsw-alias-label-secondary); }
.ddw-toolbar { margin-bottom: 22px; padding-block-end: 18px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.ddw-board-tools { flex: 1 1 500px; min-width: 0; }
.ddw-board-tools .ddw-search { flex: 1 1 240px; min-width: 0; max-width: 380px; }
.ddw-board-tools .ddw-control { height: 36px; }
.ddw-board-tools .ddw-icon-btn { width: 36px; }
.ddw-filters { gap: 3px; }
.ddw-filter.ddw-control { background: transparent; border-color: transparent; color: var(--dsw-alias-label-secondary); padding-inline: 9px; height: 32px; font-variant-numeric: tabular-nums; }
.ddw-filter[data-empty] .ddw-badge { color: inherit; }
.ddw-filter[aria-pressed=true] { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-weight: 600; border-color: var(--dsw-alias-border-l2); }
.ddw-group + .ddw-group { margin-top: 26px; }
.ddw-group .ddw-section-head { margin-bottom: 12px; }
.ddw-section-count { display: inline-block; vertical-align: 1px; font-size: 12px; font-weight: 500; line-height: 19px; padding: 0 7px; margin-inline-start: 8px; border-radius: 6px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); }
.ddw-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 12px; container-type: inline-size; }
.ddw-card { position: relative; text-align: start; min-width: 0; display: flex; flex-direction: column; align-items: stretch; gap: 9px; padding: 14px 15px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 13px; background: var(--dsw-alias-bg-layer-1); }
.ddw-card:hover,.ddw-card:focus-within { border-color: var(--dsw-alias-border-l2); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 65%, var(--dsw-alias-bg-layer-2)); }
.ddw-card-head,.ddw-result,.ddw-inline { padding: 0; text-align: start; border: 0; background: transparent; cursor: pointer; font-family: inherit; }
.ddw-card-head,.ddw-result { color: inherit; font: inherit; }
.ddw-card-head::after { content: ''; position: absolute; inset: 0; border-radius: 12px; }
.ddw-card-head[aria-disabled] { cursor: default; }
.ddw-inline { position: relative; }
.ddw-inline:hover { text-decoration: underline; }
.ddw-inline:focus-visible,.ddw-result:focus-visible,.ddw-card-head:focus-visible::after { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.ddw-card-head:focus-visible { outline: 0; }
.ddw-result { display: flex; align-items: center; gap: 12px; width: 100%; padding: 11px 8px; font-size: 13px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.ddw-result:hover { background: var(--dsw-alias-interactive-bg-hover); }
.ddw-result > :first-child { flex: 0 1 22%; }
.ddw-result > :nth-child(2) { flex: 1; }
@media(max-width:700px) { .ddw-result time { display: none; } }
.ddw-card-head,.ddw-latest { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ddw-card-head { margin-inline-end: 58px; margin-block-end: 2px; }
.ddw-folder { display: grid; place-items: center; flex: 0 0 28px; height: 28px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.ddw-card[data-pinned=true] .ddw-folder { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, currentColor 8%, transparent); }
.ddw-card-title { font-size: 14px; font-weight: 650; }
.ddw-card-tools { position: absolute; top: 14px; inset-inline-end: 10px; display: flex; align-items: center; gap: 1px; }
.ddw-card-editor { width: 28px; height: 28px; display: grid; place-items: center; padding: 0; cursor: pointer; border-radius: 7px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); }
.ddw-card-editor:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
.ddw-card-editor:disabled { cursor: wait; opacity: .55; }
.ddw-card-editor:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); }
.ddw-card-stats,.ddw-card-git { display: flex; align-items: center; gap: 7px; font-size: 12px; min-height: 20px; min-width: 0; line-height: 1.5; }
.ddw-card-git { width: 100%; }
.ddw-card-git > svg,.ddw-card-stats > svg { flex: none; color: var(--dsw-alias-label-secondary); }
.ddw-card-git .ddw-error,.ddw-changes { margin-inline-start: auto; font-size: 11px; overflow-wrap: anywhere; }
.ddw-changes { flex: none; white-space: nowrap; border-radius: 5px; padding: 1px 6px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.ddw-card-stats { flex-wrap: wrap; }
.ddw-card-stats .ddw-git-chip { margin-inline-start: auto; }
.ddw-badges { display: inline-flex; flex-wrap: wrap; gap: 4px 8px; }
.ddw-total .ddw-badges,.ddw-card-stats .ddw-badges:not(:empty) { margin-inline-start: 8px; }
.ddw-badge { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; font-size: 12px; }
.ddw-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ddw-badge[data-tone="waiting"] { color: var(--dsw-alias-state-warn-primary); }
.ddw-badge[data-tone="running"] { color: var(--dsw-alias-state-success-primary); }
.ddw-badge[data-tone="unread"] { color: var(--dsw-alias-brand-primary); }
.ddw-badge[data-tone="failed"],.ddw-error { color: var(--dsw-alias-state-error-primary); }
.ddw-ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.ddw-latest { justify-content: space-between; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; margin-top: auto; min-height: 18px; }
.ddw-panel time { flex: none; color: var(--dsw-alias-label-secondary); white-space: nowrap; font-size: 11px; font-variant-numeric: tabular-nums; }
.ddw-panel .ddw-empty,.ddw-panel .ddw-notice { padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; margin-bottom: 16px; font-size: 13px; }
.ddw-empty,.ddw-notice:not(.ddw-error) { color: var(--dsw-alias-label-secondary); }
.ddw-loading { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
.ddw-loading progress { width: min(100%, 240px); height: 5px; accent-color: var(--dsw-alias-brand-primary); }
.ddw-control.ddw-primary { color: var(--dsw-alias-label-primary-foreground); background: var(--dsw-alias-button-primary-fill); border-color: transparent; }
.ddw-control.ddw-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.ddw-creator { max-width: 820px; margin-inline: auto; padding: clamp(14px, 3vw, 26px); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.ddw-field-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; }
.ddw-field-grid label { display: flex; flex-direction: column; gap: 5px; min-width: 0; font-size: 13px; }
.ddw-field-grid input,.ddw-field-grid select { box-sizing: border-box; width: 100%; min-height: 36px; padding: 6px 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; font: inherit; color: inherit; background: var(--dsw-alias-bg-base); }
.ddw-field-grid input:focus-visible,.ddw-field-grid select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.ddw-field-grid [aria-invalid="true"] { border-color: var(--dsw-alias-state-error-primary); }
.ddw-creation-error code { overflow-wrap: anywhere; }
.ddw-create-actions { justify-content: flex-end; margin-top: 16px; }
.ddw-creator .ddw-control:disabled { cursor: not-allowed; }
.ddw-creation-error { padding: 8px 0; font-size: 13px; }
.ddw-library { display: grid; gap: 8px; margin-top: 8px; }
.ddw-library-list { max-height: 16rem; overflow: auto; list-style: none; margin: 0; padding: 0 4px; }
.ddw-library-list li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.ddw-library-item { display: grid; gap: 3px; min-width: 0; overflow-wrap: anywhere; font-size: 13px; }
.ddw-scan-choice { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; cursor: pointer; }
.ddw-scan-choice:has(input:disabled) { cursor: default; }
.ddw-scan-choice input { accent-color: var(--dsw-alias-brand-primary); }
.ddw-scan-choice input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.ddw-scan-path { overflow-wrap: anywhere; }
.ddw-overlay { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; padding: 20px; overflow: auto; background: color-mix(in srgb, var(--dsw-alias-bg-base) 80%, transparent); backdrop-filter: blur(4px); }
.ddw-git-dialog { box-sizing: border-box; display: flex; flex-direction: column; width: min(100%, 760px); max-height: min(100%, 84vh); border: 1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); box-shadow: 0 24px 64px color-mix(in srgb, var(--dsw-alias-label-primary) 15%, transparent); overflow: hidden; }
.ddw-git-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px 14px; }
.ddw-git-title-group { min-width: 0; }
.ddw-git-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.ddw-git-header h2 { margin: 0; font-size: 16px; font-weight: 650; }
.ddw-git-workspace-pill { font-size: 12px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); }
.ddw-git-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding: 10px 20px; border-top: 1px solid var(--dsw-alias-border-l1); border-bottom: 1px solid var(--dsw-alias-border-l1); background: color-mix(in srgb, var(--dsw-alias-bg-base) 45%, transparent); }
.ddw-git-target { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.ddw-git-target :is(input, select) { box-sizing: border-box; width: 168px; max-width: 100%; height: 30px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 7px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 12px; }
.ddw-git-target :is(input, select):focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.ddw-git-body { flex: 1; min-height: 0; overflow: auto; padding: 14px 20px; }
.ddw-git-list { list-style: none; display: grid; gap: 8px; margin: 0; padding: 0; }
.ddw-git-repo { display: grid; gap: 10px; padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); }
.ddw-git-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 16px; }
.ddw-git-info { display: grid; gap: 5px; flex: 1 1 280px; min-width: 0; }
.ddw-git-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; overflow-wrap: anywhere; }
.ddw-git-head strong { font-size: 14px; font-weight: 600; }
.ddw-git-branch { display: inline-flex; align-items: center; gap: 4px; font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 11px; padding: 2px 7px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.ddw-git-flags { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-size: 12px; overflow-wrap: anywhere; }
.ddw-git-flag { display: inline-flex; align-items: center; gap: 5px; }
.ddw-git-flag-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ddw-git-chip { font-size: 11px; padding: 1px 6px; border-radius: 5px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.ddw-git-chip-ok { color: var(--dsw-alias-state-success-primary, #15803d); background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 12%, transparent); }
.ddw-git-copy, .ddw-git-hash-btn { display: inline-flex; align-items: center; gap: 4px; border: 0; border-radius: 5px; background: transparent; padding: 2px 4px; color: var(--dsw-alias-label-secondary); font: inherit; cursor: pointer; }
.ddw-git-copy:hover, .ddw-git-hash-btn:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.ddw-git-copy:focus-visible, .ddw-git-hash-btn:focus-visible, .ddw-git-link-btn:focus-visible, .ddw-git-tab:focus-visible, .ddw-git-commit-toggle:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.ddw-git-hash-btn code { font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 11px; color: var(--dsw-alias-label-primary); }
.ddw-git-commit-line { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 8px; font-size: 12px; min-width: 0; }
.ddw-git-commit-subject { flex: 1 1 160px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.ddw-git-commit-author, .ddw-git-commit-time { flex: none; font-size: 11px; font-variant-numeric: tabular-nums; }
.ddw-git-inspect-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 2px; }
.ddw-git-link-btn { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; background: var(--dsw-alias-bg-layer-1); padding: 2px 8px; font: inherit; font-size: 11px; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.ddw-git-link-btn:hover:not(:disabled), .ddw-git-link-btn.is-active { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.ddw-git-link-btn:disabled { opacity: .5; cursor: not-allowed; }
.ddw-git-inspector { display: grid; gap: 8px; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); font-size: 12px; }
.ddw-git-inspector-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 10px; }
.ddw-git-tabs { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.ddw-git-tab { border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; background: var(--dsw-alias-bg-base); padding: 2px 8px; font: inherit; font-size: 11px; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.ddw-git-tab.is-active { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); font-weight: 550; }
.ddw-git-substatus { margin: 0; font-size: 12px; }
.ddw-git-commit-ul { list-style: none; display: grid; gap: 4px; margin: 0; padding: 0; max-height: min(16rem, 38vh); overflow: auto; }
.ddw-git-commit-item { display: grid; gap: 4px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 5px; }
.ddw-git-commit-item:first-child { border-top: 0; padding-top: 0; }
.ddw-git-commit-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ddw-git-commit-row > code { flex: none; font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 11px; padding: 1px 5px; border-radius: 4px; background: var(--dsw-alias-bg-layer-2); }
.ddw-git-commit-toggle { display: flex; align-items: baseline; flex: 1 1 auto; min-width: 0; gap: 7px; border: 0; border-radius: 6px; background: transparent; padding: 3px 5px; text-align: start; font: inherit; color: inherit; cursor: pointer; }
.ddw-git-commit-toggle:hover { background: var(--dsw-alias-bg-layer-2); }
.ddw-git-commit-toggle code { flex: none; font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 11px; color: var(--dsw-alias-label-primary); }
.ddw-git-file-list { list-style: none; display: grid; gap: 3px; margin: 0; padding: 0; max-height: min(14rem, 34vh); overflow: auto; }
.ddw-git-commit-files { padding: 4px 0 2px 14px; border-left: 2px solid var(--dsw-alias-border-l1); margin-left: 6px; }
.ddw-git-file-row { display: flex; align-items: baseline; gap: 7px; font-size: 11.5px; min-width: 0; }
.ddw-git-file-badges { display: inline-flex; flex: none; gap: 4px; }
.ddw-git-file-badge { flex: none; font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 10.5px; padding: 0 5px; border-radius: 4px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.ddw-git-status-a { color: var(--dsw-alias-state-success-primary, #15803d); }
.ddw-git-status-m, .ddw-git-status-r, .ddw-git-status-c { color: var(--dsw-alias-state-warn-primary); }
.ddw-git-status-d, .ddw-git-status-u { color: var(--dsw-alias-state-error-primary); }
.ddw-git-status-q { color: var(--dsw-alias-label-secondary); }
.ddw-git-file-path { flex: 1 1 auto; min-width: 0; font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); overflow-wrap: anywhere; color: var(--dsw-alias-label-primary); }
.ddw-git-file-stat { flex: none; display: inline-flex; gap: 5px; font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 11px; font-variant-numeric: tabular-nums; }
.ddw-git-stat-add { color: var(--dsw-alias-state-success-primary, #15803d); }
.ddw-git-stat-del { color: var(--dsw-alias-state-error-primary); }
.ddw-git-preview-commits { display: grid; gap: 5px; padding-top: 6px; border-top: 1px solid var(--dsw-alias-border-l1); }
.ddw-git-preview-commits-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 10px; }
.ddw-git-preview-empty { margin: 0; }
.ddw-git-reason { margin: 0; font-size: 12px; }
.ddw-warn { color: var(--dsw-alias-state-warn-primary); }
.ddw-git-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.ddw-git-message, .ddw-git-progress { margin: 0; font-size: 12px; overflow-wrap: anywhere; }
.ddw-git-message .ddw-control { margin-inline-start: 8px; }
.ddw-git-progress { display: flex; align-items: center; gap: 8px; color: var(--dsw-alias-label-secondary); }
.ddw-git-progress progress { width: 64px; accent-color: var(--dsw-alias-brand-primary); }
.ddw-git-log { padding: 9px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); font-size: 12px; }
.ddw-git-log-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
.ddw-git-log-list { display: grid; gap: 4px; max-height: min(13rem, 34vh); overflow: auto; margin: 6px 0 0; padding: 0; list-style: none; }
.ddw-git-log-list:empty { margin: 0; }
.ddw-git-log-list li { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 8px; overflow-wrap: anywhere; }
.ddw-git-log-list time { color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.ddw-git-detail { display: grid; gap: 7px; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; font-size: 12px; overflow-wrap: anywhere; }
.ddw-git-detail-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.ddw-git-preview-refs { font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); }
.ddw-git-mr { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 12px; padding-top: 9px; border-top: 1px solid var(--dsw-alias-border-l1); font-size: 12px; color: var(--dsw-alias-label-secondary); }
.ddw-git-mr-meta { display: inline-flex; align-items: center; gap: 8px; }
.ddw-git-mr-id { font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-weight: 600; color: var(--dsw-alias-label-primary); }
.ddw-git-footer { padding: 11px 20px; border-top: 1px solid var(--dsw-alias-border-l1); background: color-mix(in srgb, var(--dsw-alias-bg-base) 35%, transparent); }
.ddw-git-footer p { margin: 0; font-size: 11px; line-height: 1.5; }
.ddw-git-dialog .ddw-notice { margin: 0 0 12px; }
.ddw-delivery { margin-bottom: 12px; padding: 10px 12px; font-size: 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; }
.ddw-delivery summary { cursor: pointer; font-weight: 600; }
.ddw-delivery summary::marker,.ddw-delivery a { color: var(--dsw-alias-brand-primary); }
.ddw-delivery > :not(summary) { margin-top: 10px; }
.ddw-delivery label { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; overflow-wrap: anywhere; }
.ddw-delivery input,.ddw-delivery progress { accent-color: var(--dsw-alias-brand-primary); }
.ddw-delivery progress { width: 88px; margin-inline-end: 8px; }
.ddw-delivery ul { list-style: none; padding: 0; }
.ddw-delivery li { display: flex; align-items: baseline; gap: 8px; border-top: 1px solid var(--dsw-alias-border-l1); padding: 6px 0; overflow-wrap: anywhere; }
.ddw-delivery li strong { flex: 0 1 20%; }
.ddw-delivery li span { flex: 1; }
.ddw-delivery [data-tone="error"] { color: var(--dsw-alias-state-error-primary); }
.ddw-delivery [data-tone="warn"] { color: var(--dsw-alias-state-warn-primary); }
.ddw-delivery [data-tone="skipped"] { color: var(--dsw-alias-label-secondary); }
.ddw-delivery textarea { display: block; width: 100%; min-height: 6em; color: inherit; background: var(--dsw-alias-bg-base); }
.ddw-details { --pad: clamp(16px, 3vw, 24px); color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: 18px; width: min(640px, 94vw); max-height: 90dvh; padding: 0; box-sizing: border-box; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; box-shadow: 0 18px 60px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent); }
.ddw-details[open] { display: flex; flex-direction: column; }
.ddw-details::backdrop { background: color-mix(in srgb, var(--dsw-alias-bg-base) 67%, transparent); backdrop-filter: blur(4px); }
.ddw-details header { display: flex; align-items: center; gap: 12px; padding: 18px var(--pad); border-bottom: 1px solid var(--dsw-alias-border-l1); }
.ddw-details header > div { flex: 1; min-width: 0; }
.ddw-details h2 { font-size: 17px; }
.ddw-details header p { margin-top: 2px; }
.ddw-details header .ddw-folder { flex-basis: 40px; height: 40px; border-radius: 11px; color: inherit; }
.ddw-details header button { border-color: transparent; }
.ddw-details-body { overflow-y: auto; overscroll-behavior: contain; padding: 18px var(--pad); container-type: inline-size; }
.ddw-details form { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); }
.ddw-details .ddw-field-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 14px; }
.ddw-stage,.ddw-task-link { position: relative; min-width: 0; }
.ddw-details .ddw-stage select { appearance: none; padding-inline-end: 30px; }
.ddw-details .ddw-field-grid :is(select,input) { height: 36px; min-width: 0; }
.ddw-stage svg { position: absolute; top: 11px; inset-inline-end: 10px; pointer-events: none; }
.ddw-task-link a { position: absolute; bottom: 4px; inset-inline-end: 4px; display: grid; place-items: center; height: 28px; width: 28px; border-radius: 6px; color: var(--dsw-alias-label-secondary); }
.ddw-task-link a:hover { color: inherit; background: var(--dsw-alias-interactive-bg-hover); }
.ddw-task-link input { padding-inline-end: 34px; }
.ddw-details textarea { display: block; width: 100%; margin-top: 5px; box-sizing: border-box; resize: vertical; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; color: inherit; background: var(--dsw-alias-bg-base); padding: 8px 10px; font: inherit; }
.ddw-details textarea:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.ddw-archive { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.ddw-archive input { margin: 0; width: 15px; height: 15px; accent-color: var(--dsw-alias-brand-primary); }
.ddw-archive span { flex: 1; }
.ddw-details-body > section { border-top: 1px solid var(--dsw-alias-border-l1); margin-top: 18px; padding-top: 16px; }
.ddw-details footer { padding: 14px var(--pad); border-top: 1px solid var(--dsw-alias-border-l1); justify-content: flex-end; }
.ddw-details footer span { margin-inline-end: auto; flex: 1 1 110px; font-size: 12px; }
.ddw-details footer button { padding-inline: 16px; }
.ddw-details button:disabled { cursor: not-allowed; }
.ddw-cleanup { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; }
.ddw-cleanup .ddw-meta { flex: 1 1 260px; margin: 0; }
.ddw-cleanup > [role] { width: 100%; }
.ddw-cleanup [role="status"] { margin-top: 10px; line-height: 1.55; }
@container (max-width: 420px) {
  .ddw-details .ddw-field-grid { grid-template-columns: minmax(0, 1fr); }
  .ddw-archive { flex-wrap: wrap; }
  .ddw-archive span { flex-basis: 100%; }
}
.ddw-grid[data-layout="list"] { grid-template-columns: minmax(0, 1fr); gap: 4px; }
@container (min-width: 720px) {
  .ddw-grid[data-layout="list"] .ddw-card { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) minmax(0, .8fr) minmax(0, 1.2fr); align-items: center; padding: 9px 80px 9px 12px; gap: 6px 16px; border-radius: 8px; }
  .ddw-grid[data-layout="list"] .ddw-card-head { margin: 0; }
  .ddw-grid[data-layout="list"] .ddw-card-tools { top: 9px; }
  .ddw-grid[data-layout="list"] .ddw-latest { margin: 0; padding: 0; border: 0; }
  .ddw-grid[data-layout="list"] .ddw-note { grid-row: 2; grid-column: 1 / -1; }
}
`;

  // src/client/environment.js
  function RepositoryList({ statuses, t }) {
    return (0, import_react8.createElement)("ul", { "aria-label": t("repos", { n: statuses.length }) }, statuses.map((repo) => {
      const { repositoryId, name, branch, unavailable, dirty, ahead, behind, changes, headCommit } = repo;
      const duplicate = statuses.some((item) => item.name === name && item.repositoryId !== repositoryId);
      const changeDetail = dirty ? formatChangeSummary(changes, t) : "";
      const commitTime = headCommit ? formatCommitTime(headCommit.committedAt, t) : "";
      const commitTitle = headCommit ? [headCommit.shortHash, headCommit.subject, headCommit.author, headCommit.committedAt].filter(Boolean).join(" \xB7 ") : "";
      return (0, import_react8.createElement)(
        "li",
        { key: repositoryId, "data-ddw-repository-id": repositoryId },
        (0, import_react8.createElement)("strong", null, duplicate ? `${name} (${repositoryId})` : name),
        unavailable ? (0, import_react8.createElement)("span", { className: "ddw-env-error", title: repo.reason }, t("gitUnavailable")) : (0, import_react8.createElement)("span", { className: "ddw-env-branch" }, (0, import_react8.createElement)(Icon, { name: "branch", size: 12 }), branch ?? t("gitDetached")),
        !unavailable && (0, import_react8.createElement)(
          "span",
          { className: "ddw-env-flags" },
          (0, import_react8.createElement)("span", { className: dirty ? "ddw-env-dirty" : void 0 }, changeDetail || t(dirty ? "gitDirty" : "gitClean")),
          ahead > 0 && (0, import_react8.createElement)("span", null, t("gitAhead", { n: ahead })),
          behind > 0 && (0, import_react8.createElement)("span", null, t("gitBehind", { n: behind })),
          repo.baseBehind > 0 && repo.baseTrackingRef && (0, import_react8.createElement)("span", { className: "ddw-env-dirty" }, t("gitBaseBehind", { ref: repo.baseTrackingRef, n: repo.baseBehind }))
        ),
        !unavailable && headCommit && (0, import_react8.createElement)(
          "span",
          { className: "ddw-env-commit", title: commitTitle },
          (0, import_react8.createElement)("code", null, headCommit.shortHash),
          (0, import_react8.createElement)("span", { className: "ddw-env-commit-subject" }, headCommit.subject || t("gitNoSubject")),
          commitTime && (0, import_react8.createElement)("time", { dateTime: headCommit.committedAt }, commitTime)
        )
      );
    }));
  }
  function makeEnvironment(ctx, editorNavigation, editorPreference) {
    function WorkspaceEnvironment({ workspace, Portal, t }) {
      const { workspaceId } = workspace;
      const { available, selected } = (0, import_react8.useSyncExternalStore)(editorPreference.subscribe, editorPreference.getSnapshot);
      const editor = editorNavigation.open && available.find((item) => item.id === selected);
      const [visible, setVisible] = (0, import_react8.useState)(false);
      const [revision, setRevision] = (0, import_react8.useState)(0);
      const [git, setGit] = (0, import_react8.useState)({ loading: true });
      const [targetBranch, setTargetBranch] = (0, import_react8.useState)(() => readStoredTarget(workspaceId));
      const trigger = (0, import_react8.useRef)(null);
      (0, import_react8.useEffect)(() => {
        const request = new AbortController();
        void readStatuses(workspaceId, request.signal, true, targetBranch).then((statuses2) => {
          if (!request.signal.aborted) setGit({ statuses: statuses2 });
        }, () => {
          if (!request.signal.aborted) setGit({ statusError: true });
        });
        return () => request.abort();
      }, [workspaceId, revision, targetBranch]);
      function refresh(nextTarget) {
        const resolved = typeof nextTarget === "string" && nextTarget.trim() ? nextTarget.trim() : readStoredTarget(workspaceId);
        setGit({ loading: true });
        setTargetBranch(resolved);
        setRevision((value) => value + 1);
      }
      const { statuses, loading, statusError } = git;
      const hasRepos = statuses?.length > 0;
      if (!editor && !visible && statuses?.length === 0) return null;
      return (0, import_react8.createElement)(
        "div",
        { className: "ddw-environment", "data-ddw-environment": true, "data-workspace-id": workspaceId },
        (0, import_react8.createElement)("style", null, environment_default),
        (hasRepos || loading || statusError) && (0, import_react8.createElement)(
          "div",
          { className: "ddw-env-head" },
          loading ? (0, import_react8.createElement)("span", { role: "status" }, (0, import_react8.createElement)("progress", { "aria-label": t("gitLoading") }), t("gitLoading")) : statusError ? (0, import_react8.createElement)("span", { role: "alert", className: "ddw-env-error" }, t("gitUnavailable")) : (0, import_react8.createElement)("span", null, t("repos", { n: statuses.length })),
          (0, import_react8.createElement)("button", {
            type: "button",
            disabled: loading,
            title: t("gitRefresh"),
            "aria-label": t("gitRefresh"),
            onClick: refresh
          }, (0, import_react8.createElement)(Icon, { name: "refresh", size: 13 }))
        ),
        hasRepos && (0, import_react8.createElement)(RepositoryList, { statuses, t }),
        (hasRepos || editor || visible) && (0, import_react8.createElement)(
          "div",
          { className: "ddw-env-actions" },
          (hasRepos || visible) && (0, import_react8.createElement)("button", {
            type: "button",
            ref: trigger,
            "data-ddw-environment-git": true,
            "aria-haspopup": "dialog",
            onClick: () => {
              setVisible(true);
              refresh();
            }
          }, (0, import_react8.createElement)(Icon, { name: "branch", size: 13 }), t("gitAction")),
          editor && (0, import_react8.createElement)(EditorButton, { ctx, editorNavigation, editor, workspaceId, t })
        ),
        (0, import_react8.createElement)(RuntimeSection, { workspaceId, t }),
        visible && (0, import_react8.createElement)(Portal, null, (0, import_react8.createElement)(
          "div",
          { className: "ddw-env-dialog" },
          (0, import_react8.createElement)("style", null, `@scope (.ddw-env-dialog) {${styles_default}}`),
          (0, import_react8.createElement)(GitPanel, {
            card: { title: workspace.title, workspace },
            statuses,
            loading,
            statusError,
            t,
            onClose: () => {
              setVisible(false);
              trigger.current?.focus();
            },
            onChanged: refresh
          })
        ))
      );
    }
    return function Environment({ sessionId, useWorkspaces, useDocumentPortal, t }) {
      const workspace = useWorkspaces((state) => state.items.find((item) => item.sessionIds.includes(sessionId)));
      const Portal = useDocumentPortal();
      return workspace ? (0, import_react8.createElement)(WorkspaceEnvironment, { key: workspace.workspaceId, workspace, Portal, t }) : null;
    };
  }

  // src/client/delivery-i18n.js
  var deliveryZh = {
    historyTitle: "\u672C\u673A\u64CD\u4F5C\u5386\u53F2 \xB7 {n}",
    historyMerge: "\u6D4B\u8BD5\u5408\u5E76",
    historySyncBase: "\u540C\u6B65\u4E3B\u5206\u652F",
    historyStorageError: "\u672A\u80FD\u8BFB\u53D6\u6216\u4FDD\u5B58\u672C\u673A\u5386\u53F2\uFF0C\u8BF7\u4EE5\u5B9E\u9645 Git \u7ED3\u679C\u4E3A\u51C6\u3002",
    "outcome.ok": "\u6210\u529F",
    "outcome.partial": "\u90E8\u5206\u6210\u529F",
    "outcome.failed": "\u5931\u8D25",
    "outcome.unknown": "\u7ED3\u679C\u672A\u77E5",
    "outcome.created": "\u5DF2\u521B\u5EFA",
    "outcome.found": "\u5DF2\u627E\u5230",
    "outcome.unchanged": "\u5DF2\u662F\u6700\u65B0",
    delivery: "\u591A\u4ED3\u4EA4\u4ED8\u4E0E\u63D0\u6D4B",
    selectRepos: "\u9009\u62E9\u4ED3\u5E93",
    selectAllRepos: "\u5168\u9009\u53EF\u7528\u4ED3\u5E93",
    simulationMissing: "\u672A\u6536\u5230\u6A21\u62DF\u5408\u5E76\u7ED3\u679C\uFF0C\u8BF7\u786E\u8BA4 Host \u5DF2\u52A0\u8F7D\u65B0\u7248\u63D2\u4EF6\u3002",
    "gitProgress.mergeSimulate": "\u6B63\u5728\u6A21\u62DF\u5408\u5E76\u5230 {remote}/{branch}\u3002",
    batchFetch: "\u6279\u91CF\u83B7\u53D6\u8FDC\u7AEF",
    batchSyncBase: "\u9884\u68C0\u540C\u6B65\u4E3B\u5206\u652F",
    batchPush: "\u9884\u68C0\u63A8\u9001",
    batchMerge: "\u9884\u68C0\u5408\u5E76\u5230 {branch}",
    checkDelivery: "\u67E5\u8BE2 MR / CI",
    copyDelivery: "\u590D\u5236\u63D0\u6D4B\u4FE1\u606F",
    copyDone: "\u5DF2\u590D\u5236\u63D0\u6D4B\u4FE1\u606F",
    copyFailed: "\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236\u4E0B\u65B9\u5185\u5BB9\u3002",
    batchPending: "\u7B49\u5F85\u6267\u884C",
    batchSkipped: "\u672A\u6267\u884C",
    batchSkipRemote: "\u8BF7\u5728\u4E0B\u65B9\u5355\u4ED3\u64CD\u4F5C\u4E2D\u9009\u62E9\u8FDC\u7AEF\u3002",
    batchDone: "\u5DF2\u68C0\u67E5 {done}/{total}",
    batchProgress: "\u6B63\u5728\u5904\u7406 {done}/{total} \xB7 {name}",
    batchConfirmPush: "\u786E\u8BA4\u63A8\u9001 {n} \u4E2A\u4ED3\u5E93",
    batchConfirmSyncBase: "\u786E\u8BA4\u540C\u6B65 {n} \u4E2A\u4ED3\u5E93",
    batchConfirmMerge: "\u786E\u8BA4\u5408\u5E76\u5E76\u63A8\u9001 {n} \u4E2A\u4ED3\u5E93",
    syncAlreadyLatest: "\u5DF2\u662F\u6700\u65B0",
    syncModeFastForward: "\u53EF\u5FEB\u8FDB",
    syncModeMerge: "\u6A21\u62DF\u5408\u5E76\u901A\u8FC7",
    syncCommitCount: "{n} \u4E2A\u63D0\u4EA4",
    batchHint: "\u4EC5\u6267\u884C\u5DF2\u52FE\u9009\u4E14\u9884\u68C0\u901A\u8FC7\u7684\u63D0\u4EA4\u3002\u5404\u4ED3\u5E93\u72EC\u7ACB\u6267\u884C\uFF0C\u5931\u8D25\u4E0D\u4F1A\u64A4\u9500\u5176\u4ED6\u4ED3\u5E93\u7684\u63A8\u9001\u3002",
    simulated: "\u6A21\u62DF\u5408\u5E76\u901A\u8FC7",
    noMerge: "\u76EE\u6807\u5DF2\u5305\u542B\u8BE5\u63D0\u4EA4",
    localOnly: "\u4E0D\u542B\u672A\u63D0\u4EA4\u7684\u4FEE\u6539",
    noMR: "\u672A\u627E\u5230\u5339\u914D\u7684 MR",
    notChecked: "\u672A\u67E5\u8BE2",
    pipelineMissing: "\u672A\u627E\u5230\u6D41\u6C34\u7EBF",
    deliveryConflict: "\u5B58\u5728\u51B2\u7A81",
    deliveryStale: "\u4ED3\u5E93\u6216\u76EE\u6807\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9884\u68C0\u3002",
    batchComplete: "\u5B8C\u6210 {ok} \xB7 \u5F02\u5E38 {errors} \xB7 \u672A\u6267\u884C {skipped}"
  };
  var deliveryEn = {
    historyTitle: "Local operation history \xB7 {n}",
    historyMerge: "Test merge",
    historySyncBase: "Sync base",
    historyStorageError: "Local history unavailable. Verify the Git result directly.",
    "outcome.ok": "Succeeded",
    "outcome.partial": "Partial success",
    "outcome.failed": "Failed",
    "outcome.unknown": "Unknown result",
    "outcome.created": "Created",
    "outcome.found": "Found",
    "outcome.unchanged": "Up to date",
    delivery: "Deliver & share",
    selectRepos: "Select repositories",
    selectAllRepos: "All available repositories",
    simulationMissing: "No merge simulation result. Check that the Host has loaded the updated plugin.",
    "gitProgress.mergeSimulate": "Simulating merge into {remote}/{branch}.",
    batchFetch: "Fetch selected",
    batchSyncBase: "Preview base sync",
    batchPush: "Preview pushes",
    batchMerge: "Preview merges into {branch}",
    checkDelivery: "Check MR / CI",
    copyDelivery: "Copy test handoff",
    copyDone: "Test handoff copied",
    copyFailed: "Could not copy. Copy the text below manually.",
    batchPending: "Queued",
    batchSkipped: "Not run",
    batchSkipRemote: "Choose a remote in the individual repository actions below.",
    batchDone: "Checked {done}/{total}",
    batchProgress: "Processing {done}/{total} \xB7 {name}",
    batchConfirmPush: "Confirm pushes ({n})",
    batchConfirmSyncBase: "Confirm syncs ({n})",
    batchConfirmMerge: "Confirm merges and pushes ({n})",
    syncAlreadyLatest: "Up to date",
    syncModeFastForward: "Fast-forward",
    syncModeMerge: "Merge clean",
    syncCommitCount: "{n} commits",
    batchHint: "Only selected, confirmed commits will run. Repositories are independent: failures do not roll back other pushes.",
    simulated: "Merge simulation passed",
    noMerge: "Target already includes this commit",
    localOnly: "Uncommitted changes excluded",
    noMR: "No matching MR found",
    notChecked: "Not checked",
    pipelineMissing: "No pipeline found",
    deliveryConflict: "Conflicts",
    deliveryStale: "Repository or target changed. Run the preview again.",
    batchComplete: "Done {ok} \xB7 Issues {errors} \xB7 Skipped {skipped}"
  };

  // src/client/runtime-i18n.js
  var runtimeZh = {
    runtimeSection: "\u8FD0\u884C\u73AF\u5883",
    runtimePreviewLoading: "\u6B63\u5728\u5339\u914D\u8FD0\u884C\u73AF\u5883\u6A21\u677F\u5E76\u63A2\u6D4B\u7AEF\u53E3\u2026",
    runtimePreviewFailed: "\u65E0\u6CD5\u8BFB\u53D6\u8FD0\u884C\u73AF\u5883\u6A21\u677F\u9884\u89C8\uFF0C\u53EF\u5148\u521B\u5EFA\u7EAF\u4EE3\u7801\u5DE5\u4F5C\u533A\u3002",
    runtimeTemplateLabel: "\u8FD0\u884C\u73AF\u5883\u6A21\u677F",
    runtimeUnboundOption: "\u4E0D\u7ED1\u5B9A\u8FD0\u884C\u73AF\u5883\uFF08\u7EAF\u4EE3\u7801\u5DE5\u4F5C\u533A\uFF09",
    runtimeChooseTemplate: "\u8BF7\u9009\u62E9\u8FD0\u884C\u73AF\u5883\u6A21\u677F",
    runtimeRecommendedTag: "\u63A8\u8350",
    runtimeSupersetTag: "\u542B\u66F4\u591A\u4F9D\u8D56",
    runtimePortLabel: "\u56FA\u5B9A\u516C\u5F00\u7AEF\u53E3",
    runtimePortHint: "\u7ED1\u5B9A\u65F6\u81EA\u52A8\u63A2\u6D4B\u9AD8\u4F4D\u7AEF\u53E3\u5E76\u56FA\u5B9A\uFF0C\u542F\u52A8\u51B2\u7A81\u4E0D\u4F1A\u81EA\u52A8\u6362\u53F7\u3002",
    runtimePortInvalid: "\u8BF7\u8F93\u5165 1024\u201365535 \u4E4B\u95F4\u7684\u6709\u6548\u7AEF\u53E3\u53F7\u3002",
    runtimeNoMatch: "\u672A\u5339\u914D\u5230\u8986\u76D6\u5168\u90E8\u6240\u9009\u4ED3\u5E93\u7684\u8FD0\u884C\u6A21\u677F\uFF08\u5C06\u521B\u5EFA\u7EAF\u4EE3\u7801\u5DE5\u4F5C\u533A\uFF09\u3002",
    runtimeAmbiguous: "\u5B58\u5728\u591A\u4E2A\u7B49\u4EF7\u7684\u6700\u5C0F\u5339\u914D\u6A21\u677F\uFF0C\u8BF7\u624B\u52A8\u9009\u62E9\u6216\u6682\u4E0D\u7ED1\u5B9A\u3002",
    runtimeStaticMissing: "\u6A21\u677F\u7F3A\u5C11\u672C\u673A\u9759\u6001\u76EE\u5F55\uFF08{vars}\uFF09\uFF0C\u542F\u52A8\u524D\u9700\u5148\u5C31\u7EEA\u3002",
    runtimeMountWorktree: "\u9700\u6C42 Worktree",
    runtimeMountBase: "\u9884\u8BBE\u57FA\u7840\u76EE\u5F55",
    runtimeMountsTitle: "\u4ED3\u5E93\u6302\u8F7D\u9884\u89C8",
    runtimeUnavailableTemplates: "\u90E8\u5206\u6A21\u677F\u56E0\u539F\u59CB\u4ED3\u5E93\u4E0D\u53EF\u7528\u672A\u53C2\u4E0E\u5339\u914D\uFF1A{names}",
    creationRuntimeBindingWarning: "\u300C{name}\u300D\u5DF2\u521B\u5EFA\uFF0C\u4F46\u8FD0\u884C\u73AF\u5883\u5F85\u7ED1\u5B9A\u3002\u8BF7\u52FF\u91CD\u590D\u521B\u5EFA\uFF0C\u8BF7\u5728\u5DE5\u4F5C\u533A\u73AF\u5883\u533A\u7ED1\u5B9A\u8FD0\u884C\u6A21\u677F\u3002",
    creationMetadataAndRuntimeWarning: "\u300C{name}\u300D\u5DF2\u521B\u5EFA\uFF0C\u4F46 MR \u57FA\u51C6\u548C\u8FD0\u884C\u73AF\u5883\u7ED1\u5B9A\u5747\u672A\u4FDD\u5B58\u3002\u8BF7\u52FF\u91CD\u590D\u521B\u5EFA\uFF0C\u8BF7\u5148\u6838\u5BF9\u540E\u518D\u64CD\u4F5C\u3002",
    "runtimeState.unbound": "\u672A\u7ED1\u5B9A",
    "runtimeState.unavailable": "\u914D\u7F6E\u4E0D\u53EF\u7528",
    "runtimeState.stopped": "\u5DF2\u505C\u6B62",
    "runtimeState.starting": "\u542F\u52A8\u4E2D",
    "runtimeState.running": "\u5BB9\u5668\u5DF2\u542F\u52A8",
    "runtimeState.failed": "\u542F\u52A8\u5931\u8D25",
    runtimeLoading: "\u6B63\u5728\u8BFB\u53D6\u8FD0\u884C\u73AF\u5883\u72B6\u6001\u2026",
    runtimeStatusError: "\u65E0\u6CD5\u8BFB\u53D6\u8FD0\u884C\u73AF\u5883\u72B6\u6001",
    runtimeStart: "\u542F\u52A8",
    runtimeStop: "\u505C\u6B62",
    runtimeOpenSite: "\u6253\u5F00\u7AD9\u70B9",
    runtimeRefresh: "\u5237\u65B0\u8FD0\u884C\u72B6\u6001",
    runtimeBindAction: "\u5339\u914D\u5E76\u7ED1\u5B9A",
    runtimeRebindAction: "\u6539\u7ED1",
    runtimeRemoveAction: "\u79FB\u9664\u73AF\u5883",
    runtimeRemoveConfirm: "\u786E\u8BA4\u79FB\u9664\u5BB9\u5668\u4E0E\u5377",
    runtimeRemoveHint: "\u4EC5\u79FB\u9664\u5F53\u524D\u9879\u76EE\uFF08{project}\uFF09\u7684\u5BB9\u5668\u3001\u7F51\u7EDC\u548C\u547D\u540D\u5377\uFF0C\u4E0D\u5220\u9664\u4EE3\u7801\u76EE\u5F55\u3002",
    runtimeCancel: "\u53D6\u6D88",
    runtimeSaveBinding: "\u4FDD\u5B58\u7ED1\u5B9A",
    runtimeWorkingStart: "\u6B63\u5728\u542F\u52A8\u5BB9\u5668\u2026",
    runtimeWorkingStop: "\u6B63\u5728\u505C\u6B62\u5BB9\u5668\u2026",
    runtimeWorkingRemove: "\u6B63\u5728\u79FB\u9664\u5BB9\u5668\u4E0E\u5377\u2026",
    runtimeWorkingBind: "\u6B63\u5728\u4FDD\u5B58\u7ED1\u5B9A\u2026",
    runtimeProjectLabel: "Compose \u9879\u76EE\uFF1A{project}",
    runtimePortSummary: "\u7AEF\u53E3 127.0.0.1:{port}",
    runtimeContainersSummary: "\u8FD0\u884C\u4E2D {running}/{total} \u4E2A\u5BB9\u5668",
    runtimeEntryReachable: "\u5165\u53E3\u7AEF\u53E3\u5DF2\u8FDE\u901A\uFF08\u4E0D\u4EE3\u8868\u4E1A\u52A1\u53EF\u7528\uFF09",
    runtimeEntryUnreachable: "\u5165\u53E3\u7AEF\u53E3\u672A\u8FDE\u901A",
    runtimePortConflictWarn: "\u7AEF\u53E3\u4E0E\u5DE5\u4F5C\u533A\u300C{names}\u300D\u91CD\u590D\uFF0C\u540C\u65F6\u542F\u52A8\u4F1A\u51B2\u7A81\u3002",
    runtimeActionFailed: "\u8FD0\u884C\u73AF\u5883\u64CD\u4F5C\u5931\u8D25\u3002",
    cleanupRuntimeRunning: "\u8FD0\u884C\u73AF\u5883\uFF08{project}\uFF09\u4ECD\u6709 {n} \u4E2A\u8FD0\u884C\u4E2D\u5BB9\u5668\u3002",
    cleanupRuntimeResidual: "\u8FD0\u884C\u73AF\u5883\uFF08{project}\uFF09\u4ECD\u6709 {containers} \u4E2A\u5BB9\u5668\u3001{volumes} \u4E2A\u547D\u540D\u5377\u672A\u79FB\u9664\u3002",
    cleanupRuntimeUnavailable: "\u8FD0\u884C\u73AF\u5883\uFF08{project}\uFF09\u65E0\u6CD5\u786E\u8BA4\u5BB9\u5668\u4E0E\u5377\u72B6\u6001\uFF0C\u8BF7\u624B\u52A8\u68C0\u67E5\u3002",
    runtimeTemplatesTitle: "\u8FD0\u884C\u6A21\u677F",
    runtimeTemplatesHint: "\u53EF\u89C6\u5316\u7EF4\u62A4 ~/DSH/runtime-templates \u4E0B\u7684\u8FD0\u884C\u73AF\u5883\u6A21\u677F\uFF0C\u81EA\u52A8\u4ECE compose.yml \u63D0\u53D6\u53D8\u91CF\u5E76\u6821\u9A8C\u8DEF\u5F84\u4E0E\u8BED\u6CD5\u3002",
    runtimeTemplatesBack: "\u8FD4\u56DE\u603B\u89C8",
    runtimeTemplatesEmpty: "\u8FD8\u6CA1\u6709\u914D\u7F6E\u672C\u673A\u8FD0\u884C\u6A21\u677F\uFF0C\u53EF\u4ECE\u9884\u8BBE\u811A\u624B\u67B6\u65B0\u5EFA\u3002",
    runtimeTemplatesLoading: "\u6B63\u5728\u8BFB\u53D6\u672C\u673A\u8FD0\u884C\u6A21\u677F\u2026",
    runtimeTemplatesLoadError: "\u65E0\u6CD5\u8BFB\u53D6\u672C\u673A\u8FD0\u884C\u6A21\u677F\u3002",
    runtimeTemplateNew: "\u65B0\u5EFA\u6A21\u677F",
    runtimeTemplateScaffoldBlank: "\u7A7A\u767D\u6A21\u677F",
    runtimeTemplateScaffoldPhp: "Nginx + PHP-FPM",
    runtimeTemplateScaffoldFullstack: "Nginx + PHP + Vite \u524D\u7AEF",
    runtimeTemplateEdit: "\u7F16\u8F91",
    runtimeTemplateCopy: "\u590D\u5236\u4E3A\u65B0\u6A21\u677F",
    runtimeTemplateOpenDir: "\u6253\u5F00\u6A21\u677F\u76EE\u5F55",
    runtimeTemplateDelete: "\u5220\u9664",
    runtimeTemplateDeleteConfirm: "\u786E\u8BA4\u5220\u9664\u6A21\u677F",
    runtimeTemplateDeleteHint: "\u5C06\u5220\u9664 ~/DSH/runtime-templates/{id} \u53CA\u5176\u9644\u5C5E\u914D\u7F6E\uFF0C\u4E0D\u5F71\u54CD\u4EFB\u4F55\u4EE3\u7801\u4ED3\u5E93\u3002",
    runtimeTemplateInUse: "\u5DF2\u88AB {n} \u4E2A\u5DE5\u4F5C\u533A\u7ED1\u5B9A",
    runtimeTemplateHealthOk: "\u914D\u7F6E\u5C31\u7EEA",
    runtimeTemplateHealthWarn: "\u9700\u6838\u5BF9\u8DEF\u5F84",
    runtimeTemplateInvalidSection: "\u4EE5\u4E0B\u6A21\u677F\u76EE\u5F55\u683C\u5F0F\u635F\u574F\u6216\u7F3A\u5C11 compose.yml\uFF0C\u53EF\u70B9\u51FB\u7F16\u8F91\u4FEE\u590D\u6216\u5220\u9664\uFF1A",
    runtimeTemplateAttached: "\u9644\u5C5E\u914D\u7F6E\uFF1A{files}",
    runtimeTemplateEditTitle: "\u7F16\u8F91\u8FD0\u884C\u6A21\u677F",
    runtimeTemplateCreateTitle: "\u65B0\u5EFA\u8FD0\u884C\u6A21\u677F",
    runtimeTemplateCopyTitle: "\u590D\u5236\u8FD0\u884C\u6A21\u677F",
    runtimeTemplateCopyHint: "\u4FDD\u5B58\u65F6\u4F1A\u81EA\u52A8\u4E00\u5E76\u590D\u5236\u6765\u6E90\u6A21\u677F\u300C{source}\u300D\u7684\u9644\u5C5E\u914D\u7F6E\u6587\u4EF6\uFF08\u5982 nginx/\u3001vite/\uFF09\u3002",
    runtimeTemplateBoundNotice: "\u5F53\u524D\u6709 {n} \u4E2A\u5DE5\u4F5C\u533A\u7ED1\u5B9A\u4E86\u6B64\u6A21\u677F\uFF08{names}\uFF09\uFF0C\u4FEE\u6539\u5C06\u5728\u4E0B\u6B21\u542F\u52A8\u5BB9\u5668\u65F6\u751F\u6548\u3002",
    runtimeTemplateIdLabel: "\u6A21\u677F ID\uFF08\u76EE\u5F55\u540D\uFF09",
    runtimeTemplateNameLabel: "\u663E\u793A\u540D\u79F0",
    runtimeTemplateComposeLabel: "Compose \u7F16\u6392\uFF08compose.yml\uFF09",
    runtimeTemplateComposeHint: "\u516C\u5F00\u7AEF\u53E3\u7EDF\u4E00\u4F7F\u7528 ${DSH_PORT:?required}\uFF1B\u5176\u4ED6\u4ED3\u5E93\u6216\u9759\u6001\u8DEF\u5F84\u7528 ${VAR:?required}\uFF0C\u4E0B\u65B9\u4F1A\u81EA\u52A8\u63D0\u53D6\u6620\u5C04\u3002",
    runtimeTemplateMissingVars: "\u68C0\u6D4B\u5230 compose.yml \u5F15\u7528\u4E86 {n} \u4E2A\u5C1A\u672A\u6620\u5C04\u7684\u53D8\u91CF\uFF1A{vars}",
    runtimeTemplateSyncVars: "\u4E00\u952E\u8865\u9F50\u53D8\u91CF",
    runtimeTemplateVarsTitle: "\u53D8\u91CF\u6620\u5C04\uFF08\u4ED3\u5E93\u4E0E\u9759\u6001\u8DEF\u5F84\uFF09",
    runtimeTemplateVarsEmpty: "\u6682\u65E0\u53D8\u91CF\u6620\u5C04\uFF0C\u53EF\u70B9\u51FB\u4E0B\u65B9\u6309\u94AE\u6DFB\u52A0\u6216\u5148\u5728 compose.yml \u4E2D\u4F7F\u7528 ${VAR}\u3002",
    runtimeTemplateVarName: "\u53D8\u91CF\u540D",
    runtimeTemplateVarKind: "\u7528\u9014",
    runtimeTemplateVarKindRepo: "Git \u4ED3\u5E93\uFF08Worktree \u8986\u76D6\uFF09",
    runtimeTemplateVarKindStatic: "\u9759\u6001\u8DEF\u5F84\uFF08\u53EA\u8BFB\u5171\u4EAB\uFF09",
    runtimeTemplateVarPath: "\u76EE\u5F55\u6216\u6587\u4EF6\u8DEF\u5F84\uFF08\u81EA\u52A8\u8F6C\u76F8\u5BF9 ~\uFF09",
    runtimeTemplatePickCatalog: "\u4ECE\u5E38\u7528\u4ED3\u5E93\u9009\u2026",
    runtimeTemplatePickDir: "\u9009\u76EE\u5F55",
    runtimeTemplateAddVar: "\u6DFB\u52A0\u53D8\u91CF",
    runtimeTemplateEntriesTitle: "\u8BBF\u95EE\u5165\u53E3",
    runtimeTemplateEntriesEmpty: "\u6682\u65E0\u5165\u53E3\u914D\u7F6E\uFF08\u4E0D\u5F71\u54CD\u542F\u52A8\uFF0C\u4F46\u73AF\u5883\u533A\u4E0D\u4F1A\u663E\u793A\u300C\u6253\u5F00\u7AD9\u70B9\u300D\u94FE\u63A5\uFF09\u3002",
    runtimeTemplateEntryName: "\u540D\u79F0\uFF08\u9009\u586B\uFF09",
    runtimeTemplateEntryScheme: "\u534F\u8BAE",
    runtimeTemplateEntryHost: "\u539F\u57DF\u540D",
    runtimeTemplateEntryPath: "\u8DEF\u5F84",
    runtimeTemplateEntryService: "\u5165\u53E3\u670D\u52A1",
    runtimeTemplateEntryPort: "\u5BB9\u5668\u7AEF\u53E3",
    runtimeTemplateAddEntry: "\u6DFB\u52A0\u5165\u53E3",
    runtimeTemplateValidate: "\u6821\u9A8C\u914D\u7F6E",
    runtimeTemplateValidating: "\u6B63\u5728\u6821\u9A8C\u8DEF\u5F84\u4E0E Compose \u8BED\u6CD5\u2026",
    runtimeTemplateValidOk: "\u6821\u9A8C\u901A\u8FC7\uFF1A\u6240\u6709\u4ED3\u5E93/\u9759\u6001\u8DEF\u5F84\u6709\u6548\uFF0CCompose \u8BED\u6CD5\u6B63\u786E\u3002",
    runtimeTemplateSave: "\u4FDD\u5B58\u6A21\u677F",
    runtimeTemplateSaving: "\u6B63\u5728\u4FDD\u5B58\u6A21\u677F\u2026",
    runtimeTemplateSaved: "\u5DF2\u4FDD\u5B58\u6A21\u677F\u300C{name}\u300D\u3002",
    runtimeTemplateDeleted: "\u5DF2\u5220\u9664\u6A21\u677F\u300C{id}\u300D\u3002",
    runtimeTemplateOpenDirFailed: "\u65E0\u6CD5\u7528\u7F16\u8F91\u5668\u6253\u5F00\u6A21\u677F\u76EE\u5F55\u3002",
    runtimeTemplateImportCompose: "\u5BFC\u5165\u5DF2\u6709 Compose \u76EE\u5F55",
    runtimeTemplateImporting: "\u6B63\u5728\u89E3\u6790\u5E76\u8F6C\u6362 Compose \u6587\u4EF6\u2026",
    runtimeTemplateImportedHint: "\u5DF2\u4ECE {from} \u5BFC\u5165\uFF0C\u5E76\u81EA\u52A8\u8F6C\u6362\u4E86 {n} \u5904\u672C\u673A\u8DEF\u5F84\u6620\u5C04\uFF1B\u6838\u5BF9\u4ED3\u5E93\u548C\u57DF\u540D\u540E\u5373\u53EF\u4FDD\u5B58\u3002",
    runtimeTemplateReposSimpleTitle: "\u5173\u8054\u7684 Git \u4ED3\u5E93",
    runtimeTemplateReposSimpleHint: "\u521B\u5EFA\u5DE5\u4F5C\u533A\u65F6\uFF0C\u9009\u4E2D\u7684\u4ED3\u5E93\u4F1A\u81EA\u52A8\u66FF\u6362\u4E3A\u9700\u6C42 Worktree\uFF0C\u672A\u9009\u7684\u6CBF\u7528\u8FD9\u91CC\u7684\u539F\u59CB\u4ED3\u5E93\u76EE\u5F55\u3002",
    runtimeTemplateEntriesSimpleTitle: "\u8BBF\u95EE\u5730\u5740\uFF08\u57DF\u540D\u4E0E /etc/hosts\uFF09",
    runtimeTemplateHostsExplain: "\u539F\u7406\uFF1A\u5BB9\u5668\u4EC5\u53D1\u5E03 127.0.0.1:<\u56FA\u5B9A\u7AEF\u53E3>\uFF1B\u4F7F\u7528\u539F\u57DF\u540D\u8BBF\u95EE\u4F9D\u8D56\u5BBF\u4E3B\u673A /etc/hosts \u5C06\u8BE5\u57DF\u540D\u6307\u5411 127.0.0.1\uFF08\u4E0D\u9700\u8981\u539F\u57DF\u540D Cookie \u65F6\u76F4\u63A5\u9009 localhost\uFF09\u3002",
    runtimeTemplatePickHost: "\u4ECE\u672C\u673A /etc/hosts \u70B9\u9009\u57DF\u540D\u2026",
    runtimeTemplateHostLocalhostOk: "localhost \u65E0\u9700\u914D\u7F6E /etc/hosts\uFF0C\u542F\u52A8\u540E\u5373\u53EF\u76F4\u63A5\u8BBF\u95EE\u3002",
    runtimeTemplateHostMappedOk: "\u5DF2\u5728\u672C\u673A /etc/hosts \u6307\u5411 127.0.0.1\uFF0C\u542F\u52A8\u540E\u5373\u53EF\u76F4\u63A5\u8BBF\u95EE\u3002",
    runtimeTemplateHostMissingWarn: "\u672C\u673A /etc/hosts \u5C1A\u672A\u6307\u5411 127.0.0.1\uFF0C\u8BBF\u95EE\u524D\u8BF7\u6DFB\u52A0\uFF1A127.0.0.1 {host}\uFF08\u6216\u6539\u9009 localhost\uFF09\u3002",
    runtimeTemplateHostBadgeOk: "hosts \u5DF2\u6307\u5411\u672C\u673A",
    runtimeTemplateHostBadgeMissing: "\u672A\u914D hosts",
    runtimeTemplateAdvancedSummary: "\u9AD8\u7EA7\u914D\u7F6E\uFF08Compose \u7F16\u6392\u3001\u9759\u6001\u76EE\u5F55\u3001\u53D8\u91CF\u540D\u4E0E\u670D\u52A1\u7AEF\u53E3\uFF09",
    runtimeTemplateAdvancedStats: "{services} \u4E2A\u670D\u52A1 \xB7 {statics} \u4E2A\u9759\u6001\u76EE\u5F55",
    panelSectionTitle: "DSH Panel"
  };
  var runtimeEn = {
    runtimeSection: "Runtime environment",
    runtimePreviewLoading: "Matching runtime templates and probing a port\u2026",
    runtimePreviewFailed: "Could not preview runtime templates. You can still create a code-only workspace.",
    runtimeTemplateLabel: "Runtime template",
    runtimeUnboundOption: "Do not bind runtime (code-only workspace)",
    runtimeChooseTemplate: "Choose a runtime template",
    runtimeRecommendedTag: "Recommended",
    runtimeSupersetTag: "Extra services",
    runtimePortLabel: "Fixed public port",
    runtimePortHint: "Auto-probed high port locked on binding; startup conflicts never reassign ports.",
    runtimePortInvalid: "Enter a valid port number between 1024 and 65535.",
    runtimeNoMatch: "No runtime template covers all selected repositories (code-only workspace).",
    runtimeAmbiguous: "Multiple equivalent templates match. Choose one or leave unbound.",
    runtimeStaticMissing: "Missing host static paths ({vars}) required before startup.",
    runtimeMountWorktree: "Worktree",
    runtimeMountBase: "Base dir",
    runtimeMountsTitle: "Mount preview",
    runtimeUnavailableTemplates: "Skipped templates with unavailable base repos: {names}",
    creationRuntimeBindingWarning: "\u201C{name}\u201D was created, but its runtime binding was not saved. Do not recreate it; bind it in the workspace environment section.",
    creationMetadataAndRuntimeWarning: "\u201C{name}\u201D was created, but neither MR base nor runtime binding was saved. Do not recreate it.",
    "runtimeState.unbound": "Unbound",
    "runtimeState.unavailable": "Config unavailable",
    "runtimeState.stopped": "Stopped",
    "runtimeState.starting": "Starting",
    "runtimeState.running": "Running",
    "runtimeState.failed": "Start failed",
    runtimeLoading: "Reading runtime status\u2026",
    runtimeStatusError: "Runtime status unavailable",
    runtimeStart: "Start",
    runtimeStop: "Stop",
    runtimeOpenSite: "Open site",
    runtimeRefresh: "Refresh runtime status",
    runtimeBindAction: "Match & bind",
    runtimeRebindAction: "Rebind",
    runtimeRemoveAction: "Remove",
    runtimeRemoveConfirm: "Confirm remove containers & volumes",
    runtimeRemoveHint: "Removes containers, networks, and named volumes only for {project}. Workspace code is kept.",
    runtimeCancel: "Cancel",
    runtimeSaveBinding: "Save binding",
    runtimeWorkingStart: "Starting containers\u2026",
    runtimeWorkingStop: "Stopping containers\u2026",
    runtimeWorkingRemove: "Removing containers & volumes\u2026",
    runtimeWorkingBind: "Saving binding\u2026",
    runtimeProjectLabel: "Compose project: {project}",
    runtimePortSummary: "Port 127.0.0.1:{port}",
    runtimeContainersSummary: "{running}/{total} containers running",
    runtimeEntryReachable: "Entry port reachable (not business-verified)",
    runtimeEntryUnreachable: "Entry port unreachable",
    runtimePortConflictWarn: "Port also bound by: {names}. Starting both will conflict.",
    runtimeActionFailed: "Runtime operation failed.",
    cleanupRuntimeRunning: "Runtime ({project}) still has {n} running container(s).",
    cleanupRuntimeResidual: "Runtime ({project}) still has {containers} container(s) and {volumes} volume(s).",
    cleanupRuntimeUnavailable: "Runtime ({project}) containers and volumes could not be verified.",
    runtimeTemplatesTitle: "Runtime templates",
    runtimeTemplatesHint: "Manage ~/DSH/runtime-templates visually with automatic compose.yml variable extraction and validation.",
    runtimeTemplatesBack: "Back to overview",
    runtimeTemplatesEmpty: "No local runtime templates yet. Start from a scaffold.",
    runtimeTemplatesLoading: "Loading local runtime templates\u2026",
    runtimeTemplatesLoadError: "Could not load local runtime templates.",
    runtimeTemplateNew: "New template",
    runtimeTemplateScaffoldBlank: "Blank Compose",
    runtimeTemplateScaffoldPhp: "Nginx + PHP-FPM",
    runtimeTemplateScaffoldFullstack: "Nginx + PHP + Vite",
    runtimeTemplateEdit: "Edit",
    runtimeTemplateCopy: "Duplicate",
    runtimeTemplateOpenDir: "Open folder",
    runtimeTemplateDelete: "Delete",
    runtimeTemplateDeleteConfirm: "Confirm delete",
    runtimeTemplateDeleteHint: "Removes ~/DSH/runtime-templates/{id} and its bundled configs. Code repositories are not affected.",
    runtimeTemplateInUse: "Bound to {n} workspace(s)",
    runtimeTemplateHealthOk: "Ready",
    runtimeTemplateHealthWarn: "Check paths",
    runtimeTemplateInvalidSection: "These template directories have invalid manifests or missing compose.yml:",
    runtimeTemplateAttached: "Bundled files: {files}",
    runtimeTemplateEditTitle: "Edit runtime template",
    runtimeTemplateCreateTitle: "New runtime template",
    runtimeTemplateCopyTitle: "Duplicate runtime template",
    runtimeTemplateCopyHint: "Saving will also copy bundled config files (e.g. nginx/, vite/) from \u201C{source}\u201D.",
    runtimeTemplateBoundNotice: "{n} workspace(s) use this template ({names}). Changes take effect on next start.",
    runtimeTemplateIdLabel: "Template ID (folder name)",
    runtimeTemplateNameLabel: "Display name",
    runtimeTemplateComposeLabel: "Compose definition (compose.yml)",
    runtimeTemplateComposeHint: "Use ${DSH_PORT:?required} for the public port and ${VAR:?required} for repositories or static paths.",
    runtimeTemplateMissingVars: "{n} variable(s) referenced in compose.yml are not mapped yet: {vars}",
    runtimeTemplateSyncVars: "Add missing variables",
    runtimeTemplateVarsTitle: "Variable mappings (repositories & static paths)",
    runtimeTemplateVarsEmpty: "No variable mappings yet. Add one below or reference ${VAR} in compose.yml.",
    runtimeTemplateVarName: "Variable",
    runtimeTemplateVarKind: "Kind",
    runtimeTemplateVarKindRepo: "Git repository (Worktree)",
    runtimeTemplateVarKindStatic: "Static path (read-only)",
    runtimeTemplateVarPath: "Directory or file path (relative to ~)",
    runtimeTemplatePickCatalog: "Pick saved repo\u2026",
    runtimeTemplatePickDir: "Browse",
    runtimeTemplateAddVar: "Add variable",
    runtimeTemplateEntriesTitle: "Access entries",
    runtimeTemplateEntriesEmpty: "No access entries configured (startup still works without an Open Site button).",
    runtimeTemplateEntryName: "Name (optional)",
    runtimeTemplateEntryScheme: "Scheme",
    runtimeTemplateEntryHost: "Hostname",
    runtimeTemplateEntryPath: "Path",
    runtimeTemplateEntryService: "Service",
    runtimeTemplateEntryPort: "Container port",
    runtimeTemplateAddEntry: "Add entry",
    runtimeTemplateValidate: "Validate",
    runtimeTemplateValidating: "Validating paths and Compose syntax\u2026",
    runtimeTemplateValidOk: "Validation passed: paths and Compose syntax are valid.",
    runtimeTemplateSave: "Save template",
    runtimeTemplateSaving: "Saving template\u2026",
    runtimeTemplateSaved: "Saved template \u201C{name}\u201D.",
    runtimeTemplateDeleted: "Deleted template \u201C{id}\u201D.",
    runtimeTemplateOpenDirFailed: "Could not open template folder in editor.",
    runtimeTemplateImportCompose: "Import existing Compose folder",
    runtimeTemplateImporting: "Parsing and converting Compose file\u2026",
    runtimeTemplateImportedHint: "Imported from {from} with {n} local path(s) converted. Review repositories and domain, then save.",
    runtimeTemplateReposSimpleTitle: "Linked Git repositories",
    runtimeTemplateReposSimpleHint: "Selected repositories mount workspace worktrees on startup; unselected ones stay on these base directories.",
    runtimeTemplateEntriesSimpleTitle: "Access URL (domain & /etc/hosts)",
    runtimeTemplateHostsExplain: "Containers only expose 127.0.0.1:<port>. Custom domains require /etc/hosts pointing to 127.0.0.1 (or pick localhost directly).",
    runtimeTemplatePickHost: "Pick domain from /etc/hosts\u2026",
    runtimeTemplateHostLocalhostOk: "localhost works out of the box without editing /etc/hosts.",
    runtimeTemplateHostMappedOk: "Already mapped to 127.0.0.1 in host /etc/hosts.",
    runtimeTemplateHostMissingWarn: "Not mapped to 127.0.0.1 in /etc/hosts. Add \u201C127.0.0.1 {host}\u201D or switch to localhost.",
    runtimeTemplateHostBadgeOk: "hosts ready",
    runtimeTemplateHostBadgeMissing: "hosts missing",
    runtimeTemplateAdvancedSummary: "Advanced (Compose YAML, static paths, variable names & service ports)",
    runtimeTemplateAdvancedStats: "{services} service(s) \xB7 {statics} static path(s)",
    panelSectionTitle: "DSH Panel"
  };

  // src/client/template-i18n.js
  var templateZh = {
    templates: "\u9700\u6C42\u6A21\u677F",
    templateName: "\u6A21\u677F\u540D\u79F0",
    templateSelect: "\u9009\u62E9\u6A21\u677F",
    templateReuse: "{n} \u4E2A\u53EF\u7528\u6A21\u677F",
    templateSaveHint: "\u4FDD\u5B58\u5F53\u524D\u4ED3\u5E93\u548C\u5206\u652F\u914D\u7F6E",
    templateSave: "\u4FDD\u5B58\u4E3A\u6A21\u677F",
    templateApply: "\u5E26\u5165\u6A21\u677F",
    templateDelete: "\u5220\u9664\u6A21\u677F",
    templateHint: "\u4EC5\u5728\u6B64\u6D4F\u89C8\u5668\u4FDD\u5B58\u4ED3\u5E93\u8DEF\u5F84\u3001\u57FA\u51C6\u548C\u6D4B\u8BD5\u5206\u652F\u3002\u5E26\u5165\u65F6\u91CD\u65B0\u8BFB\u53D6\u4ED3\u5E93\uFF0C\u4FDD\u7559\u5DF2\u586B\u5185\u5BB9\u53CA\u5DF2\u9009\u4ED3\u5E93\u3002",
    templateApplied: "\u5DF2\u5E26\u5165\u300C{name}\u300D\uFF0C\u8BF7\u6838\u5BF9\u4ED3\u5E93\u548C\u57FA\u51C6\u5206\u652F\u3002",
    templateSaved: "\u6A21\u677F\u300C{name}\u300D\u5DF2\u4FDD\u5B58\u3002",
    templateDeleted: "\u6A21\u677F\u300C{name}\u300D\u5DF2\u5220\u9664\u3002",
    templateDuplicate: "\u5DF2\u6709\u540C\u540D\u6A21\u677F\uFF0C\u8BF7\u586B\u5199\u5176\u4ED6\u540D\u79F0\u3002",
    templateReadFailed: "\u65E0\u6CD5\u8BFB\u53D6\u672C\u5730\u6A21\u677F\uFF0C\u8BF7\u68C0\u67E5\u6D4F\u89C8\u5668\u5B58\u50A8\u3002\u4ECD\u53EF\u624B\u52A8\u521B\u5EFA\u5DE5\u4F5C\u533A\u3002",
    templateWriteFailed: "\u65E0\u6CD5\u66F4\u65B0\u672C\u5730\u6A21\u677F\u3002\u8BF7\u68C0\u67E5\u6D4F\u89C8\u5668\u5B58\u50A8\u6216\u91CD\u65B0\u6253\u5F00\u8868\u5355\u6838\u5BF9\u6A21\u677F\u5217\u8868\u3002",
    templateMissingBase: "\u672C\u5730\u57FA\u51C6\u300C{branch}\u300D\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002",
    templateBaseKept: "\u6A21\u677F\u57FA\u51C6\u300C{branch}\u300D\u5DF2\u4E0D\u5B58\u5728\uFF0C\u4FDD\u7559\u4E86\u4F60\u5DF2\u9009\u7684\u57FA\u51C6\u3002",
    templateChooseBase: "\u91CD\u65B0\u9009\u62E9\u57FA\u51C6\u5206\u652F",
    templateInvalidTarget: "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u6D4B\u8BD5\u5206\u652F\u540D\u3002",
    templateTargetWarning: "\u300C{name}\u300D\u5DF2\u521B\u5EFA\uFF0C\u4F46\u672A\u80FD\u4FDD\u5B58\u6D4B\u8BD5\u5206\u652F\u3002\u8BF7\u5728\u300C\u4ED3\u5E93\u4E0E Git\u300D\u4E2D\u91CD\u65B0\u8BBE\u7F6E\u3002"
  };
  var templateEn = {
    templates: "Task templates",
    templateName: "Template name",
    templateSelect: "Choose a template",
    templateReuse: "Available templates: {n}",
    templateSaveHint: "Save repositories and branch settings",
    templateSave: "Save as template",
    templateApply: "Apply template",
    templateDelete: "Delete template",
    templateHint: "Only repository paths, base branches and the test branch are saved in this browser. Applying a template rechecks repositories and keeps your entries and selections.",
    templateApplied: "Applied \u201C{name}\u201D. Check the repositories and base branches.",
    templateSaved: "Saved template \u201C{name}\u201D.",
    templateDeleted: "Deleted template \u201C{name}\u201D.",
    templateDuplicate: "A template with this name already exists. Enter a different name.",
    templateReadFailed: "Could not read local templates. Check browser storage. You can still create a workspace manually.",
    templateWriteFailed: "Could not update local templates. Check browser storage or reopen the form to review the template list.",
    templateMissingBase: "Local base \u201C{branch}\u201D no longer exists. Choose another base.",
    templateBaseKept: "Template base \u201C{branch}\u201D no longer exists. Your selected base was kept.",
    templateChooseBase: "Choose another base branch",
    templateInvalidTarget: "Enter a valid test branch name.",
    templateTargetWarning: "Created \u201C{name}\u201D, but could not save the test branch. Set it in Repositories and Git."
  };

  // src/client/usage-i18n.js
  var usageZh = {
    usageTitle: "AI \u7528\u91CF",
    usageTotal: "\u5DF2\u8BB0\u5F55 {n} Token",
    usageCoverage: "\u5DF2\u7EDF\u8BA1 {covered}/{count} \u4E2A\u4F1A\u8BDD",
    usageEmpty: "\u6CA1\u6709\u53EF\u7EDF\u8BA1\u7684\u4F1A\u8BDD\u3002",
    usageUnavailable: "\u6682\u65E0\u53EF\u7EDF\u8BA1\u7684\u7528\u91CF",
    usageMissing: "{n} \u4E2A\u4F1A\u8BDD\u7F3A\u5C11\u7528\u91CF\u6570\u636E",
    usageZero: "{n} \u4E2A\u4F1A\u8BDD\u4EC5\u6709\u96F6\u503C\uFF0C\u65E0\u6CD5\u786E\u8BA4\u662F\u5426\u4E0A\u62A5",
    "usage.uncachedInputTokens": "\u672A\u7F13\u5B58\u8F93\u5165",
    "usage.cacheReadTokens": "\u7F13\u5B58\u8BFB\u53D6",
    "usage.cacheWriteTokens": "\u7F13\u5B58\u5199\u5165",
    "usage.outputTokens": "\u8F93\u51FA\uFF08\u542B\u63A8\u7406\uFF09",
    usageScope: "\u4EC5\u6C47\u603B\u672C\u5DE5\u4F5C\u533A\u672A\u5F52\u6863\u3001\u975E\u7A7A\u4E3B\u4F1A\u8BDD\u4E2D\u6A21\u578B\u5DF2\u4E0A\u62A5\u7684 Token\u3002\u5206\u53C9\u4F1A\u8BDD\u53EF\u80FD\u91CD\u590D\u8BA1\u5165\u5386\u53F2\uFF0C\u4E0D\u4EE3\u8868\u5B9E\u9645\u8D26\u5355\u3002"
  };
  var usageEn = {
    usageTitle: "AI usage",
    usageTotal: "{n} tokens recorded",
    usageCoverage: "{covered}/{count} sessions counted",
    usageEmpty: "No eligible sessions.",
    usageUnavailable: "No usage available",
    usageMissing: "Sessions missing usage: {n}",
    usageZero: "Zero-only sessions with unconfirmed reporting: {n}",
    "usage.uncachedInputTokens": "Uncached input",
    "usage.cacheReadTokens": "Cache reads",
    "usage.cacheWriteTokens": "Cache writes",
    "usage.outputTokens": "Output incl. reasoning",
    usageScope: "Provider-reported tokens for non-empty, unarchived main sessions in this workspace only. Forks may count shared history twice. Not a billing statement."
  };

  // src/client/i18n.js
  var dictionaries = {
    zh: {
      ...deliveryZh,
      ...runtimeZh,
      ...templateZh,
      ...usageZh,
      quickSwitch: "\u5FEB\u901F\u5207\u6362",
      switchKeys: "\u2191 \u2193 \u9009\u62E9 \xB7 Enter \u6253\u5F00 \xB7 Esc \u5173\u95ED",
      cleanupStale: "\u68C0\u67E5\u540E\u4F1A\u8BDD\u6709\u6D3B\u52A8\uFF0C\u8BF7\u91CD\u65B0\u68C0\u67E5\u5DE5\u4F5C\u6811\u3002",
      checkStale: "\u4ED3\u5E93\u5DF2\u5237\u65B0\uFF0C\u8BF7\u91CD\u65B0\u67E5\u8BE2 MR / CI\u3002",
      gitUnchecked: "{n} \u4E2A\u5DE5\u4F5C\u533A\u672A\u80FD\u5B8C\u5168\u8BFB\u53D6\uFF0C\u6539\u52A8\u7EDF\u8BA1\u53EF\u80FD\u4E0D\u5B8C\u6574\u3002\u8BF7\u5207\u56DE\u5168\u90E8\u5DE5\u4F5C\u533A\u67E5\u770B\u3002",
      cleanupCheck: "\u68C0\u67E5\u5DE5\u4F5C\u6811\u6E05\u7406\u6761\u4EF6",
      cleanupError: "\u672A\u80FD\u68C0\u67E5\u5DE5\u4F5C\u533A\u3002\u8BF7\u6838\u5BF9\u5DE5\u4F5C\u76EE\u5F55\u4E0E\u57FA\u51C6\u8BB0\u5F55\u3002",
      cleanupScope: "\u53EA\u8BFB\u672C\u5730\u5FEB\u7167\uFF0C\u4E0D\u8054\u7F51\u3001\u4E0D\u5220\u9664\u3002\u4EE5\u672C\u5730\u4E0A\u6E38\u5F15\u7528\u548C\u57FA\u51C6\u5206\u652F\u4E3A\u51C6\uFF0C\u4E0D\u80FD\u4EE3\u66FF\u8FDC\u7AEF\u6838\u5BF9\u3002",
      cleanupReview: "\u5EFA\u8BAE\u4FDD\u7559\uFF0C\u4EE5\u4E0B\u9879\u76EE\u9700\u8981\u6838\u5BF9",
      cleanupChecked: "\u672C\u5730\u68C0\u67E5\u672A\u53D1\u73B0\u963B\u788D\uFF0C\u4ECD\u9700\u6838\u5BF9\u8FDC\u7AEF",
      cleanupActive: "{n} \u4E2A\u4E3B\u4F1A\u8BDD\u4ECD\u5728\u8FD0\u884C\u6216\u7B49\u5F85\u64CD\u4F5C\u3002",
      cleanupOwnership: "\u65E0\u6CD5\u786E\u8BA4\u7531\u672C\u63D2\u4EF6\u521B\u5EFA",
      cleanupExtra: "\u6839\u76EE\u5F55\u6709\u989D\u5916\u6587\u4EF6\u6216\u76EE\u5F55\u3002",
      cleanupChanges: "\u6709\u6539\u52A8\u6216\u989D\u5916\u6587\u4EF6\uFF08\u542B\u5FFD\u7565\u9879\uFF09",
      cleanupUnknownFiles: "\u6587\u4EF6\u72B6\u6001\u672A\u77E5",
      cleanupUnknownUpstream: "\u65E0\u6CD5\u786E\u8BA4\u662F\u5426\u5DF2\u63A8\u9001",
      cleanupUnknownBase: "\u65E0\u6CD5\u786E\u8BA4\u57FA\u51C6\u662F\u5426\u5305\u542B\u5F53\u524D\u63D0\u4EA4",
      cleanupMerged: "{branch} \u5DF2\u5305\u542B\u5F53\u524D\u63D0\u4EA4",
      cleanupNotMerged: "{branch} \u672A\u5305\u542B\u5F53\u524D\u63D0\u4EA4",
      workspaceDetails: "\u5DE5\u4F5C\u533A\u8BE6\u60C5",
      workspaceStage: "\u9700\u6C42\u72B6\u6001",
      workspaceLink: "\u9700\u6C42\u94FE\u63A5",
      workspaceNote: "\u5907\u6CE8",
      "stage.all": "\u5168\u90E8\u672A\u5F52\u6863",
      "stage.development": "\u5F00\u53D1\u4E2D",
      "stage.testing": "\u5DF2\u63D0\u6D4B",
      "stage.release": "\u5F85\u4E0A\u7EBF",
      "stage.done": "\u5DF2\u5B8C\u6210",
      "stage.archived": "\u5DF2\u5F52\u6863",
      archiveWorkspace: "\u5F52\u6863\u5DE5\u4F5C\u533A",
      archiveHint: "\u4EC5\u4ECE\u9ED8\u8BA4\u603B\u89C8\u9690\u85CF\uFF0C\u4E0D\u5F71\u54CD\u4F1A\u8BDD\u548C\u6587\u4EF6\u3002",
      notePlaceholder: "\u8BB0\u5F55\u8FDB\u5C55\u3001\u5F85\u529E\u6216\u4EA4\u63A5\u4FE1\u606F",
      detailsLocal: "\u4EC5\u4FDD\u5B58\u5728\u5F53\u524D\u6D4F\u89C8\u5668",
      saveDetails: "\u4FDD\u5B58\u8BE6\u60C5",
      openLink: "\u6253\u5F00\u9700\u6C42",
      invalidLink: "\u8BF7\u586B\u5199\u4E0D\u542B\u51ED\u636E\u7684 HTTP \u6216 HTTPS \u94FE\u63A5\u3002",
      detailsReadError: "\u5DE5\u4F5C\u533A\u8BE6\u60C5\u65E0\u6CD5\u8BFB\u53D6\uFF1B\u5DF2\u663E\u793A\u6240\u6709\u767B\u8BB0\u9879\uFF0C\u4E0D\u4F1A\u8986\u76D6\u539F\u6570\u636E\u3002",
      detailsSaveError: "\u4FDD\u5B58\u5931\u8D25\u6216\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u6838\u5BF9\u3002",
      gridView: "\u5361\u7247\u89C6\u56FE",
      listView: "\u5217\u8868\u89C6\u56FE",
      layoutError: "\u672A\u80FD\u8BB0\u4F4F\u89C6\u56FE\u9009\u62E9\u3002",
      overview: "\u5DE5\u4F5C\u533A\u603B\u89C8",
      native: "\u539F\u7248\u5DE5\u4F5C\u533A",
      refresh: "\u5237\u65B0\u72B6\u6001",
      recentWorkspaces: "\u6700\u8FD1\u5DE5\u4F5C\u533A",
      ended: "\u5DF2\u7ED3\u675F",
      moreActiveSessions: "\u53E6\u6709 {n} \u4E2A\u8FDB\u884C\u4E2D\u7684\u4F1A\u8BDD",
      moreSessions: "\u5C55\u5F00 {name} \u7684\u53E6\u5916 {n} \u4E2A\u4F1A\u8BDD",
      lessSessions: "\u6536\u8D77 {name} \u7684\u5176\u4ED6\u4F1A\u8BDD",
      recentSaveError: "\u65E0\u6CD5\u8BB0\u4F4F\u6700\u8FD1\u5DE5\u4F5C\u533A\u7684\u6298\u53E0\u72B6\u6001\u3002",
      "recentTime.now": "\u521A\u521A",
      "recentTime.minutes": "{n}\u5206\u949F",
      "recentTime.hours": "{n}\u5C0F\u65F6",
      "recentTime.days": "{n}\u5929",
      "recentTime.months": "{n}\u4E2A\u6708",
      "recentTime.years": "{n}\u5E74",
      gitAction: "\u4ED3\u5E93\u4E0E Git\u2026",
      gitPanelTitle: "\u4ED3\u5E93\u4E0E Git",
      gitClose: "\u5173\u95ED",
      gitRefresh: "\u5237\u65B0\u672C\u5730\u72B6\u6001",
      gitTarget: "\u6D4B\u8BD5\u5206\u652F",
      gitLoading: "\u6B63\u5728\u8BFB\u53D6\u4ED3\u5E93\u72B6\u6001\u2026",
      gitUnavailable: "\u65E0\u6CD5\u8BFB\u53D6\u4ED3\u5E93\u72B6\u6001",
      gitNoRepos: "\u6B64\u5DE5\u4F5C\u533A\u672A\u68C0\u6D4B\u5230 Git \u4ED3\u5E93\u3002",
      gitDirty: "\u6709\u672A\u63D0\u4EA4\u4FEE\u6539",
      gitClean: "\u6CA1\u6709\u672A\u63D0\u4EA4\u4FEE\u6539",
      gitAhead: "\u9886\u5148 {n}",
      gitBehind: "\u843D\u540E {n}",
      gitStagedCount: "\u5DF2\u6682\u5B58 {n}",
      gitUnstagedCount: "\u672A\u6682\u5B58 {n}",
      gitUntrackedCount: "\u672A\u8DDF\u8E2A {n}",
      gitConflictedCount: "\u51B2\u7A81 {n}",
      gitNoSubject: "\uFF08\u65E0\u63D0\u4EA4\u8BF4\u660E\uFF09",
      gitCopyBranch: "\u590D\u5236\u5206\u652F\u540D",
      gitCopyHash: "\u590D\u5236\u63D0\u4EA4\u54C8\u5E0C",
      gitCopied: "\u5DF2\u590D\u5236",
      gitTargetMerged: "\u5DF2\u5408\u5165 {ref}",
      gitTargetUnmerged: "\u672A\u5408\u5165 {ref}",
      gitBaseBehind: "\u843D\u540E {ref} {n}",
      gitSyncing: "\u6B63\u5728\u540C\u6B65\u4E3B\u5206\u652F\u2026",
      syncBaseAction: "\u540C\u6B65 {branch}",
      syncBaseDefaultAction: "\u540C\u6B65\u4E3B\u5206\u652F",
      syncBaseHint: "\u6293\u53D6\u8FDC\u7AEF\u6700\u65B0\u57FA\u51C6\u5206\u652F\u5E76\u5408\u5E76\u5230\u5F53\u524D\u5206\u652F\uFF08\u5148\u9884\u68C0\u51B2\u7A81\uFF0C\u4E0D\u6539\u5199\u5386\u53F2\uFF09\u3002",
      syncPreflight: "\u540C\u6B65\u4E3B\u5206\u652F\u9884\u68C0",
      syncConfirm: "\u786E\u8BA4\u540C\u6B65",
      syncPreviewCommits: "\u5373\u5C06\u5408\u5165\u7684\u63D0\u4EA4\uFF08{n}\uFF09",
      syncUpToDateHint: "\u5F53\u524D\u5206\u652F\u5DF2\u5305\u542B\u8FDC\u7AEF\u57FA\u51C6\u5206\u652F\u7684\u6700\u65B0\u63D0\u4EA4\uFF0C\u65E0\u9700\u540C\u6B65\u3002",
      syncFastForwardHint: "\u5F53\u524D\u5206\u652F\u672A\u5206\u53C9\uFF0C\u5C06\u5FEB\u8FDB\uFF08fast-forward\uFF09\u66F4\u65B0\u5230 {ref}\uFF0C\u4E0D\u4EA7\u751F\u5408\u5E76\u63D0\u4EA4\u3002",
      syncMergeHint: "\u5C06\u5408\u5E76 {ref} \u5230\u5F53\u524D\u5206\u652F\uFF08\u4EA7\u751F\u5408\u5E76\u63D0\u4EA4\uFF0C\u4E0D\u6539\u5199\u5DF2\u6709\u5386\u53F2\uFF09\u3002",
      syncUpToDate: "\u5F53\u524D\u5206\u652F\u5DF2\u5305\u542B\u6700\u65B0\u7684 {remote}/{branch}",
      syncDoneFastForward: "\u5DF2\u5FEB\u8FDB\u540C\u6B65 {remote}/{base} \u5230 {source}\uFF08{commit}\uFF09",
      syncDoneMerge: "\u5DF2\u5C06 {remote}/{base} \u5408\u5E76\u5230 {source}\uFF08{commit}\uFF09",
      gitCommits: "\u6700\u8FD1\u63D0\u4EA4",
      gitViewChanges: "\u6539\u52A8\u6587\u4EF6",
      gitLoadingCommits: "\u6B63\u5728\u8BFB\u53D6\u63D0\u4EA4\u8BB0\u5F55\u2026",
      gitCommitsFailed: "\u65E0\u6CD5\u8BFB\u53D6\u63D0\u4EA4\u8BB0\u5F55\u3002",
      gitRecentCommits: "\u6700\u8FD1 {n} \u6761",
      gitBranchCommits: "\u76F8\u5BF9 {base} \xB7 {n}",
      gitNoBranchCommits: "\u76F8\u5BF9\u57FA\u51C6\u5206\u652F\u6CA1\u6709\u65B0\u7684\u63D0\u4EA4\u3002",
      gitUnpushed: "\u672A\u63A8\u9001",
      gitLoadingFiles: "\u6B63\u5728\u8BFB\u53D6\u6539\u52A8\u6587\u4EF6\u2026",
      gitCommitFilesFailed: "\u65E0\u6CD5\u8BFB\u53D6\u63D0\u4EA4\u6587\u4EF6\u6E05\u5355\u3002",
      gitCommitNoFiles: "\u672C\u6B21\u63D0\u4EA4\u6CA1\u6709\u6587\u4EF6\u6539\u52A8\u3002",
      gitBinaryFile: "\u4E8C\u8FDB\u5236",
      gitLoadingChanges: "\u6B63\u5728\u8BFB\u53D6\u672A\u63D0\u4EA4\u6539\u52A8\u2026",
      gitChangesFailed: "\u65E0\u6CD5\u8BFB\u53D6\u6539\u52A8\u6587\u4EF6\u5217\u8868\u3002",
      gitChangedFiles: "\u672A\u63D0\u4EA4\u6587\u4EF6 \xB7 {n}",
      gitFileStaged: "\u6682\u5B58",
      gitFileUnstaged: "\u5DE5\u4F5C\u533A",
      gitFileUntracked: "\u672A\u8DDF\u8E2A",
      gitFileConflicted: "\u51B2\u7A81",
      gitPreviewPushCommits: "\u5373\u5C06\u63A8\u9001\u7684\u63D0\u4EA4\uFF08{n}\uFF09",
      gitPreviewMergeCommits: "\u5373\u5C06\u5408\u5E76\u7684\u63D0\u4EA4\uFF08{n}\uFF09",
      gitPreviewCommitsCapped: "\u4EC5\u663E\u793A\u6700\u8FD1 {shown} \u6761\uFF0C\u5171 {total} \u6761",
      gitPreviewNoNewCommits: "\u6CA1\u6709\u65B0\u7684\u5F85\u63A8\u9001\u63D0\u4EA4\u3002",
      mergePreviewUpToDate: "\u76EE\u6807\u5206\u652F\u5DF2\u5305\u542B\u5F53\u524D\u63D0\u4EA4\u3002",
      mergePreviewTargetNotLocal: "\u672C\u5730\u5C1A\u672A\u6293\u53D6\u76EE\u6807\u57FA\u7EBF\uFF0C\u4EC5\u663E\u793A\u6700\u65B0\u63D0\u4EA4\u6458\u8981\uFF1B\u53EF\u5148\u300C\u83B7\u53D6\u8FDC\u7AEF\u300D\u67E5\u770B\u5B8C\u6574\u5DEE\u5F02\u63D0\u4EA4\u3002",
      gitDetached: "\u672A\u5728\u5206\u652F\u4E0A",
      gitNoCommits: "\u8FD8\u6CA1\u6709\u63D0\u4EA4",
      gitUpstream: "\u4E0A\u6E38 {branch}",
      gitNoUpstream: "\u672A\u8BBE\u7F6E\u4E0A\u6E38",
      gitFetch: "\u83B7\u53D6\u8FDC\u7AEF",
      gitFetching: "\u6B63\u5728\u83B7\u53D6\u8FDC\u7AEF\u72B6\u6001\u2026",
      gitFetched: "\u5DF2\u83B7\u53D6 {remote} \u7684\u8FDC\u7AEF\u72B6\u6001\u3002",
      gitPush: "\u63A8\u9001",
      gitPushing: "\u6B63\u5728\u63A8\u9001\u2026",
      gitPushed: "\u63A8\u9001\u5B8C\u6210\uFF1A{remote}/{branch}\u3002",
      gitPreflight: "\u64CD\u4F5C\u9884\u68C0",
      gitPreflighting: "\u6B63\u5728\u9884\u68C0\u2026",
      gitPreflightPush: "\u9884\u68C0\u63A8\u9001",
      gitPushConfirm: "\u786E\u8BA4\u63A8\u9001",
      gitPushAhead: "\u5F85\u63A8\u9001 {n} \u4E2A\u63D0\u4EA4\uFF08\u6309\u672C\u5730\u8FDC\u7AEF\u8DDF\u8E2A\u5F15\u7528\uFF09",
      gitPushNoComparison: "\u6CA1\u6709\u53EF\u6BD4\u8F83\u7684\u8FDC\u7AEF\u8DDF\u8E2A\u5F15\u7528\uFF0C\u65E0\u6CD5\u8BA1\u7B97\u5F85\u63A8\u9001\u6570\u91CF\u3002",
      gitSetUpstream: "\u6B64\u6B21\u63A8\u9001\u4F1A\u5C06 {branch} \u8BBE\u4E3A\u4E0A\u6E38\u3002",
      gitChooseRemote: "\u8FDC\u7AEF",
      gitSelectRemote: "\u8BF7\u9009\u62E9\u8FDC\u7AEF",
      gitCancel: "\u53D6\u6D88",
      gitActionFailed: "Git \u64CD\u4F5C\u5931\u8D25\u3002",
      gitResultUnknown: "\u672A\u6536\u5230\u64CD\u4F5C\u7ED3\u679C\u3002\u82E5\u521A\u786E\u8BA4\u4E86\u5199\u5165\uFF0C\u8BF7\u5148\u6838\u5BF9\u8FDC\u7AEF\u518D\u91CD\u8BD5\u3002",
      mrOpenOrCreate: "\u6253\u5F00\u6216\u521B\u5EFA MR",
      mrOpenOrCreateHint: "\u5DF2\u6709 MR \u5219\u6253\u5F00\uFF1B\u6CA1\u6709\u5219\u4F7F\u7528\u5DF2\u63A8\u9001\u7684\u6E90\u5206\u652F\u521B\u5EFA\u3002",
      mrOpen: "\u5728 GitLab \u6253\u5F00",
      mrWorking: "\u6B63\u5728\u6253\u5F00\u6216\u521B\u5EFA MR\u2026",
      mrFound: "\u5DF2\u627E\u5230 !{iid}",
      mrCreated: "\u5DF2\u521B\u5EFA !{iid}",
      mrTarget: "\u76EE\u6807 {branch}",
      mrBase: "MR \u76EE\u6807 {branch}",
      mrDefaultTarget: "GitLab \u9ED8\u8BA4\u5206\u652F",
      mrMetadataError: "\u65E0\u6CD5\u786E\u8BA4 MR \u57FA\u51C6\uFF0C\u8BF7\u68C0\u67E5\u5DE5\u4F5C\u533A\u5143\u6570\u636E\u540E\u5237\u65B0\u3002",
      mrReview: "\u672C\u5730\u548C\u8FDC\u7AEF\u63D0\u4EA4\u4E0D\u4E00\u81F4",
      mrUseRemote: "\u4F7F\u7528\u8FDC\u7AEF\u7248\u672C\u521B\u5EFA MR",
      creationMetadataWarning: "\u300C{name}\u300D\u5DF2\u521B\u5EFA\uFF0C\u4F46\u672A\u80FD\u4FDD\u5B58 MR \u57FA\u51C6\u3002\u8BF7\u52FF\u91CD\u590D\u521B\u5EFA\uFF0C\u8BF7\u5148\u6838\u5BF9\u76EE\u6807\u5206\u652F\u3002",
      mrBranchUsed: "\u5B9E\u9645\u64CD\u4F5C\u5206\u652F\uFF1A{branch}",
      mergeAction: "\u5408\u5E76\u5230 {branch}",
      mergePreflight: "\u5408\u5E76\u5E76\u63A8\u9001\u9884\u68C0",
      mergeConfirm: "\u786E\u8BA4\u5408\u5E76\u5E76\u63A8\u9001",
      mergeRunning: "\u6B63\u5728\u5408\u5E76\u5E76\u63A8\u9001\u2026",
      mergeDirtyHint: "\u6709\u672A\u63D0\u4EA4\u4FEE\u6539\uFF0C\u4E0D\u4F1A\u5E26\u5165\u6B64\u6B21\u5408\u5E76\u3002\u53EA\u5408\u5E76\u4E0A\u9762\u663E\u793A\u7684\u63D0\u4EA4\uFF0C\u518D\u666E\u901A\u63A8\u9001\u5230\u76EE\u6807\u3002",
      mergeCommittedHint: "\u53EA\u4F7F\u7528\u4E0A\u9762\u663E\u793A\u7684\u63D0\u4EA4\uFF0C\u5408\u5E76\u540E\u666E\u901A\u63A8\u9001\u5230\u76EE\u6807\u3002",
      mergeDone: "\u5DF2\u5C06 {source} \u5408\u5E76\u5E76\u63A8\u9001\u5230 {remote}/{target}\uFF08{commit}\uFF09",
      mergeUpToDate: "\u5DF2\u7ECF\u662F\u6700\u65B0\u7684 {remote}/{target}",
      gitHint: "\u9886\u5148\uFF0F\u843D\u540E\u4EE5\u672C\u5730\u8FDC\u7AEF\u8DDF\u8E2A\u5F15\u7528\u4E3A\u51C6\u3002\u300C\u83B7\u53D6\u8FDC\u7AEF\u300D\u4F1A\u66F4\u65B0\u8FD9\u4E9B\u5F15\u7528\uFF0C\u4E0D\u4F1A\u66F4\u65B0\u5DE5\u4F5C\u5206\u652F\u6216\u5DE5\u4F5C\u6587\u4EF6\u3002",
      gitBusy: "\u6B63\u5728\u5904\u7406\u2026",
      gitProgressLog: "\u8FDB\u5EA6\u65E5\u5FD7",
      "gitProgress.repository": "\u6B63\u5728\u5B9A\u4F4D\u4ED3\u5E93\u5E76\u8BFB\u53D6\u672C\u5730\u72B6\u6001\u3002",
      "gitProgress.remote": "\u6B63\u5728\u6838\u5BF9\u8FDC\u7AEF\u548C\u5206\u652F\u914D\u7F6E\u3002",
      "gitProgress.fetch": "\u6B63\u5728\u4ECE {remote} \u83B7\u53D6\u8FDC\u7AEF\u72B6\u6001\u3002",
      "gitProgress.pushPreview": "\u6B63\u5728\u5BF9\u6BD4\u672C\u5730\u63D0\u4EA4\u4E0E {remote}/{branch} \u7684\u8DDF\u8E2A\u5F15\u7528\u3002",
      "gitProgress.push": "\u6B63\u5728\u5C06 {commit} \u63A8\u9001\u5230 {remote}/{branch}\u3002",
      "gitProgress.upstream": "\u6B63\u5728\u7ED1\u5B9A\u4E0A\u6E38 {remote}/{branch}\u3002",
      "gitProgress.mrProject": "\u6B63\u5728\u786E\u8BA4 GitLab \u9879\u76EE\u548C\u76EE\u6807\u5206\u652F\u3002",
      "gitProgress.mrLookup": "\u6B63\u5728\u67E5\u627E {source} \u2192 {target} \u7684\u6253\u5F00 MR\u3002",
      "gitProgress.mrSource": "\u6CA1\u6709\u6253\u5F00\u7684 MR\uFF0C\u6B63\u5728\u68C0\u67E5 {remote}/{branch} \u662F\u5426\u5DF2\u53D1\u5E03\u3002",
      "gitProgress.mrRemoteDiffers": "\u672C\u5730 {localCommit} \u4E0E\u8FDC\u7AEF {remoteCommit} \u4E0D\u540C\uFF1BMR \u4F7F\u7528\u5DF2\u63A8\u9001\u7684\u5185\u5BB9\u3002",
      "gitProgress.mrCreate": "\u6B63\u5728\u521B\u5EFA {source} \u2192 {target} \u7684 MR\u3002",
      "gitProgress.mergeTarget": "\u6B63\u5728\u68C0\u67E5 {remote}/{branch} \u7684\u8FDC\u7AEF\u63D0\u4EA4\u3002",
      "gitProgress.mergeFetch": "\u6B63\u5728\u83B7\u53D6 {remote}/{branch} \u7684\u5408\u5E76\u57FA\u7EBF\u3002",
      "gitProgress.mergeWorktree": "\u6B63\u5728\u51C6\u5907\u4E34\u65F6\u5DE5\u4F5C\u6811\u3002",
      "gitProgress.merge": "\u6B63\u5728\u5C06 {commit} \u5408\u5E76\u5230 {remote}/{branch}\u3002",
      "gitProgress.syncBase": "\u6B63\u5728\u68C0\u67E5 {remote}/{branch} \u7684\u8FDC\u7AEF\u6700\u65B0\u63D0\u4EA4\u3002",
      "gitProgress.syncFetch": "\u6B63\u5728\u6293\u53D6 {remote}/{branch} \u7684\u6700\u65B0\u63D0\u4EA4\u3002",
      "gitProgress.syncSimulate": "\u6B63\u5728\u6A21\u62DF\u5408\u5E76 {remote}/{branch} \u5230 {source}\u3002",
      "gitProgress.syncMerge": "\u6B63\u5728\u5C06 {remote}/{branch} \u5408\u5E76\u5230 {source}\u3002",
      workspaceSearch: "\u641C\u7D22\u5DE5\u4F5C\u533A\u3001\u4F1A\u8BDD\u3001\u8DEF\u5F84\u3001\u4ED3\u5E93\u6216\u5206\u652F",
      filterActivity: "\u7B5B\u9009\u5DE5\u4F5C\u533A\u4E0E\u4F1A\u8BDD",
      sessionResults: "\u5339\u914D\u7684\u4F1A\u8BDD \xB7 {n}",
      dirtyCount: "{n} \u6709\u6539\u52A8",
      dirtyFilter: "Git \u6709\u6539\u52A8 {n}",
      aheadFilter: "\u5F85\u63A8\u9001 {n}",
      gitFailedCount: "{n} \u8BFB\u53D6\u5931\u8D25",
      workspaces: "{n} \u4E2A\u5DE5\u4F5C\u533A",
      sessions: "{n} \u4E2A\u4F1A\u8BDD",
      repos: "{n} \u4E2A\u4ED3\u5E93",
      branches: "{n} \u4E2A\u5206\u652F",
      allWorkspaces: "\u5DE5\u4F5C\u533A",
      pinnedWorkspaces: "\u7F6E\u9876",
      pin: "\u7F6E\u9876\u5DE5\u4F5C\u533A",
      unpin: "\u53D6\u6D88\u7F6E\u9876",
      cardActions: "\u5DE5\u4F5C\u533A\u64CD\u4F5C",
      pinReadError: "\u65E0\u6CD5\u8BFB\u53D6\u6B64\u6D4F\u89C8\u5668\u4FDD\u5B58\u7684\u5DE5\u4F5C\u533A\u7F6E\u9876\u8BBE\u7F6E\u3002",
      pinSaveError: "\u672A\u80FD\u4FDD\u5B58\u5DE5\u4F5C\u533A\u7F6E\u9876\u8BBE\u7F6E\u3002",
      waiting: "\u5F85\u5904\u7406",
      running: "\u8FD0\u884C\u4E2D",
      failed: "\u6267\u884C\u5931\u8D25",
      unread: "\u6709\u65B0\u7ED3\u679C",
      "count.waiting": "{n} \u5F85\u5904\u7406",
      "count.running": "{n} \u8FD0\u884C\u4E2D",
      "count.failed": "{n} \u6267\u884C\u5931\u8D25",
      "count.unread": "{n} \u6709\u65B0\u7ED3\u679C",
      noSessions: "\u6682\u65E0\u4F1A\u8BDD",
      latest: "\u6700\u8FD1\u4F1A\u8BDD",
      opening: "\u6B63\u5728\u6253\u5F00\u2026",
      openFailed: "\u65E0\u6CD5\u6253\u5F00\u4F1A\u8BDD\uFF0C\u8BF7\u91CD\u8BD5\u6216\u901A\u8FC7\u539F\u7248\u5DE5\u4F5C\u533A\u6253\u5F00\u3002",
      openInEditor: "\u7528 {editor} \u6253\u5F00",
      openInEditorFailed: "\u672A\u80FD\u5728 {editor} \u4E2D\u6253\u5F00\u5DE5\u4F5C\u533A\u3002\u8BF7\u68C0\u67E5\u7F16\u8F91\u5668\u548C\u5DE5\u4F5C\u533A\u76EE\u5F55\u540E\u91CD\u8BD5\u3002",
      defaultEditor: "\u7F16\u8F91\u5668",
      defaultEditorLabel: "\u9ED8\u8BA4\u7F16\u8F91\u5668",
      editorSelectError: "\u672A\u80FD\u4FDD\u5B58\u9ED8\u8BA4\u7F16\u8F91\u5668\u8BBE\u7F6E\u3002",
      globalFollow: "\u5168\u5C40\u8054\u52A8",
      extendedOnly: "\u4EC5\u591A\u5C4F",
      globalFollowHint: "\u591A\u5C4F\u65F6\u81EA\u52A8\u5207\u6362\u7F16\u8F91\u5668\u3002\u5DE5\u4F5C\u533A\u7684\u5355\u72EC\u8BBE\u7F6E\u4F18\u5148\uFF0C\u5355\u5C4F\u65F6\u59CB\u7EC8\u6682\u505C\u3002",
      globalFollowFailed: "\u65E0\u6CD5\u4FDD\u5B58\u5168\u5C40\u8054\u52A8\u8BBE\u7F6E\uFF0C\u5DF2\u4FDD\u7559\u539F\u503C\u3002",
      followUnavailable: "\u8054\u52A8\u8BBE\u7F6E\u65E0\u6CD5\u8BFB\u53D6",
      followMenu: "\u81EA\u52A8\u8054\u52A8 \xB7 {mode}",
      followSaved: "\u6B64\u5DE5\u4F5C\u533A\u81EA\u52A8\u8054\u52A8\uFF1A{mode}\u3002\u5355\u5C4F\u65F6\u6682\u505C\u3002",
      inheritFollowOn: "\u8DDF\u968F\u5168\u5C40\uFF08\u5F00\uFF09",
      inheritFollowOff: "\u8DDF\u968F\u5168\u5C40\uFF08\u5173\uFF09",
      enableEditorFollow: "\u5355\u72EC\u5F00\u542F",
      disableEditorFollow: "\u5355\u72EC\u5173\u95ED",
      editorPreferenceFailed: "\u672A\u80FD\u4FDD\u5B58\u6B64\u5DE5\u4F5C\u533A\u7684 {editor} \u8054\u52A8\u8BBE\u7F6E\u3002",
      editorFollowFailed: "\u672A\u80FD\u81EA\u52A8\u8054\u52A8\u7F16\u8F91\u5668\uFF0C\u53EF\u70B9\u51FB\u5361\u7247\u4E0A\u7684\u7F16\u8F91\u5668\u6309\u94AE\u624B\u52A8\u6253\u5F00\u3002",
      memoryUnavailable: "\u6B64\u6D4F\u89C8\u5668\u65E0\u6CD5\u4FDD\u5B58\u4E0A\u6B21\u6253\u5F00\u7684\u4F1A\u8BDD\uFF0C\u5C06\u6309\u9ED8\u8BA4\u6392\u5E8F\u6253\u5F00\u3002",
      loading: "\u6B63\u5728\u8F7D\u5165\u5DE5\u4F5C\u533A\u548C\u4F1A\u8BDD\u2026",
      syncing: "\u6B63\u5728\u540C\u6B65\u4F1A\u8BDD\u2026",
      noWorkspaces: "\u6682\u65E0\u5DE5\u4F5C\u533A\u3002\u53EF\u65B0\u5EFA\u9700\u6C42\u5DE5\u4F5C\u533A\uFF0C\u6216\u5728\u539F\u7248\u5DE5\u4F5C\u533A\u6DFB\u52A0\u5DF2\u6709\u76EE\u5F55\u3002",
      noMatches: "\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u5DE5\u4F5C\u533A\u6216\u4F1A\u8BDD\u3002",
      workspaceError: "DSH \u5DE5\u4F5C\u533A\u8FDE\u63A5\u5F02\u5E38\uFF0C\u5217\u8868\u53EF\u80FD\u4E0D\u662F\u6700\u65B0\u7684\u3002",
      createWorkspace: "\u65B0\u5EFA\u9700\u6C42\u5DE5\u4F5C\u533A",
      workspaceName: "\u9700\u6C42\u540D\u79F0",
      workspaceNameExample: "\u4F8B\u5982\uFF1A\u4F18\u5316\u641C\u7D22\u4F53\u9A8C",
      sharedBranch: "\u7EDF\u4E00\u65B0\u5206\u652F\u540D",
      sharedBranchExample: "\u4F8B\u5982\uFF1Afeature/search",
      localRepositories: "\u5DF2\u9009\u4ED3\u5E93",
      selectRepositories: "\u9009\u62E9\u4ED3\u5E93",
      chooseRepositories: "\u4ECE\u5E38\u7528\u4ED3\u5E93\u6DFB\u52A0\uFF0C\u6216\u9009\u62E9\u672C\u5730 Git \u76EE\u5F55\u3002",
      baseBranch: "\u57FA\u51C6\u5206\u652F",
      overrideBranch: "\u72EC\u7ACB\u5206\u652F\u540D\uFF08\u9009\u586B\uFF09",
      useSharedBranch: "\u4F7F\u7528\u7EDF\u4E00\u5206\u652F\u540D",
      needName: "\u8BF7\u586B\u5199\u9700\u6C42\u540D\u79F0",
      needRepo: "\u8BF7\u81F3\u5C11\u9009\u62E9\u4E00\u4E2A\u4ED3\u5E93",
      needBranch: "\u8BF7\u586B\u5199\u65B0\u5206\u652F\u540D",
      creationReady: "\u5C06\u521B\u5EFA {n} \u4E2A\u5DE5\u4F5C\u6811",
      removeRepository: "\u79FB\u9664 {name}",
      duplicateRepository: "\u8FD9\u4E2A\u4ED3\u5E93\u5DF2\u6DFB\u52A0\u3002",
      creationScope: "\u5728 ~/DSH/workspaces \u4E3A\u6BCF\u4E2A\u4ED3\u5E93\u521B\u5EFA\u72EC\u7ACB\u5DE5\u4F5C\u6811\u548C\u672C\u5730\u5206\u652F\u3002",
      gitPermissions: "\u4E0D\u5207\u6362\u539F\u5206\u652F\uFF0C\u4E0D\u4FEE\u6539\u539F\u4ED3\u5E93\u672C\u5730\u5206\u652F\u6216\u672A\u63D0\u4EA4\u6539\u52A8\uFF0C\u4E0D\u63A8\u9001\u3002\u4F1A\u8BDD\u6743\u9650\u4E0D\u53D8\uFF0C\u53D7\u9650\u65F6\u8BF7\u5728\u672C\u673A\u7EC8\u7AEF\u63D0\u4EA4\u3002",
      syncRemoteBaseLabel: "\u521B\u5EFA\u524D\u4ECE\u8FDC\u7AEF\u83B7\u53D6\u6700\u65B0\u57FA\u51C6\u5206\u652F",
      syncRemoteBaseHint: "\u4EE5\u8FDC\u7AEF\u6700\u65B0\u57FA\u51C6\u63D0\u4EA4\u4F5C\u4E3A\u65B0\u5206\u652F\u8D77\u70B9\uFF0C\u4E0D\u4FEE\u6539\u539F\u4ED3\u5E93\u672C\u5730\u5206\u652F\uFF1B\u7EAF\u672C\u5730\u65E0\u8FDC\u7AEF\u4ED3\u5E93\u53EF\u53D6\u6D88\u52FE\u9009\u3002",
      cancelCreation: "\u53D6\u6D88",
      confirmCreation: "\u521B\u5EFA\u5E76\u6253\u5F00\u4F1A\u8BDD",
      inspectingRepository: "\u6B63\u5728\u8BFB\u53D6\u672C\u5730\u5206\u652F\u2026",
      creatingWorkspace: "\u6B63\u5728\u521B\u5EFA\u5DE5\u4F5C\u6811\u5E76\u767B\u8BB0\u5DE5\u4F5C\u533A\u2026",
      creatingWorkspaceSync: "\u6B63\u5728\u83B7\u53D6\u8FDC\u7AEF\u6700\u65B0\u57FA\u51C6\u5E76\u521B\u5EFA\u5DE5\u4F5C\u6811\u2026",
      repositoryInspectFailed: "\u65E0\u6CD5\u8BFB\u53D6\u8BE5\u76EE\u5F55\u7684\u672C\u5730 Git \u5206\u652F\u3002",
      pickerUnavailable: "\u5F53\u524D\u9875\u9762\u6CA1\u6709\u53EF\u7528\u7684\u76EE\u5F55\u9009\u62E9\u5668\u3002",
      pickerFailed: "\u65E0\u6CD5\u6253\u5F00 DSH \u7684\u76EE\u5F55\u9009\u62E9\u5668\u3002",
      creatorNotAllowed: "\u53EA\u6709\u5F53\u524D DSH \u7684\u6240\u6709\u8005\u53EF\u4EE5\u6DFB\u52A0\u4ED3\u5E93\u548C\u521B\u5EFA\u9700\u6C42\u5DE5\u4F5C\u533A\u3002",
      creationFailed: "\u672A\u80FD\u521B\u5EFA\u5DE5\u4F5C\u533A\u3002\u8BF7\u68C0\u67E5\u57FA\u51C6\u3001\u65B0\u5206\u652F\u548C\u672C\u5730\u76EE\u5F55\u6743\u9650\u3002",
      creationUnknown: "\u672A\u6536\u5230\u521B\u5EFA\u7ED3\u679C\u3002\u8BF7\u5148\u8FD4\u56DE\u603B\u89C8\u786E\u8BA4\u5DE5\u4F5C\u533A\u662F\u5426\u5DF2\u521B\u5EFA\uFF0C\u518D\u51B3\u5B9A\u662F\u5426\u91CD\u8BD5\u3002",
      creationResidual: "\u4EE5\u4E0B\u672C\u6B21\u521B\u5EFA\u7684\u8D44\u6E90\u672A\u80FD\u81EA\u52A8\u6E05\u7406\uFF0C\u8BF7\u5148\u68C0\u67E5\u518D\u91CD\u8BD5\uFF1A",
      "residual.directory": "\u76EE\u5F55",
      "residual.worktree": "\u5DE5\u4F5C\u6811",
      "residual.branch": "\u5206\u652F",
      creationRegistered: "\u300C{name}\u300D\u5DF2\u521B\u5EFA\uFF0C\u6B63\u5728\u540C\u6B65\u5E76\u6253\u5F00\u539F\u7248\u4F1A\u8BDD\u2026",
      creationStored: "\u300C{name}\u300D\u5DF2\u521B\u5EFA\uFF0C\u53EF\u4EE5\u4ECE\u5DE5\u4F5C\u533A\u5361\u7247\u6253\u5F00\u3002",
      verifyCreation: "\u8FD4\u56DE\u603B\u89C8\u6838\u5BF9",
      creationOpenFailed: "\u300C{name}\u300D\u5DF2\u521B\u5EFA\uFF0C\u4F46\u672A\u80FD\u6253\u5F00\u4F1A\u8BDD\u3002\u53EF\u4EE5\u4ECE\u5DE5\u4F5C\u533A\u5361\u7247\u6253\u5F00\u3002",
      repositoryCatalog: "\u4ED3\u5E93\u5217\u8868",
      catalogHint: "\u9009\u62E9\u4E00\u4E2A\u76EE\u5F55\uFF0C\u626B\u63CF\u5176\u4E2D\u7684 Git \u4ED3\u5E93\uFF0C\u52FE\u9009\u540E\u6DFB\u52A0\u5230\u5217\u8868\u3002",
      catalogSearch: "\u6309\u540D\u79F0\u6216\u8DEF\u5F84\u641C\u7D22\u4ED3\u5E93",
      catalogEmpty: "\u8FD8\u6CA1\u6709\u4FDD\u5B58\u5E38\u7528\u4ED3\u5E93\u3002",
      catalogNoMatches: "\u6CA1\u6709\u5339\u914D\u7684\u4ED3\u5E93\u3002",
      catalogLoading: "\u6B63\u5728\u52A0\u8F7D\u4ED3\u5E93\u5217\u8868\u2026",
      catalogSaving: "\u6B63\u5728\u66F4\u65B0\u4ED3\u5E93\u5217\u8868\u2026",
      catalogReturn: "\u8FD4\u56DE\u603B\u89C8",
      catalogAdd: "\u9009\u62E9\u76EE\u5F55\u626B\u63CF",
      catalogRemove: "\u4ECE\u5217\u8868\u79FB\u9664",
      catalogRemoveNamed: "\u4ECE\u5217\u8868\u79FB\u9664 {name}\uFF08\u4E0D\u5220\u9664\u6587\u4EF6\uFF09",
      scanWorking: "\u6B63\u5728\u9012\u5F52\u626B\u63CF Git \u4ED3\u5E93\u2026",
      scanTitle: "\u9009\u62E9\u8981\u6DFB\u52A0\u7684\u4ED3\u5E93",
      scanNoRepositories: "\u6CA1\u6709\u627E\u5230\u53EF\u6DFB\u52A0\u7684 Git \u4ED3\u5E93\u3002",
      scanFailed: "\u672A\u80FD\u5B8C\u6210\u76EE\u5F55\u626B\u63CF\u3002",
      scanBack: "\u8FD4\u56DE\u4ED3\u5E93\u5217\u8868",
      scanCancel: "\u53D6\u6D88\u626B\u63CF",
      scanAdded: "\u6240\u9009\u4ED3\u5E93\u5DF2\u6DFB\u52A0\u5230\u5217\u8868\u3002",
      scanSelectAll: "\u5168\u9009\u5F53\u524D\u7ED3\u679C",
      scanDeselectAll: "\u53D6\u6D88\u9009\u62E9\u5F53\u524D\u7ED3\u679C",
      scanSaved: "\u5DF2\u5728\u5217\u8868",
      scanSummary: "\u627E\u5230 {total} \u4E2A\u4ED3\u5E93\uFF0C\u5DF2\u52FE\u9009 {selected} \u4E2A",
      scanAddSelected: "\u6DFB\u52A0\u6240\u9009\u4ED3\u5E93\uFF08{n}\uFF09",
      scanSkippedDirectories: "{n} \u4E2A\u5B50\u76EE\u5F55\u672A\u80FD\u8BFB\u53D6\uFF0C\u7ED3\u679C\u53EF\u80FD\u4E0D\u5B8C\u6574\u3002",
      scanSkippedRepositories: "{n} \u4E2A Git \u5019\u9009\u65E0\u6CD5\u9A8C\u8BC1\u6216\u6CA1\u6709\u672C\u5730\u5206\u652F\uFF0C\u672A\u5217\u5165\u7ED3\u679C\u3002",
      catalogStorageHint: "\u4ECE\u5217\u8868\u79FB\u9664\u4E0D\u4F1A\u5220\u9664\u4ED3\u5E93\u6216\u5F71\u54CD\u5DF2\u6709\u5DE5\u4F5C\u533A\u3002",
      catalogSelect: "\u9009\u62E9",
      catalogSelectNamed: "\u9009\u62E9\u4ED3\u5E93 {name}",
      catalogSelected: "\u5DF2\u9009",
      savedRepositories: "\u5E38\u7528\u4ED3\u5E93",
      chooseOtherRepository: "\u9009\u62E9\u5176\u4ED6\u76EE\u5F55",
      catalogReadFailed: "\u672A\u80FD\u52A0\u8F7D\u4ED3\u5E93\u5217\u8868\uFF0C\u4ECD\u53EF\u76F4\u63A5\u9009\u62E9\u672C\u5730\u76EE\u5F55\u3002",
      catalogChangeFailed: "\u672A\u80FD\u786E\u8BA4\u5217\u8868\u66F4\u65B0\uFF0C\u8BF7\u8FD4\u56DE\u5217\u8868\u6838\u5BF9\u540E\u518D\u8BD5\u3002",
      copyWorkspace: "\u590D\u5236\u4E3A\u65B0\u5DE5\u4F5C\u533A",
      copyAction: "\u590D\u5236\u5DE5\u4F5C\u533A",
      copyFromWorkspace: "\u4ECE\u5DF2\u6709\u5DE5\u4F5C\u533A\u590D\u5236\u4ED3\u5E93",
      pickCopySource: "\u9009\u62E9\u5DE5\u4F5C\u533A",
      noCopySource: "\u6682\u65E0\u5DF2\u767B\u8BB0\u7684\u5DE5\u4F5C\u533A",
      loadCopySource: "\u5E26\u5165\u4ED3\u5E93",
      copyName: "{name} \u526F\u672C",
      copyLoaded: "\u4ED3\u5E93\u6765\u81EA\u300C{name}\u300D\uFF0C\u8BF7\u6838\u5BF9\u57FA\u51C6\u5206\u652F\u3002",
      copyLoading: "\u6B63\u5728\u8BFB\u53D6\u539F\u5DE5\u4F5C\u533A\u7684\u4ED3\u5E93\u2026",
      copyFailed: "\u65E0\u6CD5\u8BFB\u53D6\u539F\u5DE5\u4F5C\u533A\u7684\u4ED3\u5E93\u3002"
    },
    en: {
      ...deliveryEn,
      ...runtimeEn,
      ...templateEn,
      ...usageEn,
      quickSwitch: "Quick switch",
      switchKeys: "\u2191 \u2193 Select \xB7 Enter Open \xB7 Esc Close",
      cleanupStale: "Session activity changed. Check the worktrees again.",
      checkStale: "Repository data refreshed. Check MR / CI again.",
      gitUnchecked: "Incomplete Git status for {n} workspaces. Switch to all workspaces to review them.",
      cleanupCheck: "Check worktree cleanup conditions",
      cleanupError: "Check failed. Verify the workspace directory and base records.",
      cleanupScope: "Local, read-only snapshot. No network or deletion. Local tracking refs and bases do not verify remote state.",
      cleanupReview: "Keep these resources and review the checks",
      cleanupChecked: "Local checks passed. Verify remote state separately.",
      cleanupActive: "{n} main sessions running or awaiting input.",
      cleanupOwnership: "Plugin ownership unverified",
      cleanupExtra: "Additional files or folders at the workspace root.",
      cleanupChanges: "Changes or additional files (including ignored files)",
      cleanupUnknownFiles: "Unknown file state",
      cleanupUnknownUpstream: "Push status unknown",
      cleanupUnknownBase: "Cannot verify the base includes this commit",
      cleanupMerged: "{branch} includes this commit",
      cleanupNotMerged: "{branch} does not include this commit",
      workspaceDetails: "Workspace details",
      workspaceStage: "Task status",
      workspaceLink: "Task link",
      workspaceNote: "Notes",
      "stage.all": "All unarchived",
      "stage.development": "Developing",
      "stage.testing": "In QA",
      "stage.release": "Awaiting release",
      "stage.done": "Done",
      "stage.archived": "Archived",
      archiveWorkspace: "Archive workspace",
      archiveHint: "Hides it from the default view. Sessions and files are unaffected.",
      notePlaceholder: "Add progress, next steps or handover notes",
      detailsLocal: "Saved in this browser only",
      saveDetails: "Save details",
      openLink: "Open task link",
      invalidLink: "Use an HTTP or HTTPS link without embedded credentials.",
      detailsReadError: "Workspace details unavailable. All registered workspaces are shown; stored data will not be overwritten.",
      detailsSaveError: "Save failed or details changed. Refresh and check the current data.",
      gridView: "Card view",
      listView: "List view",
      layoutError: "Could not save the layout preference.",
      overview: "Workspace overview",
      native: "Native workspace list",
      refresh: "Refresh status",
      recentWorkspaces: "Recent workspaces",
      ended: "Finished",
      moreActiveSessions: "{n} more active sessions",
      moreSessions: "Show {n} more sessions in {name}",
      lessSessions: "Show fewer sessions in {name}",
      recentSaveError: "Could not save the recent workspaces expansion state.",
      "recentTime.now": "now",
      "recentTime.minutes": "{n}min",
      "recentTime.hours": "{n}h",
      "recentTime.days": "{n}d",
      "recentTime.months": "{n}mo",
      "recentTime.years": "{n}y",
      gitAction: "Repositories and Git\u2026",
      gitPanelTitle: "Repositories and Git",
      gitClose: "Close",
      gitRefresh: "Refresh local status",
      gitTarget: "Test branch",
      gitLoading: "Reading repository status\u2026",
      gitUnavailable: "Could not read repository status",
      gitNoRepos: "No Git repositories found in this workspace.",
      gitDirty: "Uncommitted changes",
      gitClean: "No uncommitted changes",
      gitAhead: "{n} ahead",
      gitBehind: "{n} behind",
      gitStagedCount: "{n} staged",
      gitUnstagedCount: "{n} unstaged",
      gitUntrackedCount: "{n} untracked",
      gitConflictedCount: "{n} conflicted",
      gitNoSubject: "(no commit message)",
      gitCopyBranch: "Copy branch name",
      gitCopyHash: "Copy commit hash",
      gitCopied: "Copied",
      gitTargetMerged: "In {ref}",
      gitTargetUnmerged: "Not in {ref}",
      gitBaseBehind: "{n} behind {ref}",
      gitSyncing: "Syncing base branch\u2026",
      syncBaseAction: "Sync {branch}",
      syncBaseDefaultAction: "Sync base",
      syncBaseHint: "Fetch the latest remote base branch and merge into the current branch after conflict simulation.",
      syncPreflight: "Preview base sync",
      syncConfirm: "Confirm sync",
      syncPreviewCommits: "Commits to merge in ({n})",
      syncUpToDateHint: "Current branch already includes the latest base branch commit.",
      syncFastForwardHint: "No divergence. Current branch will fast-forward to {ref} without a merge commit.",
      syncMergeHint: "Will merge {ref} into the current branch with a merge commit without rewriting history.",
      syncUpToDate: "Already up to date with {remote}/{branch}",
      syncDoneFastForward: "Fast-forwarded {source} to {remote}/{base} ({commit})",
      syncDoneMerge: "Merged {remote}/{base} into {source} ({commit})",
      gitCommits: "Commits",
      gitViewChanges: "Changed files",
      gitLoadingCommits: "Loading commits\u2026",
      gitCommitsFailed: "Could not load commits.",
      gitRecentCommits: "Recent ({n})",
      gitBranchCommits: "Ahead of {base} ({n})",
      gitNoBranchCommits: "No commits ahead of the base branch.",
      gitUnpushed: "Unpushed",
      gitLoadingFiles: "Loading files\u2026",
      gitCommitFilesFailed: "Could not load commit files.",
      gitCommitNoFiles: "No file changes in this commit.",
      gitBinaryFile: "binary",
      gitLoadingChanges: "Loading uncommitted changes\u2026",
      gitChangesFailed: "Could not load uncommitted changes.",
      gitChangedFiles: "Uncommitted files ({n})",
      gitFileStaged: "Staged",
      gitFileUnstaged: "Unstaged",
      gitFileUntracked: "Untracked",
      gitFileConflicted: "Conflict",
      gitPreviewPushCommits: "Commits to push ({n})",
      gitPreviewMergeCommits: "Commits to merge ({n})",
      gitPreviewCommitsCapped: "Showing latest {shown} of {total}",
      gitPreviewNoNewCommits: "No new commits to push.",
      mergePreviewUpToDate: "Target branch already includes this commit.",
      mergePreviewTargetNotLocal: "Target base is not fetched locally yet; showing HEAD only. Fetch first to see all commits to merge.",
      gitDetached: "Not on a branch",
      gitNoCommits: "No commits yet",
      gitUpstream: "Upstream {branch}",
      gitNoUpstream: "No upstream",
      gitFetch: "Fetch",
      gitFetching: "Fetching remote status\u2026",
      gitFetched: "Fetched remote status from {remote}.",
      gitPush: "Push",
      gitPushing: "Pushing\u2026",
      gitPushed: "Push completed: {remote}/{branch}.",
      gitPreflight: "Preflight",
      gitPreflighting: "Checking\u2026",
      gitPreflightPush: "Preview push",
      gitPushConfirm: "Confirm push",
      gitPushAhead: "Commits to push: {n} (based on the local remote-tracking ref)",
      gitPushNoComparison: "No remote-tracking ref to compare against; the number of commits to push is unknown.",
      gitSetUpstream: "This push will set {branch} as the upstream.",
      gitChooseRemote: "Remote",
      gitSelectRemote: "Select a remote",
      gitCancel: "Cancel",
      gitActionFailed: "The Git operation failed.",
      gitResultUnknown: "No result was received. If you confirmed a write, check the remote before retrying.",
      mrOpenOrCreate: "Open or create MR",
      mrOpenOrCreateHint: "Open an existing MR, or create one from the published source branch.",
      mrOpen: "Open in GitLab",
      mrWorking: "Opening or creating an MR\u2026",
      mrFound: "Found !{iid}",
      mrCreated: "Created !{iid}",
      mrTarget: "Target {branch}",
      mrBase: "MR target {branch}",
      mrDefaultTarget: "GitLab default branch",
      mrMetadataError: "MR base unavailable. Check the workspace metadata and refresh.",
      mrReview: "Local and remote commits differ",
      mrUseRemote: "Create MR from remote",
      creationMetadataWarning: "\u201C{name}\u201D was created but its MR bases could not be saved. Do not create it again. Check the target branches first.",
      mrBranchUsed: "Branch used: {branch}",
      mergeAction: "Merge into {branch}",
      mergePreflight: "Preview merge and push",
      mergeConfirm: "Confirm merge and push",
      mergeRunning: "Merging and pushing\u2026",
      mergeDirtyHint: "Uncommitted changes will stay local. Only the commit shown above will be merged and pushed to the target.",
      mergeCommittedHint: "Only the commit shown above will be merged and pushed to the target.",
      mergeDone: "Merged {source} and pushed to {remote}/{target} ({commit})",
      mergeUpToDate: "Already up to date with {remote}/{target}",
      gitHint: "Ahead and behind counts use local remote-tracking refs. Fetch updates those refs, not the working branch or its files.",
      gitBusy: "Working\u2026",
      gitProgressLog: "Progress log",
      "gitProgress.repository": "Locating the repository and reading local state.",
      "gitProgress.remote": "Checking remote and branch configuration.",
      "gitProgress.fetch": "Fetching remote status from {remote}.",
      "gitProgress.pushPreview": "Comparing local commits with the tracking ref for {remote}/{branch}.",
      "gitProgress.push": "Pushing {commit} to {remote}/{branch}.",
      "gitProgress.upstream": "Setting {remote}/{branch} as the upstream.",
      "gitProgress.mrProject": "Resolving the GitLab project and target branch.",
      "gitProgress.mrLookup": "Looking for an open MR from {source} to {target}.",
      "gitProgress.mrSource": "No open MR found. Checking that {remote}/{branch} has been published.",
      "gitProgress.mrRemoteDiffers": "Local commit {localCommit} differs from {remoteCommit} on the remote. The MR uses the published content.",
      "gitProgress.mrCreate": "Creating an MR from {source} to {target}.",
      "gitProgress.mergeTarget": "Checking the remote commit on {remote}/{branch}.",
      "gitProgress.mergeFetch": "Fetching the merge base from {remote}/{branch}.",
      "gitProgress.mergeWorktree": "Preparing a temporary worktree.",
      "gitProgress.merge": "Merging {commit} into {remote}/{branch}.",
      "gitProgress.syncBase": "Checking the latest commit on {remote}/{branch}.",
      "gitProgress.syncFetch": "Fetching the latest commit from {remote}/{branch}.",
      "gitProgress.syncSimulate": "Simulating merge of {remote}/{branch} into {source}.",
      "gitProgress.syncMerge": "Merging {remote}/{branch} into {source}.",
      workspaceSearch: "Search workspaces, sessions, paths, repos or branches",
      filterActivity: "Filter workspaces and sessions",
      sessionResults: "Matching sessions \xB7 {n}",
      dirtyCount: "{n} modified",
      dirtyFilter: "Git changes {n}",
      aheadFilter: "To push {n}",
      gitFailedCount: "{n} unavailable",
      workspaces: "{n} workspaces",
      sessions: "{n} sessions",
      repos: "{n} repositories",
      branches: "{n} branches",
      allWorkspaces: "Workspaces",
      pinnedWorkspaces: "Pinned",
      pin: "Pin workspace",
      unpin: "Unpin workspace",
      cardActions: "Workspace actions",
      pinReadError: "Could not read this browser\u2019s workspace pins.",
      pinSaveError: "Could not save workspace pins.",
      waiting: "Needs input",
      running: "Running",
      failed: "Failed",
      unread: "New result",
      "count.waiting": "{n} need input",
      "count.running": "{n} running",
      "count.failed": "{n} failed",
      "count.unread": "{n} new results",
      noSessions: "No sessions yet",
      latest: "Latest session",
      opening: "Opening\u2026",
      openFailed: "Could not open the session. Try again or use the native workspace list.",
      openInEditor: "Open in {editor}",
      openInEditorFailed: "Could not open the workspace in {editor}. Check the editor and workspace folder, then try again.",
      defaultEditor: "Editor",
      defaultEditorLabel: "Default editor",
      editorSelectError: "Could not save the default editor.",
      globalFollow: "Global auto-switch",
      extendedOnly: "Multi-display only",
      globalFollowHint: "Switch editors on multiple displays. Workspace settings take priority. Always paused on one display.",
      globalFollowFailed: "Could not save the global setting. Previous value retained.",
      followUnavailable: "Settings unavailable",
      followMenu: "Auto-switch \xB7 {mode}",
      followSaved: "Workspace auto-switch: {mode}. Paused on a single display.",
      inheritFollowOn: "Use global (on)",
      inheritFollowOff: "Use global (off)",
      enableEditorFollow: "On for this workspace",
      disableEditorFollow: "Off for this workspace",
      editorPreferenceFailed: "Could not save {editor} auto-switching for this workspace.",
      editorFollowFailed: "Could not switch the editor automatically. Use the workspace card menu to open it manually.",
      memoryUnavailable: "This browser cannot save the last opened session. The default order will be used.",
      loading: "Loading workspaces and sessions\u2026",
      syncing: "Syncing sessions\u2026",
      noWorkspaces: "No workspaces yet. Create a task workspace or add an existing directory in the native list.",
      noMatches: "No matching workspaces or sessions.",
      workspaceError: "The DSH workspace connection is unavailable. This list may be out of date.",
      createWorkspace: "New task workspace",
      workspaceName: "Workspace name",
      workspaceNameExample: "e.g. Improve search",
      sharedBranch: "Shared new branch",
      sharedBranchExample: "e.g. feature/search",
      localRepositories: "Selected repositories",
      selectRepositories: "Choose repositories",
      chooseRepositories: "Add a saved repository or choose a local Git directory.",
      baseBranch: "Base branch",
      overrideBranch: "Branch override (optional)",
      useSharedBranch: "Use the shared branch",
      needName: "Enter a workspace name",
      needRepo: "Select at least one repository",
      needBranch: "Enter a new branch name",
      creationReady: "Worktrees to create: {n}",
      removeRepository: "Remove {name}",
      duplicateRepository: "This repository is already on the list.",
      creationScope: "Create a worktree and local branch for each repository under ~/DSH/workspaces.",
      gitPermissions: "This won\u2019t switch the source branch, modify local source branches, copy uncommitted changes, or push. Session permissions stay the same. If restricted, commit from your local terminal.",
      syncRemoteBaseLabel: "Fetch latest remote base branch before creating",
      syncRemoteBaseHint: "Start the new branch from the latest remote base commit without touching local source branches. Uncheck for local-only repositories.",
      cancelCreation: "Cancel",
      confirmCreation: "Create and open session",
      inspectingRepository: "Reading local branches\u2026",
      creatingWorkspace: "Creating worktrees and registering the workspace\u2026",
      creatingWorkspaceSync: "Fetching latest remote base and creating worktrees\u2026",
      repositoryInspectFailed: "Could not read local Git branches in that directory.",
      pickerUnavailable: "The directory picker is not available on this page.",
      pickerFailed: "Could not open the DSH directory picker.",
      creatorNotAllowed: "Only this DSH host\u2019s owner can add repositories and create task workspaces.",
      creationFailed: "Could not create the workspace. Check the bases, new branch names, and local directory permissions.",
      creationUnknown: "No creation result was received. Check the workspace list before trying again.",
      creationResidual: "These resources from this attempt could not be removed automatically. Check them before trying again:",
      "residual.directory": "Directory",
      "residual.worktree": "Worktree",
      "residual.branch": "Branch",
      creationRegistered: "\u201C{name}\u201D was created. Syncing and opening its native session\u2026",
      creationStored: "\u201C{name}\u201D was created. Open it from its workspace card.",
      verifyCreation: "Check workspace list",
      creationOpenFailed: "\u201C{name}\u201D was created, but its session did not open. Open it from its workspace card.",
      "creation.invalid_request": "Enter a workspace name and select at least one repository.",
      "creation.invalid_root": "The host cannot use ~/DSH/workspaces as a workspace directory.",
      "creation.invalid_repository": "Select the top-level directory of a local Git checkout.",
      "creation.git_unavailable": "The host could not run Git.",
      "creation.no_local_branches": "This repository has no local branches to use as a base.",
      "creation.invalid_branch": "Enter a valid Git branch name.",
      "creation.base_not_found": "A selected local base branch no longer exists.",
      "creation.remote_missing": "This repository has no usable remote to fetch the latest base branch. Uncheck the remote fetch option to use the local base.",
      "creation.remote_base_fetch_failed": "Could not fetch the latest remote base branch. Check network, remote branch name, and access, or uncheck to use the local base.",
      "creation.branch_conflict": "A new branch name already exists or conflicts with an existing reference.",
      "creation.duplicate_repository": "Two selected checkouts belong to the same Git repository.",
      "creation.directory_conflict": "A target directory is already occupied. No existing directory was overwritten.",
      "creation.repository_changed": "A repository changed after selection. Select it again and retry.",
      "creation.publish_failed": "The worktrees could not be registered as a DSH workspace.",
      repositoryCatalog: "Repository list",
      catalogHint: "Pick a directory, scan it for Git repositories, then choose which ones to add.",
      catalogSearch: "Search repositories by name or path",
      catalogEmpty: "No saved repositories yet.",
      catalogNoMatches: "No matching repositories.",
      catalogLoading: "Loading repositories\u2026",
      catalogSaving: "Updating the repository list\u2026",
      catalogReturn: "Back to overview",
      catalogAdd: "Scan a directory",
      catalogRemove: "Remove from list",
      catalogRemoveNamed: "Remove {name} from the list (keep files)",
      scanWorking: "Scanning for Git repositories\u2026",
      scanTitle: "Choose repositories to add",
      scanNoRepositories: "No eligible Git repositories found.",
      scanFailed: "Could not scan the selected directory.",
      scanBack: "Back to repository list",
      scanCancel: "Cancel scan",
      scanAdded: "The selected repositories were added to the list.",
      scanSelectAll: "Select all results",
      scanDeselectAll: "Deselect all results",
      scanSaved: "Already saved",
      scanSummary: "{total} repositories found \xB7 {selected} selected",
      scanAddSelected: "Add selected repositories ({n})",
      scanSkippedDirectories: "{n} subdirectories could not be read. Results may be incomplete.",
      scanSkippedRepositories: "{n} Git candidates could not be validated or have no local branches and are not shown.",
      catalogStorageHint: "Removing an entry does not delete the repository or affect existing workspaces.",
      catalogSelect: "Select",
      catalogSelectNamed: "Select repository {name}",
      catalogSelected: "Selected",
      savedRepositories: "Saved repositories",
      chooseOtherRepository: "Choose another directory",
      catalogReadFailed: "Could not load saved repositories. You can still pick a local directory.",
      catalogChangeFailed: "The list update could not be confirmed. Check the list before trying again.",
      copyWorkspace: "Copy as new workspace",
      copyAction: "Copy workspace",
      copyFromWorkspace: "Copy repositories from a workspace",
      pickCopySource: "Choose workspace",
      noCopySource: "No registered workspaces yet",
      loadCopySource: "Load repositories",
      copyName: "{name} copy",
      copyLoaded: "Repositories from \u201C{name}\u201D. Check the base branches.",
      copyLoading: "Reading the source workspace\u2019s repositories\u2026",
      copyFailed: "Could not read the source workspace\u2019s repositories.",
      "creation.catalog_read": "Could not read saved repositories.",
      "creation.catalog_write": "Could not save the repository list.",
      "creation.catalog_input": "Select a valid saved repository or local checkout.",
      "creation.catalog_scan_read": "Select a directory that the DSH host can read.",
      "creation.catalog_scan_changed": "A selected repository is no longer available. None were added. Scan again.",
      "creation.copy_unavailable": "This workspace is unavailable or has no copyable local Git repositories.",
      "creation.copy_repository_unavailable": "Could not read the source\u2019s repository configuration or locate its Git repositories."
    }
  };

  // src/client/overview.js
  var import_react16 = __toESM(require_react(), 1);

  // src/client/cleanup.js
  var import_react9 = __toESM(require_react(), 1);
  function Cleanup({ card, t }) {
    const [check, setCheck] = (0, import_react9.useState)(null);
    const pending = (0, import_react9.useRef)(null);
    (0, import_react9.useEffect)(() => () => pending.current?.abort(), []);
    const activity = JSON.stringify(card.rows.map((row) => [row.id, row.updatedAt, row.state === "running" || row.state === "waiting"]));
    (0, import_react9.useEffect)(() => {
      pending.current?.abort();
      setCheck((previous) => previous ? { state: "stale" } : null);
    }, [activity]);
    async function inspect() {
      const request = new AbortController();
      pending.current = request;
      setCheck({ state: "loading" });
      try {
        const response = await fetch(creationRoute, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cleanup-check", workspaceId: card.workspace.workspaceId }),
          signal: request.signal
        });
        const result = response.ok && await response.json();
        if (!request.signal.aborted) setCheck(result?.state === "ready" ? result : { state: "error" });
      } catch {
        if (!request.signal.aborted) setCheck({ state: "error" });
      }
    }
    const active = card.counts.running + card.counts.waiting;
    const ready = check?.state === "ready";
    const runtime = check?.runtime;
    const runtimeIssue = Boolean(runtime && (runtime.unavailable || runtime.runningContainers > 0 || runtime.containers > 0 || runtime.volumes > 0));
    const issues = active > 0 || !check?.managed || check.extraFiles || !check.repositories.length || runtimeIssue || check.repositories.some((repo) => !repo.managed || repo.unavailable || !repo.clean || repo.ahead !== 0 || !repo.merged);
    return (0, import_react9.createElement)(
      "section",
      { className: "ddw-cleanup" },
      (0, import_react9.createElement)("button", { type: "button", className: "ddw-control", disabled: check?.state === "loading", onClick: inspect }, t("cleanupCheck")),
      (0, import_react9.createElement)("p", { className: "ddw-meta" }, t("cleanupScope")),
      check?.state === "loading" && (0, import_react9.createElement)("progress", { "aria-label": t("cleanupCheck") }),
      check?.state === "error" && (0, import_react9.createElement)("p", { className: "ddw-error", role: "alert" }, t("cleanupError")),
      check?.state === "stale" && (0, import_react9.createElement)("p", { className: "ddw-warn", role: "status" }, t("cleanupStale")),
      ready && (0, import_react9.createElement)(
        "div",
        { role: "status", "data-ddw-check": issues ? "review" : "checked" },
        (0, import_react9.createElement)("strong", { className: issues ? "ddw-warn" : void 0 }, t(issues ? "cleanupReview" : "cleanupChecked")),
        active > 0 && (0, import_react9.createElement)("p", null, t("cleanupActive", { n: active })),
        !check.managed && (0, import_react9.createElement)("p", null, t("cleanupOwnership")),
        check.extraFiles && (0, import_react9.createElement)("p", null, t("cleanupExtra")),
        runtime?.unavailable && (0, import_react9.createElement)("p", null, t("cleanupRuntimeUnavailable", { project: runtime.projectName })),
        !runtime?.unavailable && runtime?.runningContainers > 0 && (0, import_react9.createElement)(
          "p",
          null,
          t("cleanupRuntimeRunning", { project: runtime.projectName, n: runtime.runningContainers })
        ),
        !runtime?.unavailable && (runtime?.containers > 0 || runtime?.volumes > 0) && (0, import_react9.createElement)(
          "p",
          null,
          t("cleanupRuntimeResidual", { project: runtime.projectName, containers: runtime.containers, volumes: runtime.volumes })
        ),
        check.repositories.map((repo) => (0, import_react9.createElement)(
          "p",
          { key: repo.name },
          (0, import_react9.createElement)("strong", null, repo.name),
          " \xB7 ",
          repo.unavailable ? t("gitUnavailable") : [
            repo.branch ?? t("gitDetached"),
            !repo.managed && t("cleanupOwnership"),
            t(repo.clean === null ? "cleanupUnknownFiles" : repo.clean ? "gitClean" : "cleanupChanges"),
            repo.ahead === null ? t("cleanupUnknownUpstream") : t("gitAhead", { n: repo.ahead }),
            repo.merged === null ? t("cleanupUnknownBase") : t(repo.merged ? "cleanupMerged" : "cleanupNotMerged", { branch: repo.baseBranch })
          ].filter(Boolean).join(" \xB7 ")
        ))
      )
    );
  }

  // src/client/create-workspace.js
  var import_react11 = __toESM(require_react(), 1);

  // src/client/create-workspace.css
  var create_workspace_default = ".ddw-create-dialog {\n  --pad: clamp(16px, 3vw, 24px);\n  --divider: 1px solid var(--dsw-alias-border-l1);\n  box-sizing: border-box;\n  width: min(780px, 94vw);\n  max-height: 90dvh;\n  padding: 0;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 18px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  box-shadow: 0 18px 60px color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);\n  font-size: 13px;\n  line-height: 1.5;\n  overflow-wrap: anywhere;\n}\n.ddw-create-dialog::backdrop { background: color-mix(in srgb, var(--dsw-alias-bg-base) 68%, transparent); backdrop-filter: blur(4px); }\n.ddw-create-dialog[open],.ddw-create-dialog form { display: flex; flex-direction: column; min-height: 0; }\n.ddw-create-dialog header { display: flex; align-items: center; gap: 12px; padding: 18px var(--pad); border-bottom: var(--divider); }\n.ddw-create-dialog header .ddw-folder { flex-basis: 40px; height: 40px; border-radius: 11px; color: inherit; }\n.ddw-create-dialog header h2 { font-size: 17px; }\n.ddw-create-dialog header p { margin-top: 2px; }\n.ddw-create-dialog .ddw-icon-btn { flex-shrink: 0; margin-inline-start: auto; background: transparent; border-color: transparent; }\n.ddw-create-dialog .ddw-control:disabled { cursor: not-allowed; }\n.ddw-create-body { container-type: inline-size; overflow-y: auto; overscroll-behavior: contain; padding: 20px var(--pad); }\n.ddw-create-fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; min-width: 0; border: 0; margin: 0; padding: 0; }\n.ddw-create-fields h3 { font-size: 14px; font-weight: 600; margin: 0; }\n.ddw-create-fields .ddw-field-grid :is(input,select) { height: 36px; min-width: 0; }\n.ddw-create-fields .ddw-field-grid select { appearance: none; padding-inline-end: 28px; cursor: pointer; text-overflow: ellipsis; }\n.ddw-create-fields label:has(> select) { position: relative; }\n.ddw-create-fields label:has(> select)::after { content: ''; position: absolute; inset-inline-end: 13px; bottom: 16px; width: 6px; height: 6px; transform: rotate(45deg); border: solid var(--dsw-alias-label-secondary); border-width: 0 1.5px 1.5px 0; pointer-events: none; }\n.ddw-identity { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, .65fr); }\n.ddw-copy-source { grid-template-columns: minmax(0, 1fr) auto; align-items: end; }\n.ddw-copy-source .ddw-control { height: 36px; }\n.ddw-source-section { padding-block-start: 16px; border-top: var(--divider); }\n.ddw-source-section .ddw-actions { gap: 6px; }\n.ddw-source-section button[aria-expanded=true] { background: var(--dsw-alias-bg-layer-2); }\n.ddw-source-section button[aria-expanded=true] svg:last-child,.ddw-create-fields details[open] > summary svg:last-child { transform: rotate(180deg); }\n.ddw-selected-repos { margin-top: 12px; border: var(--divider); border-radius: 12px; }\n.ddw-sync-remote-base { display: flex; align-items: flex-start; gap: 8px; margin-top: 10px; padding: 9px 12px; border: var(--divider); border-radius: 10px; background: var(--dsw-alias-bg-base); cursor: pointer; }\n.ddw-sync-remote-base input { margin-top: 3px; flex: none; accent-color: var(--dsw-alias-brand-primary); }\n.ddw-sync-remote-base > span { display: grid; gap: 2px; min-width: 0; }\n.ddw-sync-remote-base strong { font-size: 12.5px; font-weight: 550; }\n.ddw-sync-remote-base .ddw-meta { font-size: 11.5px; }\n.ddw-repository { grid-template-columns: minmax(0, 1.3fr) minmax(0, .9fr) minmax(0, 1fr) auto; align-items: center; padding: 13px 12px 13px 14px; }\n.ddw-repository + .ddw-repository { border-top: var(--divider); }\n.ddw-repository .ddw-icon-btn:hover { color: var(--dsw-alias-state-error-primary); }\n.ddw-repository [role=alert] { grid-column: 1 / -1; }\n.ddw-repo-identity { display: flex; gap: 10px; min-width: 0; align-items: center; }\n.ddw-repo-identity > div { min-width: 0; }\n.ddw-repo-identity strong { font-size: 14px; }\n.ddw-repo-identity .ddw-meta { display: block; font-size: 11px; margin-top: 3px; }\n.ddw-create-dialog .ddw-library { margin-top: 12px; gap: 6px; grid-template-columns: minmax(0, 1fr); }\n.ddw-create-dialog .ddw-search { width: 100%; background: var(--dsw-alias-bg-base); }\n.ddw-create-dialog .ddw-library-list { max-height: min(28dvh, 15rem); padding: 0 6px 0 0; overscroll-behavior: contain; }\n.ddw-create-dialog .ddw-library-list li { padding: 8px 6px; }\n.ddw-create-dialog .ddw-library-list li:last-child { border-bottom: 0; }\n.ddw-create-dialog .ddw-library-item { grid-template-columns: minmax(100px, 170px) minmax(0, 1fr); flex: 1; gap: 12px; align-items: center; }\n.ddw-create-dialog .ddw-library-item code { font-family: inherit; }\n.ddw-create-fields summary { display: flex; gap: 8px; align-items: center; cursor: pointer; border-radius: 8px; }\n.ddw-create-fields summary::-webkit-details-marker { display: none; }\n.ddw-create-fields summary:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); }\n.ddw-create-fields summary svg { flex: none; color: var(--dsw-alias-label-secondary); }\n.ddw-copy-choice { margin-top: 10px; }\n.ddw-copy-choice summary { padding-block: 4px; font-size: 12px; color: var(--dsw-alias-label-secondary); width: fit-content; }\n.ddw-copy-choice summary:hover { color: var(--dsw-alias-label-primary); }\n.ddw-create-templates { border: var(--divider); border-radius: 10px; }\n.ddw-create-templates summary { padding: 11px 14px; font-weight: 550; }\n.ddw-create-templates summary:hover { background: var(--dsw-alias-interactive-bg-hover); }\n.ddw-create-templates summary .ddw-meta { font-weight: 400; }\n.ddw-create-templates summary svg:last-child { margin-inline-start: auto; }\n.ddw-template-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 2px 14px 14px; }\n.ddw-create-fields .ddw-create-permissions { display: flex; align-items: flex-start; gap: 7px; margin: 0; }\n.ddw-create-permissions svg { flex: none; margin-top: 2px; }\n.ddw-runtime-preview { display: grid; gap: 10px; padding-block-start: 16px; border-top: var(--divider); }\n.ddw-runtime-preview-body { display: grid; gap: 8px; }\n.ddw-runtime-preview-body p { margin: 0; }\n.ddw-runtime-fields { grid-template-columns: minmax(0, 1.4fr) minmax(0, .6fr); }\n.ddw-runtime-mounts { display: grid; gap: 6px; list-style: none; margin: 0; padding: 10px 12px; border: var(--divider); border-radius: 10px; }\n.ddw-runtime-mounts li { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; }\n.ddw-runtime-mount-name { font-weight: 500; }\n.ddw-runtime-tag { padding: 1px 7px; border-radius: 999px; border: var(--divider); font-size: 11px; color: var(--dsw-alias-label-secondary); }\n.ddw-runtime-tag-wt { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); }\n.ddw-create-dialog footer { border-top: var(--divider); padding: 15px var(--pad); justify-content: flex-end; }\n.ddw-create-dialog footer > :not(button) { margin-inline-end: auto; flex: 1 1 120px; }\n.ddw-create-dialog footer button { padding-inline: 16px; height: 36px; }\n@container (max-width: 610px) {\n  .ddw-identity { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }\n  .ddw-identity > label:first-child { grid-column: 1 / -1; }\n  .ddw-repository { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); position: relative; }\n  .ddw-repo-identity { grid-column: 1 / -1; padding-inline-end: 30px; }\n  .ddw-repository .ddw-icon-btn { position: absolute; inset-inline-end: 6px; top: 6px; }\n  .ddw-create-dialog .ddw-library-item { grid-template-columns: minmax(0, 1fr); gap: 1px; }\n}\n@container (max-width: 420px) {\n  .ddw-identity,.ddw-repository,.ddw-copy-source { grid-template-columns: minmax(0, 1fr); }\n  .ddw-create-templates summary { flex-wrap: wrap; }\n  .ddw-create-templates summary .ddw-meta { order: 1; flex-basis: 100%; }\n  .ddw-create-body .ddw-control { justify-content: center; }\n}\n";

  // src/client/templates.js
  var templatesKey = "dsh-panel.templates";
  function templateFromForm(name, targetBranch, repositories) {
    return {
      name: name.trim(),
      targetBranch: targetBranch.trim() || "test",
      repositories: repositories.map(({ path, base }) => ({ path, base }))
    };
  }
  function validTargetBranch(branch) {
    return typeof branch === "string" && !branch.startsWith("-") && !branch.endsWith(".") && !/[\x00-\x20\x7f~^:?*\[\\]/.test(branch) && !branch.includes("..") && !branch.includes("@{") && branch.split("/").every((part) => part && !part.startsWith(".") && !part.endsWith(".lock"));
  }
  function validate(templates) {
    const names = /* @__PURE__ */ new Set();
    if (!Array.isArray(templates)) throw new Error("Invalid template list");
    for (const template of templates) {
      const { name, targetBranch, repositories } = template;
      if (Object.keys(template).length !== 3 || typeof name !== "string" || !name || name !== name.trim() || name.includes("\0") || names.has(name) || !validTargetBranch(targetBranch) || !Array.isArray(repositories) || !repositories.length) {
        throw new Error("Invalid workspace template");
      }
      names.add(name);
      const paths = /* @__PURE__ */ new Set();
      for (const repository of repositories) {
        const { path, base } = repository;
        if (Object.keys(repository).length !== 2 || typeof path !== "string" || !/^(?:\/|[A-Za-z]:[/\\]|\\\\)/.test(path) || path.includes("\0") || paths.has(path) || !validTargetBranch(base)) throw new Error("Invalid template repository");
        paths.add(path);
      }
    }
  }
  function readTemplates(storage) {
    const raw = storage.getItem(templatesKey);
    const items = raw === null ? [] : JSON.parse(raw);
    validate(items);
    return items;
  }
  function writeTemplates(storage, current, next) {
    validate(next);
    if (JSON.stringify(current) !== JSON.stringify(readTemplates(storage))) throw new Error("Template list changed");
    storage.setItem(templatesKey, JSON.stringify(next));
  }
  async function inspectTemplate(template, current, request, signal) {
    const repositories = new Map(current.map((repo) => [repo.path, repo]));
    for (const { path, base } of template.repositories) {
      let result;
      try {
        result = await request({ action: "inspect", path }, signal);
      } catch {
        result = { state: "error", code: "unknown" };
      }
      signal.throwIfAborted();
      if (result?.state !== "ready") return { ...result, state: "error", action: "inspect", repository: path };
      const repo = result.repository;
      if (repo?.path !== path || !Array.isArray(repo.branches)) {
        return { state: "error", action: "inspect", code: "repository_changed", repository: path };
      }
      const previous = repositories.get(path);
      const selected = previous ? previous.base || previous.missingBase : base;
      const available = repo.branches.includes(selected);
      repositories.set(path, {
        ...repo,
        branch: previous?.branch ?? "",
        base: available ? selected : "",
        missingBase: !available ? selected : !repo.branches.includes(base) ? base : void 0
      });
    }
    return { state: "ready", repositories: [...repositories.values()] };
  }
  function rememberTarget(result, targetBranch) {
    if (result.state !== "ready" || !targetBranch) return result;
    const key = gitTargetKey(result.workspace.workspaceId);
    try {
      window.localStorage.setItem(key, targetBranch);
    } catch {
      return { ...result, targetWarning: true };
    }
    return result;
  }

  // src/client/utils.js
  var import_react10 = __toESM(require_react(), 1);
  function sessionState(summary, statuses) {
    const status = statuses.get(summary.id);
    if (status?.pendingInteraction) return "waiting";
    if (status?.running ?? summary.running) return "running";
    if (status?.completionUnread) return status.completionFailed ? "failed" : "unread";
    return "idle";
  }
  function ordinary(summary) {
    return summary && !summary.blank && summary.origin !== "subagent" && summary.origin !== "side";
  }
  function workspaceSessions(workspace, summaries, archived) {
    return (workspace?.sessionIds ?? []).map((id) => summaries[id]).filter((summary) => ordinary(summary) && !archived.has(summary.id));
  }
  function matchingSessions(cards, state, term = "", workspaceMatches) {
    const matches = [];
    for (const card of cards) {
      for (const row of card.rows) {
        if (state && row.state !== state) continue;
        if (term && !workspaceMatches?.has(card) && !row.title.toLowerCase().includes(term)) continue;
        matches.push({ card, row });
      }
    }
    return matches.sort((a, b) => b.row.updatedAt - a.row.updatedAt);
  }
  function firstSession(rows, rememberedId, pinnedIds) {
    const remembered = rows.find((row) => row.id === rememberedId);
    if (remembered) return remembered;
    const pinned = new Set(pinnedIds);
    return [...rows].sort((a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)) || b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1))[0];
  }
  function buildBoard(workspaces, summaries, statuses, archivedIds) {
    const archived = new Set(archivedIds);
    return workspaces.map((workspace) => {
      const counts = { waiting: 0, running: 0, failed: 0, unread: 0 };
      let latest;
      const rows = [];
      for (const summary of workspaceSessions(workspace, summaries, archived)) {
        const state = sessionState(summary, statuses);
        const row = { id: summary.id, title: summary.displayTitle, updatedAt: summary.updatedAt, state };
        rows.push(row);
        if (state !== "idle") ++counts[state];
        if (!latest || row.updatedAt > latest.updatedAt) latest = row;
      }
      return { key: `dsh:${workspace.workspaceId}`, title: workspace.title, workspace, rows, counts, latest };
    });
  }
  function focusedSessionId({ byId }) {
    let session = Object.values(byId).find((row) => (row.retainedBy.mainView ?? 0) > 0);
    const seen = /* @__PURE__ */ new Set();
    while ((session?.origin === "subagent" || session?.origin === "side") && session.parentId && !seen.has(session.id)) {
      const parent = byId[session.parentId];
      if (!parent) break;
      seen.add(session.id);
      session = parent;
    }
    return session?.id;
  }
  function Search({ value, setValue, label, autoFocus }) {
    return (0, import_react10.createElement)(
      "label",
      { className: "ddw-search" },
      (0, import_react10.createElement)(Icon, { name: "search" }),
      (0, import_react10.createElement)("input", {
        type: "search",
        value,
        "aria-label": label,
        placeholder: label,
        autoFocus,
        onChange: (event) => setValue(event.target.value)
      })
    );
  }
  function Badge({ state, children }) {
    return (0, import_react10.createElement)("span", { className: "ddw-badge", "data-tone": state }, (0, import_react10.createElement)("span", { className: "ddw-dot", "aria-hidden": true }), children);
  }
  function Summary({ counts, t, onSelect, disabled }) {
    return (0, import_react10.createElement)("span", { className: "ddw-badges" }, ...activeStates.filter((state) => counts[state] > 0).map((state) => (0, import_react10.createElement)(
      "button",
      {
        key: state,
        type: "button",
        className: "ddw-inline",
        disabled,
        "data-ddw-state": state,
        onClick: () => onSelect(state)
      },
      (0, import_react10.createElement)(Badge, { state }, t(`count.${state}`, { n: counts[state] }))
    )));
  }

  // src/client/create-workspace.js
  async function creationRequest(body, signal) {
    const response = await fetch(creationRoute, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal
    });
    if (response.status === 401 || response.status === 403) return { state: "error", code: "forbidden" };
    return response.json();
  }
  function createWorkspaceOperation() {
    let snapshot = null;
    const listeners = /* @__PURE__ */ new Set();
    const set = (value) => {
      snapshot = value;
      for (const listener of listeners) listener();
    };
    return {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      clear() {
        if (snapshot?.state !== "creating") set(null);
      },
      async run({ targetBranch, ...body }, owner) {
        if (snapshot?.state === "creating") return;
        const detail = { name: body.name, owner, action: "create" };
        set({ ...detail, state: "creating" });
        try {
          set({ ...rememberTarget(await creationRequest(body), targetBranch), ...detail });
        } catch {
          set({ ...detail, state: "error", code: "unknown" });
        }
      }
    };
  }
  function CreationError({ error, t, language, elementRef }) {
    const key = `creation.${error.code}`;
    const message = error.code === "forbidden" ? t("creatorNotAllowed") : error.code === "duplicate" ? t("duplicateRepository") : error.code === "picker" ? t("pickerFailed") : error.message && language.startsWith("zh") ? error.message : Object.hasOwn(dictionaries.en, key) ? dictionaries.en[key] : error.action === "inspect" ? t("repositoryInspectFailed") : error.action === "copy-inspect" ? t("copyFailed") : error.action === "catalog-list" ? t("catalogReadFailed") : error.action === "catalog-scan" ? t("scanFailed") : error.action?.startsWith("catalog-") ? t("catalogChangeFailed") : t(error.code === "unknown" ? "creationUnknown" : "creationFailed");
    return (0, import_react11.createElement)(
      "div",
      {
        ref: elementRef,
        id: elementRef ? "ddw-creation-error" : void 0,
        className: "ddw-creation-error ddw-error",
        role: "alert",
        tabIndex: -1
      },
      message,
      error.repository && (0, import_react11.createElement)("p", null, (0, import_react11.createElement)("code", null, error.repository)),
      error.residual?.length > 0 && (0, import_react11.createElement)(
        "div",
        null,
        (0, import_react11.createElement)("p", null, t("creationResidual")),
        (0, import_react11.createElement)("ul", null, ...error.residual.map((item, index) => (0, import_react11.createElement)(
          "li",
          { key: index },
          `${t(`residual.${item.kind}`)}: `,
          (0, import_react11.createElement)("code", null, item.path),
          item.branch && ` (${item.branch})`
        )))
      )
    );
  }
  function RepositoryDirectoryPicker({ renderFactorySlot, onPick, onCancel, onError, t }) {
    return renderFactorySlot("directory.browser", { open: true, busy: false, onPicked: onPick, onCancel, onError }, {
      fallback: (0, import_react11.createElement)(
        "div",
        { className: "ddw-creation-error", role: "alert" },
        t("pickerUnavailable"),
        " ",
        (0, import_react11.createElement)("button", { type: "button", className: "ddw-control", onClick: onCancel }, t("cancelCreation"))
      )
    });
  }
  function useRepositoryCatalog() {
    const [state, setState] = (0, import_react11.useState)({ repositories: [], busy: "catalog-list", error: null });
    const pending = (0, import_react11.useRef)(null);
    async function run(action, fields) {
      if (pending.current) return;
      const request = new AbortController();
      pending.current = request;
      setState((current) => ({ ...current, busy: action, error: null }));
      try {
        const result = await creationRequest({ action, ...fields }, request.signal);
        if (request.signal.aborted) return;
        if (result.state === "ready") {
          setState({ repositories: result.repositories, busy: null, error: null });
          return true;
        }
        setState((current) => ({ ...current, busy: null, error: { ...result, action } }));
      } catch {
        if (!request.signal.aborted) setState((current) => ({ ...current, busy: null, error: { code: "unknown", action } }));
      } finally {
        if (pending.current === request) pending.current = null;
      }
    }
    (0, import_react11.useEffect)(() => {
      void run("catalog-list");
      return () => {
        pending.current?.abort();
        pending.current = null;
      };
    }, []);
    return { ...state, run };
  }
  function SavedRepositoryList({ catalog, selectedPaths, onChoose, onRemove, t, language, autoFocus }) {
    const [query, setQuery] = (0, import_react11.useState)("");
    const search = query.trim().toLowerCase();
    const visible = catalog.repositories.filter((repo) => [repo.name, repo.path].some((value) => value.toLowerCase().includes(search)));
    return (0, import_react11.createElement)(
      "div",
      { className: "ddw-library" },
      (0, import_react11.createElement)(Search, { value: query, setValue: setQuery, label: t("catalogSearch"), autoFocus }),
      catalog.busy && (0, import_react11.createElement)(
        "div",
        { role: "status", className: "ddw-loading" },
        (0, import_react11.createElement)("progress", { "aria-label": t(catalog.busy === "catalog-list" ? "catalogLoading" : "catalogSaving") }),
        t(catalog.busy === "catalog-list" ? "catalogLoading" : "catalogSaving")
      ),
      catalog.error && (0, import_react11.createElement)(CreationError, { error: catalog.error, t, language }),
      !catalog.busy && !catalog.error && visible.length === 0 && (0, import_react11.createElement)("p", { className: "ddw-meta" }, t(search ? "catalogNoMatches" : "catalogEmpty")),
      visible.length > 0 && (0, import_react11.createElement)("ul", { className: "ddw-library-list" }, ...visible.map((repo) => {
        const selected = selectedPaths?.includes(repo.path);
        return (0, import_react11.createElement)(
          "li",
          { key: repo.path },
          (0, import_react11.createElement)("span", { className: "ddw-library-item" }, (0, import_react11.createElement)("strong", null, repo.name), (0, import_react11.createElement)("code", { className: "ddw-meta", title: repo.path }, repo.path)),
          onChoose ? (0, import_react11.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-control-sm",
            disabled: selected || Boolean(catalog.busy),
            "aria-label": selected ? void 0 : t("catalogSelectNamed", { name: repo.name }),
            onClick: () => onChoose(repo.path)
          }, (0, import_react11.createElement)(Icon, { name: selected ? "check" : "plus", size: 13 }), t(selected ? "catalogSelected" : "catalogSelect")) : (0, import_react11.createElement)("button", {
            type: "button",
            className: "ddw-control",
            disabled: Boolean(catalog.busy),
            "aria-label": t("catalogRemoveNamed", { name: repo.name }),
            onClick: () => onRemove(repo.path)
          }, t("catalogRemove"))
        );
      }))
    );
  }
  function RepositoryScanResults({ result, catalog, onAdd, onBack, t, language }) {
    const [query, setQuery] = (0, import_react11.useState)("");
    const [selected, setSelected] = (0, import_react11.useState)(/* @__PURE__ */ new Set());
    const saved = new Set(catalog.repositories.map((repo) => repo.path));
    const term = query.trim().toLowerCase();
    const visible = result.repositories.filter((repo) => [repo.name, repo.relativePath].some((text) => text.toLowerCase().includes(term)));
    const selectable = visible.filter((repo) => !saved.has(repo.path));
    const allSelected = selectable.length > 0 && selectable.every((repo) => selected.has(repo.path));
    const paths = [...selected].filter((path) => !saved.has(path));
    const busy = Boolean(catalog.busy);
    function select(targetPaths, checked) {
      setSelected((current) => {
        const next = new Set(current);
        for (const path of targetPaths) {
          if (checked) next.add(path);
          else next.delete(path);
        }
        return next;
      });
    }
    return (0, import_react11.createElement)(
      "div",
      { className: "ddw-library" },
      (0, import_react11.createElement)("p", { className: "ddw-meta ddw-scan-path" }, (0, import_react11.createElement)("code", null, result.root)),
      (0, import_react11.createElement)("p", { role: "status", className: "ddw-meta" }, t("scanSummary", { total: result.repositories.length, selected: paths.length })),
      result.skippedDirectories > 0 && (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("scanSkippedDirectories", { n: result.skippedDirectories })),
      result.skippedRepositories > 0 && (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("scanSkippedRepositories", { n: result.skippedRepositories })),
      result.repositories.length > 0 ? (0, import_react11.createElement)(
        "div",
        { className: "ddw-section-head" },
        (0, import_react11.createElement)(Search, { value: query, setValue: setQuery, label: t("catalogSearch"), autoFocus: true }),
        selectable.length > 0 && (0, import_react11.createElement)("button", {
          type: "button",
          className: "ddw-control",
          disabled: busy,
          onClick: () => select(selectable.map((repo) => repo.path), !allSelected)
        }, t(allSelected ? "scanDeselectAll" : "scanSelectAll"))
      ) : (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("scanNoRepositories")),
      visible.length === 0 && result.repositories.length > 0 && (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("catalogNoMatches")),
      visible.length > 0 && (0, import_react11.createElement)("ul", { className: "ddw-library-list" }, visible.map((repo) => {
        const alreadySaved = saved.has(repo.path);
        return (0, import_react11.createElement)(
          "li",
          { key: repo.path },
          (0, import_react11.createElement)(
            "label",
            { className: "ddw-scan-choice" },
            (0, import_react11.createElement)("input", {
              type: "checkbox",
              checked: alreadySaved || selected.has(repo.path),
              disabled: alreadySaved || busy,
              onChange: (event) => select([repo.path], event.target.checked)
            }),
            (0, import_react11.createElement)("span", { className: "ddw-library-item" }, (0, import_react11.createElement)("strong", null, repo.name), (0, import_react11.createElement)("code", { className: "ddw-meta" }, repo.relativePath)),
            alreadySaved && (0, import_react11.createElement)("span", { className: "ddw-meta" }, t("scanSaved"))
          )
        );
      })),
      catalog.error && (0, import_react11.createElement)(CreationError, { error: catalog.error, t, language }),
      busy && (0, import_react11.createElement)(
        "div",
        { role: "status", className: "ddw-loading" },
        (0, import_react11.createElement)("progress", { "aria-label": t("catalogSaving") }),
        t("catalogSaving")
      ),
      (0, import_react11.createElement)(
        "div",
        { className: "ddw-actions ddw-create-actions" },
        (0, import_react11.createElement)("button", { type: "button", className: "ddw-control", disabled: busy, onClick: onBack }, t("scanBack")),
        (0, import_react11.createElement)("button", {
          type: "button",
          className: "ddw-control ddw-primary",
          disabled: busy || paths.length === 0,
          onClick: () => onAdd(paths)
        }, t("scanAddSelected", { n: paths.length }))
      )
    );
  }
  function RepositoryCatalogPanel({ renderFactorySlot, onClose, t, language }) {
    const catalog = useRepositoryCatalog();
    const [picking, setPicking] = (0, import_react11.useState)(false);
    const [pickerError, setPickerError] = (0, import_react11.useState)(false);
    const [scan, setScan] = (0, import_react11.useState)(null);
    const [imported, setImported] = (0, import_react11.useState)(false);
    const pendingScan = (0, import_react11.useRef)(null);
    (0, import_react11.useEffect)(() => () => pendingScan.current?.abort(), []);
    async function scanDirectory(path) {
      setPicking(false);
      setImported(false);
      const request = new AbortController();
      pendingScan.current = request;
      setScan({ path, pending: true });
      try {
        const result = await creationRequest({ action: "catalog-scan", path }, request.signal);
        if (!request.signal.aborted) setScan(result.state === "ready" ? { result } : { error: { ...result, action: "catalog-scan" } });
      } catch {
        if (!request.signal.aborted) setScan({ error: { code: "unknown", action: "catalog-scan" } });
      } finally {
        if (pendingScan.current === request) pendingScan.current = null;
      }
    }
    function closeScan() {
      pendingScan.current?.abort();
      pendingScan.current = null;
      setScan(null);
      if (catalog.error?.action === "catalog-add-many") void catalog.run("catalog-list");
    }
    async function importRepositories(paths) {
      if (await catalog.run("catalog-add-many", { paths })) {
        setScan(null);
        setImported(true);
      }
    }
    return (0, import_react11.createElement)(
      "section",
      { className: "ddw-creator", "aria-labelledby": "ddw-catalog-title" },
      (0, import_react11.createElement)(
        "div",
        { className: "ddw-section-head" },
        (0, import_react11.createElement)(
          "div",
          null,
          (0, import_react11.createElement)("h2", { id: "ddw-catalog-title" }, t(scan ? "scanTitle" : "repositoryCatalog")),
          !scan && (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("catalogHint"))
        ),
        (0, import_react11.createElement)(
          "div",
          { className: "ddw-actions" },
          !scan && (0, import_react11.createElement)("button", { type: "button", className: "ddw-control", onClick: onClose }, t("catalogReturn")),
          (!scan || scan.error) && (0, import_react11.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-primary",
            "aria-haspopup": "dialog",
            disabled: Boolean(catalog.busy) || picking,
            onClick: () => {
              setPickerError(false);
              setPicking(true);
            }
          }, (0, import_react11.createElement)(Icon, { name: "plus" }), t("catalogAdd"))
        )
      ),
      !scan ? (0, import_react11.createElement)(
        "div",
        null,
        imported && (0, import_react11.createElement)("p", { className: "ddw-meta", role: "status" }, t("scanAdded")),
        (0, import_react11.createElement)(SavedRepositoryList, { catalog, onRemove: (path) => {
          setImported(false);
          void catalog.run("catalog-remove", { path });
        }, t, language, autoFocus: true }),
        (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("catalogStorageHint"))
      ) : scan.result ? (0, import_react11.createElement)(RepositoryScanResults, { result: scan.result, catalog, onAdd: importRepositories, onBack: closeScan, t, language }) : (0, import_react11.createElement)(
        "div",
        { className: "ddw-library" },
        scan.pending ? (0, import_react11.createElement)(
          "div",
          null,
          (0, import_react11.createElement)("p", { className: "ddw-meta ddw-scan-path" }, (0, import_react11.createElement)("code", null, scan.path)),
          (0, import_react11.createElement)("div", { role: "status", className: "ddw-loading" }, (0, import_react11.createElement)("progress", { "aria-label": t("scanWorking") }), t("scanWorking"))
        ) : (0, import_react11.createElement)(CreationError, { error: scan.error, t, language }),
        (0, import_react11.createElement)(
          "div",
          { className: "ddw-actions ddw-create-actions" },
          (0, import_react11.createElement)("button", { type: "button", className: "ddw-control", onClick: closeScan }, t(scan.pending ? "scanCancel" : "scanBack"))
        )
      ),
      pickerError && (0, import_react11.createElement)(CreationError, { error: { code: "picker" }, t, language }),
      picking && (0, import_react11.createElement)(RepositoryDirectoryPicker, {
        renderFactorySlot,
        t,
        onPick: scanDirectory,
        onCancel: () => setPicking(false),
        onError: () => {
          setPicking(false);
          setPickerError(true);
        }
      })
    );
  }
  function CopySource({ sources, selectedCopyId, setSelectedCopyId, titleCounts, prepare, t }) {
    return (0, import_react11.createElement)(
      "div",
      { className: "ddw-field-grid ddw-copy-source" },
      (0, import_react11.createElement)("label", null, t("copyFromWorkspace"), (0, import_react11.createElement)(
        "select",
        {
          name: "copySource",
          value: selectedCopyId,
          disabled: sources.length === 0,
          onChange: (event) => setSelectedCopyId(event.target.value)
        },
        (0, import_react11.createElement)("option", { value: "", disabled: true }, t(sources.length ? "pickCopySource" : "noCopySource")),
        sources.map((source) => (0, import_react11.createElement)(
          "option",
          { key: source.workspaceId, value: source.workspaceId },
          titleCounts.get(source.title) > 1 ? `${source.title} \u2014 ${source.path}` : source.title
        ))
      )),
      (0, import_react11.createElement)("button", {
        type: "button",
        className: "ddw-control",
        disabled: !sources.some((source) => source.workspaceId === selectedCopyId),
        onClick: () => {
          void prepare({ action: "copy-inspect", workspaceId: selectedCopyId });
        }
      }, t("loadCopySource"))
    );
  }
  function RepositoryRow({ repo, sharedBranch, invalid, updateRepository, remove, t }) {
    const label = t("removeRepository", { name: repo.name });
    return (0, import_react11.createElement)(
      "div",
      { className: "ddw-repository ddw-field-grid", role: "group", "aria-label": repo.name },
      (0, import_react11.createElement)(
        "div",
        { className: "ddw-repo-identity" },
        (0, import_react11.createElement)("span", { className: "ddw-folder" }, (0, import_react11.createElement)(Icon, { name: "branch" })),
        (0, import_react11.createElement)(
          "div",
          null,
          (0, import_react11.createElement)("strong", null, repo.name),
          (0, import_react11.createElement)("span", { className: "ddw-meta", title: repo.path }, repo.path.split(/(?<=[/\\])/).map((part, index) => (0, import_react11.createElement)(import_react11.Fragment, { key: index }, index > 0 && (0, import_react11.createElement)("wbr"), part)))
        )
      ),
      (0, import_react11.createElement)("label", null, t("baseBranch"), (0, import_react11.createElement)(
        "select",
        {
          value: repo.base,
          "aria-invalid": !repo.base || void 0,
          ...invalid(repo, "base"),
          onChange: (event) => updateRepository(repo.path, { base: event.target.value, missingBase: void 0 })
        },
        !repo.base && (0, import_react11.createElement)("option", { value: "", disabled: true }, t("templateChooseBase")),
        ...repo.branches.map((branch) => (0, import_react11.createElement)("option", { key: branch, value: branch }, branch))
      )),
      (0, import_react11.createElement)("label", null, t("overrideBranch"), (0, import_react11.createElement)("input", {
        value: repo.branch,
        onChange: (event) => updateRepository(repo.path, { branch: event.target.value }),
        placeholder: sharedBranch.trim() || t("useSharedBranch"),
        spellCheck: false,
        ...invalid(repo, "branch")
      })),
      (0, import_react11.createElement)(
        "button",
        { type: "button", className: "ddw-control ddw-icon-btn", title: label, "aria-label": label, onClick: remove },
        (0, import_react11.createElement)(Icon, { name: "close", size: 14 })
      ),
      repo.missingBase && (0, import_react11.createElement)(
        "span",
        { role: "alert", className: repo.base ? "ddw-warn" : "ddw-error" },
        t(repo.base ? "templateBaseKept" : "templateMissingBase", { branch: repo.missingBase })
      )
    );
  }
  function TemplatePanel({ repositories, targetBranch, canSave, onApply, t }) {
    const [items, setItems] = (0, import_react11.useState)(() => {
      try {
        return readTemplates(window.localStorage);
      } catch {
        return null;
      }
    });
    const [name, setName] = (0, import_react11.useState)("");
    const [selected, setSelected] = (0, import_react11.useState)("");
    const [notice, setNotice] = (0, import_react11.useState)(null);
    if (items === null) return (0, import_react11.createElement)("div", { role: "alert", className: "ddw-error" }, t("templateReadFailed"));
    const choice = items.find((item) => item.name === selected);
    const enabled = canSave && Boolean(name.trim());
    function update(remove) {
      const template = remove ? choice : templateFromForm(name, targetBranch, repositories);
      if (!remove && items.some((item) => item.name === template.name)) {
        setNotice({ error: true, key: "templateDuplicate" });
        return;
      }
      const next = remove ? items.filter((item) => item !== choice) : [...items, template];
      try {
        writeTemplates(window.localStorage, items, next);
      } catch {
        setNotice({ error: true, key: "templateWriteFailed" });
        return;
      }
      setItems(next);
      setSelected(remove ? "" : template.name);
      if (!remove) setName("");
      setNotice({ key: remove ? "templateDeleted" : "templateSaved", name: template.name });
    }
    return (0, import_react11.createElement)(
      "details",
      { className: "ddw-create-templates" },
      (0, import_react11.createElement)(
        "summary",
        null,
        (0, import_react11.createElement)(Icon, { name: "board" }),
        t("templates"),
        (0, import_react11.createElement)("span", { className: "ddw-meta" }, t(items.length ? "templateReuse" : "templateSaveHint", { n: items.length })),
        (0, import_react11.createElement)(Icon, { name: "chevronDown", size: 14 })
      ),
      (0, import_react11.createElement)(
        "div",
        { className: "ddw-template-body" },
        (0, import_react11.createElement)("span", { className: "ddw-meta" }, t("templateHint")),
        items.length > 0 && (0, import_react11.createElement)(
          "div",
          { className: "ddw-field-grid ddw-copy-source" },
          (0, import_react11.createElement)("label", null, t("templateSelect"), (0, import_react11.createElement)(
            "select",
            {
              value: selected,
              "data-ddw-template-select": true,
              onChange: (event) => {
                setSelected(event.target.value);
                setNotice(null);
              }
            },
            (0, import_react11.createElement)("option", { value: "", disabled: true }, t("templateSelect")),
            items.map((item) => (0, import_react11.createElement)("option", { key: item.name, value: item.name }, item.name))
          )),
          (0, import_react11.createElement)(
            "div",
            { className: "ddw-actions" },
            (0, import_react11.createElement)("button", {
              type: "button",
              className: "ddw-control",
              disabled: !choice,
              onClick: async () => {
                setNotice(null);
                if (await onApply(choice)) setNotice({ key: "templateApplied", name: choice.name });
              }
            }, t("templateApply")),
            (0, import_react11.createElement)("button", { type: "button", className: "ddw-control", disabled: !choice, onClick: () => update(true) }, t("templateDelete"))
          )
        ),
        (0, import_react11.createElement)(
          "div",
          { className: "ddw-field-grid ddw-copy-source" },
          (0, import_react11.createElement)("label", null, t("templateName"), (0, import_react11.createElement)("input", {
            value: name,
            "data-ddw-template-name": true,
            onChange: (event) => {
              setName(event.target.value);
              setNotice(null);
            },
            onKeyDown: (event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (enabled) update(false);
            }
          })),
          (0, import_react11.createElement)("button", { type: "button", className: "ddw-control", disabled: !enabled, onClick: () => update(false) }, t("templateSave"))
        ),
        notice && (0, import_react11.createElement)(
          "span",
          { className: notice.error ? "ddw-error" : "ddw-meta", role: notice.error ? "alert" : "status" },
          t(notice.key, { name: notice.name })
        )
      )
    );
  }
  function CreateWorkspaceForm({ renderFactorySlot, operation, sources, copyIntent, onCancel, onCreate, t, language }) {
    const copySourceId = copyIntent?.workspaceId;
    const choosingSource = Boolean(copyIntent && !copySourceId && sources.length);
    const [name, setName] = (0, import_react11.useState)("");
    const [sharedBranch, setSharedBranch] = (0, import_react11.useState)("");
    const [targetBranch, setTargetBranch] = (0, import_react11.useState)("");
    const [syncRemoteBase, setSyncRemoteBase] = (0, import_react11.useState)(true);
    const [repositories, setRepositories] = (0, import_react11.useState)([]);
    const [picking, setPicking] = (0, import_react11.useState)(false);
    const [inspecting, setInspecting] = (0, import_react11.useState)(copySourceId ? "copy-inspect" : null);
    const [inspectError, setInspectError] = (0, import_react11.useState)(null);
    const [copiedFrom, setCopiedFrom] = (0, import_react11.useState)(null);
    const [selectedCopyId, setSelectedCopyId] = (0, import_react11.useState)(copySourceId ?? "");
    const [libraryOpen, setLibraryOpen] = (0, import_react11.useState)(!copyIntent);
    const [runtimePreview, setRuntimePreview] = (0, import_react11.useState)({ loading: false, data: null, error: false });
    const [runtimeTemplateId, setRuntimeTemplateId] = (0, import_react11.useState)("");
    const [runtimePort, setRuntimePort] = (0, import_react11.useState)("");
    const runtimeUserPicked = (0, import_react11.useRef)(false);
    const runtimePortTouched = (0, import_react11.useRef)(false);
    const catalog = useRepositoryCatalog();
    const pending = (0, import_react11.useRef)(null);
    const dialog = (0, import_react11.useRef)(null);
    const pickerReturn = (0, import_react11.useRef)(null);
    const formRef = (0, import_react11.useRef)(null);
    const errorRef = (0, import_react11.useRef)(null);
    const branchInput = (0, import_react11.useRef)(null);
    const titleCounts = (0, import_react11.useMemo)(() => {
      const counts = /* @__PURE__ */ new Map();
      for (const { title } of sources) counts.set(title, (counts.get(title) ?? 0) + 1);
      return counts;
    }, [sources]);
    const busy = operation?.state === "creating" ? "create" : inspecting;
    const error = inspectError ?? (operation?.state === "error" ? operation : null);
    const unknownResult = operation?.action === "create" && operation.code === "unknown";
    (0, import_react11.useEffect)(() => {
      const modal = dialog.current;
      if (!modal || picking) return;
      modal.showModal();
      if (!pickerReturn.current) modal.querySelector(choosingSource ? '[name="copySource"]' : '[name="workspaceName"]')?.focus();
      return () => modal.close();
    }, [picking]);
    (0, import_react11.useEffect)(() => {
      if (!picking && !busy && pickerReturn.current) {
        pickerReturn.current.focus();
        pickerReturn.current = null;
      }
    }, [picking, busy]);
    (0, import_react11.useEffect)(() => {
      if (copySourceId) void prepare({ action: "copy-inspect", workspaceId: copySourceId });
      return () => {
        pending.current?.abort();
        pending.current = null;
      };
    }, [copySourceId]);
    (0, import_react11.useEffect)(() => {
      if (!error) return;
      const field = formRef.current?.querySelector('[aria-invalid="true"]');
      (field ?? errorRef.current)?.focus();
    }, [error]);
    (0, import_react11.useEffect)(() => {
      if (copiedFrom !== null) branchInput.current?.focus();
    }, [copiedFrom]);
    const repoPathKey = JSON.stringify(repositories.map((repo) => repo.path));
    (0, import_react11.useEffect)(() => {
      const paths = JSON.parse(repoPathKey);
      if (!paths.length) {
        setRuntimePreview({ loading: false, data: null, error: false });
        setRuntimeTemplateId("");
        if (!runtimePortTouched.current) setRuntimePort("");
        runtimeUserPicked.current = false;
        return;
      }
      const request = new AbortController();
      setRuntimePreview((current) => ({ ...current, loading: true, error: false }));
      void runtimeRequest({ action: "runtime-preview", repositories: paths }, request.signal).then((result) => {
        if (request.signal.aborted) return;
        if (result?.state !== "ready") {
          setRuntimePreview({ loading: false, data: null, error: true });
          setRuntimeTemplateId("");
          return;
        }
        setRuntimePreview({ loading: false, data: result, error: false });
        setRuntimeTemplateId((current) => {
          if (runtimeUserPicked.current && (current === "" || result.candidates.some((item) => item.id === current))) {
            return current;
          }
          return result.recommendedId ?? "";
        });
        if (!runtimePortTouched.current && result.suggestedPort) {
          setRuntimePort(String(result.suggestedPort));
        }
      }, () => {
        if (!request.signal.aborted) {
          setRuntimePreview({ loading: false, data: null, error: true });
          setRuntimeTemplateId("");
        }
      });
      return () => request.abort();
    }, [repoPathKey]);
    const branchFor = (repo) => repo.branch.trim() || sharedBranch.trim();
    const target = targetBranch.trim();
    const invalidTarget = Boolean(target) && !validTargetBranch(target);
    const selectedRuntimeCandidate = runtimePreview.data?.candidates?.find((item) => item.id === runtimeTemplateId) ?? null;
    const invalidRuntimePort = Boolean(runtimeTemplateId) && !validPortInput(runtimePort);
    const canSave = !invalidTarget && repositories.length > 0 && repositories.every((repo) => repo.base);
    const ready = canSave && !invalidRuntimePort && name.trim() !== "" && repositories.every((repo) => branchFor(repo));
    const updateRepository = (path, changes) => setRepositories((current) => current.map((repo) => repo.path === path ? { ...repo, ...changes } : repo));
    const invalid = (repo, field) => error?.repository === repo.path && error?.field === field ? { "aria-invalid": true, "aria-describedby": "ddw-creation-error" } : {};
    const readyRepository = (repo) => ({ ...repo, base: repo.suggestedBase, branch: "" });
    async function prepare(body) {
      setPicking(false);
      if (pending.current) return;
      const request = new AbortController();
      pending.current = request;
      setInspectError(null);
      setInspecting(body.action);
      try {
        const result = body.action === "template" ? await inspectTemplate(body.template, repositories, creationRequest, request.signal) : await creationRequest(body, request.signal);
        if (request.signal.aborted) return;
        if (result.state !== "ready") setInspectError({ action: body.action, ...result });
        else if (body.action === "template") {
          setRepositories(result.repositories);
          setTargetBranch((current) => current.trim() ? current : body.template.targetBranch);
          setLibraryOpen(false);
          return true;
        } else if (body.action === "copy-inspect") {
          setName((current) => current.trim() ? current : t("copyName", { name: result.title }));
          setRepositories(result.repositories.map(readyRepository));
          setCopiedFrom(result.title);
          setLibraryOpen(false);
        } else if (repositories.some((repo) => repo.path === result.repository.path)) setInspectError({ code: "duplicate" });
        else setRepositories((current) => [...current, readyRepository(result.repository)]);
      } catch {
        if (!request.signal.aborted) setInspectError({ action: body.action, code: "unknown" });
      } finally {
        if (pending.current === request) pending.current = null;
        if (!request.signal.aborted) setInspecting(null);
      }
    }
    const submit = (event) => {
      event.preventDefault();
      if (!ready || busy || picking || unknownResult) return;
      setInspectError(null);
      onCreate({
        action: "create",
        name: name.trim(),
        targetBranch: target,
        repositories: repositories.map((repo) => ({ path: repo.path, base: repo.base, branch: branchFor(repo) })),
        ...syncRemoteBase ? { syncRemoteBase: true } : {},
        ...runtimeTemplateId ? { runtime: { templateId: runtimeTemplateId, port: Number(runtimePort) } } : {}
      });
    };
    const busyLabel = busy === "create" ? syncRemoteBase ? "creatingWorkspaceSync" : "creatingWorkspace" : busy === "copy-inspect" ? "copyLoading" : "inspectingRepository";
    const hint = !name.trim() ? "needName" : !repositories.length ? "needRepo" : invalidTarget ? "templateInvalidTarget" : invalidRuntimePort ? "runtimePortInvalid" : !canSave ? "templateChooseBase" : !ready ? "needBranch" : "creationReady";
    function close(event) {
      event.preventDefault();
      if (busy !== "create" && !picking) onCancel();
    }
    return (0, import_react11.createElement)(
      import_react11.Fragment,
      null,
      (0, import_react11.createElement)(
        "dialog",
        { ref: dialog, className: "ddw-create-dialog", id: "ddw-creator", "aria-labelledby": "ddw-creator-title", onCancel: close },
        (0, import_react11.createElement)("style", null, create_workspace_default),
        (0, import_react11.createElement)(
          "header",
          null,
          (0, import_react11.createElement)("span", { className: "ddw-folder" }, (0, import_react11.createElement)(Icon, { name: copyIntent ? "copy" : "folder", size: 20 })),
          (0, import_react11.createElement)(
            "div",
            null,
            (0, import_react11.createElement)("h2", { id: "ddw-creator-title" }, t(copyIntent ? "copyWorkspace" : "createWorkspace")),
            (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("creationScope"))
          ),
          !unknownResult && (0, import_react11.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-icon-btn",
            disabled: busy === "create",
            "aria-label": t("gitClose"),
            onClick: close
          }, (0, import_react11.createElement)(Icon, { name: "close" }))
        ),
        (0, import_react11.createElement)(
          "form",
          { ref: formRef, onSubmit: submit, "aria-busy": Boolean(busy) },
          (0, import_react11.createElement)(
            "div",
            { className: "ddw-create-body" },
            (0, import_react11.createElement)(
              "fieldset",
              { className: "ddw-create-fields", disabled: Boolean(busy) },
              repositories.length === 0 && choosingSource && (0, import_react11.createElement)(CopySource, {
                sources,
                selectedCopyId,
                setSelectedCopyId,
                titleCounts,
                prepare,
                t
              }),
              (0, import_react11.createElement)(
                "div",
                { className: "ddw-field-grid ddw-identity" },
                (0, import_react11.createElement)("label", null, t("workspaceName"), (0, import_react11.createElement)("input", {
                  name: "workspaceName",
                  value: name,
                  onChange: (event) => setName(event.target.value),
                  placeholder: t("workspaceNameExample"),
                  required: true
                })),
                (0, import_react11.createElement)("label", null, t("sharedBranch"), (0, import_react11.createElement)("input", {
                  ref: branchInput,
                  value: sharedBranch,
                  onChange: (event) => setSharedBranch(event.target.value),
                  placeholder: t("sharedBranchExample"),
                  spellCheck: false
                })),
                (0, import_react11.createElement)("label", null, t("gitTarget"), (0, import_react11.createElement)("input", {
                  value: targetBranch,
                  placeholder: "test",
                  spellCheck: false,
                  "data-ddw-template-target": true,
                  "aria-invalid": invalidTarget || void 0,
                  onChange: (event) => setTargetBranch(event.target.value)
                }), invalidTarget && (0, import_react11.createElement)("span", { className: "ddw-error", role: "alert" }, t("templateInvalidTarget")))
              ),
              (0, import_react11.createElement)(
                "section",
                { className: "ddw-source-section" },
                (0, import_react11.createElement)(
                  "div",
                  { className: "ddw-section-head" },
                  (0, import_react11.createElement)(
                    "h3",
                    null,
                    repositories.length ? t("localRepositories") : t("selectRepositories"),
                    repositories.length > 0 && (0, import_react11.createElement)("span", { className: "ddw-section-count" }, repositories.length)
                  ),
                  (0, import_react11.createElement)(
                    "div",
                    { className: "ddw-actions" },
                    (0, import_react11.createElement)(
                      "button",
                      {
                        type: "button",
                        className: "ddw-control ddw-control-sm",
                        "aria-expanded": libraryOpen,
                        "aria-controls": "ddw-library-choices",
                        onClick: () => setLibraryOpen(!libraryOpen)
                      },
                      (0, import_react11.createElement)(Icon, { name: "list", size: 14 }),
                      t("savedRepositories"),
                      (0, import_react11.createElement)(Icon, { name: "chevronDown", size: 12 })
                    ),
                    (0, import_react11.createElement)("button", {
                      type: "button",
                      className: "ddw-control ddw-control-sm",
                      "aria-haspopup": "dialog",
                      onClick: (event) => {
                        pickerReturn.current = event.currentTarget;
                        dialog.current.close();
                        setPicking(true);
                      }
                    }, (0, import_react11.createElement)(Icon, { name: "folder", size: 14 }), t("chooseOtherRepository"))
                  )
                ),
                copiedFrom !== null && (0, import_react11.createElement)("p", { className: "ddw-meta", role: "status" }, t("copyLoaded", { name: copiedFrom })),
                repositories.length > 0 && (0, import_react11.createElement)("div", { className: "ddw-selected-repos" }, repositories.map((repo) => (0, import_react11.createElement)(RepositoryRow, {
                  key: repo.path,
                  repo,
                  t,
                  sharedBranch,
                  invalid,
                  updateRepository,
                  remove: () => {
                    if (repositories.length === 1) {
                      setCopiedFrom(null);
                      setLibraryOpen(true);
                    }
                    setRepositories((current) => current.filter((item) => item.path !== repo.path));
                  }
                }))),
                repositories.length > 0 && (0, import_react11.createElement)(
                  "label",
                  { className: "ddw-sync-remote-base" },
                  (0, import_react11.createElement)("input", {
                    type: "checkbox",
                    checked: syncRemoteBase,
                    "data-ddw-sync-remote-base": true,
                    onChange: (event) => setSyncRemoteBase(event.target.checked)
                  }),
                  (0, import_react11.createElement)(
                    "span",
                    null,
                    (0, import_react11.createElement)("strong", null, t("syncRemoteBaseLabel")),
                    (0, import_react11.createElement)("span", { className: "ddw-meta" }, t("syncRemoteBaseHint"))
                  )
                ),
                !libraryOpen && !repositories.length && !busy && (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("chooseRepositories")),
                (0, import_react11.createElement)(
                  "div",
                  {
                    id: "ddw-library-choices",
                    hidden: !libraryOpen,
                    onKeyDown: (event) => {
                      if (event.key === "Enter" && event.target.type === "search") event.preventDefault();
                    }
                  },
                  (0, import_react11.createElement)(SavedRepositoryList, {
                    catalog,
                    t,
                    language,
                    selectedPaths: repositories.map((repo) => repo.path),
                    onChoose: (path) => {
                      void prepare({ action: "inspect", path });
                    }
                  })
                ),
                !choosingSource && !repositories.length && !busy && (0, import_react11.createElement)(
                  "details",
                  { className: "ddw-copy-choice" },
                  (0, import_react11.createElement)("summary", null, (0, import_react11.createElement)(Icon, { name: "copy", size: 14 }), t("copyFromWorkspace"), (0, import_react11.createElement)(Icon, { name: "chevronDown", size: 12 })),
                  (0, import_react11.createElement)(CopySource, { sources, selectedCopyId, setSelectedCopyId, titleCounts, prepare, t })
                )
              ),
              repositories.length > 0 && (0, import_react11.createElement)(
                "section",
                { className: "ddw-runtime-preview", "data-ddw-runtime-preview": true },
                (0, import_react11.createElement)(
                  "div",
                  { className: "ddw-section-head" },
                  (0, import_react11.createElement)("h3", null, t("runtimeSection")),
                  runtimePreview.loading && (0, import_react11.createElement)("span", { role: "status", className: "ddw-meta" }, t("runtimePreviewLoading"))
                ),
                runtimePreview.error && (0, import_react11.createElement)("p", { className: "ddw-meta", role: "status" }, t("runtimePreviewFailed")),
                runtimePreview.data && (0, import_react11.createElement)(
                  "div",
                  { className: "ddw-runtime-preview-body" },
                  runtimePreview.data.status === "none" ? (0, import_react11.createElement)("p", { className: "ddw-meta", role: "status" }, t("runtimeNoMatch")) : (0, import_react11.createElement)(
                    import_react11.Fragment,
                    null,
                    runtimePreview.data.status === "ambiguous" && !runtimeTemplateId && (0, import_react11.createElement)("p", { className: "ddw-warn", role: "status" }, t("runtimeAmbiguous")),
                    (0, import_react11.createElement)(
                      "div",
                      { className: "ddw-field-grid ddw-runtime-fields" },
                      (0, import_react11.createElement)(
                        "label",
                        null,
                        t("runtimeTemplateLabel"),
                        (0, import_react11.createElement)(
                          "select",
                          {
                            value: runtimeTemplateId,
                            "data-ddw-create-runtime-template": true,
                            onChange: (event) => {
                              runtimeUserPicked.current = true;
                              setRuntimeTemplateId(event.target.value);
                            }
                          },
                          (0, import_react11.createElement)("option", { value: "" }, t("runtimeUnboundOption")),
                          runtimePreview.data.candidates.map((item) => (0, import_react11.createElement)(
                            "option",
                            { key: item.id, value: item.id },
                            `${item.name} (${t(item.isMinimal ? "runtimeRecommendedTag" : "runtimeSupersetTag")})`
                          ))
                        )
                      ),
                      runtimeTemplateId && (0, import_react11.createElement)(
                        "label",
                        null,
                        t("runtimePortLabel"),
                        (0, import_react11.createElement)("input", {
                          type: "number",
                          min: 1024,
                          max: 65535,
                          value: runtimePort,
                          "data-ddw-create-runtime-port": true,
                          "aria-invalid": invalidRuntimePort || void 0,
                          onChange: (event) => {
                            runtimePortTouched.current = true;
                            setRuntimePort(event.target.value);
                          }
                        })
                      )
                    ),
                    runtimeTemplateId && (0, import_react11.createElement)("p", { className: "ddw-meta" }, t("runtimePortHint")),
                    invalidRuntimePort && (0, import_react11.createElement)("p", { className: "ddw-error", role: "alert" }, t("runtimePortInvalid")),
                    selectedRuntimeCandidate && !selectedRuntimeCandidate.staticPathsReady && (0, import_react11.createElement)(
                      "p",
                      { className: "ddw-warn", role: "status" },
                      t("runtimeStaticMissing", { vars: selectedRuntimeCandidate.missingStaticPaths.map((item) => item.variable).join("\u3001") })
                    ),
                    selectedRuntimeCandidate && (0, import_react11.createElement)(MountList, { mounts: selectedRuntimeCandidate.mounts, t })
                  ),
                  runtimePreview.data.unavailable?.length > 0 && (0, import_react11.createElement)(
                    "p",
                    { className: "ddw-meta" },
                    t("runtimeUnavailableTemplates", { names: runtimePreview.data.unavailable.join("\u3001") })
                  )
                )
              ),
              (0, import_react11.createElement)(TemplatePanel, { repositories, targetBranch, canSave, t, onApply: (template) => prepare({ action: "template", template }) }),
              (0, import_react11.createElement)("p", { className: "ddw-meta ddw-create-permissions" }, (0, import_react11.createElement)(Icon, { name: "info", size: 14 }), t("gitPermissions"))
            ),
            error && (0, import_react11.createElement)(CreationError, { error, t, language, elementRef: errorRef })
          ),
          (0, import_react11.createElement)(
            "footer",
            { className: "ddw-actions" },
            busy ? (0, import_react11.createElement)("div", { role: "status", className: "ddw-loading" }, (0, import_react11.createElement)("progress", { "aria-label": t(busyLabel) }), t(busyLabel)) : !unknownResult && (0, import_react11.createElement)("span", { className: "ddw-meta", role: "status" }, t(hint, { n: repositories.length })),
            (0, import_react11.createElement)("button", {
              type: "button",
              className: unknownResult ? "ddw-control ddw-primary" : "ddw-control",
              disabled: busy === "create",
              onClick: onCancel
            }, t(unknownResult ? "verifyCreation" : "cancelCreation")),
            !unknownResult && (0, import_react11.createElement)("button", {
              type: "submit",
              className: "ddw-control ddw-primary",
              disabled: !ready || Boolean(busy) || picking
            }, t("confirmCreation"))
          )
        )
      ),
      picking && (0, import_react11.createElement)(RepositoryDirectoryPicker, {
        renderFactorySlot,
        t,
        onPick: (path) => {
          void prepare({ action: "inspect", path });
        },
        onCancel: () => setPicking(false),
        onError: () => {
          setPicking(false);
          setInspectError({ code: "picker" });
        }
      })
    );
  }

  // src/client/runtime-templates-page.js
  var import_react12 = __toESM(require_react(), 1);

  // src/client/runtime-templates-page.css
  var runtime_templates_page_default = `.ddw-tpl-page {
  box-sizing: border-box;
  width: 100%;
  max-width: 1040px;
  margin-inline: auto;
  display: grid;
  gap: 18px;
}

.ddw-tpl-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 18px;
  padding: 16px 20px;
  border-radius: 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.ddw-tpl-hero-main {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.ddw-tpl-hero-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  color: var(--dsw-alias-brand-primary);
}

.ddw-tpl-hero-text { min-width: 0; }
.ddw-tpl-hero-text h2 { margin: 0; font-size: 16px; font-weight: 650; }
.ddw-tpl-hero-text p { margin: 3px 0 0; }

.ddw-tpl-create-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px dashed var(--dsw-alias-border-l2, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 60%, transparent);
}

.ddw-tpl-create-label {
  font-size: 12px;
  font-weight: 550;
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-scaffolds {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ddw-tpl-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 460px), 1fr));
  gap: 14px;
}

.ddw-tpl-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px 14px;
  border-radius: 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  transition: border-color .15s ease, background-color .15s ease;
}

.ddw-tpl-card:hover {
  border-color: var(--dsw-alias-border-l2, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, var(--dsw-alias-bg-layer-2));
}

.ddw-tpl-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.ddw-tpl-card-title {
  display: grid;
  gap: 5px;
  min-width: 0;
}

.ddw-tpl-card-name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.ddw-tpl-card-title h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary);
}

.ddw-tpl-id-pill {
  font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-badge-ok {
  color: var(--dsw-alias-state-success-primary, #22c55e);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 12%, transparent);
}

.ddw-tpl-badge-warn {
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
}

.ddw-tpl-badge-brand {
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
}

.ddw-tpl-entries {
  display: grid;
  gap: 6px;
}

.ddw-tpl-entry-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11.5px;
  min-width: 0;
}

.ddw-tpl-entry-url {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary);
}

.ddw-tpl-entry-url svg { flex: none; color: var(--dsw-alias-brand-primary); }

.ddw-tpl-entry-svc {
  flex: none;
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-kv-group {
  display: grid;
  gap: 5px;
}

.ddw-tpl-kv-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .02em;
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-kv-table {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 70%, transparent);
  border: 1px solid var(--dsw-alias-border-l1);
}

.ddw-tpl-kv-row {
  display: grid;
  grid-template-columns: minmax(110px, max-content) minmax(0, 1fr);
  align-items: center;
  gap: 6px 12px;
  font-size: 11.5px;
  min-width: 0;
}

.ddw-tpl-kv-key {
  font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
}

.ddw-tpl-kv-val {
  color: var(--dsw-alias-label-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: end;
}

.ddw-tpl-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.ddw-tpl-chip {
  font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-alert-soft {
  padding: 9px 12px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 1.5;
  margin: 0;
}

.ddw-tpl-alert-warn {
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
}

.ddw-tpl-alert-err {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
}

.ddw-tpl-alert-ok {
  color: var(--dsw-alias-state-success-primary, #22c55e);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 30%, transparent);
}

.ddw-tpl-alert-info {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent);
}

.ddw-tpl-confirm {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, transparent);
  font-size: 12px;
}

.ddw-tpl-danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, transparent) !important;
  color: var(--dsw-alias-state-error-primary) !important;
}

.ddw-tpl-editor {
  display: grid;
  gap: 18px;
  padding: 20px 22px;
  border-radius: 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.ddw-tpl-editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.ddw-tpl-editor-head h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 16px;
}

.ddw-tpl-section {
  display: grid;
  gap: 12px;
  padding: 15px 16px;
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 55%, var(--dsw-alias-bg-layer-1));
}

.ddw-tpl-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 13.5px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary);
}

.ddw-tpl-step {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 650;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}

.ddw-tpl-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.ddw-tpl-editor label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-editor :is(input, select, textarea) {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1));
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
}

.ddw-tpl-editor :is(input, select) {
  height: 34px;
}

.ddw-tpl-editor select {
  appearance: none;
  -webkit-appearance: none;
  padding-inline-end: 28px;
  cursor: pointer;
}

.ddw-tpl-editor label:has(> select) {
  position: relative;
}

.ddw-tpl-editor label:has(> select)::after {
  content: '';
  position: absolute;
  inset-inline-end: 11px;
  bottom: 14px;
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  border: solid var(--dsw-alias-label-secondary);
  border-width: 0 1.5px 1.5px 0;
  pointer-events: none;
}

.ddw-tpl-editor :is(input, select, textarea):focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}

.ddw-tpl-editor input:disabled {
  opacity: .65;
  cursor: not-allowed;
}

.ddw-tpl-code-shell {
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1));
  background: var(--dsw-alias-bg-base);
  overflow: hidden;
}

.ddw-tpl-code-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}

.ddw-tpl-compose {
  display: block;
  border: 0 !important;
  border-radius: 0 !important;
  min-height: 230px;
  padding: 12px 14px !important;
  font-family: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace) !important;
  font-size: 12px !important;
  line-height: 1.55;
  resize: vertical;
  background: transparent !important;
}

.ddw-tpl-missing-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 9px 12px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
  color: var(--dsw-alias-state-warn-primary);
  font-size: 12px;
}

.ddw-tpl-item-list {
  display: grid;
  gap: 10px;
}

.ddw-tpl-var-row {
  display: grid;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.ddw-tpl-var-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 10px;
  align-items: end;
}

.ddw-tpl-var-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto;
  gap: 8px;
  align-items: end;
}

.ddw-tpl-var-bottom[data-has-catalog="false"] {
  grid-template-columns: minmax(0, 1fr) auto;
}

.ddw-tpl-entry-row {
  display: grid;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.ddw-tpl-entry-top {
  display: grid;
  grid-template-columns: minmax(0, .9fr) 96px minmax(0, 1.5fr) auto;
  gap: 10px;
  align-items: end;
}

.ddw-tpl-entry-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 110px;
  gap: 10px;
  align-items: end;
}

.ddw-tpl-result {
  display: grid;
  gap: 4px;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 12.5px;
}

.ddw-tpl-result ul {
  margin: 4px 0 0;
  padding-left: 18px;
  display: grid;
  gap: 3px;
}

.ddw-tpl-editor-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}

.ddw-tpl-empty {
  display: grid;
  place-items: center;
  gap: 8px;
  padding: 36px 20px;
  border-radius: 14px;
  border: 1px dashed var(--dsw-alias-border-l2, var(--dsw-alias-border-l1));
  background: var(--dsw-alias-bg-layer-1);
  text-align: center;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
}

.ddw-tpl-repo-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ddw-tpl-repo-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
}

.ddw-tpl-repo-pill svg { color: var(--dsw-alias-label-secondary); }

.ddw-tpl-simple-repo {
  display: grid;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.ddw-tpl-simple-repo-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ddw-tpl-simple-entry {
  display: grid;
  gap: 9px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}

.ddw-tpl-simple-entry-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.15fr) minmax(90px, .65fr) auto;
  gap: 8px;
  align-items: end;
}

.ddw-tpl-host-hint {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.45;
}

.ddw-tpl-host-hint-ok {
  color: var(--dsw-alias-state-success-primary, #22c55e);
}

.ddw-tpl-host-hint-warn {
  color: var(--dsw-alias-state-warn-primary);
}

.ddw-tpl-advanced {
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 55%, var(--dsw-alias-bg-layer-1));
}

.ddw-tpl-advanced > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 15px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  list-style: none;
}

.ddw-tpl-advanced > summary::-webkit-details-marker { display: none; }
.ddw-tpl-advanced[open] > summary { border-bottom: 1px solid var(--dsw-alias-border-l1); }
.ddw-tpl-advanced-body { display: grid; gap: 14px; padding: 14px 16px; }

@media (max-width: 720px) {
  .ddw-tpl-grid-2,
  .ddw-tpl-var-top,
  .ddw-tpl-var-bottom,
  .ddw-tpl-entry-top,
  .ddw-tpl-entry-bottom,
  .ddw-tpl-simple-entry-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
`;

  // src/client/runtime-templates-page.js
  var RESERVED_VARS = /* @__PURE__ */ new Set(["DSH_PORT"]);
  var BLANK_SCAFFOLD = {
    id: "my-runtime",
    name: "\u81EA\u5B9A\u4E49\u8FD0\u884C\u73AF\u5883",
    compose: `services:
  web:
    image: nginx:alpine
    ports:
      - "127.0.0.1:\${DSH_PORT:?required}:80"
    volumes:
      - {type: bind, source: "\${APP_DIR:?required}", target: /usr/share/nginx/html, read_only: true, bind: {create_host_path: false}}
`,
    variables: [{ variable: "APP_DIR", kind: "repository", path: "" }],
    entries: [{ name: "Web", scheme: "http", hostname: "localhost", path: "/", service: "web", containerPort: 80 }]
  };
  function extractComposeMeta(composeText) {
    const text = typeof composeText === "string" ? composeText : "";
    const variables = [];
    const seenVars = /* @__PURE__ */ new Set();
    const services = [];
    const seenServices = /* @__PURE__ */ new Set();
    let inServices = false;
    let serviceIndent = null;
    for (const rawLine of text.split(/\r?\n/)) {
      const clean = rawLine.replace(/^\s*#.*$/, "");
      if (!clean.trim()) continue;
      const unescaped = clean.replace(/\$\$/g, "");
      for (const match of unescaped.matchAll(/\$\{([A-Z_][A-Z0-9_]*)(?:[:?+-][^}]*)?\}/g)) {
        const name = match[1];
        if (RESERVED_VARS.has(name) || seenVars.has(name)) continue;
        seenVars.add(name);
        variables.push(name);
      }
      const indent = rawLine.match(/^ */)?.[0].length ?? 0;
      if (indent === 0) {
        if (/^services\s*:\s*(?:#.*)?$/.test(rawLine)) {
          inServices = true;
          serviceIndent = null;
        } else if (/^[A-Za-z0-9_.-]+\s*:/.test(rawLine)) {
          inServices = false;
          serviceIndent = null;
        }
        continue;
      }
      if (inServices) {
        const m = rawLine.match(/^( +)([a-zA-Z0-9][a-zA-Z0-9._-]*)\s*:\s*(?:#.*)?$/);
        if (m) {
          if (serviceIndent === null) serviceIndent = m[1].length;
          if (m[1].length === serviceIndent && !seenServices.has(m[2])) {
            seenServices.add(m[2]);
            services.push(m[2]);
          }
        }
      }
    }
    return { variables, services };
  }
  function repoShortName(pathValue, variable) {
    const trimmed = String(pathValue ?? "").trim().replace(/\/+$/, "");
    if (trimmed) return trimmed.split("/").pop();
    return variable || "\u4ED3\u5E93";
  }
  async function fetchSavedCatalog(signal) {
    try {
      const response = await fetch(creationRoute, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "catalog-list" }),
        signal
      });
      const result = response.ok && await response.json();
      return result?.state === "ready" && Array.isArray(result.repositories) ? result.repositories : [];
    } catch {
      return [];
    }
  }
  function DirectoryPicker({ renderFactorySlot, onPick, onCancel, t }) {
    return renderFactorySlot("directory.browser", { open: true, busy: false, onPicked: onPick, onCancel, onError: onCancel }, {
      fallback: (0, import_react12.createElement)(
        "div",
        { className: "ddw-tpl-alert-soft ddw-tpl-alert-err", role: "alert" },
        t("pickerUnavailable"),
        " ",
        (0, import_react12.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", onClick: onCancel }, t("runtimeCancel"))
      )
    });
  }
  function TemplateEditor({
    initial,
    mode,
    copyFromId,
    catalog,
    localHosts,
    editorId,
    renderFactorySlot,
    onSaved,
    onCancel,
    t
  }) {
    const [id, setId] = (0, import_react12.useState)(initial.id ?? "");
    const [name, setName] = (0, import_react12.useState)(initial.name ?? "");
    const [compose, setCompose] = (0, import_react12.useState)(initial.compose ?? "");
    const [variables, setVariables] = (0, import_react12.useState)(() => (initial.variables ?? []).map((item) => ({ ...item })));
    const [entries, setEntries] = (0, import_react12.useState)(() => (initial.entries ?? []).map((item) => ({
      name: item.name ?? "",
      scheme: item.scheme ?? "http",
      hostname: item.hostname ?? "localhost",
      path: item.path ?? "/",
      service: item.service ?? "",
      containerPort: String(item.containerPort ?? 80)
    })));
    const [pickingIndex, setPickingIndex] = (0, import_react12.useState)(null);
    const [busy, setBusy] = (0, import_react12.useState)(null);
    const [checkResult, setCheckResult] = (0, import_react12.useState)(null);
    const [openError, setOpenError] = (0, import_react12.useState)(false);
    const composeMeta = (0, import_react12.useMemo)(() => extractComposeMeta(compose), [compose]);
    const mappedNames = (0, import_react12.useMemo)(() => new Set(variables.map((item) => item.variable.trim()).filter(Boolean)), [variables]);
    const missingVars = (0, import_react12.useMemo)(() => composeMeta.variables.filter((v) => !mappedNames.has(v)), [composeMeta.variables, mappedNames]);
    const hostSet = (0, import_react12.useMemo)(() => new Set((localHosts ?? ["localhost"]).map((item) => item.toLowerCase())), [localHosts]);
    const [advancedOpen, setAdvancedOpen] = (0, import_react12.useState)(() => Boolean(initial.manifestError) || missingVars.length > 0);
    const repoRows = variables.map((row, index) => ({ row, index })).filter(({ row }) => row.kind !== "static");
    const staticCount = variables.length - repoRows.length;
    function buildDraft() {
      return {
        id: id.trim(),
        name: name.trim(),
        compose,
        variables: variables.map((item) => ({
          variable: item.variable.trim(),
          kind: item.kind === "static" ? "static" : "repository",
          path: item.path.trim()
        })),
        entries: entries.map((item) => ({
          ...item.name.trim() ? { name: item.name.trim() } : {},
          scheme: item.scheme,
          hostname: item.hostname.trim(),
          path: item.path.trim(),
          service: item.service.trim(),
          containerPort: Number(item.containerPort)
        }))
      };
    }
    function syncMissingVars() {
      setVariables((current) => [
        ...current,
        ...missingVars.map((variable) => ({ variable, kind: "repository", path: "" }))
      ]);
      setCheckResult(null);
    }
    async function validate2() {
      if (busy) return;
      setBusy("validate");
      setCheckResult(null);
      try {
        const result = await runtimeRequest({ action: "template-validate", draft: buildDraft() });
        if (result?.state === "ready") {
          setCheckResult({ ok: result.valid, errors: result.errors ?? [], warnings: result.warnings ?? [] });
          if (!result.valid) setAdvancedOpen(true);
        } else {
          setCheckResult({ ok: false, errors: result?.errors ?? [result?.message || t("runtimeActionFailed")], warnings: [] });
        }
      } catch {
        setCheckResult({ ok: false, errors: [t("runtimeActionFailed")], warnings: [] });
      } finally {
        setBusy(null);
      }
    }
    async function save(event) {
      event.preventDefault();
      if (busy) return;
      setBusy("save");
      setCheckResult(null);
      try {
        const result = await runtimeRequest({
          action: "template-save",
          mode,
          ...copyFromId ? { copyFromId } : {},
          draft: buildDraft()
        });
        if (result?.state === "ready" && result.template) {
          onSaved(result.template);
        } else {
          setCheckResult({
            ok: false,
            errors: result?.errors?.length ? result.errors : [result?.message || t("runtimeActionFailed")],
            warnings: result?.warnings ?? []
          });
          setAdvancedOpen(true);
        }
      } catch {
        setCheckResult({ ok: false, errors: [t("runtimeActionFailed")], warnings: [] });
      } finally {
        setBusy(null);
      }
    }
    async function openDir() {
      setOpenError(false);
      try {
        const result = await runtimeRequest({ action: "template-open-dir", id: initial.id, editor: editorId });
        if (result?.state !== "ready") setOpenError(true);
      } catch {
        setOpenError(true);
      }
    }
    const titleKey = mode === "edit" ? "runtimeTemplateEditTitle" : copyFromId ? "runtimeTemplateCopyTitle" : "runtimeTemplateCreateTitle";
    const boundWorkspaces = initial.boundWorkspaces ?? [];
    return (0, import_react12.createElement)(
      "form",
      { className: "ddw-tpl-editor", "data-ddw-template-editor": true, onSubmit: save },
      (0, import_react12.createElement)(
        "div",
        { className: "ddw-tpl-editor-head" },
        (0, import_react12.createElement)("h2", null, t(titleKey), mode === "edit" && (0, import_react12.createElement)("span", { className: "ddw-tpl-id-pill" }, initial.id)),
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-actions" },
          mode === "edit" && editorId && (0, import_react12.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-control-sm",
            onClick: () => {
              void openDir();
            }
          }, (0, import_react12.createElement)(Icon, { name: "editor", size: 13 }), t("runtimeTemplateOpenDir")),
          (0, import_react12.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-control-sm",
            disabled: Boolean(busy),
            "data-ddw-tpl-validate": true,
            onClick: () => {
              void validate2();
            }
          }, t(busy === "validate" ? "runtimeTemplateValidating" : "runtimeTemplateValidate")),
          (0, import_react12.createElement)("button", {
            type: "submit",
            className: "ddw-control ddw-control-sm ddw-primary",
            disabled: Boolean(busy),
            "data-ddw-tpl-save": true
          }, t(busy === "save" ? "runtimeTemplateSaving" : "runtimeTemplateSave")),
          (0, import_react12.createElement)("button", { type: "button", className: "ddw-control ddw-control-sm", disabled: Boolean(busy), onClick: onCancel }, t("runtimeCancel"))
        )
      ),
      openError && (0, import_react12.createElement)("p", { className: "ddw-tpl-alert-soft ddw-tpl-alert-err", role: "alert" }, t("runtimeTemplateOpenDirFailed")),
      initial.importedFrom && (0, import_react12.createElement)(
        "p",
        { className: "ddw-tpl-alert-soft ddw-tpl-alert-info", role: "status" },
        t("runtimeTemplateImportedHint", { from: initial.importedFrom, n: initial.convertedPathsCount ?? 0 })
      ),
      copyFromId && (0, import_react12.createElement)("p", { className: "ddw-tpl-alert-soft ddw-tpl-alert-info", role: "status" }, t("runtimeTemplateCopyHint", { source: copyFromId })),
      mode === "edit" && boundWorkspaces.length > 0 && (0, import_react12.createElement)(
        "p",
        { className: "ddw-tpl-alert-soft ddw-tpl-alert-warn", role: "status" },
        t("runtimeTemplateBoundNotice", { n: boundWorkspaces.length, names: boundWorkspaces.map((w) => w.title).join("\u3001") })
      ),
      initial.manifestError && (0, import_react12.createElement)("p", { className: "ddw-tpl-alert-soft ddw-tpl-alert-err", role: "alert" }, initial.manifestError),
      missingVars.length > 0 && (0, import_react12.createElement)(
        "div",
        { className: "ddw-tpl-missing-bar", role: "status" },
        (0, import_react12.createElement)("span", null, t("runtimeTemplateMissingVars", { n: missingVars.length, vars: missingVars.join("\u3001") })),
        (0, import_react12.createElement)("button", {
          type: "button",
          className: "ddw-control ddw-control-sm",
          "data-ddw-tpl-sync-vars": true,
          onClick: syncMissingVars
        }, t("runtimeTemplateSyncVars"))
      ),
      checkResult && (0, import_react12.createElement)(
        "div",
        {
          role: checkResult.ok ? "status" : "alert",
          className: `ddw-tpl-result ${checkResult.ok ? "ddw-tpl-alert-ok" : "ddw-tpl-alert-err"}`,
          "data-ddw-tpl-check-result": checkResult.ok ? "ok" : "error"
        },
        checkResult.ok && (0, import_react12.createElement)("strong", null, t("runtimeTemplateValidOk")),
        checkResult.errors?.length > 0 && (0, import_react12.createElement)("ul", null, checkResult.errors.map((msg, i) => (0, import_react12.createElement)("li", { key: i }, msg))),
        checkResult.warnings?.length > 0 && (0, import_react12.createElement)("ul", { className: "ddw-warn" }, checkResult.warnings.map((msg, i) => (0, import_react12.createElement)("li", { key: i }, msg)))
      ),
      // ① 模板名称与 ID
      (0, import_react12.createElement)(
        "div",
        { className: "ddw-tpl-section" },
        (0, import_react12.createElement)("h3", { className: "ddw-tpl-section-title" }, (0, import_react12.createElement)("span", { className: "ddw-tpl-step" }, "1"), t("runtimeTemplateNameLabel")),
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-tpl-grid-2" },
          (0, import_react12.createElement)(
            "label",
            null,
            t("runtimeTemplateNameLabel"),
            (0, import_react12.createElement)("input", {
              value: name,
              required: true,
              "data-ddw-tpl-name": true,
              onChange: (event) => {
                setName(event.target.value);
                setCheckResult(null);
              }
            })
          ),
          (0, import_react12.createElement)(
            "label",
            null,
            t("runtimeTemplateIdLabel"),
            (0, import_react12.createElement)("input", {
              value: id,
              required: true,
              disabled: mode === "edit",
              spellCheck: false,
              "data-ddw-tpl-id": true,
              onChange: (event) => {
                setId(event.target.value);
                setCheckResult(null);
              }
            })
          )
        )
      ),
      // ② 关联的 Git 仓库（隐藏晦涩的变量名编辑，只选仓库目录）
      (0, import_react12.createElement)(
        "div",
        { className: "ddw-tpl-section" },
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-section-head" },
          (0, import_react12.createElement)("h3", { className: "ddw-tpl-section-title" }, (0, import_react12.createElement)("span", { className: "ddw-tpl-step" }, "2"), t("runtimeTemplateReposSimpleTitle")),
          (0, import_react12.createElement)("span", { className: "ddw-meta" }, t("repos", { n: repoRows.length }))
        ),
        (0, import_react12.createElement)("p", { className: "ddw-meta" }, t("runtimeTemplateReposSimpleHint")),
        repoRows.length === 0 ? (0, import_react12.createElement)("p", { className: "ddw-meta" }, t("runtimeTemplateVarsEmpty")) : (0, import_react12.createElement)(
          "div",
          { className: "ddw-tpl-item-list" },
          repoRows.map(({ row, index }) => {
            const hasCatalog = catalog.length > 0;
            return (0, import_react12.createElement)(
              "div",
              { key: index, className: "ddw-tpl-simple-repo" },
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-simple-repo-head" },
                (0, import_react12.createElement)("strong", null, repoShortName(row.path, row.variable)),
                (0, import_react12.createElement)("span", { className: "ddw-tpl-id-pill" }, row.variable || "\u2014")
              ),
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-var-bottom", "data-has-catalog": String(hasCatalog) },
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateVarPath"),
                  (0, import_react12.createElement)("input", {
                    value: row.path,
                    placeholder: "code/backend/app",
                    spellCheck: false,
                    onChange: (event) => {
                      const path = event.target.value;
                      setVariables((current) => current.map((item, i) => i === index ? { ...item, path } : item));
                      setCheckResult(null);
                    }
                  })
                ),
                hasCatalog && (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplatePickCatalog"),
                  (0, import_react12.createElement)(
                    "select",
                    {
                      value: "",
                      "aria-label": t("runtimeTemplatePickCatalog"),
                      onChange: (event) => {
                        const chosen = event.target.value;
                        if (!chosen) return;
                        setVariables((current) => current.map((item, i) => i === index ? { ...item, path: chosen } : item));
                        setCheckResult(null);
                      }
                    },
                    (0, import_react12.createElement)("option", { value: "" }, t("runtimeTemplatePickCatalog")),
                    catalog.map((repo) => (0, import_react12.createElement)("option", { key: repo.path, value: repo.path }, `${repo.name} \u2014 ${repo.path}`))
                  )
                ),
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control",
                  onClick: () => setPickingIndex(index)
                }, (0, import_react12.createElement)(Icon, { name: "folder", size: 13 }), t("runtimeTemplatePickDir"))
              )
            );
          })
        )
      ),
      // ③ 访问地址（透明展示 /etc/hosts 机制并支持下拉点选）
      (0, import_react12.createElement)(
        "div",
        { className: "ddw-tpl-section" },
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-section-head" },
          (0, import_react12.createElement)("h3", { className: "ddw-tpl-section-title" }, (0, import_react12.createElement)("span", { className: "ddw-tpl-step" }, "3"), t("runtimeTemplateEntriesSimpleTitle")),
          (0, import_react12.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-control-sm",
            "data-ddw-tpl-add-entry": true,
            onClick: () => setEntries((current) => [...current, {
              name: "",
              scheme: "http",
              hostname: "localhost",
              path: "/",
              service: composeMeta.services[0] ?? "nginx",
              containerPort: "80"
            }])
          }, (0, import_react12.createElement)(Icon, { name: "plus", size: 13 }), t("runtimeTemplateAddEntry"))
        ),
        (0, import_react12.createElement)("p", { className: "ddw-meta" }, t("runtimeTemplateHostsExplain")),
        entries.length === 0 ? (0, import_react12.createElement)("p", { className: "ddw-meta" }, t("runtimeTemplateEntriesEmpty")) : (0, import_react12.createElement)(
          "div",
          { className: "ddw-tpl-item-list" },
          entries.map((entry, index) => {
            const hostLower = entry.hostname.trim().toLowerCase();
            const isLocalhost = hostLower === "localhost";
            const isMapped = hostLower !== "" && hostSet.has(hostLower);
            return (0, import_react12.createElement)(
              "div",
              { key: index, className: "ddw-tpl-simple-entry" },
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-simple-entry-grid" },
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplatePickHost"),
                  (0, import_react12.createElement)(
                    "select",
                    {
                      value: isMapped ? hostLower : "",
                      "data-ddw-tpl-host-select": index,
                      onChange: (event) => {
                        const host = event.target.value;
                        if (!host) return;
                        setEntries((current) => current.map((item, i) => i === index ? { ...item, hostname: host } : item));
                        setCheckResult(null);
                      }
                    },
                    (0, import_react12.createElement)("option", { value: "" }, t("runtimeTemplatePickHost")),
                    (localHosts ?? ["localhost"]).map((host) => (0, import_react12.createElement)("option", { key: host, value: host }, host))
                  )
                ),
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateEntryHost"),
                  (0, import_react12.createElement)("input", {
                    value: entry.hostname,
                    placeholder: "localhost",
                    spellCheck: false,
                    "data-ddw-tpl-host-input": index,
                    onChange: (event) => {
                      setEntries((current) => current.map((item, i) => i === index ? { ...item, hostname: event.target.value } : item));
                      setCheckResult(null);
                    }
                  })
                ),
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateEntryPath"),
                  (0, import_react12.createElement)("input", {
                    value: entry.path,
                    placeholder: "/",
                    spellCheck: false,
                    onChange: (event) => setEntries((current) => current.map((item, i) => i === index ? { ...item, path: event.target.value } : item))
                  })
                ),
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-icon-btn",
                  "aria-label": t("runtimeTemplateDelete"),
                  onClick: () => setEntries((current) => current.filter((_, i) => i !== index))
                }, (0, import_react12.createElement)(Icon, { name: "close", size: 14 }))
              ),
              hostLower && (0, import_react12.createElement)("p", {
                className: `ddw-tpl-host-hint ${isLocalhost || isMapped ? "ddw-tpl-host-hint-ok" : "ddw-tpl-host-hint-warn"}`,
                "data-ddw-tpl-host-status": isLocalhost || isMapped ? "ok" : "missing"
              }, isLocalhost ? t("runtimeTemplateHostLocalhostOk") : isMapped ? t("runtimeTemplateHostMappedOk") : t("runtimeTemplateHostMissingWarn", { host: hostLower }))
            );
          })
        )
      ),
      // ④ 高级配置（默认折叠：Compose YAML、静态路径、变量名与服务端口）
      (0, import_react12.createElement)(
        "details",
        {
          className: "ddw-tpl-advanced",
          open: advancedOpen,
          onToggle: (event) => setAdvancedOpen(event.currentTarget.open)
        },
        (0, import_react12.createElement)(
          "summary",
          null,
          (0, import_react12.createElement)("span", null, t("runtimeTemplateAdvancedSummary")),
          (0, import_react12.createElement)(
            "span",
            { className: "ddw-meta" },
            t("runtimeTemplateAdvancedStats", { services: composeMeta.services.length, statics: staticCount })
          )
        ),
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-tpl-advanced-body" },
          (0, import_react12.createElement)(
            "div",
            { className: "ddw-tpl-code-shell" },
            (0, import_react12.createElement)(
              "div",
              { className: "ddw-tpl-code-bar" },
              (0, import_react12.createElement)("span", null, "compose.yml"),
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-chips" },
                composeMeta.services.map((svc) => (0, import_react12.createElement)("span", { key: svc, className: "ddw-tpl-chip" }, svc))
              )
            ),
            (0, import_react12.createElement)("textarea", {
              className: "ddw-tpl-compose",
              value: compose,
              required: true,
              spellCheck: false,
              "data-ddw-tpl-compose": true,
              "aria-label": t("runtimeTemplateComposeLabel"),
              onChange: (event) => {
                setCompose(event.target.value);
                setCheckResult(null);
              }
            })
          ),
          (0, import_react12.createElement)("p", { className: "ddw-meta" }, t("runtimeTemplateComposeHint")),
          (0, import_react12.createElement)(
            "div",
            { className: "ddw-section-head" },
            (0, import_react12.createElement)("h3", { className: "ddw-tpl-section-title" }, t("runtimeTemplateVarsTitle")),
            (0, import_react12.createElement)("button", {
              type: "button",
              className: "ddw-control ddw-control-sm",
              "data-ddw-tpl-add-var": true,
              onClick: () => setVariables((current) => [...current, { variable: "", kind: "repository", path: "" }])
            }, (0, import_react12.createElement)(Icon, { name: "plus", size: 13 }), t("runtimeTemplateAddVar"))
          ),
          (0, import_react12.createElement)(
            "div",
            { className: "ddw-tpl-item-list" },
            variables.map((row, index) => (0, import_react12.createElement)(
              "div",
              { key: index, className: "ddw-tpl-var-row", "data-ddw-tpl-var-row": index },
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-var-top" },
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateVarName"),
                  (0, import_react12.createElement)("input", {
                    value: row.variable,
                    placeholder: "APP_DIR",
                    spellCheck: false,
                    onChange: (event) => {
                      const value = event.target.value;
                      setVariables((current) => current.map((item, i) => i === index ? { ...item, variable: value } : item));
                      setCheckResult(null);
                    }
                  })
                ),
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateVarKind"),
                  (0, import_react12.createElement)(
                    "select",
                    {
                      value: row.kind,
                      onChange: (event) => {
                        const kind = event.target.value;
                        setVariables((current) => current.map((item, i) => i === index ? { ...item, kind } : item));
                        setCheckResult(null);
                      }
                    },
                    (0, import_react12.createElement)("option", { value: "repository" }, t("runtimeTemplateVarKindRepo")),
                    (0, import_react12.createElement)("option", { value: "static" }, t("runtimeTemplateVarKindStatic"))
                  )
                ),
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-icon-btn",
                  "aria-label": t("runtimeTemplateDelete"),
                  onClick: () => {
                    setVariables((current) => current.filter((_, i) => i !== index));
                    setCheckResult(null);
                  }
                }, (0, import_react12.createElement)(Icon, { name: "close", size: 14 }))
              ),
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-var-bottom", "data-has-catalog": "false" },
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateVarPath"),
                  (0, import_react12.createElement)("input", {
                    value: row.path,
                    placeholder: "docker/shared-config",
                    spellCheck: false,
                    onChange: (event) => {
                      const path = event.target.value;
                      setVariables((current) => current.map((item, i) => i === index ? { ...item, path } : item));
                      setCheckResult(null);
                    }
                  })
                ),
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control",
                  onClick: () => setPickingIndex(index)
                }, (0, import_react12.createElement)(Icon, { name: "folder", size: 13 }), t("runtimeTemplatePickDir"))
              )
            ))
          ),
          entries.length > 0 && (0, import_react12.createElement)(
            "div",
            { className: "ddw-tpl-item-list" },
            entries.map((entry, index) => (0, import_react12.createElement)(
              "div",
              { key: index, className: "ddw-tpl-entry-row" },
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-entry-bottom" },
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateEntryScheme"),
                  (0, import_react12.createElement)("select", {
                    value: entry.scheme,
                    onChange: (event) => setEntries((current) => current.map((item, i) => i === index ? { ...item, scheme: event.target.value } : item))
                  }, (0, import_react12.createElement)("option", { value: "http" }, "http"), (0, import_react12.createElement)("option", { value: "https" }, "https"))
                ),
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateEntryService"),
                  composeMeta.services.length > 0 ? (0, import_react12.createElement)(
                    "select",
                    {
                      value: composeMeta.services.includes(entry.service) ? entry.service : "",
                      onChange: (event) => setEntries((current) => current.map((item, i) => i === index ? { ...item, service: event.target.value } : item))
                    },
                    !composeMeta.services.includes(entry.service) && (0, import_react12.createElement)("option", { value: "" }, entry.service || "\u2014"),
                    composeMeta.services.map((svc) => (0, import_react12.createElement)("option", { key: svc, value: svc }, svc))
                  ) : (0, import_react12.createElement)("input", {
                    value: entry.service,
                    placeholder: "nginx",
                    spellCheck: false,
                    onChange: (event) => setEntries((current) => current.map((item, i) => i === index ? { ...item, service: event.target.value } : item))
                  })
                ),
                (0, import_react12.createElement)(
                  "label",
                  null,
                  t("runtimeTemplateEntryPort"),
                  (0, import_react12.createElement)("input", {
                    type: "number",
                    min: 1,
                    max: 65535,
                    value: entry.containerPort,
                    onChange: (event) => setEntries((current) => current.map((item, i) => i === index ? { ...item, containerPort: event.target.value } : item))
                  })
                )
              )
            ))
          )
        )
      ),
      pickingIndex !== null && (0, import_react12.createElement)(DirectoryPicker, {
        renderFactorySlot,
        t,
        onCancel: () => setPickingIndex(null),
        onPick: (pickedPath) => {
          const idx = pickingIndex;
          setPickingIndex(null);
          setVariables((current) => current.map((item, i) => i === idx ? { ...item, path: pickedPath } : item));
          setCheckResult(null);
        }
      })
    );
  }
  function RuntimeTemplatesPanel({ renderFactorySlot, editorId, onClose, t }) {
    const [listState, setListState] = (0, import_react12.useState)({ loading: true, templates: [], invalid: [], localHosts: ["localhost"], error: false });
    const [catalog, setCatalog] = (0, import_react12.useState)([]);
    const [editing, setEditing] = (0, import_react12.useState)(null);
    const [importing, setImporting] = (0, import_react12.useState)(false);
    const [pickingImport, setPickingImport] = (0, import_react12.useState)(false);
    const [notice, setNotice] = (0, import_react12.useState)(null);
    const [confirmDeleteId, setConfirmDeleteId] = (0, import_react12.useState)(null);
    const [busyId, setBusyId] = (0, import_react12.useState)(null);
    const [revision, setRevision] = (0, import_react12.useState)(0);
    const mounted = (0, import_react12.useRef)(true);
    (0, import_react12.useEffect)(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
      };
    }, []);
    (0, import_react12.useEffect)(() => {
      const request = new AbortController();
      setListState((current) => ({ ...current, loading: true, error: false }));
      void Promise.all([
        runtimeRequest({ action: "template-list" }, request.signal),
        fetchSavedCatalog(request.signal)
      ]).then(([res, savedRepos]) => {
        if (request.signal.aborted) return;
        setCatalog(savedRepos);
        if (res?.state === "ready") {
          setListState({
            loading: false,
            templates: res.templates ?? [],
            invalid: res.invalid ?? [],
            localHosts: res.localHosts ?? ["localhost"],
            error: false
          });
        } else {
          setListState((current) => ({ ...current, loading: false, error: true }));
        }
      }, () => {
        if (!request.signal.aborted) setListState((current) => ({ ...current, loading: false, error: true }));
      });
      return () => request.abort();
    }, [revision]);
    async function openForEdit(id, asCopy = false) {
      setNotice(null);
      setConfirmDeleteId(null);
      setBusyId(id);
      try {
        const result = await runtimeRequest({ action: "template-read", id });
        if (!mounted.current) return;
        if (result?.state === "ready" && result.template) {
          const tpl = result.template;
          setEditing({
            mode: asCopy ? "create" : "edit",
            ...asCopy ? { copyFromId: tpl.id } : {},
            initial: asCopy ? {
              ...tpl,
              id: `${tpl.id}-copy`,
              name: `${tpl.name}\uFF08\u526F\u672C\uFF09`,
              boundWorkspaces: []
            } : tpl
          });
        } else {
          setNotice({ error: true, text: result?.message || t("runtimeTemplatesLoadError") });
        }
      } catch {
        if (mounted.current) setNotice({ error: true, text: t("runtimeTemplatesLoadError") });
      } finally {
        if (mounted.current) setBusyId(null);
      }
    }
    async function handleImportPath(pickedPath) {
      setPickingImport(false);
      setImporting(true);
      setNotice(null);
      try {
        const result = await runtimeRequest({ action: "template-import-compose", path: pickedPath });
        if (!mounted.current) return;
        if (result?.state === "ready" && result.draft) {
          setEditing({
            mode: "create",
            initial: { ...result.draft, boundWorkspaces: [] }
          });
        } else {
          setNotice({ error: true, text: result?.message || t("runtimeActionFailed") });
        }
      } catch {
        if (mounted.current) setNotice({ error: true, text: t("runtimeActionFailed") });
      } finally {
        if (mounted.current) setImporting(false);
      }
    }
    function startBlank() {
      setNotice(null);
      setConfirmDeleteId(null);
      setEditing({
        mode: "create",
        initial: {
          ...BLANK_SCAFFOLD,
          variables: BLANK_SCAFFOLD.variables.map((item) => ({ ...item })),
          entries: BLANK_SCAFFOLD.entries.map((item) => ({ ...item })),
          boundWorkspaces: []
        }
      });
    }
    async function openDir(id) {
      setNotice(null);
      try {
        const result = await runtimeRequest({ action: "template-open-dir", id, editor: editorId });
        if (result?.state !== "ready") setNotice({ error: true, text: t("runtimeTemplateOpenDirFailed") });
      } catch {
        setNotice({ error: true, text: t("runtimeTemplateOpenDirFailed") });
      }
    }
    async function removeTemplate(id) {
      setBusyId(id);
      setNotice(null);
      try {
        const result = await runtimeRequest({ action: "template-delete", id });
        if (!mounted.current) return;
        if (result?.state === "ready") {
          setConfirmDeleteId(null);
          setNotice({ error: false, text: t("runtimeTemplateDeleted", { id }) });
          setRevision((v) => v + 1);
        } else {
          setNotice({ error: true, text: result?.message || t("runtimeActionFailed") });
        }
      } catch {
        if (mounted.current) setNotice({ error: true, text: t("runtimeActionFailed") });
      } finally {
        if (mounted.current) setBusyId(null);
      }
    }
    return (0, import_react12.createElement)(
      "section",
      { className: "ddw-tpl-page", "data-ddw-runtime-templates": true },
      (0, import_react12.createElement)("style", null, runtime_templates_page_default),
      (0, import_react12.createElement)(
        "div",
        { className: "ddw-tpl-hero" },
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-tpl-hero-main" },
          (0, import_react12.createElement)("span", { className: "ddw-tpl-hero-icon" }, (0, import_react12.createElement)(Icon, { name: "board", size: 18 })),
          (0, import_react12.createElement)(
            "div",
            { className: "ddw-tpl-hero-text" },
            (0, import_react12.createElement)(
              "h2",
              null,
              t("runtimeTemplatesTitle"),
              !listState.loading && !listState.error && (0, import_react12.createElement)("span", { className: "ddw-section-count" }, listState.templates.length)
            ),
            (0, import_react12.createElement)("p", { className: "ddw-meta" }, t("runtimeTemplatesHint"))
          )
        ),
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-actions" },
          !editing && (0, import_react12.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-primary",
            disabled: importing,
            "data-ddw-tpl-import": true,
            onClick: () => setPickingImport(true)
          }, (0, import_react12.createElement)(Icon, { name: "folder", size: 14 }), t(importing ? "runtimeTemplateImporting" : "runtimeTemplateImportCompose")),
          !editing && (0, import_react12.createElement)("button", {
            type: "button",
            className: "ddw-control",
            "data-ddw-tpl-new-blank": true,
            onClick: startBlank
          }, (0, import_react12.createElement)(Icon, { name: "plus", size: 14 }), t("runtimeTemplateScaffoldBlank")),
          !editing && (0, import_react12.createElement)("button", {
            type: "button",
            className: "ddw-control ddw-icon-btn",
            title: t("refresh"),
            "aria-label": t("refresh"),
            onClick: () => setRevision((v) => v + 1)
          }, (0, import_react12.createElement)(Icon, { name: "refresh", size: 14 })),
          (0, import_react12.createElement)("button", { type: "button", className: "ddw-control", onClick: onClose }, t("runtimeTemplatesBack"))
        )
      ),
      notice && (0, import_react12.createElement)("p", { className: `ddw-tpl-alert-soft ${notice.error ? "ddw-tpl-alert-err" : "ddw-tpl-alert-ok"}`, role: notice.error ? "alert" : "status" }, notice.text),
      editing ? (0, import_react12.createElement)(TemplateEditor, {
        initial: editing.initial,
        mode: editing.mode,
        copyFromId: editing.copyFromId,
        catalog,
        localHosts: listState.localHosts,
        editorId,
        renderFactorySlot,
        t,
        onCancel: () => setEditing(null),
        onSaved: (saved) => {
          setEditing(null);
          setNotice({ error: false, text: t("runtimeTemplateSaved", { name: saved.name }) });
          setRevision((v) => v + 1);
        }
      }) : (0, import_react12.createElement)(
        import_react12.Fragment,
        null,
        listState.loading && (0, import_react12.createElement)(
          "div",
          { role: "status", className: "ddw-loading" },
          (0, import_react12.createElement)("progress", { "aria-label": t("runtimeTemplatesLoading") }),
          t("runtimeTemplatesLoading")
        ),
        listState.error && (0, import_react12.createElement)("p", { className: "ddw-tpl-alert-soft ddw-tpl-alert-err", role: "alert" }, t("runtimeTemplatesLoadError")),
        !listState.loading && !listState.error && listState.templates.length === 0 && listState.invalid.length === 0 && (0, import_react12.createElement)("div", { className: "ddw-tpl-empty" }, (0, import_react12.createElement)(Icon, { name: "board", size: 22 }), (0, import_react12.createElement)("span", null, t("runtimeTemplatesEmpty"))),
        (0, import_react12.createElement)(
          "div",
          { className: "ddw-tpl-list" },
          listState.templates.map((item) => (0, import_react12.createElement)(
            "article",
            { key: item.id, className: "ddw-tpl-card", "data-ddw-tpl-card": item.id },
            (0, import_react12.createElement)(
              "div",
              { className: "ddw-tpl-card-head" },
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-card-title" },
                (0, import_react12.createElement)(
                  "div",
                  { className: "ddw-tpl-card-name-row" },
                  (0, import_react12.createElement)("h3", null, item.name),
                  (0, import_react12.createElement)("span", { className: "ddw-tpl-id-pill" }, item.id)
                ),
                (0, import_react12.createElement)(
                  "div",
                  { className: "ddw-tpl-chips" },
                  (0, import_react12.createElement)(
                    "span",
                    { className: `ddw-tpl-badge ${item.health.ok ? "ddw-tpl-badge-ok" : "ddw-tpl-badge-warn"}` },
                    (0, import_react12.createElement)("span", { className: "ddw-dot" }),
                    t(item.health.ok ? "runtimeTemplateHealthOk" : "runtimeTemplateHealthWarn")
                  ),
                  item.boundWorkspaces.length > 0 && (0, import_react12.createElement)(
                    "span",
                    { className: "ddw-tpl-badge ddw-tpl-badge-brand" },
                    t("runtimeTemplateInUse", { n: item.boundWorkspaces.length })
                  )
                )
              ),
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-actions" },
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-control-sm",
                  disabled: busyId === item.id,
                  "data-ddw-tpl-edit": item.id,
                  onClick: () => {
                    void openForEdit(item.id, false);
                  }
                }, t("runtimeTemplateEdit")),
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-icon-btn",
                  disabled: busyId === item.id,
                  title: t("runtimeTemplateCopy"),
                  "aria-label": t("runtimeTemplateCopy"),
                  "data-ddw-tpl-copy": item.id,
                  onClick: () => {
                    void openForEdit(item.id, true);
                  }
                }, (0, import_react12.createElement)(Icon, { name: "copy", size: 14 })),
                editorId && (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-icon-btn",
                  title: t("runtimeTemplateOpenDir"),
                  "aria-label": t("runtimeTemplateOpenDir"),
                  onClick: () => {
                    void openDir(item.id);
                  }
                }, (0, import_react12.createElement)(Icon, { name: "editor", size: 14 })),
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-icon-btn",
                  disabled: busyId === item.id || item.boundWorkspaces.length > 0,
                  title: item.boundWorkspaces.length > 0 ? t("runtimeTemplateInUse", { n: item.boundWorkspaces.length }) : t("runtimeTemplateDelete"),
                  "aria-label": t("runtimeTemplateDelete"),
                  "data-ddw-tpl-delete": item.id,
                  onClick: () => setConfirmDeleteId(item.id)
                }, (0, import_react12.createElement)(Icon, { name: "trash", size: 14 }))
              )
            ),
            item.repositories.length > 0 && (0, import_react12.createElement)(
              "div",
              { className: "ddw-tpl-repo-pills" },
              item.repositories.map((repo) => (0, import_react12.createElement)(
                "span",
                { key: repo.variable, className: "ddw-tpl-repo-pill", title: `${repo.variable} \u2192 ~/${repo.relativePath}` },
                (0, import_react12.createElement)(Icon, { name: "branch", size: 12 }),
                repo.name
              ))
            ),
            item.entries.length > 0 && (0, import_react12.createElement)(
              "div",
              { className: "ddw-tpl-entries" },
              item.entries.map((entry, idx) => (0, import_react12.createElement)(
                "div",
                { key: idx, className: "ddw-tpl-entry-pill" },
                (0, import_react12.createElement)(
                  "span",
                  { className: "ddw-tpl-entry-url", title: `${entry.scheme}://${entry.hostname}:<port>${entry.path}` },
                  (0, import_react12.createElement)(Icon, { name: "external", size: 12 }),
                  `${entry.scheme}://${entry.hostname}:<port>${entry.path}`
                ),
                (0, import_react12.createElement)("span", {
                  className: `ddw-tpl-badge ${entry.hostMapped !== false ? "ddw-tpl-badge-ok" : "ddw-tpl-badge-warn"}`,
                  title: entry.hostMapped === false ? t("runtimeTemplateHostMissingWarn", { host: entry.hostname }) : void 0
                }, t(entry.hostMapped !== false ? "runtimeTemplateHostBadgeOk" : "runtimeTemplateHostBadgeMissing"))
              ))
            ),
            !item.health.ok && (0, import_react12.createElement)(
              "p",
              { className: "ddw-tpl-alert-soft ddw-tpl-alert-warn" },
              [
                item.health.unavailableRepositories.length > 0 && `\u4E0D\u53EF\u7528\u4ED3\u5E93\uFF1A${item.health.unavailableRepositories.map((r) => r.variable).join("\u3001")}`,
                item.health.missingStaticPaths.length > 0 && `\u7F3A\u5931\u9759\u6001\u8DEF\u5F84\uFF1A${item.health.missingStaticPaths.map((s) => s.variable).join("\u3001")}`
              ].filter(Boolean).join("\uFF1B")
            ),
            confirmDeleteId === item.id && (0, import_react12.createElement)(
              "div",
              { className: "ddw-tpl-confirm", role: "alert" },
              (0, import_react12.createElement)("span", null, t("runtimeTemplateDeleteHint", { id: item.id })),
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-actions" },
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-control-sm ddw-tpl-danger",
                  "data-ddw-tpl-delete-confirm": item.id,
                  disabled: busyId === item.id,
                  onClick: () => {
                    void removeTemplate(item.id);
                  }
                }, t("runtimeTemplateDeleteConfirm")),
                (0, import_react12.createElement)("button", {
                  type: "button",
                  className: "ddw-control ddw-control-sm",
                  onClick: () => setConfirmDeleteId(null)
                }, t("runtimeCancel"))
              )
            ),
            item.attachedFiles.length > 0 && (0, import_react12.createElement)(
              "div",
              { className: "ddw-tpl-card-foot" },
              (0, import_react12.createElement)("span", null, t("runtimeTemplateAttached", { files: "" }).replace(/[:：]\s*$/, "")),
              (0, import_react12.createElement)(
                "div",
                { className: "ddw-tpl-chips" },
                item.attachedFiles.map((f) => (0, import_react12.createElement)(
                  "span",
                  { key: f.name, className: "ddw-tpl-chip" },
                  f.kind === "directory" ? `${f.name}/` : f.name
                ))
              )
            )
          ))
        ),
        listState.invalid.length > 0 && (0, import_react12.createElement)(
          "div",
          { className: "ddw-tpl-alert-soft ddw-tpl-alert-err" },
          (0, import_react12.createElement)("p", { style: { margin: "0 0 8px" } }, t("runtimeTemplateInvalidSection")),
          (0, import_react12.createElement)(
            "div",
            { className: "ddw-actions" },
            listState.invalid.map((badId) => (0, import_react12.createElement)("button", {
              key: badId,
              type: "button",
              className: "ddw-control ddw-control-sm",
              onClick: () => {
                void openForEdit(badId, false);
              }
            }, `${badId} \xB7 ${t("runtimeTemplateEdit")}`))
          )
        )
      ),
      pickingImport && (0, import_react12.createElement)(DirectoryPicker, {
        renderFactorySlot,
        t,
        onCancel: () => setPickingImport(false),
        onPick: (pickedPath) => {
          void handleImportPath(pickedPath);
        }
      })
    );
  }

  // src/client/sidebar.js
  var import_react13 = __toESM(require_react(), 1);

  // src/client/recent.css
  var recent_default = '.ddw-recent { box-sizing: border-box; flex: 1 1 0; min-width: 0; padding: 6px 8px; border-top: 1px solid var(--dsw-alias-border-l1); }\n.ddw-recent h2 { margin: 0; flex: none; font-size: 12px; font-weight: 500; color: var(--dsw-alias-label-secondary); }\n.ddw-recent ul { list-style: none; margin: 0; padding: 0; }\n/* \u6D3B\u52A8\u4E0E\u5386\u53F2\u5206\u522B\u6EDA\u52A8\uFF0C\u5386\u53F2\u5148\u8BA9\u51FA\u7A7A\u95F4\uFF1B\u6807\u9898\u59CB\u7EC8\u53EF\u89C1\uFF0C\u6536\u8D77\u540E\u4E0D\u518D\u5360\u7528\u5217\u8868\u9AD8\u5EA6\u3002 */\n.ddw-recent-list {\n  --list-height: max(30dvh, calc(100dvh - 22rem));\n  --toggle-height: 30px;\n  --history-space: 0px;\n  display: flex; flex-direction: column; padding: 0 2px; max-height: var(--list-height);\n}\n.ddw-recent-list:has(> .ddw-recent-groups) { --history-space: min(58px, 10dvh); }\n.ddw-activities,.ddw-recent-groups { overflow-y: auto; overscroll-behavior: contain; }\n.ddw-activities { box-sizing: border-box; flex: none; max-height: calc(var(--list-height) - var(--toggle-height) - var(--history-space) - 4px); padding-bottom: 6px; border-bottom: 1px solid var(--dsw-alias-border-l1); margin-bottom: 4px; }\n.ddw-activities h2 { padding: 5px 7px 2px; }\n.ddw-recent-groups { min-height: 0; }\n.ddw-recent-groups > li + li { margin-top: 5px; }\n.ddw-recent-head { display: flex; align-items: center; }\n.ddw-recent li { min-width: 0; }\n.ddw-recent button { box-sizing: border-box; display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; align-items: center; gap: 8px; width: 100%; min-width: 0; padding: 0 7px; border: 0; border-radius: var(--dsw-radius-md); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: start; cursor: pointer; }\n.ddw-recent .ddw-recent-toggle { grid-template-columns: 1fr auto; height: var(--toggle-height); color: inherit; font-weight: 600; }\n.ddw-recent .ddw-recent-more { flex: 0 0 28px; height: 26px; display: grid; place-items: center; grid-template-columns: 1fr; color: var(--dsw-alias-label-secondary); }\n.ddw-recent button[aria-expanded=false] svg { transform: rotate(-90deg); }\n.ddw-recent .ddw-recent-workspace { grid-template-columns: 16px minmax(0, 1fr); min-height: 26px; font-size: 12px; color: var(--dsw-alias-label-secondary); }\n.ddw-recent .ddw-recent-session { min-height: 29px; font-size: 13px; line-height: 19px; }\n.ddw-recent .ddw-recent-sessions button { grid-template-columns: minmax(0, 1fr) auto; padding-inline-start: 31px; }\n.ddw-recent-sessions .ddw-recent-dot { display: none; }\n.ddw-activities .ddw-recent-session { padding-block: 6px; row-gap: 2px; }\n.ddw-activities button > span.ddw-recent-label { grid-column: 2 / -1; }\n.ddw-activities [data-ddw-activity]:not([data-ddw-activity="running"]) button > span.ddw-recent-label { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; overflow-wrap: anywhere; }\n.ddw-activities .ddw-recent-dot { align-self: start; margin-top: 7px; }\n.ddw-activities .ddw-recent-dot[data-state="running"] { margin-top: 4px; }\n.ddw-activities small { grid-column: 2; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }\n.ddw-recent button:hover:not([aria-disabled]) { background: var(--dsw-alias-interactive-bg-hover); }\n.ddw-recent button[aria-disabled] { cursor: default; }\n.ddw-recent button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }\n.ddw-recent-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.ddw-recent-meta { color: var(--dsw-alias-label-tertiary); font-size: 10px; line-height: 16px; white-space: nowrap; font-variant-numeric: tabular-nums; }\n.ddw-recent-dot { justify-self: center; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); }\n.ddw-recent-dot[data-state="waiting"] { background: var(--dsw-alias-state-warn-primary); }\n.ddw-recent-dot[data-state="unread"] { background: var(--dsw-alias-state-success-primary); }\n.ddw-recent-dot[data-state="failed"] { background: var(--dsw-alias-state-error-primary); }\n.ddw-recent-dot[data-state="running"] { box-sizing: border-box; width: 12px; height: 12px; background: transparent; border: 1px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-label-tertiary); animation: ddw-recent-spin 1.5s linear infinite; }\n@keyframes ddw-recent-spin { to { transform: rotate(1turn); } }\n@media (prefers-reduced-motion: reduce) { .ddw-recent-dot[data-state="running"] { animation: none; } }\n';

  // src/client/sidebar.js
  function makeRememberSession(memory) {
    return function RememberSession({ sessionId, useSession, useSessions, useWorkspaces }) {
      const opened = useSession((state) => state.openState === "open" && !state.blank);
      const visible = useSessions((state) => Boolean(ordinary(state.byId[sessionId])));
      const workspaceId = useWorkspaces((state) => state.archivedSessionIds.includes(sessionId) ? void 0 : state.items.find((workspace) => workspace.sessionIds.includes(sessionId))?.workspaceId);
      (0, import_react13.useEffect)(() => {
        if (!opened || !visible || !workspaceId) return;
        try {
          const key = memoryKey(workspaceId);
          if (window.localStorage.getItem(key) !== sessionId) window.localStorage.setItem(key, sessionId);
        } catch {
          memory.unavailable = true;
        }
      }, [opened, visible, workspaceId, sessionId]);
      return null;
    };
  }
  function nativeWorkspaceStore(ctx) {
    return ctx.slots.entries("sidebar.workspaces").find((entry) => entry.module === "@deepseek-ai/dsh-client-ui-workspace")?.store?.create();
  }
  function normalizeFolderPath(path) {
    return (/^[A-Za-z]:[/\\]/.test(path) || path.startsWith("\\\\") ? path.replaceAll("\\", "/") : path).replace(/\/+$/, "");
  }
  function focusWorkspaceExpansion(ctx, reveal, workspace, workspaces) {
    const native = nativeWorkspaceStore(ctx);
    if (!native) return void 0;
    const { groupBy, groupExpansion } = native.getSnapshot();
    if (groupBy === "flat") return groupBy;
    if (reveal.savedExpansion === null) reveal.savedExpansion = { ...groupExpansion };
    const keepExpanded = /* @__PURE__ */ new Set([workspace.workspaceId]);
    const paths = groupBy === "workspace-tree" ? workspaces.map((item) => ({ id: item.workspaceId, path: normalizeFolderPath(item.path) })) : [];
    if (groupBy === "workspace-tree") {
      const target = normalizeFolderPath(workspace.path);
      for (const parent of paths) {
        if (target !== parent.path && target.startsWith(`${parent.path}/`)) keepExpanded.add(parent.id);
      }
    }
    const toCollapse = /* @__PURE__ */ new Set();
    for (const [key, expanded] of Object.entries(groupExpansion)) {
      if (expanded === true && !keepExpanded.has(key)) toCollapse.add(key);
    }
    if (groupBy === "workspace-tree") {
      for (const parent of paths) {
        if (keepExpanded.has(parent.id) || groupExpansion[parent.id] === false) continue;
        if (paths.some((child) => child.path !== parent.path && child.path.startsWith(`${parent.path}/`))) {
          toCollapse.add(parent.id);
          if (!Object.hasOwn(reveal.savedExpansion, parent.id)) reveal.collapsedDefaults.add(parent.id);
        }
      }
    }
    for (const key of toCollapse) native.actions.setGroupExpanded(key, false);
    for (const key of keepExpanded) {
      if (groupExpansion[key] !== true) native.actions.setGroupExpanded(key, true);
    }
    return groupBy;
  }
  function restoreWorkspaceExpansion(ctx, reveal) {
    if (reveal.savedExpansion === null) return;
    const saved = reveal.savedExpansion;
    const collapsedDefaults = reveal.collapsedDefaults;
    reveal.savedExpansion = null;
    reveal.collapsedDefaults = /* @__PURE__ */ new Set();
    const native = nativeWorkspaceStore(ctx);
    if (!native) return;
    const current = native.getSnapshot().groupExpansion;
    for (const [key, expanded] of Object.entries(saved)) {
      if (current[key] !== expanded) native.actions.setGroupExpanded(key, expanded);
    }
    for (const key of collapsedDefaults) {
      if (current[key] === false) native.actions.setGroupExpanded(key, true);
    }
  }
  function queueSidebarReveal(ctx, reveal, workspace, workspaces, sessionId) {
    const groupBy = focusWorkspaceExpansion(ctx, reveal, workspace, workspaces);
    if (!groupBy) return;
    reveal.current = { sessionId, row: groupBy === "flat" ? `session:${sessionId}` : `workspace:${workspace.workspaceId}` };
    reveal.focused = true;
  }
  function makeOpenWorkspace(ctx, memory, reveal, editorNavigation) {
    return async (workspaceId, sessionId) => {
      const { items, archivedSessionIds, pinnedSessionIds } = ctx.workspaces.list.getSnapshot();
      const workspace = items.find((item) => item.workspaceId === workspaceId);
      if (!workspace) throw new Error("Workspace no longer registered");
      const rows = workspaceSessions(workspace, ctx.sessions.list.getSnapshot().byId, new Set(archivedSessionIds));
      const explicit = sessionId !== void 0;
      let target;
      if (explicit) {
        target = rows.find((row) => row.id === sessionId);
        if (!target) throw new Error("Session no longer available in the workspace");
      } else {
        let lastId;
        try {
          lastId = window.localStorage.getItem(memoryKey(workspaceId)) ?? window.localStorage.getItem(legacyMemoryKey(workspaceId));
        } catch {
          memory.unavailable = true;
        }
        target = firstSession(rows, lastId, pinnedSessionIds);
      }
      const beforeOpen = (targetId) => {
        queueSidebarReveal(ctx, reveal, workspace, items, targetId);
        if (!explicit) editorNavigation.enter?.(workspaceId, targetId);
      };
      try {
        if (target) {
          beforeOpen(target.id);
          ctx.uiWorkspace.openSession(target.id);
        } else await ctx.uiWorkspace.openWorkspace(workspaceId, beforeOpen);
      } catch (error) {
        reveal.current = null;
        if (!explicit) editorNavigation.cancel?.();
        throw error;
      }
    };
  }
  function focusedWorkspaceStyles(workspaceId, groupBy, flatSessionKey) {
    if (!workspaceId) return null;
    const list = "[data-sidebar-list-area]";
    const row = (key) => `[data-row-key="${CSS.escape(key)}"]`;
    if (groupBy === "flat") {
      const sessionIds = flatSessionKey ? flatSessionKey.split("\0") : [];
      const memberRows = sessionIds.map((id) => row(`session:${id}`)).join(",");
      const otherSession = memberRows ? `[data-row-key^="session:"]:not(:is(${memberRows}))` : '[data-row-key^="session:"]';
      return `${list} [role="tree"] > :is(${otherSession}, span:has(> ${otherSession})) { display: none; }`;
    }
    const activeGroup = row(`workspace:${workspaceId}`);
    const anyGroup = '[data-row-key^="workspace:"]';
    const groupHeader = `> ${anyGroup}, > span > ${anyGroup}`;
    if (groupBy === "workspace-tree") {
      return `${list} :is([role="tree"], [role="group"]) > div:has(${groupHeader}):not(:has(${activeGroup})),
      ${list} :is([role="tree"], [role="group"]) > div:has(> [role="group"] ${activeGroup}) > :not([role="group"]) { display: none; }`;
    }
    return `${list} [role="tree"] > div:has(${groupHeader}):not(:has(> ${activeGroup}, > span > ${activeGroup})) { display: none; }`;
  }
  function useNativeGroupBy(ctx) {
    const subscribe = (0, import_react13.useMemo)(() => (listener) => {
      let stopStore;
      const bind = () => {
        stopStore?.();
        const native = nativeWorkspaceStore(ctx);
        stopStore = native ? native.subscribe(listener) : void 0;
      };
      bind();
      const stopSlot = ctx.slots.subscribe("sidebar.workspaces", () => {
        bind();
        listener();
      });
      return () => {
        stopSlot();
        stopStore?.();
      };
    }, [ctx]);
    return (0, import_react13.useSyncExternalStore)(subscribe, () => nativeWorkspaceStore(ctx)?.getSnapshot().groupBy ?? "workspace");
  }
  function recentTimeLabel(at, now, t) {
    const minutes = Math.floor((now - at) / 6e4);
    if (minutes < 1) return t("recentTime.now");
    if (minutes < 60) return t("recentTime.minutes", { n: minutes });
    if (minutes < 24 * 60) return t("recentTime.hours", { n: Math.floor(minutes / 60) });
    const days = Math.floor(minutes / (24 * 60));
    if (days < 30) return t("recentTime.days", { n: days });
    if (days < 365) return t("recentTime.months", { n: Math.floor(days / 30) });
    return t("recentTime.years", { n: Math.floor(days / 365) });
  }
  function RecentWorkspace({ card, opening, select, sessionButton, t }) {
    const [expanded, setExpanded] = (0, import_react13.useState)(false);
    const { workspaceId, title } = card.workspace;
    const idle = card.rows.filter((row) => row.state === "idle").sort((a, b) => b.updatedAt - a.updatedAt);
    const action = t(expanded ? "lessSessions" : "moreSessions", { name: title, n: idle.length - 1 });
    return (0, import_react13.createElement)(
      "li",
      null,
      (0, import_react13.createElement)(
        "div",
        { className: "ddw-recent-head" },
        (0, import_react13.createElement)("button", {
          type: "button",
          className: "ddw-recent-workspace",
          title,
          "aria-disabled": opening || void 0,
          onClick: () => {
            void select(workspaceId);
          }
        }, (0, import_react13.createElement)(Icon, { name: "folder", size: 14 }), (0, import_react13.createElement)("span", { className: "ddw-recent-label" }, title)),
        idle.length > 1 && (0, import_react13.createElement)("button", {
          type: "button",
          className: "ddw-recent-more",
          "data-ddw-more": workspaceId,
          title: action,
          "aria-label": action,
          "aria-expanded": expanded,
          onClick: () => setExpanded(!expanded)
        }, (0, import_react13.createElement)(Icon, { name: "chevronDown", size: 14 }))
      ),
      idle.length > 0 && (0, import_react13.createElement)(
        "ul",
        { className: "ddw-recent-sessions", "aria-label": title },
        (expanded ? idle : [idle[0]]).map((row) => sessionButton(card, row, false))
      )
    );
  }
  function RecentWorkspaces({ useSessions, useWorkspaces, useSessionStatus, currentWorkspaceId, openWorkspace, notify, t }) {
    const workspaces = useWorkspaces((state) => state.items);
    const archived = useWorkspaces((state) => state.archivedSessionIds);
    const summaries = useSessions((state) => state.byId);
    const statuses = useSessionStatus((state) => state);
    const cards = (0, import_react13.useMemo)(() => buildBoard(workspaces.filter((item) => item.workspaceId !== currentWorkspaceId), summaries, statuses, archived).filter((card) => card.latest).sort((a, b) => b.latest.updatedAt - a.latest.updatedAt), [workspaces, summaries, archived, statuses, currentWorkspaceId]);
    const [opening, setOpening] = (0, import_react13.useState)(false);
    const [collapsed, setCollapsed] = (0, import_react13.useState)(() => {
      try {
        return window.localStorage.getItem(recentCollapsedKey) === "1";
      } catch {
        return false;
      }
    });
    function toggleRecent() {
      setCollapsed(!collapsed);
      try {
        if (collapsed) window.localStorage.removeItem(recentCollapsedKey);
        else window.localStorage.setItem(recentCollapsedKey, "1");
      } catch {
        notify(t("recentSaveError"));
      }
    }
    async function select(workspaceId, sessionId) {
      if (opening) return;
      setOpening(true);
      try {
        await openWorkspace(workspaceId, sessionId);
      } catch {
        notify(t("openFailed"));
      } finally {
        setOpening(false);
      }
    }
    if (!cards.length) return null;
    const title = t("recentWorkspaces");
    const now = Date.now();
    function sessionButton(card, row, showGroup) {
      const time = recentTimeLabel(row.updatedAt, now, t);
      const description = [card.title, row.title, row.state !== "idle" && t(row.state), time].filter(Boolean).join(" \xB7 ");
      return (0, import_react13.createElement)("li", { key: row.id }, (0, import_react13.createElement)(
        "button",
        {
          type: "button",
          className: "ddw-recent-session",
          title: description,
          "aria-label": description,
          "aria-disabled": opening || void 0,
          "data-ddw-session-id": row.id,
          onClick: () => {
            void select(card.workspace.workspaceId, row.id);
          }
        },
        (0, import_react13.createElement)("span", { className: "ddw-recent-dot", "data-state": row.state, "aria-hidden": true }),
        (0, import_react13.createElement)("span", { className: "ddw-recent-label" }, row.title),
        showGroup && (0, import_react13.createElement)("small", { className: "ddw-recent-label" }, card.title),
        (0, import_react13.createElement)("time", { className: "ddw-recent-meta", dateTime: new Date(row.updatedAt).toISOString() }, time)
      ));
    }
    const groups = ["waiting", "failed", "unread", "running"].map((state) => {
      const matches = matchingSessions(cards, state);
      if (!matches.length) return null;
      return (0, import_react13.createElement)(
        "section",
        { key: state, "data-ddw-activity": state },
        (0, import_react13.createElement)("h2", null, t(`count.${state}`, { n: matches.length })),
        (0, import_react13.createElement)("ul", null, matches.map(({ card, row }) => sessionButton(card, row, true)))
      );
    }).filter(Boolean);
    return (0, import_react13.createElement)(
      "nav",
      { className: "ddw-recent", "aria-label": title, "aria-busy": opening || void 0 },
      (0, import_react13.createElement)("style", null, recent_default),
      (0, import_react13.createElement)(
        "div",
        { className: "ddw-recent-list" },
        groups.length > 0 && (0, import_react13.createElement)("div", { className: "ddw-activities" }, groups),
        (0, import_react13.createElement)("h2", null, (0, import_react13.createElement)("button", {
          type: "button",
          className: "ddw-recent-toggle",
          "aria-expanded": !collapsed,
          onClick: toggleRecent
        }, title, (0, import_react13.createElement)(Icon, { name: "chevronDown", size: 14 }))),
        !collapsed && (0, import_react13.createElement)("ul", { className: "ddw-recent-groups" }, cards.slice(0, 5).map((card) => (0, import_react13.createElement)(RecentWorkspace, {
          key: card.key,
          card,
          opening,
          select,
          sessionButton,
          t
        })))
      )
    );
  }
  function makeWorkspaceSidebar(ctx, reveal, openWorkspace, notify) {
    return function WorkspaceSidebar({ wide, usePanelInfo, useSessions, useWorkspaces, useSessionStatus, t }) {
      const activePanel = usePanelInfo((state) => state.activePanelId);
      const visible = wide && activePanel === null;
      const groupBy = useNativeGroupBy(ctx);
      const memberId = useSessions((state) => visible ? focusedSessionId(state) : void 0);
      const workspaceId = useWorkspaces((state) => memberId === void 0 ? void 0 : state.items.find((item) => item.sessionIds.includes(memberId))?.workspaceId);
      const scopedId = reveal.focused ? workspaceId : void 0;
      const flatSessionKey = useWorkspaces((state) => groupBy === "flat" && scopedId ? state.items.find((item) => item.workspaceId === scopedId)?.sessionIds.join("\0") ?? "" : "");
      const scopeStyles = (0, import_react13.useMemo)(
        () => focusedWorkspaceStyles(scopedId, groupBy, flatSessionKey),
        [scopedId, groupBy, flatSessionKey]
      );
      (0, import_react13.useEffect)(() => {
        if (!visible || !scopedId || groupBy === "flat") return;
        const items = ctx.workspaces.list.getSnapshot().items;
        const workspace = items.find((item) => item.workspaceId === scopedId);
        if (workspace) focusWorkspaceExpansion(ctx, reveal, workspace, items);
      }, [visible, scopedId, groupBy]);
      const target = reveal.current;
      const current = useSessions((state) => target !== null && (state.byId[target.sessionId]?.retainedBy.mainView ?? 0) > 0);
      (0, import_react13.useEffect)(() => {
        if (!wide || activePanel !== null || !current || reveal.current !== target) return;
        const viewport = document.querySelector("[data-sidebar-scrollport]");
        if (!viewport) return;
        let frame;
        const scroll = () => {
          frame = void 0;
          const list = viewport.querySelector("[data-sidebar-list-area]");
          if (!list) return;
          observer.disconnect();
          if (reveal.current !== target) return;
          reveal.current = null;
          list.querySelector(`[data-row-key="${CSS.escape(target.row)}"]`)?.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        };
        const schedule = () => {
          frame ??= window.requestAnimationFrame(scroll);
        };
        const observer = new MutationObserver(schedule);
        observer.observe(viewport, { childList: true, subtree: true });
        schedule();
        return () => {
          observer.disconnect();
          if (frame !== void 0) window.cancelAnimationFrame(frame);
        };
      }, [wide, activePanel, current, target]);
      return visible ? (0, import_react13.createElement)(
        import_react13.Fragment,
        null,
        scopeStyles && (0, import_react13.createElement)("style", null, scopeStyles),
        (0, import_react13.createElement)(RecentWorkspaces, {
          useSessions,
          useWorkspaces,
          useSessionStatus,
          currentWorkspaceId: workspaceId,
          openWorkspace,
          notify,
          t
        })
      ) : null;
    };
  }

  // src/client/workspace-details.js
  var import_react14 = __toESM(require_react(), 1);
  var stages = ["development", "testing", "release", "done"];
  var prefsKey = "dsh-panel.workspaces";
  var layoutKey = "dsh-panel.layout";
  function validLink(link) {
    if (!link) return true;
    try {
      const url = new URL(link);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  }
  function readDetails() {
    const raw = window.localStorage.getItem(prefsKey);
    if (raw === null) return {};
    const items = JSON.parse(raw);
    if (!items || typeof items !== "object" || Array.isArray(items) || !Object.values(items).every((item) => stages.includes(item?.stage) && typeof item.note === "string" && typeof item.link === "string" && validLink(item.link) && typeof item.archived === "boolean")) throw new Error("Invalid workspace details");
    return items;
  }
  function useWorkspaceDetails() {
    const [details, setDetails] = (0, import_react14.useState)(() => {
      try {
        return readDetails();
      } catch {
        return null;
      }
    });
    const [layout, setLayout] = (0, import_react14.useState)(() => {
      try {
        return window.localStorage.getItem(layoutKey) === "list" ? "list" : "grid";
      } catch {
        return "grid";
      }
    });
    const [layoutError, setLayoutError] = (0, import_react14.useState)(false);
    function changeLayout(value) {
      setLayout(value);
      try {
        window.localStorage.setItem(layoutKey, value);
        setLayoutError(false);
      } catch {
        setLayoutError(true);
      }
    }
    function save(id, value) {
      const current = readDetails();
      if (!details || JSON.stringify(current[id]) !== JSON.stringify(details[id])) throw new Error("Workspace details changed");
      const next = { ...current, [id]: value };
      window.localStorage.setItem(prefsKey, JSON.stringify(next));
      setDetails(next);
    }
    return { details, layout, layoutError, changeLayout, save };
  }
  function WorkspaceDetails({ card, value, onSave, onClose, t, children }) {
    const dialog = (0, import_react14.useRef)(null);
    const [stage, setStage] = (0, import_react14.useState)(value?.stage ?? "development");
    const [note, setNote] = (0, import_react14.useState)(value?.note ?? "");
    const [link, setLink] = (0, import_react14.useState)(value?.link ?? "");
    const [archived, setArchived] = (0, import_react14.useState)(value?.archived ?? false);
    const [failed, setFailed] = (0, import_react14.useState)(false);
    const valid = validLink(link.trim());
    (0, import_react14.useEffect)(() => {
      const element = dialog.current;
      element?.showModal();
      return () => element?.close();
    }, []);
    function submit(event) {
      event.preventDefault();
      if (!valid) return;
      try {
        onSave(card.workspace.workspaceId, { stage, note: note.trim(), link: link.trim(), archived });
      } catch {
        setFailed(true);
        return;
      }
      onClose();
    }
    return (0, import_react14.createElement)(
      "dialog",
      { ref: dialog, className: "ddw-details", "aria-labelledby": "ddw-details-title", onCancel: onClose },
      (0, import_react14.createElement)(
        "header",
        null,
        (0, import_react14.createElement)("span", { className: "ddw-folder" }, (0, import_react14.createElement)(Icon, { name: "folder", size: 20 })),
        (0, import_react14.createElement)(
          "div",
          null,
          (0, import_react14.createElement)("h2", { id: "ddw-details-title" }, card.title),
          (0, import_react14.createElement)("p", { className: "ddw-meta ddw-ellipsis", title: card.workspace.path }, card.workspace.path)
        ),
        (0, import_react14.createElement)("button", { type: "button", className: "ddw-control ddw-icon-btn", "aria-label": t("gitClose"), onClick: onClose }, (0, import_react14.createElement)(Icon, { name: "close" }))
      ),
      (0, import_react14.createElement)(
        "div",
        { className: "ddw-details-body" },
        (0, import_react14.createElement)(
          "form",
          { id: "ddw-edit", onSubmit: submit, "data-ddw-details": true },
          (0, import_react14.createElement)(
            "div",
            { className: "ddw-field-grid" },
            (0, import_react14.createElement)("label", null, t("workspaceStage"), (0, import_react14.createElement)(
              "span",
              { className: "ddw-stage" },
              (0, import_react14.createElement)(
                "select",
                { name: "stage", value: stage, onChange: (e) => setStage(e.target.value) },
                stages.map((key) => (0, import_react14.createElement)("option", { key, value: key }, t(`stage.${key}`)))
              ),
              (0, import_react14.createElement)(Icon, { name: "chevronDown", size: 14 })
            )),
            (0, import_react14.createElement)(
              "div",
              { className: "ddw-task-link" },
              (0, import_react14.createElement)("label", null, t("workspaceLink"), (0, import_react14.createElement)("input", {
                type: "url",
                name: "link",
                value: link,
                placeholder: "https://",
                "aria-invalid": !valid || void 0,
                "aria-describedby": valid ? void 0 : "ddw-link-error",
                onChange: (e) => setLink(e.target.value)
              })),
              !valid && (0, import_react14.createElement)("span", { id: "ddw-link-error", className: "ddw-error" }, t("invalidLink")),
              valid && link.trim() && (0, import_react14.createElement)("a", { href: link.trim(), target: "_blank", rel: "noopener noreferrer", title: t("openLink"), "aria-label": t("openLink") }, (0, import_react14.createElement)(Icon, { name: "external", size: 14 }))
            )
          ),
          (0, import_react14.createElement)("label", null, t("workspaceNote"), (0, import_react14.createElement)("textarea", { name: "note", rows: 2, value: note, placeholder: t("notePlaceholder"), onChange: (e) => setNote(e.target.value) })),
          (0, import_react14.createElement)(
            "label",
            { className: "ddw-archive" },
            (0, import_react14.createElement)("input", { type: "checkbox", name: "archive", checked: archived, onChange: (e) => setArchived(e.target.checked) }),
            t("archiveWorkspace"),
            (0, import_react14.createElement)("span", { className: "ddw-meta" }, t("archiveHint"))
          )
        ),
        children
      ),
      (0, import_react14.createElement)(
        "footer",
        { className: "ddw-actions" },
        failed ? (0, import_react14.createElement)("span", { role: "alert", className: "ddw-error" }, t("detailsSaveError")) : (0, import_react14.createElement)("span", { className: "ddw-meta" }, t("detailsLocal")),
        (0, import_react14.createElement)("button", { type: "button", className: "ddw-control", onClick: onClose }, t("gitCancel")),
        (0, import_react14.createElement)("button", { type: "submit", form: "ddw-edit", disabled: !valid, className: "ddw-control ddw-primary" }, t("saveDetails"))
      )
    );
  }

  // src/client/usage.js
  var import_react15 = __toESM(require_react(), 1);

  // src/client/usage.css
  var usage_default = ".ddw-usage { display: grid; gap: 10px; min-width: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }\n.ddw-usage-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; color: var(--dsw-alias-label-primary); font-size: 14px; }\n.ddw-usage [data-ddw-usage-total] { margin-inline-start: auto; }\n.ddw-usage-warning { color: var(--dsw-alias-state-warn-primary); }\n.ddw-usage dl { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; padding-block: 12px; row-gap: 14px; border-radius: 10px; background: var(--dsw-alias-bg-base); }\n.ddw-usage dl > div { padding-inline: 14px; }\n.ddw-usage dl > div + div { border-inline-start: 1px solid var(--dsw-alias-border-l2); }\n.ddw-usage dd { margin: 3px 0 0; color: var(--dsw-alias-label-primary); font-size: 15px; font-weight: 600; }\n@container (max-width: 500px) {\n  .ddw-usage dl { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n  .ddw-usage dl > div:nth-child(odd) { border: none; }\n  .ddw-usage [data-ddw-usage-total] { width: 100%; }\n}\n";

  // src/client/usage.js
  var buckets = ["uncachedInputTokens", "cacheReadTokens", "cacheWriteTokens", "outputTokens"];
  function workspaceUsage(rows, summaries) {
    const totals = Object.fromEntries(buckets.map((key) => [key, 0n]));
    let covered = 0;
    let zero = 0;
    for (const { id } of rows) {
      const usage = summaries[id]?.projectionValues?.tokenUsage;
      if (!usage || !buckets.every((key) => Number.isSafeInteger(usage[key]) && usage[key] >= 0)) continue;
      if (buckets.every((key) => usage[key] === 0)) {
        zero++;
        continue;
      }
      for (const key of buckets) totals[key] += BigInt(usage[key]);
      covered++;
    }
    const count = rows.length;
    const state = !count ? "empty" : !covered ? "unavailable" : covered === count ? "ready" : "partial";
    const total = covered ? buckets.reduce((sum, key) => sum + totals[key], 0n) : null;
    return { state, count, covered, zero, missing: count - covered - zero, totals, total };
  }
  function Usage({ card, summaries, t }) {
    const { state, count, covered, zero, missing, totals, total } = workspaceUsage(card.rows, summaries);
    const title = t("usageTitle");
    return (0, import_react15.createElement)(
      "section",
      { className: "ddw-usage", "data-ddw-usage": state, "aria-label": title },
      (0, import_react15.createElement)("style", null, usage_default),
      (0, import_react15.createElement)(
        "div",
        { className: "ddw-usage-head" },
        (0, import_react15.createElement)(Icon, { name: "activity" }),
        (0, import_react15.createElement)("strong", null, title),
        state === "ready" && (0, import_react15.createElement)("span", { className: "ddw-meta" }, t("usageCoverage", { covered, count })),
        total !== null && (0, import_react15.createElement)("strong", { "data-ddw-usage-total": String(total) }, t("usageTotal", { n: total.toLocaleString() }))
      ),
      count === 0 ? (0, import_react15.createElement)("span", null, t("usageEmpty")) : state !== "ready" && (0, import_react15.createElement)("span", { className: "ddw-usage-warning" }, [
        covered ? t("usageCoverage", { covered, count }) : t("usageUnavailable"),
        missing > 0 && t("usageMissing", { n: missing }),
        zero > 0 && t("usageZero", { n: zero })
      ].filter(Boolean).join(" \xB7 ")),
      total !== null && (0, import_react15.createElement)("dl", null, buckets.map((key) => (0, import_react15.createElement)(
        "div",
        { key },
        (0, import_react15.createElement)("dt", null, t(`usage.${key}`)),
        (0, import_react15.createElement)("dd", null, totals[key].toLocaleString())
      ))),
      (0, import_react15.createElement)("span", null, t("usageScope"))
    );
  }

  // src/client/overview.js
  function Card({ card, ready, opening, pinned, onOpen, onFilter, onGit, detail, getTriggerProps, renderFactorySlot, editorButton, t, formatDate, gitStatus, gitError }) {
    const { workspace, latest, counts } = card;
    const target = { kind: panel, value: { key: card.key, workspaceId: workspace.workspaceId } };
    const opener = `${panel}:${card.key}`;
    const actual = (gitStatus ?? []).filter((item) => !item.unavailable);
    const branches = [...new Set(actual.map((item) => item.branch).filter(Boolean))];
    const dirty = actual.filter((item) => item.dirty).length;
    const failed = (gitStatus?.length ?? 0) - actual.length;
    const ahead = actual.reduce((sum, item) => sum + (item.ahead || 0), 0);
    const behind = actual.reduce((sum, item) => sum + (item.behind || 0), 0);
    const repoLabel = [
      actual.length > 0 && t("repos", { n: actual.length }),
      branches.length > 1 ? t("branches", { n: branches.length }) : branches[0]
    ].filter(Boolean).join(" \xB7 ");
    const changes = [dirty > 0 && t("dirtyCount", { n: dirty }), ahead > 0 && `\u2191${ahead}`, behind > 0 && `\u2193${behind}`].filter(Boolean).join(" \xB7 ");
    const failure = gitError ? t("gitUnavailable") : failed > 0 && t("gitFailedCount", { n: failed });
    const subtitle = [repoLabel, changes, failure].filter(Boolean).join(" \xB7 ");
    const canOpen = ready && opening === null;
    return (0, import_react16.createElement)(
      "article",
      {
        className: "ddw-card",
        "data-pinned": pinned,
        ...getTriggerProps(target, { tabIndex: -1 }, opener)
      },
      (0, import_react16.createElement)(
        "button",
        {
          type: "button",
          className: "ddw-card-head",
          "data-ddw-card": true,
          "data-linked": true,
          "data-workspace-id": workspace.workspaceId,
          "aria-disabled": !canOpen || void 0,
          title: card.title,
          onClick: () => {
            if (canOpen) void onOpen(card);
          }
        },
        (0, import_react16.createElement)("span", { className: "ddw-folder" }, (0, import_react16.createElement)(Icon, { name: pinned ? "pin" : "folder" })),
        (0, import_react16.createElement)("span", { className: "ddw-card-title ddw-ellipsis" }, card.title)
      ),
      (0, import_react16.createElement)(
        "div",
        { className: "ddw-card-tools", "data-ddw-tools": workspace.workspaceId },
        editorButton,
        renderFactorySlot("contextMenu.button", { target, opener, label: `${t("cardActions")} \xB7 ${card.title}`, size: "sm" })
      ),
      gitStatus?.length || gitError ? (0, import_react16.createElement)(
        "button",
        {
          type: "button",
          className: "ddw-inline ddw-card-git ddw-meta",
          "aria-haspopup": "dialog",
          title: `${t("gitAction")} \xB7 ${subtitle}`,
          onClick: () => onGit(workspace.workspaceId)
        },
        (0, import_react16.createElement)(Icon, { name: "branch", size: 14 }),
        repoLabel && (0, import_react16.createElement)("span", { className: "ddw-ellipsis" }, repoLabel),
        changes && (0, import_react16.createElement)("span", { className: "ddw-changes" }, changes),
        failure && (0, import_react16.createElement)("span", { className: "ddw-error" }, failure)
      ) : (0, import_react16.createElement)("span", { className: "ddw-meta ddw-ellipsis", title: workspace.path }, gitStatus ? workspace.path : t("gitLoading")),
      (0, import_react16.createElement)(
        "span",
        { className: "ddw-card-stats" },
        (0, import_react16.createElement)(Icon, { name: "chat", size: 14 }),
        opening === card.key ? (0, import_react16.createElement)("span", { role: "status" }, t("opening")) : ready ? (0, import_react16.createElement)("span", null, t("sessions", { n: card.rows.length }), (0, import_react16.createElement)(Summary, {
          counts,
          t,
          disabled: !canOpen,
          onSelect: (state) => {
            if (counts[state] === 1) void onOpen(card, card.rows.find((row) => row.state === state).id);
            else onFilter(state, card.key);
          }
        })) : t("syncing"),
        detail && (0, import_react16.createElement)("span", { className: "ddw-git-chip" }, t(`stage.${detail.archived ? "archived" : detail.stage}`))
      ),
      detail?.note && (0, import_react16.createElement)("span", { className: "ddw-note ddw-meta ddw-ellipsis", title: detail.note }, detail.note),
      (0, import_react16.createElement)(
        "span",
        { className: "ddw-latest" },
        ready && latest ? (0, import_react16.createElement)("span", { className: "ddw-ellipsis", title: `${t("latest")}: ${latest.title}` }, latest.title) : (0, import_react16.createElement)("span", null, ready ? t("noSessions") : "\xA0"),
        ready && latest && (0, import_react16.createElement)("time", { dateTime: new Date(latest.updatedAt).toISOString() }, formatDate(latest.updatedAt))
      )
    );
  }
  function SessionResults({ results, t, formatDate, onOpen, opening }) {
    return (0, import_react16.createElement)(
      "section",
      { className: "ddw-group ddw-results" },
      (0, import_react16.createElement)("div", { className: "ddw-section-head" }, (0, import_react16.createElement)("h2", null, t("sessionResults", { n: results.length }))),
      results.map(({ card, row }) => (0, import_react16.createElement)(
        "button",
        {
          key: row.id,
          type: "button",
          className: "ddw-result",
          disabled: opening !== null,
          "data-ddw-session-id": row.id,
          onClick: () => {
            void onOpen(card, row.id);
          }
        },
        (0, import_react16.createElement)("span", { className: "ddw-meta ddw-ellipsis" }, card.title),
        (0, import_react16.createElement)("span", { className: "ddw-ellipsis", title: row.title }, row.title),
        row.state !== "idle" && (0, import_react16.createElement)(Badge, { state: row.state }, t(row.state)),
        (0, import_react16.createElement)("time", { dateTime: new Date(row.updatedAt).toISOString() }, formatDate(row.updatedAt)),
        (0, import_react16.createElement)(Icon, { name: "next", size: 14 })
      ))
    );
  }
  function makeOverview(ctx, memory, reveal, cardPins, editorPreference, editorNavigation, cardMenu, openWorkspace, switcher) {
    const creation = createWorkspaceOperation();
    return function Overview({ useSessions, useWorkspaces, useSessionStatus, useContextMenu, renderFactorySlot, t }) {
      const { getTriggerProps } = useContextMenu();
      const pinState = (0, import_react16.useSyncExternalStore)(cardPins.subscribe, cardPins.getSnapshot);
      const editorState = (0, import_react16.useSyncExternalStore)(editorPreference.subscribe, editorPreference.getSnapshot);
      const editor = editorNavigation.open && editorState.available.find((item) => item.id === editorState.selected);
      const workspaces = useWorkspaces((state) => state.items);
      const workspacePhase = useWorkspaces((state) => state.phase);
      const workspaceError = useWorkspaces((state) => state.state === "error");
      const archived = useWorkspaces((state) => state.archivedSessionIds);
      const git = useBoardGit(workspaces, workspacePhase === "ready");
      const preferences = useWorkspaceDetails();
      const [stage, setStage] = (0, import_react16.useState)("all");
      const [detailsId, setDetailsId] = (0, import_react16.useState)(null);
      const summaries = useSessions((state) => state.byId);
      const sessionsReady = useSessions((state) => state.phase === "ready");
      const statuses = useSessionStatus((state) => state);
      const [query, setQuery] = (0, import_react16.useState)("");
      const [filter, setFilter] = (0, import_react16.useState)({ state: "all" });
      const [opening, setOpening] = (0, import_react16.useState)(null);
      const [openFailed, setOpenFailed] = (0, import_react16.useState)(false);
      const [screen, setScreen] = (0, import_react16.useState)("board");
      const [gitCardId, setGitCardId] = (0, import_react16.useState)(null);
      const boardRef = (0, import_react16.useRef)(null);
      const searchRef = (0, import_react16.useRef)(null);
      const showCreator = screen === "create";
      const showCatalog = screen === "catalog";
      const showRuntimeTemplates = screen === "runtime-templates";
      const showSubPage = showCatalog || showRuntimeTemplates;
      const [copyIntent, setCopyIntent] = (0, import_react16.useState)(null);
      const [creationOpenFailed, setCreationOpenFailed] = (0, import_react16.useState)(false);
      const operation = (0, import_react16.useSyncExternalStore)(creation.subscribe, creation.getSnapshot);
      const origin = (0, import_react16.useRef)(/* @__PURE__ */ Symbol());
      const createTrigger = (0, import_react16.useRef)(null);
      const catalogTrigger = (0, import_react16.useRef)(null);
      const runtimeTemplatesTrigger = (0, import_react16.useRef)(null);
      const autoOpened = (0, import_react16.useRef)(null);
      const { active: locale } = ctx.locale.getLocale();
      const formatDate = (0, import_react16.useMemo)(() => new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format, [locale]);
      const initialLoading = workspacePhase !== "ready" && !workspaceError;
      function beginCreation(intent, trigger) {
        if (creation.getSnapshot()?.state === "creating") return;
        createTrigger.current = trigger;
        creation.clear();
        setOpenFailed(false);
        setCreationOpenFailed(false);
        setCopyIntent(intent);
        setScreen("create");
      }
      (0, import_react16.useEffect)(() => {
        if (screen === "board" && createTrigger.current) {
          createTrigger.current.focus({ preventScroll: true });
          createTrigger.current = null;
        }
      }, [screen]);
      function showGit(id) {
        setGitCardId(id);
        void git.refresh(id, true, readStoredTarget(id));
      }
      (0, import_react16.useEffect)(() => {
        if (screen !== "board") return;
        cardMenu.details = setDetailsId;
        cardMenu.copy = (workspaceId) => beginCreation(
          { workspaceId },
          boardRef.current?.querySelector(`[data-ddw-tools="${CSS.escape(workspaceId)}"] [aria-haspopup="menu"]`)
        );
        cardMenu.git = showGit;
        return () => {
          cardMenu.details = cardMenu.copy = cardMenu.git = null;
        };
      }, [screen]);
      (0, import_react16.useEffect)(() => {
        if (operation?.state !== "ready" || operation.owner !== origin.current) return;
        if (operation.targetWarning) ctx.contextMenus.notify(t("templateTargetWarning", { name: operation.name }));
        setScreen("board");
        setQuery("");
        setFilter({ state: "all" });
        setStage("all");
      }, [operation]);
      (0, import_react16.useEffect)(() => {
        if (operation?.state !== "ready" || operation.owner !== origin.current || operation.metadataWarning || operation.runtimeBindingWarning) return;
        const id = operation.workspace.workspaceId;
        if (autoOpened.current === id || ctx.layout.panelInfo.getSnapshot().activePanelId !== panel) return;
        const workspace = workspaces.find((item) => item.workspaceId === id);
        if (!workspace) return;
        autoOpened.current = id;
        void ctx.uiWorkspace.openWorkspace(id, (sessionId) => queueSidebarReveal(ctx, reveal, workspace, workspaces, sessionId)).then(
          () => {
            if (creation.getSnapshot() === operation) creation.clear();
          },
          () => {
            if (creation.getSnapshot() === operation) setCreationOpenFailed(true);
          }
        );
      }, [operation, workspaces]);
      const board = (0, import_react16.useMemo)(
        () => buildBoard(workspaces, summaries, statuses, archived),
        [workspaces, summaries, statuses, archived]
      );
      const cards = board.filter((card) => {
        const info = preferences.details?.[card.workspace.workspaceId];
        if (stage === "archived") return info?.archived;
        return !info?.archived && (stage === "all" || (info?.stage ?? "development") === stage);
      });
      const detailsCard = board.find((card) => card.workspace.workspaceId === detailsId);
      (0, import_react16.useEffect)(() => {
        if (detailsId === null) return;
        return () => {
          const trigger = boardRef.current?.querySelector(`[data-ddw-tools="${CSS.escape(detailsId)}"] [aria-haspopup="menu"]`);
          if (trigger) trigger.focus({ preventScroll: true });
          else searchRef.current?.focus();
        };
      }, [detailsId]);
      (0, import_react16.useEffect)(() => {
        cardMenu.hasRepos = (id) => git.states.get(id)?.rows?.length !== 0;
        return () => {
          cardMenu.hasRepos = null;
        };
      }, [git.states]);
      const term = query.trim().toLowerCase();
      const activeFilter = activeStates.includes(filter.state);
      const scoped = filter.key && cards.find((card) => card.key === filter.key);
      const dirtyCards = cards.filter((card) => git.states.get(card.workspace.workspaceId)?.rows?.some((repo) => !repo.unavailable && repo.dirty));
      const aheadCards = cards.filter((card) => git.states.get(card.workspace.workspaceId)?.rows?.some((repo) => !repo.unavailable && repo.ahead > 0));
      const gitFilterActive = filter.state === "dirty" || filter.state === "ahead";
      const unchecked = gitFilterActive ? cards.filter((card) => {
        const status = git.states.get(card.workspace.workspaceId);
        return status?.error || status?.rows?.some((repo) => repo.unavailable);
      }).length : 0;
      const candidates = filter.state === "dirty" ? dirtyCards : filter.state === "ahead" ? aheadCards : scoped ? [scoped] : cards;
      const filtered = candidates.filter((card) => {
        const repos = git.states.get(card.workspace.workspaceId)?.rows ?? [];
        return [card.title, card.workspace.path, preferences.details?.[card.workspace.workspaceId]?.note, ...repos.flatMap((repo) => [repo.name, repo.branch])].some((value) => value?.toLowerCase().includes(term));
      });
      const results = sessionsReady && (activeFilter || term) ? matchingSessions(candidates, activeFilter ? filter.state : null, term, activeFilter ? new Set(filtered) : null) : [];
      function chooseFilter(state, key) {
        setFilter({ state, key });
        if (key) {
          setQuery("");
          searchRef.current?.scrollIntoView({ block: "nearest" });
          searchRef.current?.focus();
        }
      }
      const visibleByKey = new Map(filtered.map((card) => [card.key, card]));
      const pinnedCards = pinState.keys.flatMap((key) => visibleByKey.has(key) ? [visibleByKey.get(key)] : []);
      const pinnedKeys = new Set(pinState.keys);
      const regularCards = filtered.filter((card) => !pinnedKeys.has(card.key)).sort((a, b) => {
        if (!a.latest) return b.latest ? 1 : 0;
        if (!b.latest) return -1;
        return b.latest.updatedAt - a.latest.updatedAt;
      });
      const sections = [
        { kind: "pinned", label: t("pinnedWorkspaces"), cards: pinnedCards },
        { kind: "workspaces", label: t("allWorkspaces"), cards: regularCards }
      ];
      const overviewCounts = { waiting: 0, running: 0, failed: 0, unread: 0 };
      for (const card of cards) {
        for (const state of activeStates) overviewCounts[state] += card.counts[state];
      }
      async function openCard(card, sessionId) {
        setOpenFailed(false);
        setOpening(card.key);
        try {
          await openWorkspace(card.workspace.workspaceId, sessionId);
        } catch {
          setOpenFailed(true);
        } finally {
          setOpening(null);
        }
      }
      const gitCard = gitCardId === null ? void 0 : cards.find((item) => item.workspace.workspaceId === gitCardId);
      const currentGit = git.states.get(gitCardId);
      const gitPanelNode = gitCard === void 0 ? null : (0, import_react16.createElement)(GitPanel, {
        key: gitCardId,
        card: gitCard,
        statuses: currentGit?.rows,
        loading: currentGit?.loading,
        statusError: currentGit?.error,
        t,
        onClose: () => {
          setGitCardId(null);
          boardRef.current?.querySelector(`[data-ddw-card][data-workspace-id="${CSS.escape(gitCardId)}"]`)?.focus();
        },
        onChanged: (targetBranch) => git.refresh(gitCardId, true, targetBranch || readStoredTarget(gitCardId))
      });
      return (0, import_react16.createElement)(
        "main",
        { ref: boardRef, className: "ddw-panel", "data-ddw-board": true },
        (0, import_react16.createElement)("style", null, styles_default),
        (0, import_react16.createElement)(
          "div",
          { className: "ddw-content" },
          (0, import_react16.createElement)(
            "header",
            { className: "ddw-header" },
            (0, import_react16.createElement)("h1", null, t("overview")),
            (0, import_react16.createElement)(
              "div",
              { className: "ddw-actions" },
              !showSubPage && (0, import_react16.createElement)("button", {
                type: "button",
                className: "ddw-control ddw-primary",
                "aria-haspopup": "dialog",
                disabled: operation?.state === "creating",
                onClick: (event) => beginCreation(null, event.currentTarget)
              }, (0, import_react16.createElement)(Icon, { name: "plus" }), t("createWorkspace")),
              !showSubPage && (0, import_react16.createElement)("button", {
                type: "button",
                className: "ddw-control",
                "aria-haspopup": "dialog",
                disabled: operation?.state === "creating" || workspaces.length === 0,
                title: workspaces.length === 0 ? t("noCopySource") : void 0,
                onClick: (event) => beginCreation({}, event.currentTarget)
              }, (0, import_react16.createElement)(Icon, { name: "copy" }), t("copyAction")),
              !showSubPage && (0, import_react16.createElement)("button", {
                type: "button",
                className: "ddw-control",
                ref: catalogTrigger,
                disabled: operation?.state === "creating",
                "aria-expanded": showCatalog,
                onClick: () => setScreen("catalog")
              }, (0, import_react16.createElement)(Icon, { name: "folder" }), t("repositoryCatalog")),
              !showSubPage && (0, import_react16.createElement)("button", {
                type: "button",
                className: "ddw-control",
                ref: runtimeTemplatesTrigger,
                "data-ddw-open-runtime-templates": true,
                disabled: operation?.state === "creating",
                "aria-expanded": showRuntimeTemplates,
                onClick: () => setScreen("runtime-templates")
              }, (0, import_react16.createElement)(Icon, { name: "board" }), t("runtimeTemplatesTitle")),
              !showSubPage && (0, import_react16.createElement)("button", {
                type: "button",
                className: "ddw-control",
                disabled: git.loading,
                onClick: () => {
                  void git.refresh();
                }
              }, (0, import_react16.createElement)(Icon, { name: "refresh" }), t(git.loading ? "gitLoading" : "refresh")),
              !showSubPage && editorState.available.length > 0 && (0, import_react16.createElement)(
                "label",
                {
                  className: "ddw-control ddw-editor-select",
                  "data-disabled": editorState.available.length <= 1 || void 0
                },
                (0, import_react16.createElement)("span", { className: "ddw-editor-label" }, t("defaultEditor")),
                (0, import_react16.createElement)(
                  "span",
                  { className: "ddw-editor-field" },
                  (0, import_react16.createElement)("select", {
                    "aria-label": t("defaultEditorLabel"),
                    value: editorState.selected ?? "",
                    disabled: editorState.available.length <= 1,
                    onChange: (event) => editorPreference.select(event.target.value)
                  }, ...editorState.available.map(({ id, name }) => (0, import_react16.createElement)("option", { key: id, value: id }, name))),
                  editorState.available.length > 1 && (0, import_react16.createElement)(
                    "span",
                    { className: "ddw-editor-caret", "aria-hidden": true },
                    (0, import_react16.createElement)(Icon, { name: "chevronDown", size: 12 })
                  )
                )
              ),
              !showSubPage && editor?.canFollow && (0, import_react16.createElement)(FollowSwitch, { ctx, t }),
              !showSubPage && (0, import_react16.createElement)("button", {
                type: "button",
                className: "ddw-control",
                onClick: () => {
                  reveal.focused = false;
                  reveal.restoreExpansion?.();
                  ctx.layout.selectPanel(null);
                }
              }, (0, import_react16.createElement)(Icon, { name: "list" }), t("native"))
            )
          ),
          showCatalog ? (0, import_react16.createElement)(RepositoryCatalogPanel, {
            renderFactorySlot,
            language: locale,
            t,
            onClose: () => {
              setScreen("board");
              catalogTrigger.current?.focus();
            }
          }) : showRuntimeTemplates ? (0, import_react16.createElement)(RuntimeTemplatesPanel, {
            renderFactorySlot,
            editorId: editor?.id,
            t,
            onClose: () => {
              setScreen("board");
              runtimeTemplatesTrigger.current?.focus();
            }
          }) : (0, import_react16.createElement)(
            "div",
            null,
            !showCreator && operation?.state === "creating" && (0, import_react16.createElement)("p", { role: "status", className: "ddw-notice" }, t("creatingWorkspace")),
            !showCreator && operation?.state === "error" && (0, import_react16.createElement)(CreationError, { error: operation, t, language: locale }),
            operation?.state === "ready" && (0, import_react16.createElement)(
              "p",
              { role: operation.metadataWarning || operation.runtimeBindingWarning || creationOpenFailed || workspaceError ? "alert" : "status", className: "ddw-notice" },
              t(operation.metadataWarning && operation.runtimeBindingWarning ? "creationMetadataAndRuntimeWarning" : operation.metadataWarning ? "creationMetadataWarning" : operation.runtimeBindingWarning ? "creationRuntimeBindingWarning" : creationOpenFailed || workspaceError ? "creationOpenFailed" : operation.owner === origin.current ? "creationRegistered" : "creationStored", { name: operation.name })
            ),
            workspaceError && (0, import_react16.createElement)("p", { role: "alert", className: "ddw-notice ddw-error" }, t("workspaceError")),
            !preferences.details && (0, import_react16.createElement)("p", { role: "alert", className: "ddw-notice ddw-error" }, t("detailsReadError")),
            preferences.layoutError && (0, import_react16.createElement)("p", { role: "alert", className: "ddw-notice ddw-error" }, t("layoutError")),
            memory.unavailable && (0, import_react16.createElement)("p", { role: "status", className: "ddw-notice" }, t("memoryUnavailable")),
            !pinState.readable && (0, import_react16.createElement)("p", { role: "alert", className: "ddw-notice ddw-error" }, t("pinReadError")),
            editorState.saveError && (0, import_react16.createElement)("p", { role: "alert", className: "ddw-notice ddw-error" }, t("editorSelectError")),
            openFailed && (0, import_react16.createElement)("p", { role: "alert", className: "ddw-notice ddw-error" }, t("openFailed")),
            initialLoading ? (0, import_react16.createElement)("div", { role: "status", className: "ddw-loading" }, (0, import_react16.createElement)("progress", { "aria-label": t("loading") }), t("loading")) : (0, import_react16.createElement)(
              "div",
              null,
              board.length > 0 && (0, import_react16.createElement)(
                "div",
                { className: "ddw-toolbar", ref: searchRef, tabIndex: -1 },
                (0, import_react16.createElement)(
                  "div",
                  { className: "ddw-actions ddw-board-tools" },
                  (0, import_react16.createElement)(Search, { value: query, setValue: setQuery, label: t("workspaceSearch") }),
                  (0, import_react16.createElement)("button", { type: "button", className: "ddw-control", onClick: () => switcher.open?.() }, t("quickSwitch")),
                  (0, import_react16.createElement)(
                    "select",
                    {
                      className: "ddw-control",
                      value: stage,
                      "aria-label": t("workspaceStage"),
                      onChange: (e) => {
                        setStage(e.target.value);
                        chooseFilter("all");
                      }
                    },
                    ["all", ...stages, "archived"].map((key) => (0, import_react16.createElement)("option", { key, value: key }, t(`stage.${key}`)))
                  ),
                  (0, import_react16.createElement)("button", {
                    type: "button",
                    className: "ddw-control ddw-icon-btn",
                    "aria-label": t(preferences.layout === "list" ? "gridView" : "listView"),
                    title: t(preferences.layout === "list" ? "gridView" : "listView"),
                    onClick: () => preferences.changeLayout(preferences.layout === "list" ? "grid" : "list")
                  }, (0, import_react16.createElement)(Icon, { name: preferences.layout === "list" ? "board" : "list" }))
                ),
                (0, import_react16.createElement)(
                  "div",
                  { className: "ddw-actions ddw-filters", role: "group", "aria-label": t("filterActivity") },
                  ["all", ...activeStates, "dirty", "ahead"].map((state) => (0, import_react16.createElement)("button", {
                    key: state,
                    type: "button",
                    className: "ddw-control ddw-control-sm ddw-filter",
                    "data-ddw-filter": state,
                    "aria-pressed": state === filter.state,
                    "data-empty": overviewCounts[state] === 0 || void 0,
                    disabled: state === "dirty" || state === "ahead" ? !git.states.size || git.loading : state !== "all" && !sessionsReady,
                    onClick: () => chooseFilter(state)
                  }, state === "all" ? t("workspaces", { n: cards.length }) : state === "dirty" ? t("dirtyFilter", { n: dirtyCards.length }) : state === "ahead" ? t("aheadFilter", { n: aheadCards.length }) : (0, import_react16.createElement)(Badge, { state }, t(`count.${state}`, { n: overviewCounts[state] }))))
                ),
                scoped && (0, import_react16.createElement)(
                  "button",
                  { type: "button", className: "ddw-control ddw-control-sm", onClick: () => chooseFilter(filter.state) },
                  scoped.title,
                  (0, import_react16.createElement)(Icon, { name: "close", size: 12 })
                )
              ),
              results.length > 0 && (0, import_react16.createElement)(SessionResults, { results, t, formatDate, onOpen: openCard, opening }),
              unchecked > 0 && (0, import_react16.createElement)("p", { className: "ddw-notice ddw-warn", role: "status" }, t("gitUnchecked", { n: unchecked })),
              gitFilterActive && git.loading && (0, import_react16.createElement)("p", { className: "ddw-notice", role: "status" }, t("gitLoading")),
              !results.length && (activeFilter || !filtered.length) && !(gitFilterActive && (git.loading || unchecked)) && (0, import_react16.createElement)("p", { className: "ddw-empty" }, t(board.length === 0 ? "noWorkspaces" : "noMatches")),
              !activeFilter && sections.filter((section) => section.cards.length > 0).map((section) => (0, import_react16.createElement)(
                "section",
                {
                  key: section.kind,
                  className: "ddw-group",
                  "data-ddw-section": section.kind
                },
                (0, import_react16.createElement)("div", { className: "ddw-section-head" }, (0, import_react16.createElement)(
                  "h2",
                  null,
                  section.label,
                  (0, import_react16.createElement)("span", { className: "ddw-section-count" }, section.cards.length)
                )),
                (0, import_react16.createElement)("div", { className: "ddw-grid", "data-layout": preferences.layout }, ...section.cards.map((card) => (0, import_react16.createElement)(Card, {
                  key: card.key,
                  card,
                  ready: sessionsReady,
                  opening,
                  t,
                  formatDate,
                  detail: preferences.details?.[card.workspace.workspaceId],
                  renderFactorySlot,
                  editorButton: editor && (0, import_react16.createElement)(EditorButton, { ctx, editorNavigation, editor, workspaceId: card.workspace.workspaceId, compact: true, t }),
                  pinned: section.kind === "pinned",
                  onOpen: openCard,
                  getTriggerProps,
                  onFilter: chooseFilter,
                  onGit: showGit,
                  gitError: git.states.get(card.workspace.workspaceId)?.error,
                  gitStatus: git.states.get(card.workspace.workspaceId)?.rows
                })))
              ))
            )
          )
        ),
        gitPanelNode,
        showCreator && (0, import_react16.createElement)(CreateWorkspaceForm, {
          renderFactorySlot,
          language: locale,
          t,
          operation,
          sources: workspaces,
          copyIntent,
          onCancel: () => setScreen("board"),
          onCreate: (body) => {
            void creation.run(body, origin.current);
          }
        }),
        detailsCard && (0, import_react16.createElement)(
          WorkspaceDetails,
          {
            key: detailsId,
            card: detailsCard,
            value: preferences.details?.[detailsId],
            onSave: preferences.save,
            onClose: () => setDetailsId(null),
            t
          },
          sessionsReady ? (0, import_react16.createElement)(Usage, { card: detailsCard, summaries, t }) : t("syncing"),
          sessionsReady && (0, import_react16.createElement)(Cleanup, { card: detailsCard, t })
        )
      );
    };
  }

  // src/client/storage.js
  function createCardPins() {
    let snapshot;
    try {
      const raw = window.localStorage.getItem(cardPinsKey) ?? window.localStorage.getItem(legacyCardPinsKey);
      const keys = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(keys) || keys.some((key) => typeof key !== "string")) throw new Error("Invalid card pins");
      snapshot = { keys: [...new Set(keys)], readable: true };
    } catch {
      snapshot = { keys: [], readable: false };
    }
    const listeners = /* @__PURE__ */ new Set();
    return {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      set(key, pinned) {
        const rest = snapshot.keys.filter((id) => id !== key);
        const keys = pinned ? [key, ...rest] : rest;
        window.localStorage.setItem(cardPinsKey, JSON.stringify(keys));
        snapshot = { keys, readable: true };
        for (const listener of listeners) listener();
      }
    };
  }
  function createEditorPreference() {
    let snapshot = { available: [], selected: null, ready: false, saveError: false };
    const listeners = /* @__PURE__ */ new Set();
    const notify = () => {
      for (const listener of listeners) listener();
    };
    const readSaved = () => {
      try {
        return window.localStorage.getItem(preferredEditorKey);
      } catch {
        return null;
      }
    };
    const detectActiveFollowEditor = (ids) => {
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (!key || window.localStorage.getItem(key) !== "1") continue;
          for (const id of ids) {
            if (key.startsWith(`dsh-panel.${id}-follow:`) || key.startsWith(`dsh.devdesk-workspace-cards.${id}-follow:`)) return id;
          }
        }
      } catch {
      }
      return null;
    };
    return {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      setAvailable(items) {
        const unique = [];
        const seen = /* @__PURE__ */ new Set();
        for (const item of items) {
          if (!item || seen.has(item.id)) continue;
          seen.add(item.id);
          unique.push({
            id: item.id,
            name: item.name || item.id,
            canFollow: item.canFollow === true,
            openViaNative: item.openViaNative === true
          });
        }
        const ids = unique.map((item) => item.id);
        const saved = readSaved();
        const selected = saved && seen.has(saved) ? saved : snapshot.selected && seen.has(snapshot.selected) ? snapshot.selected : detectActiveFollowEditor(ids) ?? ids[0] ?? null;
        snapshot = { available: unique, selected, ready: true, saveError: false };
        notify();
      },
      select(id) {
        if (!snapshot.available.some((item) => item.id === id) || snapshot.selected === id) return;
        let saveError = false;
        try {
          window.localStorage.setItem(preferredEditorKey, id);
        } catch {
          saveError = true;
        }
        snapshot = { ...snapshot, selected: id, saveError };
        notify();
      },
      reset() {
        snapshot = { available: [], selected: null, ready: false, saveError: false };
        notify();
      }
    };
  }

  // src/client/switcher.js
  var import_react17 = __toESM(require_react(), 1);

  // src/client/switcher.css
  var switcher_default = '.ddw-switch { pointer-events: auto; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); width: min(92vw, 620px); max-height: 82dvh; box-sizing: border-box; padding: 0; border-radius: 16px; font-size: 14px; }\n.ddw-switch::backdrop { background: color-mix(in srgb, var(--dsw-alias-bg-base) 70%, transparent); }\n.ddw-switch header,.ddw-switch [role="option"] { display: flex; align-items: center; gap: 12px; padding: 12px; }\n.ddw-switch header { border-bottom: 1px solid var(--dsw-alias-border-l1); }\n.ddw-switch input,.ddw-switch button { background: transparent; color: inherit; border: 0; font: inherit; }\n.ddw-switch input { flex: 1; min-width: 0; outline: none; }\n.ddw-switch button { display: flex; padding: 6px; cursor: pointer; }\n.ddw-switch [role="listbox"] { max-height: 55dvh; overflow: auto; padding: 6px; }\n.ddw-switch [role="option"] { cursor: pointer; border-radius: 8px; }\n.ddw-switch [role="option"]:hover { background: var(--dsw-alias-interactive-bg-hover); }\n.ddw-switch [aria-selected="true"] { background: var(--dsw-alias-bg-layer-2); outline: 1px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }\n.ddw-switch span,.ddw-switch small { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }\n.ddw-switch span { flex: 1; }\n.ddw-switch small { max-width: 43%; }\n.ddw-switch small,.ddw-switch footer { color: var(--dsw-alias-label-secondary); font-size: 12px; }\n.ddw-switch footer { padding: 12px 16px; border-top: 1px solid var(--dsw-alias-border-l1); }\n';

  // src/client/switcher.js
  var command = `${panel}.switch`;
  var binding = { code: "KeyP", modifiers: ["primary", "shift"] };
  function Switcher({ useSessions, useSessionStatus, useWorkspaces, openWorkspace, close, t }) {
    const dialog = (0, import_react17.useRef)(null);
    const input = (0, import_react17.useRef)(null);
    const [term, setTerm] = (0, import_react17.useState)("");
    const [selected, setSelected] = (0, import_react17.useState)(null);
    const [busy, setBusy] = (0, import_react17.useState)(false);
    const [error, setError] = (0, import_react17.useState)(false);
    const [repos, setRepos] = (0, import_react17.useState)(null);
    const items = useWorkspaces((state) => state.items);
    const archived = useWorkspaces((state) => state.archivedSessionIds);
    const summaries = useSessions((state) => state.byId);
    const ready = useSessions((state) => state.phase === "ready");
    const statuses = useSessionStatus((state) => state);
    const cards = (0, import_react17.useMemo)(() => buildBoard(items, summaries, statuses, archived).sort((a, b) => (b.latest?.updatedAt ?? 0) - (a.latest?.updatedAt ?? 0)), [items, summaries, statuses, archived]);
    (0, import_react17.useEffect)(() => {
      const modal = dialog.current;
      modal?.showModal();
      input.current?.focus();
      return () => modal?.close();
    }, []);
    const query = term.trim().toLowerCase();
    const lookup = query !== "" && repos === null;
    (0, import_react17.useEffect)(() => {
      if (!lookup) return;
      const request = new AbortController();
      void readStatuses(void 0, request.signal, false).then((rows) => {
        if (!request.signal.aborted) setRepos(rows);
      }, () => {
        if (!request.signal.aborted) setRepos(false);
      });
      return () => request.abort();
    }, [lookup]);
    const matches = [];
    const addSession = ({ row, card }) => matches.push({
      card,
      sessionId: row.id,
      title: row.title,
      description: [card.title, row.state !== "idle" && t(row.state)].filter(Boolean).join(" \xB7 ")
    });
    if (!query) {
      for (const state of ["waiting", "failed", "running", "unread"]) matchingSessions(cards, state).forEach(addSession);
    }
    const byRepository = [];
    for (const card of cards) {
      const { workspace } = card;
      const repo = query && repos && repos.find((item) => item.workspaceId === workspace.workspaceId && !item.unavailable && [item.branch, item.name].some((value) => value?.toLowerCase().includes(query)));
      if ([card.title, workspace.path].some((value) => value.toLowerCase().includes(query))) {
        matches.push({ card, title: card.title, description: workspace.path });
      } else if (repo) byRepository.push({ card, title: card.title, description: [repo.name, repo.branch].filter(Boolean).join(" \xB7 ") });
    }
    if (query) matchingSessions(cards, null, query).forEach(addSession);
    matches.push(...byRepository);
    const itemKey = (item) => `${item.card.key}:${item.sessionId ?? ""}`;
    const index = matches.length ? Math.max(0, matches.findIndex((item) => itemKey(item) === selected)) : -1;
    (0, import_react17.useEffect)(() => {
      dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    }, [index, query]);
    async function select(item) {
      if (busy || !ready || !item) return;
      setBusy(true);
      setError(false);
      try {
        await openWorkspace(item.card.workspace.workspaceId, item.sessionId);
        close();
      } catch {
        setError(true);
        setBusy(false);
      }
    }
    function keydown(event) {
      if (event.nativeEvent.isComposing || busy || !matches.length) return;
      if (event.key === "Enter") void select(matches[index]);
      else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const next = (index + (event.key === "ArrowUp" ? -1 : 1) + matches.length) % matches.length;
        setSelected(itemKey(matches[next]));
      } else return;
      event.preventDefault();
    }
    return (0, import_react17.createElement)(
      "dialog",
      { ref: dialog, className: "ddw-switch", "aria-label": t("quickSwitch"), onCancel: close },
      (0, import_react17.createElement)("style", null, switcher_default),
      (0, import_react17.createElement)("header", null, (0, import_react17.createElement)(Icon, { name: "search" }), (0, import_react17.createElement)("input", {
        ref: input,
        role: "combobox",
        value: term,
        autoComplete: "off",
        "aria-label": t("workspaceSearch"),
        placeholder: t("workspaceSearch"),
        "aria-expanded": true,
        "aria-controls": "ddw-options",
        "aria-activedescendant": index >= 0 ? `ddw-choice-${index}` : void 0,
        onChange: (event) => {
          setTerm(event.target.value);
          setSelected(null);
        },
        onKeyDown: keydown
      }), (0, import_react17.createElement)("button", { type: "button", onClick: close, "aria-label": t("gitClose") }, (0, import_react17.createElement)(Icon, { name: "close" }))),
      (0, import_react17.createElement)(
        "div",
        { id: "ddw-options", role: "listbox", "aria-busy": busy || !ready },
        matches.map((item, i) => (0, import_react17.createElement)(
          "div",
          {
            key: itemKey(item),
            role: "option",
            id: `ddw-choice-${i}`,
            "aria-selected": i === index,
            onClick: () => {
              void select(item);
            }
          },
          (0, import_react17.createElement)(Icon, { name: item.sessionId ? "list" : "folder" }),
          (0, import_react17.createElement)("span", null, item.title),
          (0, import_react17.createElement)("small", null, item.description)
        ))
      ),
      (0, import_react17.createElement)("footer", { role: "status" }, error ? t("openFailed") : !ready || busy ? t("syncing") : lookup ? t("gitLoading") : query && repos === false ? t("gitUnavailable") : !matches.length ? t("noMatches") : t("switchKeys"))
    );
  }
  function registerSwitcher(ctx, openWorkspace, t) {
    const control = { open: null };
    function Overlay(props) {
      const [visible, setVisible] = (0, import_react17.useState)(false);
      (0, import_react17.useEffect)(() => {
        control.open = () => setVisible(true);
        return () => {
          control.open = null;
        };
      }, []);
      return visible ? (0, import_react17.createElement)(Switcher, { ...props, openWorkspace, close: () => setVisible(false) }) : null;
    }
    ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: command, locale: panel }, Overlay));
    ctx.effect(() => ctx.shortcuts.register({
      id: command,
      label: () => t("quickSwitch"),
      aliases: ["Switch workspace or session"],
      defaults: { "web:macos": binding, "web:windows": binding, "desktop:macos": binding, "desktop:windows": binding, "desktop:linux": binding },
      regions: ["page", "editable"],
      modals: [],
      resolve: ({ modal }) => !modal && control.open && !document.querySelector(".ddw-overlay,dialog[open]") ? { status: "handled", run: control.open } : { status: "pass" }
    }));
    return control;
  }

  // src/client/index.js
  var index_default = {
    inject: [
      "slots",
      "layout",
      "uiWorkspace",
      "locale",
      "contextMenus",
      "connection",
      "sessions",
      "workspaces",
      "uiSession.sessionStatus",
      "shortcuts"
    ],
    apply(ctx) {
      ctx.effect(() => ctx.locale.register(panel, dictionaries));
      const t = ctx.locale.bind(panel);
      const showNative = () => ctx.layout.selectPanel(null);
      const layout = ctx.layout.panelInfo;
      const inOverview = () => layout.getSnapshot().activePanelId === panel;
      const query = new URLSearchParams(window.location.search);
      let chooseInitialPanel = window.location.pathname === "/" && !query.has("session") && !query.has("workspace");
      const memory = { unavailable: false };
      const reveal = {
        current: null,
        focused: false,
        savedExpansion: null,
        collapsedDefaults: /* @__PURE__ */ new Set(),
        restoreExpansion: () => restoreWorkspaceExpansion(ctx, reveal)
      };
      ctx.effect(() => () => reveal.restoreExpansion());
      const cardPins = createCardPins();
      const editorPreference = createEditorPreference();
      const cardMenu = {};
      const editorNavigation = { enter: null };
      const openWorkspace = makeOpenWorkspace(ctx, memory, reveal, editorNavigation);
      const switcher = registerSwitcher(ctx, openWorkspace, t);
      for (const name of ["details", "pin", "unpin", "copy", "branch", "editor", "link", "unlink", "check"]) {
        ctx.slots.inject("contextMenu.icon", () => ctx.slots.register(
          { name: "contextMenu.icon", key: `${panel}.${name}` },
          () => (0, import_react18.createElement)(Icon, { name })
        ));
      }
      ctx.effect(() => ctx.contextMenus.register({
        id: panel,
        target: panel,
        order: 0,
        resolve: ({ key, workspaceId }) => {
          const { keys, readable } = cardPins.getSnapshot();
          const pinned = keys.includes(key);
          const actions2 = [];
          if (workspaceId && cardMenu.details) actions2.push({
            id: "workspace-details",
            label: t("workspaceDetails"),
            icon: { key: `${panel}.details` },
            run: () => cardMenu.details?.(workspaceId)
          });
          actions2.push({
            id: "pin-card",
            label: t(pinned ? "unpin" : "pin"),
            icon: { key: `${panel}.${pinned ? "unpin" : "pin"}` },
            disabled: !readable,
            failureLabel: t("pinSaveError"),
            run: () => cardPins.set(key, !pinned)
          });
          if (workspaceId && cardMenu.copy) actions2.push({
            id: "copy-workspace",
            label: t("copyWorkspace"),
            icon: { key: `${panel}.copy` },
            run: () => cardMenu.copy?.(workspaceId)
          });
          if (workspaceId && cardMenu.git && cardMenu.hasRepos(workspaceId)) {
            actions2.push({ id: "git-panel", label: t("gitAction"), icon: { key: `${panel}.branch` }, run: () => cardMenu.git?.(workspaceId) });
          }
          return actions2;
        }
      }));
      ctx.effect(() => followWorkspaceInEditor(ctx, t, editorNavigation, editorPreference));
      ctx.slots.inject("sidebar.footer.action", () => ctx.slots.register({
        name: "sidebar.footer.action",
        id: `${panel}-reveal`,
        locale: panel
      }, makeWorkspaceSidebar(ctx, reveal, openWorkspace, (message) => ctx.contextMenus.notify(message))));
      ctx.slots.inject("conversation.session.header.utilities", () => ctx.slots.register({
        name: "conversation.session.header.utilities",
        id: panel
      }, makeRememberSession(memory)));
      ctx.slots.inject("conversation.session.panel.section", () => ctx.slots.register({
        name: "conversation.session.panel.section",
        id: `${panel}-environment`,
        order: 50,
        label: () => t("panelSectionTitle"),
        locale: panel
      }, makeEnvironment(ctx, editorNavigation, editorPreference)));
      ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
        name: "sidebar.panellist",
        id: panel,
        order: -10,
        label: () => t("overview")
      }, ({ size }) => (0, import_react18.createElement)(Icon, { name: "board", size })));
      ctx.slots.inject("sidebar.workspaces", () => {
        let restore;
        const sync = () => {
          if (inOverview()) {
            if (!restore) {
              reveal.current = null;
              reveal.focused = false;
              restore = ctx.slots.register({ name: "sidebar.workspaces", priority: -1 }, () => null);
            }
          } else if (restore) {
            if (!reveal.focused) reveal.restoreExpansion();
            restore();
            restore = void 0;
          }
        };
        const unsubscribe = layout.subscribe(sync);
        sync();
        return () => {
          unsubscribe();
          restore?.();
        };
      });
      const Overview = makeOverview(ctx, memory, reveal, cardPins, editorPreference, editorNavigation, cardMenu, openWorkspace, switcher);
      ctx.slots.inject("main", () => {
        const dispose = ctx.slots.register({ name: "main", key: panel, locale: panel }, Overview);
        if (chooseInitialPanel) {
          chooseInitialPanel = false;
          if (layout.getSnapshot().activePanelId === null) ctx.layout.selectPanel(panel);
        }
        return () => {
          if (inOverview()) showNative();
          dispose();
        };
      });
    }
  };
  return __toCommonJS(index_exports);
})();
    return __dshPanelPlugin.default ?? __dshPanelPlugin;
  },
});
