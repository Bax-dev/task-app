import { z } from 'zod';

export const createSprintSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  goal: z.string().max(2000).optional(),
  startDate: z.string().date().optional().nullable(),
  endDate: z.string().date().optional().nullable(),
  organizationId: z.string().uuid('Invalid organization ID'),
});

export const updateSprintSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  goal: z.string().max(2000).optional().nullable(),
  startDate: z.string().date().optional().nullable(),
  endDate: z.string().date().optional().nullable(),
  status: z.enum(['PLANNING', 'ACTIVE', 'COMPLETED']).optional(),
  // When completing: where unfinished tasks go. 'BACKLOG' (default) or another open sprint's id.
  moveOpenTasksTo: z.union([z.literal('BACKLOG'), z.string().uuid()]).optional(),
});

export const sprintTaskSchema = z.object({
  taskId: z.string().uuid('Invalid task ID'),
  storyPoints: z.number().int().min(0).max(100).optional(),
});

export type CreateSprintDTO = z.infer<typeof createSprintSchema>;
export type UpdateSprintDTO = z.infer<typeof updateSprintSchema>;
export type SprintTaskDTO = z.infer<typeof sprintTaskSchema>;
