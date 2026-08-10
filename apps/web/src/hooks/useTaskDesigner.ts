"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sanitizeNameHtml, type Task, type TaskStatus } from "@task-designer/shared";
import {
  HEADER_H,
  INSET_X,
  LEAF_H,
  LEAF_W,
  TaskGraph,
} from "@/lib/engine";
import { buildSeed } from "@/lib/seed";
import { loadTasks, saveTasks } from "@/lib/api";

export type Screen = "home" | "editor";

export type Drag =
  | { type: "pan"; mouseX: number; mouseY: number; offX: number; offY: number }
  | {
      type: "move";
      id: string;
      mouseX: number;
      mouseY: number;
      absX: number;
      absY: number;
      origAbsX: number;
      origAbsY: number;
      moved?: boolean;
    }
  | {
      type: "resize";
      id: string;
      edge: "e" | "s" | "se";
      mouseX: number;
      mouseY: number;
      startW: number;
      startH: number;
      minW: number;
      minH: number;
    }
  | {
      type: "seq";
      sourceId: string;
      mouseX: number;
      mouseY: number;
      overId?: string | null;
      invalid?: boolean;
    };

export interface ContextMenu {
  type: "task" | "canvas";
  id?: string;
  x: number;
  y: number;
  parentId: string | null;
  localX: number;
  localY: number;
}

export interface LinkDialog {
  taskId: string;
  text: string;
  url: string;
}

export interface State {
  screen: Screen;
  editingTaskId: string | null;
  tasks: Task[];
  search: string;
  favoritesOnly: boolean;
  expandedHome: Record<string, boolean>;
  offset: { x: number; y: number };
  zoom: number;
  drag: Drag | null;
  hoverId: string | null;
  editingNameId: string | null;
  contextMenu: ContextMenu | null;
  dropTargetId: string | null;
  toast: string | null;
  confirmDelete: string | null;
  homeFilter: TaskStatus;
  linkDialog: LinkDialog | null;
  narrow: boolean;
  pressedId: string | null;
  hoverArrow: string | null;
}

interface Ext {
  history: Task[][];
  future: Task[][];
  lastTag: string | null;
  idCounter: number;
  canvasEl: HTMLElement | null;
  nameEl: HTMLElement | null;
  linkRange: Range | null;
  savedTasks: Task[] | null;
  loaded: boolean;
  lastClickId: string | null;
  lastClickAt: number;
  panned: boolean;
  expandFor: string | null;
  expandTimer: ReturnType<typeof setTimeout> | null;
  saveTimer: ReturnType<typeof setTimeout> | null;
  toastTimer: ReturnType<typeof setTimeout> | null;
  panTimer: ReturnType<typeof setInterval> | null;
  panVec: { x: number; y: number } | null;
}

function initialState(): State {
  return {
    screen: "home",
    editingTaskId: null,
    tasks: buildSeed(),
    search: "",
    favoritesOnly: false,
    expandedHome: {},
    offset: { x: 0, y: 0 },
    zoom: 1,
    drag: null,
    hoverId: null,
    editingNameId: null,
    contextMenu: null,
    dropTargetId: null,
    toast: null,
    confirmDelete: null,
    homeFilter: "en_progreso",
    linkDialog: null,
    narrow: typeof window !== "undefined" && window.innerWidth < 900,
    pressedId: null,
    hoverArrow: null,
  };
}

