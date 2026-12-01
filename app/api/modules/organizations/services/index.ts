import { logAudit } from '@/lib/audit';
import { requireOrgAdmin } from '@/lib/guards/org-guard';
import * as orgModel from '../models';
import { CreateOrgDTO, UpdateOrgDTO } from '../types';

export async function createOrganization(userId: string, dto: CreateOrgDTO) {
  // Check slug uniqueness
  const existing = await orgModel.findOrganizationBySlug(dto.slug);
  if (existing) {
    throw new Error('An organization with this slug already exists');
  }

  const result = await orgModel.createOrganization({
    name: dto.name,
    slug: dto.slug,
    createdById: userId,
  });
  logAudit({ userId, organizationId: result.id, description: `created organization "${result.name}"` });
  return result;
}

export async function getOrganization(orgId: string, userId: string) {
  const org = await orgModel.findOrganizationById(orgId);
  if (!org) throw new Error('Organization not found');

  // Verify membership
  const isMember = org.memberships.some((m) => m.userId === userId);
  if (!isMember) throw new Error('Not a member of this organization');

  return org;
}

export async function getUserOrganizations(userId: string) {
  return orgModel.findUserOrganizations(userId);
}

export async function updateOrganization(orgId: string, userId: string, dto: UpdateOrgDTO) {
  const org = await orgModel.findOrganizationById(orgId);
  if (!org) throw new Error('Organization not found');

  await requireOrgAdmin(userId, orgId);

  return orgModel.updateOrganization(orgId, dto);
}

export async function deleteOrganization(orgId: string, userId: string) {
  const org = await orgModel.findOrganizationById(orgId);
  if (!org) throw new Error('Organization not found');

  await requireOrgAdmin(userId, orgId);

  return orgModel.deleteOrganization(orgId);
}
