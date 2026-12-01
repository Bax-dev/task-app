import { TaskStatus, TaskPriority } from '@prisma/client';
import { prisma } from '@/lib/db/client';
import { requireOrgAdmin, requireNonGuest, assertIssueTypeInOrg } from '@/lib/guards/org-guard';
import { canAccessSpace, requireSpaceAccess, requireTaskWrite } from '@/lib/guards/space-guard';
import { HttpError } from '@/lib/api-response';
import { notifyTaskAssigned, notifyTaskAssignedToMany, notifyTaskOverdue, notifyTaskUpdated } from '@/app/api/modules/notifications/services';
import { sendEmail, buildTaskAssignedEmail, buildTaskOverdueEmail } from '@/lib/email';
import { getCalendarDateFromDueDate, getCalendarDateInTimezone } from '@/lib/timezone';
import * as taskModel from '../models';
import { CreateTaskDTO, UpdateTaskDTO, AssignTaskDTO, MoveTaskDTO, ListUserTasksQuery } from '../types';
import { logAudit } from '@/lib/audit';
import { publishEvent } from '@/lib/redis-pubsub';
import { fireAutomations } from '@/app/api/modules/automations/engine';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Space-wide fan-outs and the reminder sweep send one email after another, paced for the provider's rate limit.
const EMAIL_PACE_MS = 250;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));


async function sendAssignmentEmail(assigneeId: string, task: any, assignerName: string) {
  const assignee = await prisma.user.findUnique({
    where: { id: assigneeId },
    select: { name: true, email: true },
  });
  if (!assignee?.email) return;
  await emailAssignment(assignee, task, assignerName);
}

async function emailAssignment(assignee: { name: string | null; email: string }, task: any, assignerName: string) {
  const { subject, html } = buildTaskAssignedEmail({
    assigneeName: assignee.name || assignee.email,
    taskTitle: task.title,
    projectName: task.project.name,
    assignedByName: assignerName,
    taskUrl: `${APP_URL}/projects/${task.projectId}/tasks/${task.id}`,
    priority: task.priority,
    dueDate: task.dueDate,
    description: task.description,
  });
  await sendEmail({ to: assignee.email, subject, html }).catch((err) =>
    console.error(`[task-email] assignment email failed for ${assignee.email}:`, err?.message || err),
  );
}

/** Throws if the email provider rejects the send, so the caller can retry later. */
async function sendOverdueEmail(recipient: { name: string | null; email: string }, task: OverdueTask, scopeLabel?: string) {
  const { subject, html } = buildTaskOverdueEmail({
    recipientName: recipient.name || recipient.email,
    taskTitle: task.title,
    projectName: task.project.name,
    taskUrl: `${APP_URL}/projects/${task.projectId}/tasks/${task.id}`,
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString() : null,
    description: task.description,
    scopeLabel,
  });
  await sendEmail({ to: recipient.email, subject, html });
}

type OverdueTask = Awaited<ReturnType<typeof taskModel.findOverdueTaskCandidates>>[number];

async function getProjectScope(projectId: string): Promise<{ orgId: string; spaceId: string }> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { spaceId: true, space: { select: { organizationId: true } } },
  });
  if (!project) throw new Error('Project not found');
  return { orgId: project.space.organizationId, spaceId: project.spaceId };
}

function getOrgIdFromTask(task: { project: { space: { organizationId: string } } }): string {
  return task.project.space.organizationId;
}

function getSpaceIdFromTask(task: { project: { spaceId: string } }): string {
  return task.project.spaceId;
}

