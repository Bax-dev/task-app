import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/client', () => ({
  prisma: {
    task: { findMany: vi.fn() },
    taskOverdueReminder: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  },
}));
vi.mock('@/lib/guards/space-guard', () => ({ canAccessSpace: vi.fn(), requireSpaceAccess: vi.fn(), requireTaskWrite: vi.fn() }));
vi.mock('@/lib/redis-pubsub', () => ({ publishEvent: vi.fn() }));
vi.mock('@/lib/email', () => ({
  sendEmail: vi.fn(),
  buildTaskAssignedEmail: vi.fn(),
  buildTaskOverdueEmail: vi.fn().mockReturnValue({ subject: 's', html: 'h' }),
}));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/app/api/modules/notifications/services', () => ({
  notifyTaskAssigned: vi.fn(), notifyTaskAssignedToMany: vi.fn(), notifyTaskOverdue: vi.fn().mockResolvedValue(undefined), notifyTaskUpdated: vi.fn(),
}));

const user = (id: string) => ({ id, name: id, email: `${id}@x.com`, timezone: 'UTC' });
const overdueTask = {
  id: 't1', title: 'Ship it', description: null, dueDate: new Date('2020-01-01T00:00:00Z'), projectId: 'p1', assignToSpace: false,
  assignments: [{ user: user('ann') }, { user: user('bo') }],
  project: { name: 'P', space: { name: 'S', members: [] } },
};
const today = new Date().toISOString().slice(0, 10);

describe('sendOverdueReminders', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { prisma } = await import('@/lib/db/client');
    (prisma.task.findMany as any).mockResolvedValue([overdueTask]);
    (prisma.taskOverdueReminder.create as any).mockResolvedValue({});
  });

  it('skips people already reminded today, with one lookup instead of an insert per person', async () => {
    const { prisma } = await import('@/lib/db/client');
    const { sendEmail } = await import('@/lib/email');
    (prisma.taskOverdueReminder.findMany as any).mockResolvedValue([{ taskId: 't1', userId: 'ann', sentOnDate: today }]);
    (sendEmail as any).mockResolvedValue(undefined);

    const { sendOverdueReminders } = await import('@/app/api/modules/tasks/services');
    const result = await sendOverdueReminders();

    expect(result.remindersSent).toBe(1);
    expect(prisma.taskOverdueReminder.create).toHaveBeenCalledTimes(1);
    expect((sendEmail as any).mock.calls[0][0].to).toBe('bo@x.com');
  });

  it('releases the claim when the email fails, so the next run retries, and skips the in-app notice', async () => {
    const { prisma } = await import('@/lib/db/client');
    const { sendEmail } = await import('@/lib/email');
    const { notifyTaskOverdue } = await import('@/app/api/modules/notifications/services');
    (prisma.taskOverdueReminder.findMany as any).mockResolvedValue([{ taskId: 't1', userId: 'ann', sentOnDate: today }]);
    (sendEmail as any).mockRejectedValue(new Error('rate limited'));

    const { sendOverdueReminders } = await import('@/app/api/modules/tasks/services');
    const result = await sendOverdueReminders();

    expect(result.remindersSent).toBe(0);
    expect(prisma.taskOverdueReminder.deleteMany).toHaveBeenCalledWith({ where: { taskId: 't1', userId: 'bo', sentOnDate: today } });
    expect(notifyTaskOverdue).not.toHaveBeenCalled();
  });

  it('never asks the database for rejected, cancelled or done work', async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.taskOverdueReminder.findMany as any).mockResolvedValue([]);
    const { sendOverdueReminders } = await import('@/app/api/modules/tasks/services');
    (prisma.task.findMany as any).mockResolvedValue([]);
    await sendOverdueReminders();
    expect((prisma.task.findMany as any).mock.calls[0][0].where.status.notIn).toEqual(['DONE', 'CANCELLED', 'REJECTED']);
  });
});
