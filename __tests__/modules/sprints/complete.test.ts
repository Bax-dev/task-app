import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/client', () => ({
  prisma: {
    sprint: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn().mockResolvedValue({}) },
    sprintTask: { createMany: vi.fn() },
  },
}));
vi.mock('@/lib/guards/org-guard', () => ({ requireOrgMembership: vi.fn(), requireOrgAdmin: vi.fn(), requireNonGuest: vi.fn() }));
vi.mock('@/lib/guards/space-guard', () => ({ getAccessibleSpaceIds: vi.fn(), requireTaskWrite: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/app/api/modules/automations/engine', () => ({ fireAutomations: vi.fn() }));

const NEXT = '11111111-1111-4111-8111-111111111111';
const sprint = (status: string) => ({
  id: 's1', name: 'Sprint 1', status, organizationId: 'o1',
  sprintTasks: [
    { storyPoints: 3, task: { id: 't-open', status: 'IN_PROGRESS' } },
    { storyPoints: 2, task: { id: 't-done', status: 'DONE' } },
  ],
});

describe('completing a sprint', () => {
  beforeEach(() => vi.clearAllMocks());

  it('moves only unfinished tasks to the chosen open sprint', async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.sprint.findUnique as any).mockResolvedValue(sprint('ACTIVE'));
    (prisma.sprint.findFirst as any).mockResolvedValue({ id: NEXT });
    const { editSprint } = await import('@/app/api/modules/sprints/services');
    await editSprint('s1', 'u1', { status: 'COMPLETED', moveOpenTasksTo: NEXT });
    expect((prisma.sprintTask.createMany as any).mock.calls[0][0].data).toEqual([{ sprintId: NEXT, taskId: 't-open', storyPoints: 3 }]);
  });

  it('refuses reopening, or changing the tasks of, a completed sprint', async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.sprint.findUnique as any).mockResolvedValue(sprint('COMPLETED'));
    const { editSprint, addSprintTask, removeSprintTask } = await import('@/app/api/modules/sprints/services');
    await expect(editSprint('s1', 'u1', { status: 'ACTIVE' })).rejects.toMatchObject({ status: 400 });
    await expect(addSprintTask('s1', 'u1', { taskId: 't-x' } as any)).rejects.toMatchObject({ status: 400 });
    await expect(removeSprintTask('s1', 'u1', 't-open')).rejects.toMatchObject({ status: 400 });
  });
});
