import type { TaskStatus } from "./status";

/**
 * The single entity in Task designer. Everything on screen is a Task; tasks
 * relate to each other only by:
 *  - composition (nesting) via `parentId` — a task has at most one parent;
 *  - sequence via `seqNext` — a task can precede others with an arrow.
 *
 * A task with `parentId === null` is simply a root-level task, not a different
 * kind of thing (the model is self-similar).
 */
export interface Task {
  id: string;
  name: string;
  /** Author-set status. The *displayed* status may be derived (see engine). */
  status: TaskStatus;
  favorite: boolean;
  /** Epoch millis of last modification — the home list sorts by this, desc. */
  modifiedAt: number;
  parentId: string | null;
  /** IDs this task points to in sequence (outgoing arrows). */
  seqNext: string[];
  /** Position within the parent's content box (canvas coordinates). */
  x: number;
  y: number;
  collapsed: boolean;
  /** Optional manual minimum size when a container was resized by hand. */
  minW?: number | null;
  minH?: number | null;
  /** Optional rich-text HTML for the name (used only when it contains links). */
  nameHtml?: string | null;
}

/** Payload the web app sends to persist the full task graph. */
export interface SyncTasksPayload {
  tasks: Task[];
}
