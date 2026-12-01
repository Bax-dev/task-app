import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/client', () => ({
  prisma: {
    dailyReportSchedule: { findMany: vi.fn(), updateMany: vi.fn() },
    dailyReport: { findMany: vi.fn() },
    membership: { findMany: vi.fn() },
  },
}));
vi.mock('@/lib/guards/org-guard', () => ({ requireNonGuest: vi.fn(), requireOrgAdmin: vi.fn(), requireOrgMembership: vi.fn() }));
vi.mock('@/app/api/modules/notifications/services', () => ({
  notifyDailyReportReminder: vi.fn().mockResolvedValue(undefined),
  notifyDailyReportSubmitted: vi.fn(),
}));
vi.mock('@/lib/email', () => ({
  sendEmail: vi.fn().mockResolvedValue(undefined),
  buildDailyReportReminderEmail: vi.fn().mockReturnValue({ subject: 's', html: 'h' }),
}));

// Monday 2026-06-01, 17:01 UTC: inside the 5-minute window of a 17:00 schedule.
const now = new Date('2026-06-01T17:01:00Z');
const schedule = { id: 's1', organizationId: 'o1', time: '17:00', timezone: 'UTC', weekdays: ['MONDAY'], lastReminderSentAt: null };
const member = (id: string) => ({ role: 'MEMBER', user: { id, name: id, email: `${id}@x.com` } });

describe('sendDailyReportReminders', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { prisma } = await import('@/lib/db/client');
    (prisma.dailyReportSchedule.findMany as any).mockResolvedValue([schedule]);
    (prisma.membership.findMany as any).mockResolvedValue([member('ann'), member('bo')]);
    (prisma.dailyReport.findMany as any).mockResolvedValue([{ createdById: 'ann' }]);
  });

  it('claims the slot before sending, and only reminds people who have not submitted', async () => {
    const { prisma } = await import('@/lib/db/client');
    const { sendEmail } = await import('@/lib/email');
    (prisma.dailyReportSchedule.updateMany as any).mockResolvedValue({ count: 1 });

    const { sendDailyReportReminders } = await import('@/app/api/modules/daily-reports/services');
    await sendDailyReportReminders(now);

    expect((prisma.dailyReportSchedule.updateMany as any).mock.calls[0][0].where).toEqual({ id: 's1', lastReminderSentAt: null });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect((sendEmail as any).mock.calls[0][0].to).toBe('bo@x.com');
  });

  it('sends nothing when another run already claimed today (overlap, restart or second scheduler)', async () => {
    const { prisma } = await import('@/lib/db/client');
    const { sendEmail } = await import('@/lib/email');
    const { notifyDailyReportReminder } = await import('@/app/api/modules/notifications/services');
    (prisma.dailyReportSchedule.updateMany as any).mockResolvedValue({ count: 0 });

    const { sendDailyReportReminders } = await import('@/app/api/modules/daily-reports/services');
    await sendDailyReportReminders(now);

    expect(sendEmail).not.toHaveBeenCalled();
    expect(notifyDailyReportReminder).not.toHaveBeenCalled();
  });
});
