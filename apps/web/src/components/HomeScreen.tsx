"use client";

import {
  STATUS_META,
  formatRelative,
  type TaskStatus,
} from "@/lib/engine";
import type { TaskDesigner } from "@/hooks/useTaskDesigner";
import { ChevronRight, Clock, Star, Trash } from "./icons";

const STATUS_ORDER: TaskStatus[] = [
  "pendiente",
  "en_progreso",
  "bloqueada",
  "completada",
];

export function HomeScreen({ app }: { app: TaskDesigner }) {
  const { state, graph, actions } = app;
  const { eff, blockers } = graph.statusResolver();
  const narrow = state.narrow;

  const padH = narrow ? "14px 16px" : "18px 28px";
  const padGrid = narrow ? "4px 16px 20px" : "4px 28px 28px";

  /* Left panel: tasks at any level with the selected status, newest first. */
  const listFilter = state.homeFilter;
  const pathOf = (id: string): string => {
    const parts: string[] = [];
    let cur = graph.byId(id)?.parentId ? graph.byId(graph.byId(id)!.parentId!) : null;
    while (cur) {
      parts.unshift(cur.name);
      cur = cur.parentId ? graph.byId(cur.parentId) : null;
    }
    return parts.join(" - ");
  };
  const rootOf = (id: string) => {
    let cur = graph.byId(id)!;
    while (cur.parentId) cur = graph.byId(cur.parentId)!;
    return cur;
  };
  const filteredList = graph.tasks
    .filter((t) => eff(t.id) === listFilter)
    .sort((p, q) => (q.modifiedAt || 0) - (p.modifiedAt || 0));

  /* Right column: root tasks, favorites-filtered + searched, newest first. */
  const q = state.search.trim().toLowerCase();
  const roots = graph
    .getChildren(null)
    .filter((t) => (!state.favoritesOnly || t.favorite) && graph.matches(t, q))
    .sort((a, b) => b.modifiedAt - a.modifiedAt);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* top bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          padding: padH,
          borderBottom: "0.5px solid #e2e2df",
          flexShrink: 0,
        }}
      >
        <div
          onClick={actions.goHome}
          style={{
            fontSize: 15,
            fontWeight: 500,
            cursor: "pointer",
            letterSpacing: "-0.01em",
            whiteSpace: "nowrap",
          }}
        >
          Task designer
        </div>
        <input
          value={state.search}
          onChange={(e) => actions.onSearchChange(e.target.value)}
          placeholder="Buscar tarea..."
          style={{
            flex: 1,
            minWidth: 140,
            maxWidth: 360,
            border: "0.5px solid #e2e2df",
            background: "#fff",
            borderRadius: 8,
            padding: "8px 12px",
            fontSize: 13,
            color: "#1c1c1a",
            outline: "none",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexShrink: 0 }}>
          <button onClick={actions.createNewRootTask} style={newTaskBtn}>
            + Nueva tarea
          </button>
          <div style={avatar}>A</div>
        </div>
      </div>

      {/* grid */}
      <div
        style={{
          flex: 1,
          overflow: "hidden",
          display: "grid",
          gridTemplateColumns: narrow ? "1fr" : "1fr 2fr",
          gap: 20,
          padding: padGrid,
          overflowY: narrow ? "auto" : "hidden",
        }}
      >
        {/* ── Left: status panel ── */}
        <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "8px 2px 2px" }}>
            <span style={{ fontSize: 14, fontWeight: 500, color: "#1c1c1a" }}>
              Actividades por estado
            </span>
            <span style={{ fontSize: 11, color: "#b0b0aa" }}>todos los niveles</span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "0 2px 4px" }}>
            {STATUS_ORDER.map((v) => {
              const on = listFilter === v;
              const count = graph.tasks.filter((t) => eff(t.id) === v).length;
              return (
                <div
                  key={v}
                  onClick={() => actions.setHomeFilter(v)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    border: `0.5px solid ${on ? "#1c1c1a" : "#d8d8d4"}`,
                    background: on ? "#1c1c1a" : "#fff",
                    color: on ? "#fff" : "#55554f",
                    borderRadius: 999,
                    padding: "4px 10px",
                    fontSize: 11,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: STATUS_META[v].color,
                    }}
                  />
                  {STATUS_META[v].label} ({count})
                </div>
              );
            })}
          </div>

          <div
            style={{
              border: "0.5px solid #e2e2df",
              background: "#fff",
              borderRadius: 12,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 78px",
                gap: 8,
                padding: "9px 14px",
                borderBottom: "0.5px solid #ececea",
                background: "#fafaf9",
              }}
            >
              <span style={{ fontSize: 11, color: "#8a8a83" }}>
                {STATUS_META[listFilter].label}
              </span>
              <span style={{ fontSize: 11, color: "#8a8a83", textAlign: "right" }}>
                Modificada
              </span>
            </div>
            {filteredList.length === 0 ? (
              <div style={{ padding: "16px 14px", fontSize: 12, color: "#b0b0aa" }}>
                Sin tareas en este estado.
              </div>
            ) : (
              filteredList.map((t) => {
                const full = pathOf(t.id) ? pathOf(t.id) + " - " + t.name : t.name;
                return (
                  <div
                    key={t.id}
                    onDoubleClick={() => actions.openEditor(rootOf(t.id).id)}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 78px",
                      gap: 8,
                      alignItems: "center",
                      padding: "9px 14px",
                      borderBottom: "0.5px solid #f3f3f0",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: STATUS_META[eff(t.id)].color,
                          flexShrink: 0,
                        }}
                      />
                      <div
                        title={full}
                        style={{
                          fontSize: 12,
                          color: "#1c1c1a",
                          minWidth: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {full}
                      </div>
                    </div>
                    <span style={{ fontSize: 11, color: "#b0b0aa", textAlign: "right" }}>
                      {formatRelative(t.modifiedAt)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ── Right: root task cards ── */}
        <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              padding: "8px 2px 2px",
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 500, color: "#1c1c1a" }}>
              Tareas principales ({roots.length})
            </span>
            <button
              onClick={actions.toggleFavoritesOnly}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                border: `0.5px solid ${state.favoritesOnly ? "#1c1c1a" : "#d8d8d4"}`,
                background: state.favoritesOnly ? "#1c1c1a" : "#fff",
                color: state.favoritesOnly ? "#fff" : "#55554f",
                borderRadius: 999,
                padding: "6px 12px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              <Star
                size={12}
                fill={state.favoritesOnly ? "#fff" : "none"}
                stroke={state.favoritesOnly ? "#fff" : "#8a8a83"}
              />
              Favoritas
            </button>
          </div>

          {roots.length === 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                padding: "80px 0",
              }}
            >
              <div style={{ fontSize: 14, color: "#8a8a83" }}>Todavía no hay tareas.</div>
              <button
                onClick={actions.createNewRootTask}
                style={{ ...newTaskBtn, padding: "9px 16px" }}
              >
                + Crear tarea
              </button>
            </div>
          ) : (
            roots.map((t) => (
              <HomeCard
                key={t.id}
                app={app}
                taskId={t.id}
                statusColor={STATUS_META[eff(t.id)].color}
                statusLabel={STATUS_META[eff(t.id)].label}
                statusTitle={
                  blockers(t.id).length
                    ? "Bloqueada por: " + blockers(t.id).join(", ")
                    : STATUS_META[eff(t.id)].label
                }
                statusTint={STATUS_META[eff(t.id)].tint}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function HomeCard({
  app,
  taskId,
  statusColor,
  statusLabel,
  statusTitle,
  statusTint,
}: {
  app: TaskDesigner;
  taskId: string;
  statusColor: string;
  statusLabel: string;
  statusTitle: string;
  statusTint: string;
}) {
  const { state, graph, actions } = app;
  const { eff } = graph.statusResolver();
  const task = graph.byId(taskId)!;
  const children = graph.getChildren(taskId);
  const hasProgress = children.length > 0;
  const progressPct = hasProgress
    ? Math.round(
        (children.filter((c) => eff(c.id) === "completada").length / children.length) * 100,
      )
    : 0;
  const expanded = !!state.expandedHome[taskId];

  return (
    <div
      onContextMenu={(e) => actions.openHomeMenu(taskId, e)}
      onDoubleClick={() => actions.openEditor(taskId)}
      onMouseEnter={() => actions.setHover(taskId)}
      onMouseLeave={() => actions.setHover(null)}
      style={{
        border: "0.5px solid #e2e2df",
        background: statusTint,
        borderRadius: 12,
        padding: "14px 16px",
        cursor: "pointer",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ChevronRight
            size={14}
            style={{
              cursor: "pointer",
              transform: expanded ? "rotate(90deg)" : "rotate(0deg)",
              transition: "transform .15s",
              flexShrink: 0,
            }}
            onClick={(e) => {
              e.stopPropagation();
              actions.toggleExpandHome(taskId);
            }}
          />
          <span style={{ fontSize: 14, fontWeight: 500 }}>{task.name}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              title={statusTitle}
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: statusColor,
                display: "inline-block",
              }}
            />
            <span style={{ fontSize: 11, color: "#8a8a83" }}>{statusLabel}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Star
              size={15}
              fill={task.favorite ? "#1c1c1a" : "none"}
              stroke={task.favorite ? "#1c1c1a" : "#8a8a83"}
              onClick={(e) => {
                e.stopPropagation();
                actions.toggleFavorite(taskId);
              }}
            />
            <Trash
              size={15}
              onClick={(e) => {
                e.stopPropagation();
                actions.requestDelete(taskId);
              }}
            />
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, width: 160 }}>
          {hasProgress && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: "100%" }}>
              <div
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  background: "#ecece8",
                  overflow: "hidden",
                }}
              >
                <div style={{ height: "100%", background: "#1c1c1a", width: `${progressPct}%` }} />
              </div>
              <span style={{ fontSize: 11, color: "#8a8a83" }}>{progressPct}%</span>
            </div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <Clock />
          <span style={{ fontSize: 11, color: "#b0b0aa" }}>{formatRelative(task.modifiedAt)}</span>
        </div>
      </div>

      {expanded && children.length > 0 && <HomeDiagram app={app} taskId={taskId} />}
    </div>
  );
}