function escapeHtml(s: unknown): string {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export interface TaskDesigner {
  state: State;
  graph: TaskGraph;
  setCanvasEl: (el: HTMLElement | null) => void;
  setNameEl: (el: HTMLElement | null) => void;
  actions: Actions;
}

export interface Actions {
  goHome: () => void;
  createNewRootTask: () => void;
  openEditor: (id: string) => void;
  onSearchChange: (v: string) => void;
  toggleFavoritesOnly: () => void;
  toggleFavorite: (id: string) => void;
  toggleExpandHome: (id: string) => void;
  toggleCollapse: (id: string) => void;
  setHomeFilter: (v: TaskStatus) => void;
  setStatus: (id: string, status: TaskStatus) => boolean;
  setHover: (id: string | null) => void;
  requestDelete: (id: string) => void;
  cancelDelete: () => void;
  confirmDeleteNow: () => void;
  deleteTask: (id: string) => void;
  onEditingNameChange: (v: string) => void;
  startEditName: (id: string) => void;
  stopEditName: () => void;
  commitNameHtml: (id: string, el: HTMLElement) => void;
  onNameContextMenu: (id: string, e: React.MouseEvent) => void;
  onNameKeyDown: (id: string, e: React.KeyboardEvent) => void;
  onNamePaste: (e: React.ClipboardEvent) => void;
  applyLink: () => void;
  removeLinkFromSelection: () => void;
  cancelLinkDialog: () => void;
  onLinkUrlChange: (v: string) => void;
  onLinkKeyDown: (e: React.KeyboardEvent) => void;
  openContextMenu: (id: string, e: React.MouseEvent) => void;
  openHomeMenu: (id: string, e: React.MouseEvent) => void;
  onCanvasContextMenu: (e: React.MouseEvent) => void;
  onCanvasMouseDown: (e: React.MouseEvent) => void;
  addTaskFromMenu: () => void;
  setContextStatus: (id: string, status: TaskStatus) => void;
  closeContextMenu: () => void;
  onNodeMouseDown: (id: string, e: React.MouseEvent) => void;
  onResizeMouseDown: (id: string, edge: "e" | "s" | "se", e: React.MouseEvent) => void;
  onSeqHandleMouseDown: (id: string, e: React.MouseEvent) => void;
  onNodeDoubleClick: (id: string, e: React.MouseEvent) => void;
  removeLink: (fromId: string, toId: string) => void;
  setHoverArrow: (key: string | null) => void;
}

export function useTaskDesigner(): TaskDesigner {
  const [state, setStateRaw] = useState<State>(initialState);
  const stateRef = useRef<State>(state);
  stateRef.current = state;

  const extRef = useRef<Ext>({
    history: [],
    future: [],
    lastTag: null,
    idCounter: 1,
    canvasEl: null,
    nameEl: null,
    linkRange: null,
    savedTasks: null,
    loaded: false,
    lastClickId: null,
    lastClickAt: 0,
    panned: false,
    expandFor: null,
    expandTimer: null,
    saveTimer: null,
    toastTimer: null,
    panTimer: null,
    panVec: null,
  });

  /** Synchronous, class-like setState: updates the ref eagerly, then re-renders. */
  const setState = useCallback(
    (patch: Partial<State> | ((s: State) => Partial<State> | null)) => {
      const p =
        typeof patch === "function" ? patch(stateRef.current) : patch;
      if (p == null) return;
      stateRef.current = { ...stateRef.current, ...p };
      setStateRaw(stateRef.current);
    },
    [],
  );

  const graphOf = (tasks: Task[]) => new TaskGraph(tasks);
  const g = () => graphOf(stateRef.current.tasks);

  const genId = () => {
    const ext = extRef.current;
    return "n" + Date.now() + "_" + ext.idCounter++;
  };

  /* ── history ───────────────────────────────────────────────────────── */
  const snapshot = useCallback((tag?: string) => {
    const ext = extRef.current;
    if (tag && ext.lastTag === tag) return;
    ext.lastTag = tag ?? null;
    ext.history.push(stateRef.current.tasks);
    if (ext.history.length > 80) ext.history.shift();
    ext.future = [];
  }, []);

  const undo = useCallback(() => {
    const ext = extRef.current;
    if (!ext.history.length) return;
    ext.lastTag = null;
    ext.future.push(stateRef.current.tasks);
    setState({
      tasks: ext.history.pop()!,
      drag: null,
      contextMenu: null,
      editingNameId: null,
    });
  }, [setState]);

  const redo = useCallback(() => {
    const ext = extRef.current;
    if (!ext.future.length) return;
    ext.lastTag = null;
    ext.history.push(stateRef.current.tasks);
    setState({
      tasks: ext.future.pop()!,
      drag: null,
      contextMenu: null,
      editingNameId: null,
    });
  }, [setState]);

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      setState((s) => ({
        tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    [setState],
  );

  /* ── geometry helpers on the live state ────────────────────────────── */
  const pointerLocal = (e: { clientX: number; clientY: number }) => {
    const el = extRef.current.canvasEl!;
    const cr = el.getBoundingClientRect();
    const s = stateRef.current;
    const z = s.zoom;
    return {
      x: (e.clientX - cr.left - s.offset.x) / z,
      y: (e.clientY - cr.top - s.offset.y) / z,
    };
  };

  const originOf = (
    parentId: string,
    map: Record<string, { x: number; y: number }>,
  ) => {
    if (parentId === stateRef.current.editingTaskId) return { x: 0, y: 0 };
    const n = map[parentId];
    return n ? { x: n.x + INSET_X, y: n.y + HEADER_H } : { x: 0, y: 0 };
  };

  /* ── navigation ────────────────────────────────────────────────────── */
  const goHome = useCallback(() => {
    setState({
      screen: "home",
      drag: null,
      hoverId: null,
      contextMenu: null,
      expandedHome: {},
      homeFilter: "en_progreso",
    });
  }, [setState]);

  const fitToContent = useCallback(() => {
    const ext = extRef.current;
    if (!ext.canvasEl) return;
    const l = g().layout(stateRef.current.editingTaskId, null);
    if (!l.nodes.length) return;
    const minX = Math.min(...l.nodes.map((n) => n.x));
    const minY = Math.min(...l.nodes.map((n) => n.y));
    const maxX = Math.max(...l.nodes.map((n) => n.x + n.w));
    const maxY = Math.max(...l.nodes.map((n) => n.y + n.h));
    const cr = ext.canvasEl.getBoundingClientRect();
    const m = 48;
    const z = Math.min(
      1,
      Math.max(
        0.3,
        Math.min(
          (cr.width - m * 2) / (maxX - minX),
          (cr.height - m * 2) / (maxY - minY),
        ),
      ),
    );
    setState({
      zoom: z,
      offset: {
        x: (cr.width - (maxX - minX) * z) / 2 - minX * z,
        y: (cr.height - (maxY - minY) * z) / 2 - minY * z,
      },
    });
  }, [setState]);

  const openEditor = useCallback(
    (id: string) => {
      setState({
        screen: "editor",
        editingTaskId: id,
        offset: { x: 0, y: 0 },
        zoom: 1,
        contextMenu: null,
      });
      setTimeout(() => fitToContent(), 0);
    },
    [setState, fitToContent],
  );

  const createNewRootTask = useCallback(() => {
    const id = genId();
    const t: Task = {
      id,
      name: "Sin nombre",
      status: "pendiente",
      favorite: false,
      modifiedAt: Date.now(),
      parentId: null,
      seqNext: [],
      x: 60,
      y: 60,
      collapsed: false,
    };
    snapshot();
    setState((s) => ({ tasks: [...s.tasks, t] }));
    openEditor(id);
  }, [snapshot, setState, openEditor]);

  /* ── simple mutations ──────────────────────────────────────────────── */
  const onSearchChange = useCallback((v: string) => setState({ search: v }), [setState]);
  const toggleFavoritesOnly = useCallback(
    () => setState((s) => ({ favoritesOnly: !s.favoritesOnly })),
    [setState],
  );
  const toggleFavorite = useCallback(
    (id: string) => {
      snapshot();
      updateTask(id, { favorite: !g().byId(id)!.favorite });
    },
    [snapshot, updateTask],
  );
  const setHomeFilter = useCallback((v: TaskStatus) => setState({ homeFilter: v }), [setState]);
  const toggleExpandHome = useCallback(
    (id: string) =>
      setState((s) => ({ expandedHome: { ...s.expandedHome, [id]: !s.expandedHome[id] } })),
    [setState],
  );
  const toggleCollapse = useCallback(
    (id: string) => updateTask(id, { collapsed: !g().byId(id)!.collapsed }),
    [updateTask],
  );
  const setHover = useCallback((id: string | null) => setState({ hoverId: id }), [setState]);
  const setHoverArrow = useCallback((key: string | null) => setState({ hoverArrow: key }), [setState]);

  const setStatus = useCallback(
    (id: string, status: TaskStatus): boolean => {
      const graph = g();
      const { eff, activeChildren } = graph.statusResolver();
      const preds = graph.tasks.filter((t) => (t.seqNext || []).includes(id));
      if (preds.some((p) => eff(p.id) !== "completada")) return false;
      if (activeChildren(id).length > 0) return false;
      if (
        status === "completada" &&
        [...graph.descendantsOf(id)].some((d) => d !== id && eff(d) !== "completada")
      )
        return false;
      snapshot();
      updateTask(id, { status, modifiedAt: Date.now() });
      return true;
    },
    [snapshot, updateTask],
  );

  /* ── delete ────────────────────────────────────────────────────────── */
  const deleteTask = useCallback(
    (id: string) => {
      snapshot();
      const doomed = g().descendantsOf(id);
      setState((s) => ({
        tasks: s.tasks
          .filter((t) => !doomed.has(t.id))
          .map((t) => ({
            ...t,
            seqNext: (t.seqNext || []).filter((n) => !doomed.has(n)),
          })),
        contextMenu: null,
        hoverId: null,
      }));
    },
    [snapshot, setState],
  );

  const requestDelete = useCallback((id: string) => setState({ confirmDelete: id }), [setState]);
  const cancelDelete = useCallback(() => setState({ confirmDelete: null }), [setState]);
  const confirmDeleteNow = useCallback(() => {
    const id = stateRef.current.confirmDelete;
    if (!id) return;
    const fromEditor =
      stateRef.current.screen === "editor" && id === stateRef.current.editingTaskId;
    deleteTask(id);
    setState({ confirmDelete: null });
    if (fromEditor) goHome();
  }, [deleteTask, setState, goHome]);

  /* ── name editing (contentEditable + link dialog) ──────────────────── */
  const onEditingNameChange = useCallback(
    (v: string) => {
      snapshot("name:" + stateRef.current.editingTaskId);
      updateTask(stateRef.current.editingTaskId!, { name: v, modifiedAt: Date.now() });
    },
    [snapshot, updateTask],
  );

  const startEditName = useCallback(
    (id: string) => setState({ editingNameId: id, contextMenu: null }),
    [setState],
  );
  const stopEditName = useCallback(() => setState({ editingNameId: null }), [setState]);

  const commitNameHtml = useCallback(
    (id: string, el: HTMLElement) => {
      const html = el.innerHTML.trim();
      const text = (el.innerText || "").trim();
      snapshot("name:" + id);
      updateTask(id, {
        name: text || "Sin nombre",
        nameHtml: sanitizeNameHtml(html),
        modifiedAt: Date.now(),
      });
      stopEditName();
    },
    [snapshot, updateTask, stopEditName],
  );

  const openLinkDialogForSelection = useCallback(
    (id: string) => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      extRef.current.linkRange = sel.getRangeAt(0).cloneRange();
      let node: Node | null = sel.anchorNode;
      let existing = "";
      while (node && node !== document.body) {
        if ((node as HTMLElement).tagName === "A") {
          existing = (node as HTMLElement).getAttribute("href") || "";
          break;
        }
        node = node.parentNode;
      }
      setState({ linkDialog: { taskId: id, text: sel.toString(), url: existing } });
    },
    [setState],
  );

  // The name field only ever gets a hyperlink through the explicit Ctrl+K /
  // right-click dialog. Left to the browser's default paste, rich clipboard
  // content (spans, <br>, inline styles from copied web text) lands in the
  // contentEditable as real markup that sanitizeNameHtml then has to escape,
  // showing the raw tags as visible text. Forcing plain text on paste avoids
  // that class of bug entirely.
  const onNamePaste = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
  }, []);

  const onNameKeyDown = useCallback(
    (id: string, e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.stopPropagation();
        e.preventDefault();
        openLinkDialogForSelection(id);
        return;
      }
      if (e.key !== "Enter" && e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      const el = e.currentTarget as HTMLElement;
      if (el && el.isContentEditable) commitNameHtml(id, el);
      else stopEditName();
    },
    [commitNameHtml, stopEditName, openLinkDialogForSelection],
  );

  const onNameContextMenu = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      openLinkDialogForSelection(id);
    },
    [openLinkDialogForSelection],
  );

  const restoreLinkRange = () => {
    const range = extRef.current.linkRange;
    if (!range) return null;
    const sel = window.getSelection();
    if (!sel) return null;
    sel.removeAllRanges();
    sel.addRange(range);
    return sel;
  };

  const applyLink = useCallback(() => {
    const d = stateRef.current.linkDialog;
    if (!d) return;
    let url = (d.url || "").trim();
    if (!url) return;
    if (!/^[a-z]+:/i.test(url)) url = "https://" + url;
    restoreLinkRange();
    document.execCommand("createLink", false, url);
    const el = extRef.current.nameEl;
    if (el) {
      el.querySelectorAll("a").forEach((a) => {
        a.setAttribute("target", "_blank");
        a.setAttribute("rel", "noreferrer");
        (a as HTMLElement).style.color = "#2563eb";
      });
      commitNameHtml(d.taskId, el);
    }
    setState({ linkDialog: null });
  }, [commitNameHtml, setState]);

  const removeLinkFromSelection = useCallback(() => {
    const d = stateRef.current.linkDialog;
    if (!d) return;
    restoreLinkRange();
    document.execCommand("unlink");
    if (extRef.current.nameEl) commitNameHtml(d.taskId, extRef.current.nameEl);
    setState({ linkDialog: null });
  }, [commitNameHtml, setState]);

  const cancelLinkDialog = useCallback(() => setState({ linkDialog: null }), [setState]);
  const onLinkUrlChange = useCallback(
    (v: string) => setState((s) => ({ linkDialog: s.linkDialog ? { ...s.linkDialog, url: v } : null })),
    [setState],
  );
  const onLinkKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") applyLink();
      if (e.key === "Escape") cancelLinkDialog();
    },
    [applyLink, cancelLinkDialog],
  );

  /* ── context menu + create ─────────────────────────────────────────── */
  const closeContextMenu = useCallback(() => {
    if (stateRef.current.contextMenu) setState({ contextMenu: null });
  }, [setState]);

  const focusNameInput = () => {
    setTimeout(() => {
      const el = document.activeElement as HTMLElement | null;
      if (el && el.tagName === "INPUT") (el as HTMLInputElement).select();
    }, 0);
  };

  const createTaskAt = useCallback(
    (parentId: string, localX: number, localY: number) => {
      const id = genId();
      const spot = g().resolveOverlap(parentId, id, localX, localY);
      snapshot();
      const t: Task = {
        id,
        name: "Sin nombre",
        status: "pendiente",
        favorite: false,
        modifiedAt: Date.now(),
        parentId,
        seqNext: [],
        x: spot.x,
        y: spot.y,
        collapsed: false,
      };
      setState((s) => ({
        tasks: [
          ...s.tasks.map((x) => (x.id === parentId ? { ...x, collapsed: false } : x)),
          t,
        ],
        editingNameId: id,
        contextMenu: null,
      }));
      focusNameInput();
    },
    [snapshot, setState],
  );

  const openContextMenu = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const p = pointerLocal(e);
      const l = g().layout(stateRef.current.editingTaskId, null);
      const origin = originOf(id, l.map);
      setState({
        contextMenu: {
          type: "task",
          id,
          x: e.clientX,
          y: e.clientY,
          parentId: id,
          localX: Math.max(0, p.x - origin.x),
          localY: Math.max(0, p.y - origin.y),
        },
      });
    },
    [setState],
  );

  const openHomeMenu = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setState({
        contextMenu: {
          type: "task",
          id,
          x: e.clientX,
          y: e.clientY,
          parentId: id,
          localX: 20,
          localY: 20,
        },
      });
    },
    [setState],
  );

  const onCanvasContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (extRef.current.panned) {
        extRef.current.panned = false;
        return;
      }
      const target = e.target as HTMLElement;
      if (e.target !== e.currentTarget && !(target.dataset && target.dataset.canvasLayer))
        return;
      const p = pointerLocal(e);
      setState({
        contextMenu: {
          type: "canvas",
          x: e.clientX,
          y: e.clientY,
          parentId: stateRef.current.editingTaskId,
          localX: p.x - 90,
          localY: p.y - 19,
        },
      });
    },
    [setState],
  );

  const addTaskFromMenu = useCallback(() => {
    const m = stateRef.current.contextMenu;
    if (!m || m.parentId == null) return;
    createTaskAt(m.parentId, m.localX, m.localY);
  }, [createTaskAt]);

  const setContextStatus = useCallback(
    (id: string, status: TaskStatus) => {
      setStatus(id, status);
      setState({ contextMenu: null });
    },
    [setStatus, setState],
  );

  /* ── second-click detection (edit name / create) ───────────────────── */
  const isSecondClick = (id: string) => {
    const ext = extRef.current;
    const t = Date.now();
    const hit = ext.lastClickId === id && t - ext.lastClickAt < 400;
    ext.lastClickId = id;
    ext.lastClickAt = t;
    return hit;
  };

  /* ── dragging ──────────────────────────────────────────────────────── */
  const onCanvasMouseDown = useCallback(
    (e: React.MouseEvent) => {
      closeContextMenu();
      const target = e.target as HTMLElement;
      const onFree =
        e.target === e.currentTarget || (target.dataset && target.dataset.canvasLayer === "1");
      if (e.button === 2) {
        if (!onFree) return;
        e.preventDefault();
        extRef.current.panned = false;
        setState({
          drag: {
            type: "pan",
            mouseX: e.clientX,
            mouseY: e.clientY,
            offX: stateRef.current.offset.x,
            offY: stateRef.current.offset.y,
          },
        });
        return;
      }
      if (e.button !== 0) return;
      if (!onFree) return;
      if (isSecondClick("__canvas")) {
        const p = pointerLocal(e);
        createTaskAt(stateRef.current.editingTaskId!, p.x - 90, p.y - 19);
      }
    },
    [closeContextMenu, setState, createTaskAt],
  );

  const onNodeMouseDown = useCallback(
    (id: string, e: React.MouseEvent) => {
      const anchor =
        e.target && (e.target as HTMLElement).closest
          ? (e.target as HTMLElement).closest("a[href]")
          : null;
      if (anchor && (e.metaKey || e.ctrlKey)) {
        e.stopPropagation();
        e.preventDefault();
        window.open(anchor.getAttribute("href")!, "_blank", "noreferrer");
        return;
      }
      e.stopPropagation();
      closeContextMenu();
      if (e.button !== 0) return;
      if (isSecondClick(id)) {
        e.preventDefault();
        startEditName(id);
        focusNameInput();
        return;
      }
      const l = g().layout(stateRef.current.editingTaskId, null);
      const n = l.map[id];
      if (!n) return;
      // Stop the browser's native link-drag/text-selection so dragging a card
      // that has a hyperlink in its name always moves the card, not the link.
      e.preventDefault();
      setState({
        drag: {
          type: "move",
          id,
          mouseX: e.clientX,
          mouseY: e.clientY,
          absX: n.x,
          absY: n.y,
          origAbsX: n.x,
          origAbsY: n.y,
        },
        dropTargetId: null,
        hoverId: id,
        pressedId: id,
      });
    },
    [closeContextMenu, setState, startEditName],
  );

  const onNodeDoubleClick = useCallback(
    (id: string, e: React.MouseEvent) => {
      if (e && e.stopPropagation) e.stopPropagation();
      startEditName(id);
      focusNameInput();
    },
    [startEditName],
  );

  const onResizeMouseDown = useCallback(
    (id: string, edge: "e" | "s" | "se", e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      closeContextMenu();
      if (e.button !== 0) return;
      snapshot();
      const graph = g();
      const size = graph.sizeOfTask(id, null);
      const auto = graph.autoSizeOf(id, null);
      setState({
        drag: {
          type: "resize",
          id,
          edge,
          mouseX: e.clientX,
          mouseY: e.clientY,
          startW: size.w,
          startH: size.h,
          minW: auto.w,
          minH: auto.h,
        },
      });
    },
    [closeContextMenu, snapshot, setState],
  );

  const onSeqHandleMouseDown = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      closeContextMenu();
      const p = pointerLocal(e);
      setState({ drag: { type: "seq", sourceId: id, mouseX: p.x, mouseY: p.y } });
    },
    [closeContextMenu, setState],
  );

  const removeLink = useCallback(
    (fromId: string, toId: string) => {
      snapshot();
      updateTask(fromId, {
        seqNext: (g().byId(fromId)!.seqNext || []).filter((n) => n !== toId),
      });
    },
    [snapshot, updateTask],
  );

  /* ── auto-expand / auto-pan while dragging ─────────────────────────── */
  const stopAutoPan = () => {
    const ext = extRef.current;
    if (ext.panTimer) clearInterval(ext.panTimer);
    ext.panTimer = null;
    ext.panVec = null;
  };

  const autoExpand = (targetId: string | null) => {
    const ext = extRef.current;
    if (ext.expandFor === targetId) return;
    if (ext.expandTimer) clearTimeout(ext.expandTimer);
    ext.expandFor = targetId;
    const t = targetId ? g().byId(targetId) : null;
    if (!t || !t.collapsed) return;
    ext.expandTimer = setTimeout(() => {
      const st = stateRef.current;
      if (st.drag && st.dropTargetId === targetId && g().byId(targetId!)?.collapsed) {
        updateTask(targetId!, { collapsed: false });
      }
    }, 600);
  };

  const autoPan = (e: { clientX: number; clientY: number }) => {
    const ext = extRef.current;
    const cr = ext.canvasEl!.getBoundingClientRect();
    const m = 48;
    const step = 12;
    let dx = 0;
    let dy = 0;
    if (e.clientX - cr.left < m) dx = step;
    else if (cr.right - e.clientX < m) dx = -step;
    if (e.clientY - cr.top < m) dy = step;
    else if (cr.bottom - e.clientY < m) dy = -step;
    if (!dx && !dy) {
      stopAutoPan();
      return;
    }
    if (ext.panVec && ext.panVec.x === dx && ext.panVec.y === dy) return;
    ext.panVec = { x: dx, y: dy };
    if (ext.panTimer) clearInterval(ext.panTimer);
    ext.panTimer = setInterval(() => {
      if (!stateRef.current.drag) {
        stopAutoPan();
        return;
      }
      setState((s) => ({ offset: { x: s.offset.x + dx, y: s.offset.y + dy } }));
      const d = stateRef.current.drag;
      if (d && d.type === "move")
        setState({
          drag: {
            ...d,
            origAbsX: d.origAbsX - dx / stateRef.current.zoom,
            origAbsY: d.origAbsY - dy / stateRef.current.zoom,
          },
        });
    }, 16);
  };

  /* ── window-level drag handlers ────────────────────────────────────── */
  const onWindowMouseMove = useCallback((e: MouseEvent) => {
    const drag = stateRef.current.drag;
    if (!drag || !extRef.current.canvasEl) return;
    if (drag.type === "pan") {
      const dx = e.clientX - drag.mouseX;
      const dy = e.clientY - drag.mouseY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) extRef.current.panned = true;
      setState({ offset: { x: drag.offX + dx, y: drag.offY + dy } });
    } else if (drag.type === "move") {
      const z = stateRef.current.zoom;
      const dx = (e.clientX - drag.mouseX) / z;
      const dy = (e.clientY - drag.mouseY) / z;
      const moved = drag.moved || Math.abs(dx) > 3 || Math.abs(dy) > 3;
      const absX = drag.origAbsX + dx;
      const absY = drag.origAbsY + dy;
      const p = pointerLocal(e);
      const graph = g();
      const l = graph.layout(stateRef.current.editingTaskId, drag.id);
      const target = moved
        ? graph.hitTest(p.x, p.y, graph.descendantsOf(drag.id), l)
        : null;
      autoExpand(target);
      autoPan(e);
      setState({ drag: { ...drag, absX, absY, moved }, dropTargetId: target });
    } else if (drag.type === "resize") {
      const z = stateRef.current.zoom;
      const dx = (e.clientX - drag.mouseX) / z;
      const dy = (e.clientY - drag.mouseY) / z;
      const patch: Partial<Task> = {};
      if (drag.edge !== "s") patch.minW = Math.max(drag.minW, drag.startW + dx);
      if (drag.edge !== "e") patch.minH = Math.max(drag.minH, drag.startH + dy);
      updateTask(drag.id, patch);
    } else if (drag.type === "seq") {
      const p = pointerLocal(e);
      const graph = g();
      const l = graph.layout(stateRef.current.editingTaskId, null);
      const over = graph.hitTest(p.x, p.y, new Set([drag.sourceId]), l);
      setState({
        drag: {
          ...drag,
          mouseX: p.x,
          mouseY: p.y,
          overId: over,
          invalid: !!over && !graph.canLink(drag.sourceId, over),
        },
      });
    }
  }, [setState, updateTask]);

  const onWindowMouseUp = useCallback(() => {
    const drag = stateRef.current.drag;
    stopAutoPan();
    if (extRef.current.expandTimer) clearTimeout(extRef.current.expandTimer);
    extRef.current.expandFor = null;
    if (!drag) return;
    if (drag.type === "move") {
      if (!drag.moved) {
        setState({ drag: null, dropTargetId: null, pressedId: null });
        return;
      }
      const graph = g();
      const l = graph.layout(stateRef.current.editingTaskId, drag.id);
      const newParent = stateRef.current.dropTargetId || stateRef.current.editingTaskId!;
      const origin = originOf(newParent, l.map);
      const isRoot = newParent === stateRef.current.editingTaskId;
      const rawX = drag.absX - origin.x;
      const rawY = drag.absY - origin.y;
      const spot = graph.resolveOverlap(
        newParent,
        drag.id,
        isRoot ? rawX : Math.max(0, rawX),
        isRoot ? rawY : Math.max(0, rawY),
      );
      const nx = spot.x;
      const ny = spot.y;
      const movedSet = graph.descendantsOf(drag.id);
      const chain = new Set<string>();
      let up: string | null = newParent;
      while (up && up !== stateRef.current.editingTaskId) {
        chain.add(up);
        const p = graph.byId(up);
        up = p ? p.parentId : null;
      }
      snapshot();
      const prune = (t: Task): Task => {
        const links = t.seqNext || [];
        const keep = links.filter(
          (n) =>
            !((movedSet.has(t.id) && chain.has(n)) || (chain.has(t.id) && movedSet.has(n))),
        );
        return keep.length === links.length ? t : { ...t, seqNext: keep };
      };
      setState((s) => ({
        tasks: s.tasks.map((t0) => {
          const t = prune(t0);
          if (t.id === drag.id) return { ...t, parentId: newParent, x: nx, y: ny };
          if (t.id === newParent && t.collapsed) return { ...t, collapsed: false };
          return t;
        }),
        drag: null,
        dropTargetId: null,
        pressedId: null,
      }));
    } else if (drag.type === "seq") {
      const graph = g();
      const l = graph.layout(stateRef.current.editingTaskId, null);
      const source = graph.byId(drag.sourceId)!;
      const targetId = graph.hitTest(drag.mouseX, drag.mouseY, new Set([drag.sourceId]), l);
      const target = targetId ? graph.byId(targetId) : null;
      if (target && graph.canLink(source.id, target.id)) {
        const links = source.seqNext || [];
        if (!links.includes(target.id)) {
          snapshot();
          updateTask(source.id, { seqNext: [...links, target.id] });
        }
      }
      setState({ drag: null });
    } else if (drag.type === "resize") {
      const relaxed = g().relaxOverlaps();
      setState(relaxed ? { tasks: relaxed, drag: null } : { drag: null });
    } else {
      setState({ drag: null, pressedId: null });
    }
  }, [setState, snapshot, updateTask]);

  /* ── keyboard + wheel + resize (window) ────────────────────────────── */
  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.key === "Delete" || e.key === "Backspace") && !e.metaKey && !e.ctrlKey) {
        const tag = (e.target as HTMLElement)?.tagName || "";
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        const st = stateRef.current;
        if (st.confirmDelete || !st.hoverId || st.drag) return;
        if ((e.target as HTMLElement)?.isContentEditable) return;
        e.preventDefault();
        if (st.screen === "home") setState({ confirmDelete: st.hoverId });
        else deleteTask(st.hoverId);
        return;
      }
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) redo();
      else undo();
    },
    [setState, deleteTask, redo, undo],
  );

  const onWheel = useCallback((e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    const ext = extRef.current;
    if (stateRef.current.screen !== "editor" || !ext.canvasEl) return;
    e.preventDefault();
    const cr = ext.canvasEl.getBoundingClientRect();
    const cx = e.clientX - cr.left;
    const cy = e.clientY - cr.top;
    setState((s) => {
      const z = Math.min(2.5, Math.max(0.3, s.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      const r = z / s.zoom;
      return { zoom: z, offset: { x: cx - (cx - s.offset.x) * r, y: cy - (cy - s.offset.y) * r } };
    });
  }, [setState]);

  const onResize = useCallback(() => {
    const narrow = window.innerWidth < 900;
    if (narrow !== stateRef.current.narrow) setState({ narrow });
  }, [setState]);

  /* ── mount: load + listeners ───────────────────────────────────────── */
  useEffect(() => {
    let alive = true;
    loadTasks().then((tasks) => {
      if (!alive) return;
      extRef.current.loaded = true;
      // Leave savedTasks unset so the persistence effect relaxes overlaps on the
      // freshly loaded graph (matches the export's load behavior).
      setState({ tasks });
    });
    const closeMenu = () => {
      if (stateRef.current.contextMenu) setState({ contextMenu: null });
    };
    window.addEventListener("mousemove", onWindowMouseMove);
    window.addEventListener("mouseup", onWindowMouseUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("mousedown", closeMenu);
    return () => {
      alive = false;
      window.removeEventListener("mousemove", onWindowMouseMove);
      window.removeEventListener("mouseup", onWindowMouseUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("mousedown", closeMenu);
      stopAutoPan();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── persistence: relax overlaps, then debounce-save ───────────────── */
  useEffect(() => {
    const ext = extRef.current;
    if (!ext.loaded) return;
    if (ext.savedTasks === state.tasks) return;
    ext.savedTasks = state.tasks;
    if (!stateRef.current.drag) {
      const relaxed = graphOf(state.tasks).relaxOverlaps();
      if (relaxed) {
        setState({ tasks: relaxed });
        return;
      }
    }
    if (ext.saveTimer) clearTimeout(ext.saveTimer);
    ext.saveTimer = setTimeout(() => {
      void saveTasks(stateRef.current.tasks);
      setState({ toast: "Guardado" });
      if (ext.toastTimer) clearTimeout(ext.toastTimer);
      ext.toastTimer = setTimeout(() => setState({ toast: null }), 1200);
    }, 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tasks]);

  const setCanvasEl = useCallback((el: HTMLElement | null) => {
    extRef.current.canvasEl = el;
  }, []);
  const setNameEl = useCallback((el: HTMLElement | null) => {
    extRef.current.nameEl = el;
    if (el) {
      // Fill the contentEditable name once and place the caret at the end.
      const id = stateRef.current.editingNameId;
      const t = id ? graphOf(stateRef.current.tasks).byId(id) : null;
      if (t && el.dataset.filled !== id) {
        el.dataset.filled = id!;
        el.innerHTML = t.nameHtml ? t.nameHtml : escapeHtml(t.name);
        el.focus();
        const r = document.createRange();
        r.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(r);
      }
    }
  }, []);

  const actions: Actions = {
    goHome,
    createNewRootTask,
    openEditor,
    onSearchChange,
    toggleFavoritesOnly,
    toggleFavorite,
    toggleExpandHome,
    toggleCollapse,
    setHomeFilter,
    setStatus,
    setHover,
    requestDelete,
    cancelDelete,
    confirmDeleteNow,
    deleteTask,
    onEditingNameChange,
    startEditName,
    stopEditName,
    commitNameHtml,
    onNameContextMenu,
    onNameKeyDown,
    onNamePaste,
    applyLink,
    removeLinkFromSelection,
    cancelLinkDialog,
    onLinkUrlChange,
    onLinkKeyDown,
    openContextMenu,
    openHomeMenu,
    onCanvasContextMenu,
    onCanvasMouseDown,
    addTaskFromMenu,
    setContextStatus,
    closeContextMenu,
    onNodeMouseDown,
    onResizeMouseDown,
    onSeqHandleMouseDown,
    onNodeDoubleClick,
    removeLink,
    setHoverArrow,
  };

  return { state, graph: graphOf(state.tasks), setCanvasEl, setNameEl, actions };
}
