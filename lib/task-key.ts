type Keyed = { taskNumber?: number | null; project?: { space?: { organization?: { slug?: string | null } | null } | null } | null };

/**
 * The one way to show a task's key, Jira-style: ORG-SLUG-12 (e.g. STOCKLOGS-12).
 * Pass `slug` when the task object doesn't carry its org (related tasks are always in the same org).
 */
export function taskKey(task: Keyed, slug?: string | null): string {
  if (task.taskNumber == null) return '';
  const org = (slug ?? task.project?.space?.organization?.slug)?.toUpperCase();
  return org ? `${org}-${task.taskNumber}` : `#${task.taskNumber}`;
}
