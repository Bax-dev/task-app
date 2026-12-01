import * as userModel from '../models';
import { UpdateUserDTO, UpdatePreferencesDTO } from '../types';
import { logAudit } from '@/lib/audit';

export async function getUserProfile(userId: string) {
  const user = await userModel.findUserById(userId);
  if (!user) throw new Error('User not found');
  return user;
}

export async function updateUserProfile(userId: string, dto: UpdateUserDTO) {
  const user = await userModel.findUserById(userId);
  if (!user) throw new Error('User not found');
  return userModel.updateUser(userId, dto);
}

export async function getUserPreferences(userId: string) {
  return userModel.findUserPreferences(userId);
}

export async function updateUserPreferences(userId: string, dto: UpdatePreferencesDTO) {
  const current = (await userModel.findUserPreferences(userId)) as Record<string, any> | null;
  const merged = { ...(current || {}), ...dto };
  return userModel.updateUserPreferences(userId, merged);
}

export async function getOrganizationMembers(organizationId: string) {
  const members = await userModel.findUsersByOrganization(organizationId);
  return members.map((m) => ({
    id: m.id,
    name: m.name,
    email: m.email,
    role: m.memberships[0]?.role ?? 'MEMBER',
  }));
}

export async function removeMember(adminUserId: string, userId: string, organizationId: string) {
  if (adminUserId === userId) {
    throw new Error('You cannot remove yourself');
  }

  const membership = await userModel.findMembership(userId, organizationId);
  if (!membership) {
    throw new Error('User is not a member');
  }

  await userModel.removeMembership(userId, organizationId);
  logAudit({ userId: adminUserId, organizationId, description: `removed a member from the organization` });
  return { message: 'Member removed' };
}
