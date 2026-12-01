import { prisma } from '@/lib/db/client';
import { Prisma, TaskStatus, TaskPriority } from '@prisma/client';
import { pageArgs, toPage } from '@/lib/pagination';
import type { ListUserTasksQuery } from '../types';

const taskInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
  assignments: {
    include: {
      user: { select: { id: true, name: true, email: true, timezone: true } },
    },
  },
  project: {
    select: { id: true, name: true, spaceId: true, space: { select: { id: true, name: true, organizationId: true, organization: { select: { slug: true } } } } },
  },
  attachments: {
    select: { id: true, fileName: true, fileUrl: true, fileSize: true, mimeType: true },
    orderBy: { createdAt: 'desc' as const },
  },
  issueType: {
    select: { id: true, name: true, icon: true, color: true },
  },
  taskLabels: {
    include: { label: true },
    orderBy: { createdAt: 'asc' as const },
  },
  parent: { select: { id: true, title: true, taskNumber: true, projectId: true, status: true } },
  _count: { select: { children: true } },
};

export async function createTask(data: {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignToSpace?: boolean;
  dueDate?: Date | null;
  projectId: string;
  createdById: string;
  issueTypeId?: string | null;
  parentId?: string | null;
}) {
  // Get the organization ID via the project's space
  const project = await prisma.project.findUnique({
    where: { id: data.projectId },
    select: { space: { select: { organizationId: true } } },
  });
  if (!project) throw new Error('Project not found');

  // One transaction: if the create fails, the counter bump rolls back and no task number is burned.
  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id: project.space.organizationId },
      data: { taskCounter: { increment: 1 } },
      select: { taskCounter: true },
    });

    return tx.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: data.status,
        priority: data.priority,
        assignToSpace: data.assignToSpace ?? false,
        dueDate: data.dueDate,
        projectId: data.projectId,
        createdById: data.createdById,
        taskNumber: org.taskCounter,
        issueTypeId: data.issueTypeId ?? null,
        parentId: data.parentId ?? null,
      },
      include: taskInclude,
    });
  });
}

export async function findTaskById(id: string) {
  return prisma.task.findUnique({
    where: { id },
    include: {
      ...taskInclude,
      children: {
        select: {
          id: true,
          title: true,
          taskNumber: true,
          status: true,
          priority: true,
          projectId: true,
        },
        orderBy: { createdAt: 'asc' },
        take: 500, // shortcut: cap child list on the detail page; paginate if epics grow past this
      },
    },
  });
}

/** Just what the hierarchy rules need: where the task lives and whether it has a parent or children. */
export async function findHierarchyInfo(id: string) {
  return prisma.task.findUnique({
    where: { id },
    select: {
      id: true,
      parentId: true,
      project: {
        select: { spaceId: true, space: { select: { organizationId: true } } },
      },
      _count: { select: { children: true } },
    },
  });
}

export async function findTasksByProject(projectId: string) {
  return prisma.task.findMany({
    where: { projectId },
    include: taskInclude,
    orderBy: [{ boardPosition: { sort: 'asc', nulls: 'last' } }, { priority: 'desc' }, { createdAt: 'desc' }],
    take: 1000, // shortcut: hard cap against unbounded reads; add pagination when lists grow
  });
}

function userTasksWhere(userId: string): Prisma.TaskWhereInput {
  // Same rule as canAccessSpace: still in the org, and an org admin or a member of the task's space.
  // Checked for every row, so leaving a space (or the org) hides its tasks even if you created them.
  const canSeeSpace: Prisma.SpaceWhereInput = {
    organization: { memberships: { some: { userId } } },
    OR: [{ organization: { memberships: { some: { userId, role: 'ADMIN' } } } }, { members: { some: { userId } } }],
  };
  return {
    project: { space: canSeeSpace },
    OR: [{ createdById: userId }, { assignments: { some: { userId } } }, { assignToSpace: true }],
  };
}

export async function findTasksByUser(userId: string) {
  return prisma.task.findMany({
    where: userTasksWhere(userId),
    include: taskInclude,
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    take: 1000, // shortcut: unpaginated mode for dashboard/calendar/reports widgets, move them to ?limit= if users exceed 1000 tasks
  });
}

const userTaskOrder: Record<NonNullable<ListUserTasksQuery['sort']> | 'default', Prisma.TaskOrderByWithRelationInput[]> = {
  'due-soon': [{ dueDate: { sort: 'asc', nulls: 'last' } }, { priority: 'desc' }],
  'urgent-first': [{ priority: 'desc' }, { title: 'asc' }],
  'recently-updated': [{ updatedAt: 'desc' }],
  alphabetical: [{ title: 'asc' }],
  default: [{ priority: 'desc' }, { createdAt: 'desc' }],
};

