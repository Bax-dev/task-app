'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useGetOrganizationQuery, useGetSpaceQuery, useGetProjectQuery, useGetTaskQuery, useGetNoteQuery } from '@/store/api';

const LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  organizations: 'Organizations',
  projects: 'Projects',
  tasks: 'Tasks',
  calendar: 'Calendar',
  notes: 'Notes',
  reports: 'Reports',
  favorites: 'Favorites',
  team: 'Members',
  settings: 'Settings',
  notifications: 'Notifications',
  'activity-logs': 'Audit Logs',
  spaces: 'Spaces',
  boards: 'Boards',
  sprints: 'Sprints',
  labels: 'Labels',
  workflows: 'Workflows',
  automations: 'Automations',
  dashboards: 'Dashboards',
  'saved-filters': 'Saved Filters',
  'issue-types': 'Work Types',
  integrations: 'Integrations',
  'daily-reports': 'Daily Reports',
  invite: 'Invite',
  new: 'New',
};

// Paths that have no page of their own: shown as plain text, never as a dead link.
const NO_PAGE = [/^\/spaces$/, /^\/projects\/[^/]+\/tasks$/, /^\/organizations\/[^/]+\/projects$/, /^\/organizations\/[^/]+\/projects\/new$/];

const isId = (s: string) => /^[0-9a-f-]{16,}$/i.test(s);
const idAfter = (segments: string[], parent: string) => {
  const i = segments.indexOf(parent);
  return i >= 0 && isId(segments[i + 1] ?? '') ? segments[i + 1] : undefined;
};

/** Jira-style breadcrumb trail above deep pages; hidden on top-level pages where the title says it all. */
export default function Breadcrumbs() {
  const segments = usePathname().split('/').filter(Boolean);

  // Real names for id segments. These are usually already cached by the page itself.
  const orgId = idAfter(segments, 'organizations');
  const spaceId = idAfter(segments, 'spaces');
  const projectId = idAfter(segments, 'projects');
  const taskId = idAfter(segments, 'tasks');
  const noteId = idAfter(segments, 'notes');
  const { data: org } = useGetOrganizationQuery(orgId!, { skip: !orgId });
  const { data: space } = useGetSpaceQuery(spaceId!, { skip: !spaceId });
  const { data: project } = useGetProjectQuery(projectId!, { skip: !projectId });
  const { data: task } = useGetTaskQuery(taskId!, { skip: !taskId });
  const { data: note } = useGetNoteQuery(noteId!, { skip: !noteId });
  const names: Record<string, string | undefined> = {
    ...(orgId && { [orgId]: org?.name }),
    ...(spaceId && { [spaceId]: space?.name }),
    ...(projectId && { [projectId]: project?.name }),
    ...(taskId && { [taskId]: task?.title }),
    ...(noteId && { [noteId]: note?.title }),
  };

  if (segments.length < 2) return null;

  const crumbs = segments.map((seg, i) => {
    const href = '/' + segments.slice(0, i + 1).join('/');
    return {
      label: isId(seg) ? names[seg] ?? '…' : LABELS[seg] ?? seg.replace(/-/g, ' '),
      href,
      linkable: !NO_PAGE.some((re) => re.test(href)),
    };
  });

  return (
    <nav aria-label="Breadcrumb" className="px-4 sm:px-6 lg:px-8 pt-4 -mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {crumbs.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1 min-w-0 max-w-[16rem]">
            {i > 0 && <span aria-hidden="true" className="opacity-60">/</span>}
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="truncate">{c.label}</span>
            ) : c.linkable ? (
              <Link href={c.href} className="truncate hover:text-primary hover:underline">{c.label}</Link>
            ) : (
              <span className="truncate">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
