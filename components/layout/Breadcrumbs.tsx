'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
  new: 'New',
};

const SINGULAR: Record<string, string> = {
  projects: 'Project', tasks: 'Task', spaces: 'Space', boards: 'Board', sprints: 'Sprint',
  organizations: 'Organization', notes: 'Note', dashboards: 'Dashboard', workflows: 'Workflow',
};

const isId = (s: string) => /^[0-9a-f-]{16,}$/i.test(s);

/** Jira-style breadcrumb trail above deep pages; hidden on top-level pages where the title says it all. */
export default function Breadcrumbs() {
  const segments = usePathname().split('/').filter(Boolean);
  if (segments.length < 2) return null;

  const crumbs = segments.map((seg, i) => ({
    label: isId(seg) ? SINGULAR[segments[i - 1]] ?? 'Details' : LABELS[seg] ?? seg.replace(/-/g, ' '),
    href: '/' + segments.slice(0, i + 1).join('/'),
  }));

  return (
    <nav aria-label="Breadcrumb" className="px-4 sm:px-6 lg:px-8 pt-4 -mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {crumbs.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1 min-w-0">
            {i > 0 && <span aria-hidden="true" className="opacity-60">/</span>}
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="truncate capitalize">{c.label}</span>
            ) : (
              <Link href={c.href} className="truncate capitalize hover:text-primary hover:underline">{c.label}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
