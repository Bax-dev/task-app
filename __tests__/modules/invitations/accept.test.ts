import { describe, it, expect, vi, beforeEach } from 'vitest';

const tx = { invitation: { updateMany: vi.fn() }, membership: { create: vi.fn() } };

vi.mock('@/lib/db/client', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    invitation: { findUnique: vi.fn(), update: vi.fn() },
    membership: { findUnique: vi.fn() },
    $transaction: vi.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  },
}));
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn(), buildInviteEmail: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/lib/guards/org-guard', () => ({ requireOrgAdmin: vi.fn() }));

const invitation = {
  id: 'inv1', token: 'tok', email: 'Invited@Corp.com', organizationId: 'org1', role: 'ADMIN',
  status: 'PENDING', expiresAt: new Date(Date.now() + 86_400_000),
};

describe('acceptInvitation', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { prisma } = await import('@/lib/db/client');
    (prisma.invitation.findUnique as any).mockResolvedValue(invitation);
    (prisma.membership.findUnique as any).mockResolvedValue(null);
  });

  it('refuses a forwarded token used by a different account, and creates no membership', async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.user.findUnique as any).mockResolvedValue({ email: 'someone-else@corp.com' });
    const { acceptInvitation } = await import('@/app/api/modules/invitations/services');
    await expect(acceptInvitation('tok', 'u2')).rejects.toMatchObject({ status: 403 });
    expect(tx.membership.create).not.toHaveBeenCalled();
  });

  it('joins once; a second accept of the same invitation creates nothing', async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.user.findUnique as any).mockResolvedValue({ email: 'invited@corp.com' }); // case-insensitive match
    tx.invitation.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const { acceptInvitation } = await import('@/app/api/modules/invitations/services');

    await acceptInvitation('tok', 'u1');
    await expect(acceptInvitation('tok', 'u1')).rejects.toThrow('Invitation is no longer valid');
    expect(tx.membership.create).toHaveBeenCalledTimes(1);
  });
});
