import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/client', () => ({
  prisma: {
    note: { findUnique: vi.fn() },
    activityLog: { findUnique: vi.fn() },
    task: { findUnique: vi.fn() },
  },
}));
vi.mock('@/lib/guards/space-guard', () => ({ canAccessSpace: vi.fn(), requireTaskWrite: vi.fn() }));
vi.mock('@/lib/guards/org-guard', () => ({
  verifyOrgMembership: vi.fn().mockResolvedValue({ isMember: true, role: 'MEMBER' }),
  requireNonGuest: vi.fn(),
}));

describe('attachment guard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('refuses two parents, so a checked task cannot smuggle in an unchecked note', async () => {
    const { requireAttachmentParentWrite } = await import('@/lib/guards/attachment-guard');
    const { requireTaskWrite } = await import('@/lib/guards/space-guard');
    await expect(requireAttachmentParentWrite('u1', { taskId: 't1', noteId: 'other-org-note' })).rejects.toMatchObject({ status: 400 });
    expect(requireTaskWrite).not.toHaveBeenCalled();
  });

  it("refuses attaching to someone else's activity log or note", async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.activityLog.findUnique as any).mockResolvedValue({ organizationId: 'o1', createdById: 'colleague' });
    (prisma.note.findUnique as any).mockResolvedValue({ organizationId: 'o1', createdById: 'colleague' });
    const { requireAttachmentParentWrite } = await import('@/lib/guards/attachment-guard');
    await expect(requireAttachmentParentWrite('u1', { activityLogId: 'log1' })).rejects.toMatchObject({ status: 403 });
    await expect(requireAttachmentParentWrite('u1', { noteId: 'n1' })).rejects.toMatchObject({ status: 403 });
  });

  it('lets the author attach to their own note', async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.note.findUnique as any).mockResolvedValue({ organizationId: 'o1', createdById: 'u1' });
    const { requireAttachmentParentWrite } = await import('@/lib/guards/attachment-guard');
    await expect(requireAttachmentParentWrite('u1', { noteId: 'n1' })).resolves.toBeUndefined();
  });

  it('keeps files on a private note private to its author, even within the org', async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.note.findUnique as any).mockResolvedValue({ organizationId: 'o1', createdById: 'author' });
    const { canViewAttachment } = await import('@/lib/guards/attachment-guard');
    expect(await canViewAttachment('teammate', { noteId: 'n1', uploadedById: 'author' })).toBe(false);
    expect(await canViewAttachment('author', { noteId: 'n1', uploadedById: 'someone' })).toBe(true);
  });
});
