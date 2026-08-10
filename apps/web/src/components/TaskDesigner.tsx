"use client";

import { useTaskDesigner } from "@/hooks/useTaskDesigner";
import { STATUS_META, type TaskStatus } from "@/lib/engine";
import { HomeScreen } from "./HomeScreen";
import { EditorScreen } from "./EditorScreen";
import { Check, Plus, Trash } from "./icons";

const STATUS_ORDER: TaskStatus[] = [
  "pendiente",
  "en_progreso",
  "bloqueada",
  "completada",
];

export function TaskDesigner() {
  const app = useTaskDesigner();
  const { state, graph, actions } = app;

  const { eff, blockers, canComplete, activeChildren } = graph.statusResolver();
  const menu = state.contextMenu;

  const confirmName =
    state.confirmDelete && graph.byId(state.confirmDelete)
      ? graph.byId(state.confirmDelete)!.name
      : "";

  const menuBlocked =
    menu?.type === "task" && menu.id ? blockers(menu.id).length > 0 : false;

  const menuAutoActive =
    menu?.type === "task" && menu.id && !menuBlocked
      ? activeChildren(menu.id).length > 0
      : false;

  const statusOptions =
    menu?.type === "task" && menu.id && !menuBlocked && !menuAutoActive
      ? STATUS_ORDER.filter(
          (v) =>
            v !== eff(menu.id!) &&
            (v !== "completada" || canComplete(menu.id!)),
        )
      : [];

  return (
    <div
      style={{
        width: "100%",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "#f7f7f6",
        color: "#1c1c1a",
        overflow: "hidden",
      }}
    >
      {state.screen === "home" ? (
        <HomeScreen app={app} />
      ) : (
        <EditorScreen app={app} />
      )}

      {/* ── Toast ── */}
      {state.toast && (
        <div
          style={{
            position: "fixed",
            top: 96,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 70,
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "#1c1c1a",
            color: "#fff",
            borderRadius: 999,
            padding: "8px 16px",
            fontSize: 12,
            boxShadow: "0 6px 20px rgba(0,0,0,0.16)",
          }}
        >
          <Check />
          {state.toast}
        </div>
      )}

      {/* ── Link dialog ── */}
      {state.linkDialog && (
        <div
          style={overlayStyle(85)}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div style={dialogStyle(380)}>
            <div style={{ fontSize: 14, fontWeight: 500, color: "#1c1c1a" }}>
              Enlazar “{state.linkDialog.text}”
            </div>
            <input
              value={state.linkDialog.url}
              onChange={(e) => actions.onLinkUrlChange(e.target.value)}
              onKeyDown={actions.onLinkKeyDown}
              autoFocus
              placeholder="https://"
              style={{
                border: "0.5px solid #d8d8d4",
                borderRadius: 8,
                padding: "8px 10px",
                fontSize: 12,
                color: "#1c1c1a",
                outline: "none",
              }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <button onClick={actions.removeLinkFromSelection} style={ghostBtn}>
                Quitar enlace
              </button>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={actions.cancelLinkDialog} style={ghostBtn}>
                  Cancelar
                </button>
                <button onClick={actions.applyLink} style={darkBtn}>
                  Enlazar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm delete ── */}
      {state.confirmDelete && (
        <div style={overlayStyle(80)} onMouseDown={(e) => e.stopPropagation()}>
          <div style={dialogStyle(340)}>
            <div style={{ fontSize: 14, fontWeight: 500, color: "#1c1c1a" }}>
              Eliminar “{confirmName}”
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.5, color: "#8a8a83" }}>
              Se eliminarán también todas sus tareas anidadas. Puedes revertirlo
              con Ctrl+Z.
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={actions.cancelDelete} style={ghostBtn}>
                Cancelar
              </button>
              <button
                onClick={actions.confirmDeleteNow}
                style={{ ...darkBtn, background: "#ef4444" }}
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Context menu ── */}
      {menu && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            left: menu.x,
            top: menu.y,
            zIndex: 50,
            background: "#fff",
            border: "0.5px solid #e2e2df",
            borderRadius: 8,
            padding: 4,
            boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
          }}
        >
          {state.screen === "editor" && (
            <MenuRow onClick={actions.addTaskFromMenu} icon={<Plus />}>
              {menu.type === "task" ? "Agregar tarea dentro" : "Agregar tarea"}
            </MenuRow>
          )}

          {menu.type === "task" && menu.id && (
            <>
              {menuBlocked ? (
                <div style={{ fontSize: 10, color: "#b0b0aa", padding: "3px 12px 5px" }}>
                  Bloqueada por: {blockers(menu.id).join(", ")}
                </div>
              ) : menuAutoActive ? (
                <div style={{ fontSize: 10, color: "#b0b0aa", padding: "3px 12px 5px" }}>
                  En progreso por: {activeChildren(menu.id).join(", ")}
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 10, color: "#b0b0aa", padding: "3px 12px 5px" }}>
                    Estado
                  </div>
                  {statusOptions.map((v) => (
                    <div
                      key={v}
                      onClick={() => actions.setContextStatus(menu.id!, v)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 12,
                        color: "#1c1c1a",
                        padding: "6px 12px",
                        borderRadius: 6,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f3f3f0")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          background: STATUS_META[v].color,
                        }}
                      />
                      {STATUS_META[v].label}
                    </div>
                  ))}
                </>
              )}
              {state.screen === "editor" && (
                <>
                  <div style={{ height: "0.5px", background: "#ececea", margin: "4px 6px" }} />
                  <MenuRow onClick={() => actions.deleteTask(menu.id!)} icon={<Trash size={12} />}>
                    Eliminar tarea
                  </MenuRow>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuRow({
  children,
  icon,
  onClick,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        fontSize: 12,
        color: "#1c1c1a",
        padding: "7px 12px",
        borderRadius: 6,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#f3f3f0")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {icon}
      {children}
    </div>
  );
}

const overlayStyle = (z: number): React.CSSProperties => ({
  position: "fixed",
  inset: 0,
  zIndex: z,
  background: "rgba(28,28,26,0.28)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});

const dialogStyle = (w: number): React.CSSProperties => ({
  background: "#fff",
  borderRadius: 12,
  padding: "22px 24px",
  width: w,
  boxShadow: "0 18px 48px rgba(0,0,0,0.2)",
  display: "flex",
  flexDirection: "column",
  gap: 12,
});

const ghostBtn: React.CSSProperties = {
  border: "0.5px solid #d8d8d4",
  background: "#fff",
  color: "#55554f",
  borderRadius: 999,
  padding: "6px 14px",
  fontSize: 12,
  cursor: "pointer",
};

const darkBtn: React.CSSProperties = {
  border: "none",
  background: "#1c1c1a",
  color: "#fff",
  borderRadius: 999,
  padding: "6px 14px",
  fontSize: 12,
  cursor: "pointer",
};
