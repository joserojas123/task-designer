import { z } from "zod";
import { TASK_STATUSES } from "./status";
import { sanitizeNameHtml } from "./nameHtml";

export const taskStatusSchema = z.enum(TASK_STATUSES);

export const taskSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  status: taskStatusSchema,
  favorite: z.boolean(),
  modifiedAt: z.number().int().nonnegative(),
  parentId: z.string().nullable(),
  seqNext: z.array(z.string()),
  x: z.number(),
  y: z.number(),
  collapsed: z.boolean(),
  minW: z.number().nullable().optional(),
  minH: z.number().nullable().optional(),
  nameHtml: z
    .string()
    .nullable()
    .optional()
    .transform((v) => sanitizeNameHtml(v)),
});

export const syncTasksSchema = z.object({
  tasks: z.array(taskSchema),
});

export type TaskInput = z.infer<typeof taskSchema>;
export type SyncTasksInput = z.infer<typeof syncTasksSchema>;
