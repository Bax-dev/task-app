import { prisma } from '@/lib/db/client';
import { HttpError } from '@/lib/api-response';
import { verifyOrgMembership, requireNonGuest } from './org-guard';
import { canAccessSpace, requireTaskWrite } from './space-guard';

export type AttachmentParents = { taskId?: string | null; noteId?: string | null; activityLogId?: string | null };

/** Note or activity-log parent: who owns it and which org it lives in. */
async function parentOwner({ noteId, activityLogId }: AttachmentParents) {
  const select = { organizationId: true, createdById: true } as const;
  if (noteId) return prisma.note.findUnique({ where: { id: noteId }, select });
  if (activityLogId) return prisma.activityLog.findUnique({ where: { id: activityLogId }, select });
  return null;
}

/** Viewer needs access to whatever the file is attached to; orphans (e.g. avatars) are uploader-only. */
export async function canViewAttachment(userId: string, a: AttachmentParents & { uploadedById: string }): Promise<boolean> {
  if (a.uploadedById === userId) return true;
  if (a.taskId) {
    const task = await prisma.task.findUnique({ where: { id: a.taskId }, select: { project: { select: { spaceId: true } } } });
    return !!task && canAccessSpace(userId, task.project.spaceId);
  }
  const parent = await parentOwner(a);
  if (!parent) return false;
  // Notes are private to their author; activity logs are visible to the whole org.
  if (a.noteId) return parent.createdById === userId;
  return (await verifyOrgMembership(userId, parent.organizationId)).isMember;
}

/** Attaching a file to a task/note/log requires write access to it. No parent = personal upload. */
export async function requireAttachmentParentWrite(userId: string, a: AttachmentParents): Promise<void> {
  // One parent only: otherwise a checked taskId could smuggle in an unchecked noteId.
  if ([a.taskId, a.noteId, a.activityLogId].filter(Boolean).length > 1) {
    throw new HttpError('Attach a file to one task, note or activity log', 400);
  }
  if (a.taskId) {
    await requireTaskWrite(userId, a.taskId);
    return;
  }
  if (!a.noteId && !a.activityLogId) return;
  const parent = await parentOwner(a);
  if (!parent) throw new HttpError(a.noteId ? 'Note not found' : 'Activity log not found', 404);
  // Notes and activity logs can only be edited by their author (see their services).
  if (parent.createdById !== userId) throw new HttpError('Only the author can attach files here', 403);
  await requireNonGuest(userId, parent.organizationId);
}
