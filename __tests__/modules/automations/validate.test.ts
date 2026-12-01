import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/client', () => ({
  prisma: {
    automation: { create: vi.fn().mockResolvedValue({ id: 'a1' }) },
    label: { findFirst: vi.fn() },
    sprint: { findFirst: vi.fn() },
    project: { findFirst: vi.fn() },
  },
}));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/lib/guards/org-guard', () => ({
  requireOrgAdmin: vi.fn(),
  requireOrgMembership: vi.fn(),
  verifyOrgMembership: vi.fn().mockResolvedValue({ isMember: true, role: 'MEMBER' }),
}));

const base = { name: 'R', trigger: 'TASK_CREATED' as const, organizationId: '00000000-0000-4000-8000-000000000001' };

describe('saving an automation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('refuses settings that do not fit the action', async () => {
    const { createAutomation } = await import('@/app/api/modules/automations/services');
    await expect(createAutomation('admin', { ...base, action: 'CHANGE_STATUS', actionConfig: {} })).rejects.toMatchObject({ status: 400 });
  });

  it("refuses another org's label", async () => {
    const { prisma } = await import('@/lib/db/client');
    (prisma.label.findFirst as any).mockResolvedValue(null);
    const { createAutomation } = await import('@/app/api/modules/automations/services');
    await expect(
      createAutomation('admin', { ...base, action: 'ADD_LABEL', actionConfig: { labelId: '22222222-2222-4222-8222-222222222222' } }),
    ).rejects.toThrow('Label not found in this organization');
    expect(prisma.automation.create).not.toHaveBeenCalled();
  });

  it('saves a complete, in-org rule', async () => {
    const { prisma } = await import('@/lib/db/client');
    const { createAutomation } = await import('@/app/api/modules/automations/services');
    await createAutomation('admin', { ...base, action: 'ADD_COMMENT', actionConfig: { content: '  Thanks!  ' } });
    expect((prisma.automation.create as any).mock.calls[0][0].data.actionConfig).toEqual({ content: 'Thanks!' });
  });
});
