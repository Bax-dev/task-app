import { z } from 'zod';

export const TRIGGERS = ['TASK_CREATED', 'TASK_UPDATED', 'TASK_STATUS_CHANGED', 'TASK_ASSIGNED', 'TASK_COMMENT_ADDED', 'SPRINT_STARTED', 'SPRINT_COMPLETED'] as const;
export const ACTIONS = ['ASSIGN_USER', 'CHANGE_STATUS', 'ADD_LABEL', 'ADD_COMMENT', 'SEND_NOTIFICATION', 'MOVE_TO_SPRINT'] as const;
const STATUSES = ['TODO', 'IN_PROGRESS', 'DONE', 'REJECTED', 'CANCELLED'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

/** Optional filters, checked against the task after the event (so for status changes, the new status). */
export const conditionsSchema = z
  .object({
    projectId: z.string().uuid().optional(),
    status: z.enum(STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
  })
  .strict();

/** What each action needs to know. */
export const actionConfigSchemas = {
  ASSIGN_USER: z.object({ userId: z.string().uuid() }).strict(),
  CHANGE_STATUS: z.object({ status: z.enum(STATUSES) }).strict(),
  ADD_LABEL: z.object({ labelId: z.string().uuid() }).strict(),
  ADD_COMMENT: z.object({ content: z.string().trim().min(1).max(2000) }).strict(),
  // No userId = notify the task's assignees.
  SEND_NOTIFICATION: z.object({ message: z.string().trim().min(1).max(500), userId: z.string().uuid().optional() }).strict(),
  MOVE_TO_SPRINT: z.object({ sprintId: z.string().uuid() }).strict(),
} satisfies Record<(typeof ACTIONS)[number], z.ZodTypeAny>;

export type Conditions = z.infer<typeof conditionsSchema>;
export type ActionConfig = { [K in keyof typeof actionConfigSchemas]: z.infer<(typeof actionConfigSchemas)[K]> };

export const createAutomationSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().max(2000).optional(),
  trigger: z.enum(TRIGGERS),
  conditions: conditionsSchema.nullish(),
  action: z.enum(ACTIONS),
  actionConfig: z.record(z.string(), z.unknown()),
  enabled: z.boolean().optional(),
  organizationId: z.string().uuid('Invalid organization ID'),
});

export const updateAutomationSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  trigger: z.enum(TRIGGERS).optional(),
  conditions: conditionsSchema.nullish(),
  action: z.enum(ACTIONS).optional(),
  actionConfig: z.record(z.string(), z.unknown()).optional(),
  enabled: z.boolean().optional(),
});

export type CreateAutomationDTO = z.infer<typeof createAutomationSchema>;
export type UpdateAutomationDTO = z.infer<typeof updateAutomationSchema>;