/** My Tasks page: filtered, sorted, cursor-paginated; statusCounts covers every status for the status pills. */
export async function findTasksByUserPage(userId: string, query: ListUserTasksQuery & { limit: number }) {
  const q = query.q;
  const where: Prisma.TaskWhereInput = {
    AND: [
      userTasksWhere(userId),
      q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { project: { name: { contains: q, mode: 'insensitive' } } },
              { issueType: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {},
    ],
  };

  const [rows, counts] = await Promise.all([
    prisma.task.findMany({
      where: query.status ? { AND: [where, { status: query.status }] } : where,
      include: taskInclude,
      orderBy: [...userTaskOrder[query.sort ?? 'default'], { id: 'asc' }],
      ...pageArgs(query.limit, query.cursor),
    }),
    prisma.task.groupBy({ by: ['status'], where, _count: { _all: true } }),
  ]);

  const statusCounts = Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<TaskStatus, number>>;
  return { ...toPage(rows, query.limit), statusCounts };
}

export async function updateTask(id: string, data: {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignToSpace?: boolean;
  dueDate?: Date | null;
  rejectionReason?: string | null;
  issueTypeId?: string | null;
  parentId?: string | null;
}, { clearAssignments = false } = {}) {
  return prisma.task.update({
    where: { id },
    data: { ...data, ...(clearAssignments && { assignments: { deleteMany: {} } }) },
    include: taskInclude,
  });
}

export async function moveTask(id: string, data: {
  boardPosition: number;
  boardColumnId?: string | null;
}) {
  return prisma.task.update({ where: { id }, data, include: taskInclude });
}

export async function deleteTask(id: string) {
  return prisma.task.delete({ where: { id } });
}

export async function assignUser(taskId: string, userId: string) {
  return prisma.taskAssignment.create({
    data: { taskId, userId },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function unassignUser(taskId: string, userId: string) {
  return prisma.taskAssignment.delete({
    where: { taskId_userId: { taskId, userId } },
  });
}

export async function findAssignment(taskId: string, userId: string) {
  return prisma.taskAssignment.findUnique({
    where: { taskId_userId: { taskId, userId } },
  });
}

// Returns *candidate* overdue tasks (dueDate strictly in the past at the UTC level), with only the
// fields the reminder needs. Per-recipient timezone filtering and dedupe happen in the service layer.
export async function findOverdueTaskCandidates(referenceDate = new Date()) {
  const recipient = { select: { id: true, name: true, email: true, timezone: true } } as const;
  return prisma.task.findMany({
    where: {
      dueDate: { lt: referenceDate, not: null },
      // Closed work is never overdue (same rule as isOverdue in lib/dashboard-gadgets.ts).
      status: {
        notIn: [TaskStatus.DONE, TaskStatus.CANCELLED, TaskStatus.REJECTED],
      },
    },
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      projectId: true,
      assignToSpace: true,
      assignments: { select: { user: recipient } },
      project: {
        select: {
          name: true,
          space: {
            select: { name: true, members: { select: { user: recipient } } },
          },
        },
      },
    },
    orderBy: { dueDate: 'asc' },
  });
}

/** Keys `${taskId}:${userId}:${sentOnDate}` of reminders already sent, in one query. */
export async function findSentOverdueReminders(taskIds: string[], dates: string[]) {
  if (!taskIds.length) return new Set<string>();
  const rows = await prisma.taskOverdueReminder.findMany({
    where: { taskId: { in: taskIds }, sentOnDate: { in: dates } },
    select: { taskId: true, userId: true, sentOnDate: true },
  });
  return new Set(rows.map((r) => `${r.taskId}:${r.userId}:${r.sentOnDate}`));
}

/** Releases a claim when the email failed, so the next run retries it. */
export async function releaseOverdueReminder(params: { taskId: string; userId: string; sentOnDate: string }) {
  await prisma.taskOverdueReminder.deleteMany({ where: params });
}

// Atomic per-(task, user, local-day) dedupe insert. Returns true if this call
// "won" the insert (i.e., this is the first reminder for this recipient today
// in their timezone). Returns false if a row already exists.
export async function recordOverdueReminderSent(params: {
  taskId: string;
  userId: string;
  sentOnDate: string; // YYYY-MM-DD in the recipient's tz
}): Promise<boolean> {
  try {
    await prisma.taskOverdueReminder.create({ data: params });
    return true;
  } catch (err: any) {
    // P2002 = unique constraint violation → already sent today in this tz
    if (err?.code === 'P2002') return false;
    throw err;
  }
}
