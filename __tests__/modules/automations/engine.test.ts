import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/client', () => {
  const prisma: any = {
    automation: { findMany: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn() },
    sprintTask: { findMany: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn() },
    taskAssignment: { createMany: vi.fn() },
    label: { findFirst: vi.fn() },
    taskLabel: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    comment: { create: vi.fn() },
    sprint: { findFirst: vi.fn() },
    $transaction: vi.fn((ops: unknown[]) => Promise.all(ops)),
  };
  return { prisma };
});
vi.mock('@/lib/guards/space-guard', () => ({ canAccessSpace: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/redis-pubsub', () => ({ publishEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/app/api/modules/notifications/services', () => ({
  notifyTaskAssigned: vi.fn().mockResolvedValue(undefined),
  notifyTaskUpdated: vi.fn().mockResolvedValue(undefined),
}));

const task = (over: Record<string, unknown> = {}) => ({
  id: 't1', title: 'Fix login', status: 'TODO', priority: 'HIGH', projectId: 'p1', assignToSpace: false, assignments: [],
  project: { name: 'Web', spaceId: 's1', space: { organizationId: 'org1' } }, ...over,
});
const rule = (action: string, actionConfig: unknown, conditions: unknown = null) => ({
  id: 'r1', name: 'Rule', action, actionConfig, conditions, createdById: 'admin',
});
const event = { trigger: 'TASK_STATUS_CHANGED' as const, organizationId: 'org1', taskId: 't1' };

async function setup(rules: unknown[], t = task()) {
  const { prisma } = (await import('@/lib/db/client')) as any;
  prisma.automation.findMany.mockResolvedValue(rules);
  prisma.task.findUnique.mockResolvedValue(t);
  const { runAutomations } = await import('@/app/api/modules/automations/engine');
  return { prisma, runAutomations };
}

describe('automation engine', () => {
  beforeEach(() => vi.clearAllMocks());

  it('applies a matching rule and skips one whose conditions do not match', async () => {
    const { prisma, runAutomations } = await setup([
      rule('CHANGE_STATUS', { status: 'IN_PROGRESS' }, { priority: 'HIGH' }),
      rule('ADD_COMMENT', { content: 'hi' }, { priority: 'LOW' }),
    ]);
    expect(await runAutomations(event)).toBe(1);
    expect(prisma.task.update).toHaveBeenCalledWith({ where: { id: 't1' }, data: { status: 'IN_PROGRESS', rejectionReason: null } });
    expect(prisma.comment.create).not.toHaveBeenCalled();
  });

  it('never touches a task from another org, even if the event says otherwise', async () => {
    const { prisma, runAutomations } = await setup([rule('ADD_COMMENT', { content: 'x' })], task({ project: { name: 'W', spaceId: 's9', space: { organizationId: 'org2' } } }));
    expect(await runAutomations(event)).toBe(0);
    expect(prisma.comment.create).not.toHaveBeenCalled();
  });

  it('does nothing for a rule whose settings are missing (saved before settings existed)', async () => {
    const { prisma, runAutomations } = await setup([rule('ASSIGN_USER', null)]);
    expect(await runAutomations(event)).toBe(0);
    expect(prisma.taskAssignment.createMany).not.toHaveBeenCalled();
  });

  it('only assigns people who can see the task', async () => {
    const { canAccessSpace } = (await import('@/lib/guards/space-guard')) as any;
    canAccessSpace.mockResolvedValueOnce(false);
    const { prisma, runAutomations } = await setup([rule('ASSIGN_USER', { userId: '11111111-1111-4111-8111-111111111111' })]);
    expect(await runAutomations(event)).toBe(0);
    expect(prisma.taskAssignment.createMany).not.toHaveBeenCalled();
  });

  it('refuses a label from another org at run time', async () => {
    const { prisma, runAutomations } = await setup([rule('ADD_LABEL', { labelId: '22222222-2222-4222-8222-222222222222' })]);
    prisma.label.findFirst.mockResolvedValue(null);
    expect(await runAutomations(event)).toBe(0);
    expect(prisma.label.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: '22222222-2222-4222-8222-222222222222', organizationId: 'org1' } }));
  });

  it('sprint rules run once per task in the sprint, and moving keeps completed-sprint history', async () => {
    const { prisma, runAutomations } = await setup([rule('MOVE_TO_SPRINT', { sprintId: '33333333-3333-4333-8333-333333333333' }, { status: 'TODO' })]);
    prisma.sprintTask.findMany.mockResolvedValue([{ taskId: 't1' }, { taskId: 't2' }]);
    prisma.task.findUnique.mockImplementation(({ where }: any) => Promise.resolve(task({ id: where.id, status: where.id === 't2' ? 'DONE' : 'TODO' })));
    prisma.sprint.findFirst.mockResolvedValue({ id: 'next' });

    const applied = await runAutomations({ trigger: 'SPRINT_COMPLETED', organizationId: 'org1', sprintId: 'old' });

    expect(applied).toBe(1); // t2 is done, so the "status: TODO" condition skips it
    expect(prisma.sprintTask.deleteMany).toHaveBeenCalledWith({
      where: { taskId: 't1', sprintId: { not: '33333333-3333-4333-8333-333333333333' }, sprint: { status: { not: 'COMPLETED' } } },
    });
  });
});
