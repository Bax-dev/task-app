import { logAudit } from '@/lib/audit';
import { requireOrgMembership, requireOrgAdmin, verifyOrgMembership } from '@/lib/guards/org-guard';
import { AutomationTrigger, AutomationAction, Prisma } from '@prisma/client';
import { HttpError } from '@/lib/api-response';
import { prisma } from '@/lib/db/client';
import * as automationModel from '../models';
import { actionConfigSchemas, CreateAutomationDTO, UpdateAutomationDTO, type ActionConfig, type Conditions } from '../types';

/**
 * Checks a rule's settings for its action, and that everything it points at (user, label, sprint, project)
 * belongs to this org, so a rule can never reach into another org. Returns the cleaned settings.
 */
async function validateRule(organizationId: string, action: keyof ActionConfig, rawConfig: unknown, conditions?: Conditions | null) {
  const parsed = actionConfigSchemas[action].safeParse(rawConfig ?? {});
  if (!parsed.success) throw new HttpError(`Incomplete settings for this action: ${parsed.error.issues.map((i) => i.path.join('.') || i.message).join(', ')}`, 400);
  const config = parsed.data as Record<string, string | undefined>;

  const notFound = (what: string) => new HttpError(`${what} not found in this organization`, 400);
  if (config.userId && !(await verifyOrgMembership(config.userId, organizationId)).isMember) throw notFound('User');
  if (config.labelId && !(await prisma.label.findFirst({ where: { id: config.labelId, organizationId }, select: { id: true } }))) throw notFound('Label');
  if (config.sprintId && !(await prisma.sprint.findFirst({ where: { id: config.sprintId, organizationId }, select: { id: true } }))) throw notFound('Sprint');
  if (conditions?.projectId && !(await prisma.project.findFirst({ where: { id: conditions.projectId, space: { organizationId } }, select: { id: true } }))) {
    throw notFound('Project');
  }
  return parsed.data;
}

export async function createAutomation(userId: string, dto: CreateAutomationDTO) {
  await requireOrgAdmin(userId, dto.organizationId);
  const actionConfig = await validateRule(dto.organizationId, dto.action, dto.actionConfig, dto.conditions);

  const result = await automationModel.createAutomation({
    name: dto.name,
    description: dto.description,
    trigger: dto.trigger as AutomationTrigger,
    conditions: dto.conditions ?? undefined,
    action: dto.action as AutomationAction,
    actionConfig,
    enabled: dto.enabled,
    organizationId: dto.organizationId,
    createdById: userId,
  });
  logAudit({ userId, organizationId: dto.organizationId, description: `created automation "${result.name}"` });
  return result;
}

export async function readAutomation(automationId: string, userId: string) {
  const automation = await automationModel.findAutomationById(automationId);
  if (!automation) throw new Error('Automation not found');

  await requireOrgMembership(userId, automation.organization.id);
  return automation;
}

export async function readAutomations(organizationId: string, userId: string) {
  await requireOrgMembership(userId, organizationId);
  return automationModel.findAutomationsByOrganization(organizationId);
}

export async function editAutomation(automationId: string, userId: string, dto: UpdateAutomationDTO) {
  const automation = await automationModel.findAutomationById(automationId);
  if (!automation) throw new Error('Automation not found');

  await requireOrgAdmin(userId, automation.organization.id);
  // Changing the action, its settings or the conditions re-validates the whole rule.
  const touchesRule = dto.action !== undefined || dto.actionConfig !== undefined || dto.conditions !== undefined;
  const action = (dto.action ?? automation.action) as keyof ActionConfig;
  const actionConfig = touchesRule
    ? await validateRule(automation.organization.id, action, dto.actionConfig ?? automation.actionConfig, dto.conditions === undefined ? (automation.conditions as Conditions | null) : dto.conditions)
    : undefined;
  return automationModel.updateAutomation(automationId, {
    ...dto,
    conditions: dto.conditions === null ? Prisma.DbNull : dto.conditions,
    ...(actionConfig && { actionConfig }),
    ...(dto.trigger && { trigger: dto.trigger as AutomationTrigger }),
    ...(dto.action && { action: dto.action as AutomationAction }),
  });
}

export async function removeAutomation(automationId: string, userId: string) {
  const automation = await automationModel.findAutomationById(automationId);
  if (!automation) throw new Error('Automation not found');

  await requireOrgAdmin(userId, automation.organization.id);
  const result = await automationModel.deleteAutomation(automationId);
  logAudit({ userId, organizationId: automation.organization.id, description: `deleted automation "${automation.name}"` });
  return result;
}