async function getSpaceMemberIds(spaceId: string) {
  const members = await prisma.spaceMember.findMany({
    where: { spaceId },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}

/** Runs in the background (callers don't await): one paced email per space member, using the rows already loaded. */
async function emailSpaceAssignmentFanout(spaceId: string, task: any, assignerName: string, excludeUserId: string) {
  const members = await prisma.spaceMember.findMany({
    where: { spaceId, userId: { not: excludeUserId } },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  for (const m of members) {
    if (!m.user.email) continue;
    await emailAssignment(m.user, task, assignerName);
    await pause(EMAIL_PACE_MS);
  }
}

/**
 * Epic hierarchy rules (two levels, like epic -> story):
 * parent is in the same org, is not the task itself, has no parent of its own,
 * and a task that already has children cannot be given a parent. That also rules out cycles.
 */
export async function assertValidParent(userId: string, parentId: string | null | undefined, orgId: string, taskId?: string) {
  if (!parentId) return;
  if (parentId === taskId) throw new HttpError('A work item cannot be its own parent', 400);
  const parent = await taskModel.findHierarchyInfo(parentId);
  if (!parent || parent.project.space.organizationId !== orgId) throw new HttpError('Parent work item not found', 404);
  await requireSpaceAccess(userId, parent.project.spaceId);
  if (parent.parentId) throw new HttpError('The parent already has a parent; only two levels are allowed', 400);
  if (taskId) {
    const self = await taskModel.findHierarchyInfo(taskId);
    if (self && self._count.children > 0) throw new HttpError('A work item with children cannot have a parent', 400);
  }
}

export async function createTask(userId: string, dto: CreateTaskDTO) {
  const { orgId, spaceId } = await getProjectScope(dto.projectId);
  await requireNonGuest(userId, orgId);
  await requireSpaceAccess(userId, spaceId);
  // Same rule as updateTask: creating straight into REJECTED must not bypass it.
  if (dto.status === 'REJECTED') await requireOrgAdmin(userId, orgId);
  await assertIssueTypeInOrg(dto.issueTypeId, orgId);
  await assertValidParent(userId, dto.parentId, orgId);

  const task = await taskModel.createTask({
    title: dto.title,
    description: dto.description,
    status: dto.status as TaskStatus,
    priority: dto.priority as TaskPriority,
    assignToSpace: dto.assignToSpace,
    dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
    projectId: dto.projectId,
    createdById: userId,
    issueTypeId: dto.issueTypeId,
    parentId: dto.parentId,
  });

  if (dto.assignToSpace) {
    const assigner = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const assignerName = assigner?.name || assigner?.email || 'Someone';
    const spaceMemberIds = (await getSpaceMemberIds(spaceId)).filter((id) => id !== userId);

    if (spaceMemberIds.length > 0) {
      notifyTaskAssignedToMany({
        assigneeIds: spaceMemberIds,
        taskTitle: task.title,
        projectName: task.project.name,
        assignedByName: assignerName,
        taskLink: `/projects/${task.projectId}/tasks/${task.id}`,
        spaceName: task.project.space.name,
      }).catch(() => {});
      emailSpaceAssignmentFanout(spaceId, task, assignerName, userId).catch((err) => console.error('[task-email] space fan-out failed:', err?.message || err));
    }

    logAudit({
      userId,
      organizationId: orgId,
      description: `assigned task "${task.title}" to the whole ${task.project.space.name} space`,
      taskId: task.id,
    });
    publishEvent(`events:project:${dto.projectId}`, { type: 'TASK_CREATED', tags: ['Tasks'], ids: [`project-${dto.projectId}`] }).catch(() => {});
    fireAutomations({ trigger: 'TASK_CREATED', organizationId: orgId, taskId: task.id });
    fireAutomations({ trigger: 'TASK_ASSIGNED', organizationId: orgId, taskId: task.id });
    return task;
  }

  // Assign users if provided
  if (dto.assigneeIds && dto.assigneeIds.length > 0) {
    const assigner = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const assignerName = assigner?.name || assigner?.email || 'Someone';

    // Users without access to this space are skipped; any other failure (e.g. the database) surfaces.
    const requested = [...new Set(dto.assigneeIds)];
    const access = await Promise.all(requested.map((id) => canAccessSpace(id, spaceId)));
    const allowedIds = requested.filter((_, i) => access[i]);
    await prisma.taskAssignment.createMany({
      data: allowedIds.map((assigneeId) => ({ taskId: task.id, userId: assigneeId })),
      skipDuplicates: true,
    });

    for (const assigneeId of allowedIds) {
      if (assigneeId === userId) continue;
      notifyTaskAssigned({
        assigneeId,
        taskTitle: task.title,
        projectName: task.project.name,
        assignedByName: assignerName,
        taskLink: `/projects/${task.projectId}/tasks/${task.id}`,
      }).catch(() => {});
      sendAssignmentEmail(assigneeId, task, assignerName).catch(() => {});
    }

    // Re-fetch task with assignments
    const updated = await taskModel.findTaskById(task.id);
    logAudit({ userId, organizationId: orgId, description: `created task "${task.title}"`, taskId: task.id });
    publishEvent(`events:project:${dto.projectId}`, { type: 'TASK_CREATED', tags: ['Tasks'], ids: [`project-${dto.projectId}`] }).catch(() => {});
    fireAutomations({ trigger: 'TASK_CREATED', organizationId: orgId, taskId: task.id });
    if (allowedIds.length) fireAutomations({ trigger: 'TASK_ASSIGNED', organizationId: orgId, taskId: task.id });
    if (updated) return updated;
  }

  logAudit({ userId, organizationId: orgId, description: `created task "${task.title}"`, taskId: task.id });
  publishEvent(`events:project:${dto.projectId}`, { type: 'TASK_CREATED', tags: ['Tasks'], ids: [`project-${dto.projectId}`] }).catch(() => {});
  fireAutomations({ trigger: 'TASK_CREATED', organizationId: orgId, taskId: task.id });
  return task;
}

export async function getTask(taskId: string, userId: string) {
  const task = await taskModel.findTaskById(taskId);
  if (!task) throw new Error('Task not found');

  await requireSpaceAccess(userId, getSpaceIdFromTask(task));
  return task;
}

export async function getProjectTasks(projectId: string, userId: string) {
  const { spaceId } = await getProjectScope(projectId);
  await requireSpaceAccess(userId, spaceId);
  return taskModel.findTasksByProject(projectId);
}

export async function getUserTasks(userId: string, query: ListUserTasksQuery = {}) {
  const { limit } = query;
  // Opt-in: without ?limit the endpoint keeps returning a plain array for existing callers.
  return limit ? taskModel.findTasksByUserPage(userId, { ...query, limit }) : taskModel.findTasksByUser(userId);
}

export async function deleteTask(taskId: string, userId: string) {
  const task = await taskModel.findTaskById(taskId);
  if (!task) throw new Error('Task not found');

  const orgId = getOrgIdFromTask(task);
  await requireNonGuest(userId, orgId);
  await requireSpaceAccess(userId, getSpaceIdFromTask(task));

  if (task.createdById !== userId) {
    await requireOrgAdmin(userId, orgId);
  }

  logAudit({ userId, organizationId: orgId, description: `deleted task "${task.title}"` });
  publishEvent(`events:project:${task.projectId}`, { type: 'TASK_DELETED', tags: ['Tasks'], ids: [taskId, `project-${task.projectId}`] }).catch(() => {});
  return taskModel.deleteTask(taskId);
}

export async function toggleAssignment(taskId: string, userId: string, dto: AssignTaskDTO) {
  const task = await taskModel.findTaskById(taskId);
  if (!task) throw new Error('Task not found');
  const targetUserId = dto.userId;
  if (!targetUserId) throw new Error('User ID is required');

  if (task.assignToSpace) {
    throw new Error('Task is assigned to the whole space');
  }

  const orgId = getOrgIdFromTask(task);
  const spaceId = getSpaceIdFromTask(task);
  await requireSpaceAccess(userId, spaceId);
  await requireSpaceAccess(targetUserId, spaceId);

  const isCreator = task.createdById === userId;

  const existing = await taskModel.findAssignment(taskId, targetUserId);
  if (existing) {
    // Allow members to unassign themselves; admins and the task creator can unassign others
    if (targetUserId !== userId && !isCreator) {
      await requireOrgAdmin(userId, orgId);
    } else {
      await requireNonGuest(userId, orgId);
    }
    await taskModel.unassignUser(taskId, targetUserId);
    logAudit({ userId, organizationId: orgId, description: `unassigned a member from "${task.title}"`, taskId });
    publishEvent(`events:project:${task.projectId}`, { type: 'TASK_UPDATED', tags: ['Tasks'], ids: [taskId, `project-${task.projectId}`] }).catch(() => {});
    return { assigned: false, userId: targetUserId };
  }

  // Assigning is allowed for admins and the task creator
  if (!isCreator) {
    await requireOrgAdmin(userId, orgId);
  } else {
    await requireNonGuest(userId, orgId);
  }

  const assignment = await taskModel.assignUser(taskId, targetUserId);

  // Send notification to the assigned user (not to yourself)
  if (targetUserId !== userId) {
    const assigner = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const assignerName = assigner?.name || assigner?.email || 'Someone';

    notifyTaskAssigned({
      assigneeId: targetUserId,
      taskTitle: task.title,
      projectName: task.project.name,
      assignedByName: assignerName,
      taskLink: `/projects/${task.projectId}/tasks/${taskId}`,
    }).catch(() => {}); // fire-and-forget
    sendAssignmentEmail(targetUserId, task, assignerName).catch(() => {});
  }

  logAudit({ userId, organizationId: orgId, description: `assigned a member to "${task.title}"`, taskId });
  publishEvent(`events:project:${task.projectId}`, { type: 'TASK_UPDATED', tags: ['Tasks'], ids: [taskId, `project-${task.projectId}`] }).catch(() => {});
  fireAutomations({ trigger: 'TASK_ASSIGNED', organizationId: orgId, taskId });
  return { assigned: true, userId: targetUserId, user: assignment.user };
}

export async function assignUsers(taskId: string, userId: string, userIds: string[]) {
  const task = await taskModel.findTaskById(taskId);
  if (!task) throw new Error('Task not found');

  if (task.assignToSpace) {
    throw new Error('Task is assigned to the whole space');
  }

  const orgId = getOrgIdFromTask(task);
  const spaceId = getSpaceIdFromTask(task);
  await requireSpaceAccess(userId, spaceId);
  if (task.createdById !== userId) {
    await requireOrgAdmin(userId, orgId);
  } else {
    await requireNonGuest(userId, orgId);
  }

  const requestedIds = [...new Set(userIds)];
  if (requestedIds.length === 0) {
    return { assigned: false, userIds: [], users: [] };
  }

  const [accessChecks, existingAssignments] = await Promise.all([
    Promise.all(
      requestedIds.map(async (id) => {
        try {
          await requireSpaceAccess(id, spaceId);
          return id;
        } catch {
          return null;
        }
      }),
    ),
    prisma.taskAssignment.findMany({
      where: { taskId, userId: { in: requestedIds } },
      select: { userId: true },
    }),
  ]);

  const allowedIds = new Set(accessChecks.filter((id): id is string => id !== null));
  const existingIds = new Set(existingAssignments.map((assignment) => assignment.userId));
  const assignableIds = requestedIds.filter((id) => allowedIds.has(id) && !existingIds.has(id));

  if (assignableIds.length === 0) {
    return { assigned: false, userIds: [], users: [] };
  }

  await prisma.taskAssignment.createMany({
    data: assignableIds.map((assigneeId) => ({ taskId, userId: assigneeId })),
    skipDuplicates: true,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: assignableIds } },
    select: { id: true, name: true, email: true },
  });

  const notifyIds = assignableIds.filter((assigneeId) => assigneeId !== userId);
  if (notifyIds.length > 0) {
    const assigner = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const assignerName = assigner?.name || assigner?.email || 'Someone';

    notifyTaskAssignedToMany({
      assigneeIds: notifyIds,
      taskTitle: task.title,
      projectName: task.project.name,
      assignedByName: assignerName,
      taskLink: `/projects/${task.projectId}/tasks/${taskId}`,
      spaceName: task.project.space.name,
    }).catch(() => {});

    for (const assigneeId of notifyIds) {
      sendAssignmentEmail(assigneeId, task, assignerName).catch(() => {});
    }
  }

  logAudit({
    userId,
    organizationId: orgId,
    description: `assigned ${assignableIds.length} member${assignableIds.length === 1 ? '' : 's'} to "${task.title}"`,
    taskId,
  });
  publishEvent(`events:project:${task.projectId}`, {
    type: 'TASK_UPDATED',
    tags: ['Tasks'],
    ids: [taskId, `project-${task.projectId}`],
  }).catch(() => {});
  if (assignableIds.length) fireAutomations({ trigger: 'TASK_ASSIGNED', organizationId: orgId, taskId });

  return { assigned: true, userIds: assignableIds, users };
}

export async function updateTask(taskId: string, userId: string, dto: UpdateTaskDTO) {
  const task = await taskModel.findTaskById(taskId);
  if (!task) throw new Error('Task not found');

  const orgId = getOrgIdFromTask(task);
  const spaceId = getSpaceIdFromTask(task);
  await requireNonGuest(userId, orgId);
  await requireSpaceAccess(userId, spaceId);

  // Only admins can reject tasks
  if (dto.status === 'REJECTED') {
    await requireOrgAdmin(userId, orgId);
  }
  await assertIssueTypeInOrg(dto.issueTypeId, orgId);
  await assertValidParent(userId, dto.parentId, orgId, taskId);

  const updateData: any = {
    title: dto.title,
    description: dto.description,
    status: dto.status as TaskStatus | undefined,
    priority: dto.priority as TaskPriority | undefined,
    assignToSpace: dto.assignToSpace,
    dueDate: dto.dueDate !== undefined ? (dto.dueDate ? new Date(dto.dueDate) : null) : undefined,
    issueTypeId: dto.issueTypeId !== undefined ? (dto.issueTypeId || null) : undefined,
    parentId: dto.parentId !== undefined ? (dto.parentId || null) : undefined,
  };

  // Set or clear rejection reason
  if (dto.status === 'REJECTED' && dto.rejectionReason) {
    updateData.rejectionReason = dto.rejectionReason;
  } else if (dto.status && dto.status !== 'REJECTED') {
    updateData.rejectionReason = null; // Clear rejection when status changes away
  }

  // Whole-space assignment replaces individual ones, in the same write.
  const updated = await taskModel.updateTask(taskId, updateData, { clearAssignments: dto.assignToSpace === true });

  // Audit log
  let auditDesc = `updated task "${task.title}"`;
  if (dto.status) auditDesc = `changed status of "${task.title}" to ${dto.status}`;
  else if (dto.parentId !== undefined) auditDesc = dto.parentId ? `set the parent of "${task.title}"` : `removed the parent of "${task.title}"`;
  else if (dto.priority) auditDesc = `changed priority of "${task.title}" to ${dto.priority}`;
  else if (dto.assignToSpace === true) auditDesc = `assigned "${task.title}" to the whole ${task.project.space.name} space`;
  else if (dto.assignToSpace === false && task.assignToSpace) auditDesc = `removed whole-space assignment from "${task.title}"`;
  logAudit({ userId, organizationId: orgId, description: auditDesc, taskId });

  // Notify assigned users + task creator about the update
  const notifyIds = [
    ...task.assignments.map((a) => a.user.id),
    task.createdById,
  ].filter((id, i, arr) => id !== userId && arr.indexOf(id) === i); // dedupe, exclude self

  if (dto.assignToSpace === true) {
    const updater = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const updaterName = updater?.name || updater?.email || 'Someone';
    const spaceMemberIds = (await getSpaceMemberIds(spaceId)).filter((id) => id !== userId);

    if (spaceMemberIds.length > 0) {
      notifyTaskAssignedToMany({
        assigneeIds: spaceMemberIds,
        taskTitle: task.title,
        projectName: task.project.name,
        assignedByName: updaterName,
        taskLink: `/projects/${task.projectId}/tasks/${taskId}`,
        spaceName: task.project.space.name,
      }).catch(() => {});
      emailSpaceAssignmentFanout(spaceId, task, updaterName, userId).catch((err) => console.error('[task-email] space fan-out failed:', err?.message || err));
    }
  } else if (notifyIds.length > 0) {
    const updater = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const updaterName = updater?.name || updater?.email || 'Someone';

    let change = 'made changes';
    if (dto.status === 'REJECTED') change = `rejected task${dto.rejectionReason ? ': ' + dto.rejectionReason : ''}`;
    else if (dto.status) change = `changed status to ${dto.status}`;
    else if (dto.priority) change = `changed priority to ${dto.priority}`;

    notifyTaskUpdated({
      assigneeIds: notifyIds,
      updatedByName: updaterName,
      taskTitle: task.title,
      change,
      taskLink: `/projects/${task.projectId}/tasks/${taskId}`,
    }).catch(() => {});
  }

  publishEvent(`events:project:${task.projectId}`, {
    type: 'TASK_UPDATED',
    tags: ['Tasks'],
    ids: [taskId, `project-${task.projectId}`],
    projectId: task.projectId,
  }).catch(() => {});

  fireAutomations({ trigger: 'TASK_UPDATED', organizationId: orgId, taskId });
  if (dto.status && dto.status !== task.status) fireAutomations({ trigger: 'TASK_STATUS_CHANGED', organizationId: orgId, taskId });
  if (dto.assignToSpace === true && !task.assignToSpace) fireAutomations({ trigger: 'TASK_ASSIGNED', organizationId: orgId, taskId });

  return updated;
}

export async function moveTask(taskId: string, userId: string, dto: MoveTaskDTO) {
  const { projectId, organizationId } = await requireTaskWrite(userId, taskId);

  if (dto.boardColumnId) {
    const column = await prisma.boardColumn.findFirst({
      where: { id: dto.boardColumnId, board: { projectId } },
      select: { id: true },
    });
    if (!column) throw new HttpError('Board column not found', 404);
  }
  // Refuse up front, so a rejected status change never leaves a half-done move behind.
  if (dto.status === 'REJECTED') await requireOrgAdmin(userId, organizationId);

  const moved = await taskModel.moveTask(taskId, {
    boardPosition: dto.position,
    boardColumnId: dto.boardColumnId,
  });

  // Status goes through updateTask so the audit log, notifications and the live event stay in one place.
  if (dto.status) return updateTask(taskId, userId, { status: dto.status });

  publishEvent(`events:project:${projectId}`, {
    type: 'TASK_UPDATED',
    tags: ['Tasks'],
    ids: [taskId, `project-${projectId}`],
    projectId,
  }).catch(() => {});
  fireAutomations({ trigger: 'TASK_UPDATED', organizationId, taskId });

  return moved;
}

export async function sendOverdueReminders() {
  const now = new Date();
  const candidateTasks = await taskModel.findOverdueTaskCandidates(now);

  // Work out every (task, recipient, local day) that is due a reminder, then drop the ones already sent
  // with a single query, instead of a failing insert per pair on every run.
  const due: { task: OverdueTask; recipient: { id: string; name: string | null; email: string }; sentOnDate: string }[] = [];
  for (const task of candidateTasks) {
    if (!task.dueDate) continue;
    const dueCalendarDate = getCalendarDateFromDueDate(task.dueDate);
    const recipients = task.assignToSpace
      ? task.project.space.members.map((member) => member.user)
      : task.assignments.map((assignment) => assignment.user);
    const seen = new Set<string>();
    for (const recipient of recipients) {
      if (!recipient.email || seen.has(recipient.id)) continue;
      seen.add(recipient.id);
      const today = getCalendarDateInTimezone(now, recipient.timezone || 'UTC');
      // Not overdue yet in this recipient's local calendar
      if (dueCalendarDate >= today) continue;
      due.push({ task, recipient, sentOnDate: today });
    }
  }

  const sent = await taskModel.findSentOverdueReminders(
    [...new Set(due.map((d) => d.task.id))],
    [...new Set(due.map((d) => d.sentOnDate))],
  );

  let remindersSent = 0;
  const notifiedByTask = new Map<string, string[]>();
  for (const { task, recipient, sentOnDate } of due) {
    if (sent.has(`${task.id}:${recipient.id}:${sentOnDate}`)) continue;
    const claim = { taskId: task.id, userId: recipient.id, sentOnDate };
    // Atomic claim: if another run got here first, skip.
    if (!(await taskModel.recordOverdueReminderSent(claim))) continue;
    try {
      await sendOverdueEmail(recipient, task, task.assignToSpace ? `${task.project.space.name} space` : undefined);
    } catch {
      // Release so the next run retries; the in-app notice waits for a successful email too.
      await taskModel.releaseOverdueReminder(claim);
      continue;
    }
    remindersSent += 1;
    notifiedByTask.set(task.id, [...(notifiedByTask.get(task.id) ?? []), recipient.id]);
    await pause(EMAIL_PACE_MS);
  }

  for (const task of candidateTasks) {
    const userIds = notifiedByTask.get(task.id);
    if (!userIds) continue;
    await notifyTaskOverdue({
      userIds,
      taskTitle: task.title,
      projectName: task.project.name,
      taskLink: `/projects/${task.projectId}/tasks/${task.id}`,
      scopeLabel: task.assignToSpace ? `${task.project.space.name} space` : undefined,
    }).catch((err) => console.error('[overdue] in-app notification failed:', err?.message || err));
  }

  return { tasksChecked: candidateTasks.length, remindersSent };
}
