import { randomUUID } from 'crypto';
import { InvitationStatus, Role } from '@prisma/client';
import { prisma } from '@/lib/db/client';
import { sendEmail, buildInviteEmail } from '@/lib/email';
import * as invitationModel from '../models';
import { CreateInvitationDTO } from '../types';
import { logAudit } from '@/lib/audit';
import { requireOrgAdmin } from '@/lib/guards/org-guard';
import { HttpError } from '@/lib/api-response';

const INVITE_EXPIRY_DAYS = 7;

export async function createInvitation(invitedById: string, dto: CreateInvitationDTO) {
  // Check for existing pending invitation
  const existing = await invitationModel.findPendingInvitation(dto.email, dto.organizationId);
  if (existing) {
    throw new Error('An invitation for this email is already pending');
  }

  // Check if user is already a member
  const existingUser = await prisma.user.findUnique({ where: { email: dto.email } });
  if (existingUser) {
    const existingMembership = await invitationModel.findExistingMembership(
      existingUser.id,
      dto.organizationId
    );
    if (existingMembership) {
      throw new Error('This user is already a member of the organization');
    }
  }

  const token = randomUUID();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITE_EXPIRY_DAYS);

  const invitation = await invitationModel.createInvitation({
    email: dto.email,
    token,
    organizationId: dto.organizationId,
    invitedById,
    role: dto.role as Role,
    expiresAt,
  });

  // Send invitation email (non-blocking — invitation was created successfully)
  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/invite/${token}`;
  const emailContent = buildInviteEmail(invitation.organization.name, inviteUrl);
  try {
    await sendEmail({
      to: dto.email,
      subject: emailContent.subject,
      html: emailContent.html,
    });
  } catch (emailError: any) {
    console.error(`[RESEND] Failed to send invite email to ${dto.email}:`, emailError.message);
  }

  logAudit({ userId: invitedById, organizationId: dto.organizationId, description: `invited ${dto.email} as ${dto.role}` });
  return invitation;
}

export async function acceptInvitation(token: string, userId: string) {
  const invitation = await invitationModel.findInvitationByToken(token);
  if (!invitation) {
    throw new Error('Invitation not found');
  }

  if (invitation.status !== InvitationStatus.PENDING) {
    throw new Error('Invitation is no longer valid');
  }

  if (new Date() > invitation.expiresAt) {
    await invitationModel.updateInvitationStatus(invitation.id, InvitationStatus.EXPIRED);
    throw new Error('Invitation has expired');
  }

  // Tokens get forwarded and leak; only the invited address may use one (it can carry ADMIN).
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user || user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw new HttpError(`This invitation was sent to ${invitation.email}. Sign in with that account to accept it.`, 403);
  }

  // Check if already a member
  const existingMembership = await invitationModel.findExistingMembership(
    userId,
    invitation.organizationId
  );
  if (existingMembership) {
    await invitationModel.updateInvitationStatus(invitation.id, InvitationStatus.ACCEPTED);
    throw new Error('You are already a member of this organization');
  }

  // Claim the invitation and join atomically: a double submit can't create two memberships or half-accept.
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.invitation.updateMany({
      where: { id: invitation.id, status: InvitationStatus.PENDING },
      data: { status: InvitationStatus.ACCEPTED },
    });
    if (!count) throw new Error('Invitation is no longer valid');
    await tx.membership.create({
      data: { userId, organizationId: invitation.organizationId, role: invitation.role },
    });
  });

  logAudit({ userId, organizationId: invitation.organizationId, description: `accepted invitation and joined the organization` });
  return invitation;
}

export async function getInvitationByToken(token: string) {
  const invitation = await invitationModel.findInvitationByToken(token);
  if (!invitation) {
    throw new Error('Invitation not found');
  }
  const existingUser = await prisma.user.findUnique({
    where: { email: invitation.email },
    select: { id: true },
  });
  return { ...invitation, userExists: !!existingUser };
}

export async function getOrganizationInvitations(organizationId: string) {
  return invitationModel.findOrganizationInvitations(organizationId, InvitationStatus.PENDING);
}

export async function revokeInvitation(userId: string, invitationId: string) {
  const invitation = await prisma.invitation.findUnique({ where: { id: invitationId }, select: { organizationId: true } });
  if (!invitation) throw new Error('Invitation not found');
  await requireOrgAdmin(userId, invitation.organizationId);
  return invitationModel.updateInvitationStatus(invitationId, InvitationStatus.REVOKED);
}

export async function resendInvitation(userId: string, invitationId: string) {
  const invitation = await prisma.invitation.findUnique({
    where: { id: invitationId },
    include: { organization: { select: { name: true } } },
  });

  if (!invitation) throw new Error('Invitation not found');
  await requireOrgAdmin(userId, invitation.organizationId);
  if (invitation.status !== InvitationStatus.PENDING) throw new Error('Invitation is no longer pending');

  // Extend expiry by 7 days from now
  const newExpiry = new Date();
  newExpiry.setDate(newExpiry.getDate() + INVITE_EXPIRY_DAYS);
  await prisma.invitation.update({
    where: { id: invitationId },
    data: { expiresAt: newExpiry },
  });

  // Resend the email (non-blocking — expiry was already extended)
  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/invite/${invitation.token}`;
  const emailContent = buildInviteEmail(invitation.organization.name, inviteUrl);
  try {
    await sendEmail({
      to: invitation.email,
      subject: emailContent.subject,
      html: emailContent.html,
    });
  } catch (emailError: any) {
    console.error(`[RESEND] Failed to send email to ${invitation.email}:`, emailError.message);
    // Don't throw — the invitation expiry was extended successfully
  }

  return { message: 'Invitation resent' };
}
