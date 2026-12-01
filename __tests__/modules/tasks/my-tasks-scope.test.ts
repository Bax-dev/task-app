import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db/client', () => ({ prisma: { task: { findMany: vi.fn().mockResolvedValue([]) } } }));

describe('My Tasks scope', () => {
  it('requires current access to each task\'s space, not just org membership', async () => {
    const { prisma } = await import('@/lib/db/client');
    const { findTasksByUser } = await import('@/app/api/modules/tasks/models');
    await findTasksByUser('u1');

    const where = (prisma.task.findMany as any).mock.calls[0][0].where;
    // Applies to every row (created, assigned or whole-space), so leaving a space hides its tasks.
    expect(where.project.space.OR).toEqual([
      { organization: { memberships: { some: { userId: 'u1', role: 'ADMIN' } } } },
      { members: { some: { userId: 'u1' } } },
    ]);
    expect(where.project.space.organization).toEqual({ memberships: { some: { userId: 'u1' } } });
  });
});
