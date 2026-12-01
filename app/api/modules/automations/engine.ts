import { AutomationTrigger, Prisma, TaskStatus } from '@prisma/client';
import { prisma } from '@/lib/db/client';
import { canAccessSpace } from '@/lib/guards/space-guard';
import { publishEvent } from '@/lib/redis-pubsub';
import { logAudit } from '@/lib/audit';
import { notifyTaskAssigned, notifyTaskUpdated } from '@/app/api/modules/notifications/services';
import { actionConfigSchemas, conditionsSchema, type ActionConfig, type Conditions } from './types';

export type AutomationEvent =
  | { trigger: 'TASK_CREATED' | 'TASK_UPDATED' | 'TASK_STATUS_CHANGED' | 'TASK_ASSIGNED' | 'TASK_COMMENT_ADDED'; organizationId: string; taskId: string }
  | { trigger: 'SPRINT_STARTED' | 'SPRINT_COMPLETED'; organizationId: string; sprintId: string };

// shortcut: sprint rules touch at most this many tasks per event; batch it if sprints get bigger.
const MAX_SPRINT_TASKS = 500;

const taskSelect = {
  id: true,
  title: true,
  status: true,
  priority: true,
  projectId: true,
  assignToSpace: true,
  assignments: { select: { userId: true } },
  project: { select: { name: true, spaceId: true, space: { select: { organizationId: true } } } },
} satisfies Prisma.TaskSelect;

type RuleTask = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;
type Rule = { id: string; name: string; action: keyof ActionConfig; actionConfig: unknown; conditions: unknown; createdById: string };

export function matchesConditions(raw: unknown, task: Pick<RuleTask, 'projectId' | 'status' | 'priority'>): boolean {
  if (raw == null) return true;
  const parsed = conditionsSchema.safeParse(raw);
  if (!parsed.success) return false; // malformed rules never fire
  const c: Conditions = parsed.data;
  return (!c.projectId || c.projectId === task.projectId) && (!c.status || c.status === task.status) && (!c.priority || c.priority === task.priority);
}

/**
 * Runs every enabled rule for this org and trigger. Actions write to the database directly and never go
 * back through the task services, so a rule can't fire other rules (no loops). Every reference is
 * re-checked against the task's org at run time, since users, labels and sprints can change after saving.
 */
export async function runAutomations(event: AutomationEvent): Promise<number> {
  const rules = (await prisma.automation.findMany({
    where: { organizationId: event.organizationId, trigger: event.trigger as AutomationTrigger, enabled: true },
    select: { id: true, name: true, action: true, actionConfig: true, conditions: true, createdById: true },
  })) as Rule[];
  if (!rules.length) return 0;

  const taskIds =
    'taskId' in event
      ? [event.taskId]
      : (await prisma.sprintTask.findMany({ where: { sprintId: event.sprintId }, select: { taskId: true }, take: MAX_SPRINT_TASKS })).map((s) => s.taskId);

  let applied = 0;
  for (const taskId of taskIds) {
    const task = await prisma.task.findUnique({ where: { id: taskId }, select: taskSelect });
    if (!task || task.project.space.organizationId !== event.organizationId) continue;

    for (const rule of rules) {
      if (!matchesConditions(rule.conditions, task)) continue;
      try {
        if (await applyAction(rule, task, event.organizationId)) {
          applied += 1;
          logAudit({ userId: rule.createdById, organizationId: event.organizationId, taskId: task.id, description: `automation "${rule.name}" ran (${rule.action.toLowerCase().replace(/_/g, ' ')})` });
        }
      } catch (err: any) {
        console.error(`[automation] rule ${rule.id} failed on task ${task.id}:`, err?.message || err);
      }
    }
    // Comments too: ADD_COMMENT must show up live on an open task page.
    publishEvent(`events:project:${task.projectId}`, { type: 'TASK_UPDATED', tags: ['Tasks', 'Comments'], ids: [task.id, `project-${task.projectId}`], projectId: task.projectId }).catch(() => {});
  }
  return applied;
}

/** Fire-and-forget wrapper for request handlers: automations must never fail or slow the user's request. */
export function fireAutomations(event: AutomationEvent) {
  runAutomations(event).catch((err) => console.error('[automation] run failed:', err?.message || err));
}

/** Returns true if the rule changed something. */
async function applyAction(rule: Rule, task: RuleTask, organizationId: string): Promise<boolean> {
  const parsed = actionConfigSchemas[rule.action].safeParse(rule.actionConfig);
  if (!parsed.success) return false; // saved before settings existed, or malformed
  const taskLink = `/projects/${task.projectId}/tasks/${task.id}`;
  const by = `Automation "${rule.name}"`;

  switch (rule.action) {
    case 'ASSIGN_USER': {
      const { userId } = parsed.data as ActionConfig['ASSIGN_USER'];
      if (task.assignToSpace || task.assignments.some((a) => a.userId === userId)) return false;
      if (!(await canAccessSpace(userId, task.project.spaceId))) return false;
      await prisma.taskAssignment.createMany({ data: [{ taskId: task.id, userId }], skipDuplicates: true });
      notifyTaskAssigned({ assigneeId: userId, taskTitle: task.title, projectName: task.project.name, assignedByName: by, taskLink }).catch(() => {});
      return true;
    }
    case 'CHANGE_STATUS': {
      const { status } = parsed.data as ActionConfig['CHANGE_STATUS'];
      if (task.status === status) return false;
      await prisma.task.update({ where: { id: task.id }, data: { status: status as TaskStatus, ...(status !== 'REJECTED' && { rejectionReason: null }) } });
      return true;
    }
    case 'ADD_LABEL': {
      const { labelId } = parsed.data as ActionConfig['ADD_LABEL'];
      const label = await prisma.label.findFirst({ where: { id: labelId, organizationId }, select: { id: true } });
      if (!label) return false;
      const { count } = await prisma.taskLabel.createMany({ data: [{ taskId: task.id, labelId }], skipDuplicates: true });
      return count > 0;
    }
    case 'ADD_COMMENT': {
      const { content } = parsed.data as ActionConfig['ADD_COMMENT'];
      await prisma.comment.create({ data: { taskId: task.id, content, createdById: rule.createdById } });
      return true;
    }
    case 'SEND_NOTIFICATION': {
      const { message, userId } = parsed.data as ActionConfig['SEND_NOTIFICATION'];
      const recipients = userId ? [userId] : task.assignments.map((a) => a.userId);
      // Only people who can see the task get told about it.
      const allowed = (await Promise.all(recipients.map(async (id) => ((await canAccessSpace(id, task.project.spaceId)) ? id : null)))).filter(
        (id): id is string => !!id,
      );
      if (!allowed.length) return false;
      await notifyTaskUpdated({ assigneeIds: allowed, updatedByName: by, change: message, taskTitle: task.title, taskLink });
      return true;
    }
    case 'MOVE_TO_SPRINT': {
      const { sprintId } = parsed.data as ActionConfig['MOVE_TO_SPRINT'];
      const sprint = await prisma.sprint.findFirst({ where: { id: sprintId, organizationId, status: { not: 'COMPLETED' } }, select: { id: true } });
      if (!sprint) return false;
      // A task sits in one open sprint at a time; completed sprints keep their history.
      await prisma.$transaction([
        prisma.sprintTask.deleteMany({ where: { taskId: task.id, sprintId: { not: sprintId }, sprint: { status: { not: 'COMPLETED' } } } }),
        prisma.sprintTask.createMany({ data: [{ sprintId, taskId: task.id }], skipDuplicates: true }),
      ]);
      return true;
    }
  }
}