function HomeDiagram({ app, taskId }: { app: TaskDesigner; taskId: string }) {
  const { graph, actions } = app;
  const { eff } = graph.statusResolver();
  const l = graph.layout(taskId, null);
  if (!l.nodes.length) return null;
  const minX = Math.min(...l.nodes.map((n) => n.x));
  const minY = Math.min(...l.nodes.map((n) => n.y));
  const maxX = Math.max(...l.nodes.map((n) => n.x + n.w));
  const maxY = Math.max(...l.nodes.map((n) => n.y + n.h));
  const bw = maxX - minX;
  const bh = maxY - minY;
  const scale = Math.min(1, 760 / bw);
  const height = Math.round(bh * scale) + 32;
  l.nodes.forEach((n) => {
    n.x -= minX;
    n.y -= minY;
  });
  const arrows = graph.arrowsFor(l);

  return (
    <div
      style={{
        marginTop: 14,
        padding: 16,
        background: "#fafaf9",
        borderRadius: 10,
        border: "0.5px solid #ececea",
        overflow: "hidden",
        height,
      }}
    >
      <div style={{ position: "relative", transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <svg
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1,
            height: 1,
            overflow: "visible",
            pointerEvents: "none",
          }}
        >
          <defs>
            <marker id="diagarrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="#a8a8a1" />
            </marker>
          </defs>
          {arrows.map((seg) => (
            <path
              key={seg.from + ">" + seg.to}
              d={seg.d}
              fill="none"
              stroke="#a8a8a1"
              strokeWidth={1.3}
              markerEnd="url(#diagarrow)"
            />
          ))}
        </svg>
        {l.nodes.map((n) => (
          <div
            key={n.id}
            style={{
              position: "absolute",
              left: n.x,
              top: n.y,
              width: n.w,
              height: n.h,
              borderRadius: 10,
              zIndex: n.depth + 1,
              background: n.hasKids ? "#f1f1ee" : "#fff",
              border: `0.5px solid ${n.hasKids ? "#d9d9d4" : "#e2e2df"}`,
            }}
          >
            <div style={{ height: 34, display: "flex", alignItems: "center", gap: 6, padding: "0 10px" }}>
              {n.hasKids && (
                <ChevronRight
                  size={11}
                  style={{
                    cursor: "pointer",
                    transform: n.task.collapsed ? "rotate(0deg)" : "rotate(90deg)",
                    flexShrink: 0,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    actions.toggleCollapse(n.id);
                  }}
                />
              )}
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: STATUS_META[eff(n.id)].color,
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontSize: 12,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {n.task.name}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const newTaskBtn: React.CSSProperties = {
  border: "none",
  background: "#1c1c1a",
  color: "#fff",
  fontSize: 13,
  fontWeight: 500,
  padding: "8px 14px",
  borderRadius: 8,
  cursor: "pointer",
};

const avatar: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: "50%",
  background: "#e2e2df",
  color: "#55554f",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 12,
  fontWeight: 500,
};
