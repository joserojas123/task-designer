import type { Task } from "@task-designer/shared";

/** Fallback graph when there's no API, no local cache, or the backend is unreachable. */
export function buildSeed(): Task[] {
  return [];
}

export const STORE_KEY = "task-designer:tasks:v1";
