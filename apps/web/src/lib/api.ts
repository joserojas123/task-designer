import type { Task } from "@task-designer/shared";
import { buildSeed, STORE_KEY } from "./seed";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export const hasBackend = Boolean(API_URL);

/* ── localStorage (fallback + offline cache) ─────────────────────────────── */

function readLocal(): Task[] | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Task[]) : null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch {
    /* storage unavailable */
  }
  return null;
}

export function writeLocal(tasks: Task[]): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(tasks));
  } catch {
    /* no space / unavailable */
  }
}

/* ── API ─────────────────────────────────────────────────────────────────── */

/**
 * Loads the task graph. With a backend configured it fetches from the API and
 * caches locally; otherwise it falls back to localStorage, then to the seed.
 */
export async function loadTasks(): Promise<Task[]> {
  if (hasBackend) {
    try {
      const res = await fetch(`${API_URL}/tasks`, { cache: "no-store" });
      if (res.ok) {
        const tasks = (await res.json()) as Task[];
        if (Array.isArray(tasks) && tasks.length) {
          writeLocal(tasks);
          return tasks;
        }
      }
    } catch {
      /* offline — fall through to local cache */
    }
  }
  return readLocal() ?? buildSeed();
}

/** Persists the whole graph. Writes locally always; syncs to the API when present. */
export async function saveTasks(tasks: Task[]): Promise<void> {
  writeLocal(tasks);
  if (!hasBackend) return;
  try {
    await fetch(`${API_URL}/tasks`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tasks }),
    });
  } catch {
    /* offline — the local cache still holds the latest */
  }
}
