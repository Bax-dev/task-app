import { requireOrgMembership, requireOrgAdmin, requireNonGuest } from '@/lib/guards/org-guard';
import { getAccessibleSpaceIds, requireTaskWrite } from '@/lib/guards/space-guard';
import * as sprintModel from '../models';
import { prisma } from '@/lib/db/client';
import { HttpError } from '@/lib/api-response';
import { logAudit } from '@/lib/audit';
import { fireAutomations } from '@/app/api/modules/automations/engine';
import { CreateSprintDTO, UpdateSprintDTO, SprintTaskDTO } from '../types';

type WithSprintTasks = { sprintTasks: { task: { project: { spaceId: string } } }[] };

/** Sprints are org-wide, but their tasks must not leak out of private spaces. */
async function onlyVisibleTasks<T extends WithSprintTasks>(userId: string, organizationId: string, sprints: T[]): Promise<T[]> {
  const access = await getAccessibleSpaceIds(userId, organizationId);
  if (access.all) return sprints;
  return sprints.map((s) => ({ ...s, sprintTasks: s.sprintTasks.filter((st) => access.ids.includes(st.task.project.spaceId)) }));
}

export async function createSprint(userId: string, dto: CreateSprintDTO) {
  await requireNonGuest(userId, dto.organizationId);

  const sprint = await sprintModel.createSprint({
    name: dto.name,
    goal: dto.goal,
    startDate: dto.startDate ? new Date(dto.startDate) : null,
    endDate: dto.endDate ? new Date(dto.endDate) : null,
    organizationId: dto.organizationId,
    createdById: userId,
  });

  const result = await sprint;
  logAudit({ userId, organizationId: dto.organizationId, description: `created sprint "${result.name}"` });
  return result;
}

export async function readSprint(sprintId: string, userId: string) {
  const sprint = await sprintModel.findSprintById(sprintId);
  if (!sprint) throw new Error('Sprint not found');

  await requireOrgMembership(userId, sprint.organizationId);
  return (await onlyVisibleTasks(userId, sprint.organizationId, [sprint]))[0];
}

export async function readSprints(organizationId: string, userId: string) {
  await requireOrgMembership(userId, organizationId);
  return onlyVisibleTasks(userId, organizationId, await sprintModel.findSprintsByOrganization(organizationId));
}

export async function editSprint(sprintId: string, userId: string, dto: UpdateSprintDTO) {
  const sprint = await sprintModel.findSprintById(sprintId);
  if (!sprint) throw new Error('Sprint not found');

  await requireNonGuest(userId, sprint.organizationId);
  if (sprint.status === 'COMPLETED' && dto.status && dto.status !== 'COMPLETED') {
    throw new HttpError('A completed sprint cannot be reopened', 400);
  }

  const completing = dto.status === 'COMPLETED' && sprint.status !== 'COMPLETED';
  const target = completing && dto.moveOpenTasksTo && dto.moveOpenTasksTo !== 'BACKLOG' ? dto.moveOpenTasksTo : null;
  if (target) {
    const next = await prisma.sprint.findFirst({ where: { id: target, organizationId: sprint.organizationId, status: { not: 'COMPLETED' } }, select: { id: true } });
    if (!next || target === sprintId) throw new HttpError('Choose an open sprint in this organization for unfinished tasks', 400);
  }

  const updateData: any = {
    name: dto.name,
    goal: dto.goal,
    status: dto.status as any,
  };

  if (dto.startDate !== undefined) {
    updateData.startDate = dto.startDate ? new Date(dto.startDate) : null;
  }
  if (dto.endDate !== undefined) {
    updateData.endDate = dto.endDate ? new Date(dto.endDate) : null;
  }

  const updated = await sprintModel.updateSprint(sprintId, updateData);

  if (completing) {
    // Unfinished work moves on; the completed sprint keeps its rows as history. 'BACKLOG' = no open sprint.
    const open = sprint.sprintTasks.filter((st) => !['DONE', 'CANCELLED', 'REJECTED'].includes(st.task.status));
    if (target && open.length) {
      await prisma.sprintTask.createMany({
        data: open.map((st) => ({ sprintId: target, taskId: st.task.id, storyPoints: st.storyPoints })),
        skipDuplicates: true,
      });
    }
    logAudit({
      userId,
      organizationId: sprint.organizationId,
      description: `completed sprint "${sprint.name}"${open.length ? ` (${open.length} unfinished → ${target ? 'next sprint' : 'backlog'})` : ''}`,
    });
  } else if (dto.status === 'ACTIVE' && sprint.status !== 'ACTIVE') {
    logAudit({ userId, organizationId: sprint.organizationId, description: `started sprint "${sprint.name}"` });
  }

  if (dto.status && dto.status !== sprint.status && (dto.status === 'ACTIVE' || dto.status === 'COMPLETED')) {
    fireAutomations({ trigger: dto.status === 'ACTIVE' ? 'SPRINT_STARTED' : 'SPRINT_COMPLETED', organizationId: sprint.organizationId, sprintId });
  }
  return updated;
}

export async function removeSprint(sprintId: string, userId: string) {
  const sprint = await sprintModel.findSprintById(sprintId);
  if (!sprint) throw new Error('Sprint not found');

  if (sprint.createdById !== userId) {
    await requireOrgAdmin(userId, sprint.organizationId);
  } else {
    await requireNonGuest(userId, sprint.organizationId);
  }

  const result = await sprintModel.deleteSprint(sprintId);
  logAudit({ userId, organizationId: sprint.organizationId, description: `deleted sprint "${sprint.name}"` });
  return result;
}

export async function addSprintTask(sprintId: string, userId: string, dto: SprintTaskDTO) {
  const sprint = await sprintModel.findSprintById(sprintId);
  if (!sprint) throw new Error('Sprint not found');

  await requireNonGuest(userId, sprint.organizationId);
  if (sprint.status === 'COMPLETED') throw new HttpError('This sprint is completed; its tasks can no longer change', 400);

  const task = await requireTaskWrite(userId, dto.taskId);
  if (task.organizationId !== sprint.organizationId) {
    throw new Error('Task does not belong to this organization');
  }

  return sprintModel.addSprintTask({
    sprintId,
    taskId: dto.taskId,
    storyPoints: dto.storyPoints,
  });
}

export async function removeSprintTask(sprintId: string, userId: string, taskId: string) {
  const sprint = await sprintModel.findSprintById(sprintId);
  if (!sprint) throw new Error('Sprint not found');

  await requireNonGuest(userId, sprint.organizationId);
  if (sprint.status === 'COMPLETED') throw new HttpError('This sprint is completed; its tasks can no longer change', 400);

  return sprintModel.removeSprintTask(sprintId, taskId);
}
