import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/client', () => ({ prisma: { task: { findUnique: vi.fn() } } }));
vi.mock('@/lib/guards/space-guard', () => ({ requireSpaceAccess: vi.fn(), requireTaskWrite: vi.fn() }));
vi.mock('@/lib/redis-pubsub', () => ({ publishEvent: vi.fn() }));
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn(), buildTaskAssignedEmail: vi.fn(), buildTaskOverdueEmail: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/app/api/modules/notifications/services', () => ({
  notifyTaskAssigned: vi.fn(), notifyTaskAssignedToMany: vi.fn(), notifyTaskOverdue: vi.fn(), notifyTaskUpdated: vi.fn(),
}));

const info = (id: string, { org = 'org-1', parentId = null as string | null, children = 0, spaceId = 'space-1' } = {}) => ({
  id, parentId, project: { spaceId, space: { organizationId: org } }, _count: { children },
});

async function setup(rows: Record<string, ReturnType<typeof info>>) {
  const { prisma } = await import('@/lib/db/client');
  (prisma.task.findUnique as any).mockImplementation(({ where }: any) => Promise.resolve(rows[where.id] ?? null));
  const { assertValidParent } = await import('@/app/api/modules/tasks/services');
  const { requireSpaceAccess } = await import('@/lib/guards/space-guard');
  return { assertValidParent, requireSpaceAccess };
}

describe('assertValidParent', () => {
  beforeEach(() => vi.clearAllMocks());

  it('allows a top-level parent in the same org and checks space access', async () => {
    const { assertValidParent, requireSpaceAccess } = await setup({ epic: info('epic', { spaceId: 'space-9' }), story: info('story') });
    await expect(assertValidParent('u1', 'epic', 'org-1', 'story')).resolves.toBeUndefined();
    expect(requireSpaceAccess).toHaveBeenCalledWith('u1', 'space-9');
  });

  it('is a no-op when no parent is given (clearing)', async () => {
    const { assertValidParent } = await setup({});
    await expect(assertValidParent('u1', null, 'org-1', 'story')).resolves.toBeUndefined();
  });

  it('rejects self, other orgs, missing parents, a third level, and parents for items with children', async () => {
    const { assertValidParent } = await setup({
      epic: info('epic'),
      story: info('story', { parentId: 'epic' }),
      foreign: info('foreign', { org: 'org-2' }),
      busy: info('busy', { children: 2 }),
    });
    await expect(assertValidParent('u1', 'epic', 'org-1', 'epic')).rejects.toMatchObject({ status: 400 });
    await expect(assertValidParent('u1', 'foreign', 'org-1')).rejects.toMatchObject({ status: 404 });
    await expect(assertValidParent('u1', 'gone', 'org-1')).rejects.toMatchObject({ status: 404 });
    await expect(assertValidParent('u1', 'story', 'org-1')).rejects.toMatchObject({ status: 400 });
    await expect(assertValidParent('u1', 'epic', 'org-1', 'busy')).rejects.toMatchObject({ status: 400 });
  });
});
