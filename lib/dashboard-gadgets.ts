import { z } from 'zod';
import type { Task } from '@/types/task';

// ─── Layout shape (stored in Dashboard.layout) ───

export const GADGET_TYPES = ['assigned', 'filter', 'pie', 'stats', 'twoD', 'created', 'overdue', 'activity'] as const;
export const STATISTICS = ['status', 'priority', 'assignee', 'project', 'issueType'] as const;

export type GadgetType = (typeof GADGET_TYPES)[number];
export type Statistic = (typeof STATISTICS)[number];

const gadgetSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(GADGET_TYPES),
  column: z.number().int().min(0).max(2),
  minimized: z.boolean().optional(),
  config: z.object({
    title: z.string().max(100).optional(),
    filterId: z.string().uuid().nullable().optional(),
    statistic: z.enum(STATISTICS).optional(),
    yStatistic: z.enum(STATISTICS).optional(),
    limit: z.number().int().min(1).max(50).optional(),
    days: z.number().int().min(7).max(90).optional(),
  }).default({}),
});

export const layoutSchema = z.object({
  columns: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  starred: z.boolean().optional(),
  gadgets: z.array(gadgetSchema).max(30),
});

export type Gadget = z.infer<typeof gadgetSchema>;
export type DashboardLayout = z.infer<typeof layoutSchema>;

export const GADGET_CATALOG: Record<GadgetType, { name: string; description: string; defaults: Gadget['config'] }> = {
  assigned: { name: 'Assigned to Me', description: 'Open work items assigned to you.', defaults: { limit: 10 } },
  filter: { name: 'Filter Results', description: 'Work items matching a saved filter.', defaults: { filterId: null, limit: 10 } },
  pie: { name: 'Pie Chart', description: 'Split work items by a field, as a pie.', defaults: { statistic: 'status', filterId: null } },
  stats: { name: 'Work Item Statistics', description: 'Counts and share per value of a field.', defaults: { statistic: 'priority', filterId: null } },
  twoD: { name: 'Two-Dimensional Statistics', description: 'Cross-tab of two fields.', defaults: { statistic: 'status', yStatistic: 'assignee', filterId: null } },
  created: { name: 'Created vs Done', description: 'Work items created per day, and how many of those are done.', defaults: { days: 30, filterId: null } },
  overdue: { name: 'Overdue', description: 'Open work items past their due date.', defaults: { limit: 10, filterId: null } },
  activity: { name: 'Activity Stream', description: 'Latest activity in this organization.', defaults: { limit: 10 } },
};

export const STATISTIC_LABELS: Record<Statistic, string> = {
  status: 'Status', priority: 'Priority', assignee: 'Assignee', project: 'Project', issueType: 'Work type',
};

let seq = 0;
export function newGadget(type: GadgetType, column = 0): Gadget {
  return { id: `${type}-${Date.now().toString(36)}-${(seq++).toString(36)}`, type, column, config: { ...GADGET_CATALOG[type].defaults } };
}

export function defaultLayout(): DashboardLayout {
  return {
    columns: 2,
    gadgets: [
      newGadget('assigned', 0),
      newGadget('pie', 0),
      newGadget('stats', 0),
      newGadget('activity', 1),
      newGadget('overdue', 1),
      newGadget('created', 1),
    ],
  };
}

/** Dashboards created before gadgets existed have layout = null; give them the default. */
export function normalizeLayout(raw: unknown): DashboardLayout {
  const parsed = layoutSchema.safeParse(raw);
  if (!parsed.success) return defaultLayout();
  const l = parsed.data;
  // Columns can shrink after gadgets were placed; clamp them into the last column.
  return { ...l, gadgets: l.gadgets.map((g) => (g.column >= l.columns ? { ...g, column: l.columns - 1 } : g)) };
}

// ─── Layout editing (pure; caller persists the result) ───

export function columnsOf(layout: DashboardLayout): Gadget[][] {
  const cols: Gadget[][] = Array.from({ length: layout.columns }, () => []);
  for (const g of layout.gadgets) cols[Math.min(g.column, layout.columns - 1)].push(g);
  return cols;
}

function fromColumns(layout: DashboardLayout, cols: Gadget[][]): DashboardLayout {
  return { ...layout, gadgets: cols.flatMap((col, i) => col.map((g) => ({ ...g, column: i }))) };
}

export function moveGadget(layout: DashboardLayout, id: string, dir: 'up' | 'down' | 'left' | 'right'): DashboardLayout {
  const cols = columnsOf(layout);
  const c = cols.findIndex((col) => col.some((g) => g.id === id));
  if (c < 0) return layout;
  const i = cols[c].findIndex((g) => g.id === id);
  if (dir === 'up' || dir === 'down') {
    const j = dir === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= cols[c].length) return layout;
    [cols[c][i], cols[c][j]] = [cols[c][j], cols[c][i]];
  } else {
    const t = dir === 'left' ? c - 1 : c + 1;
    if (t < 0 || t >= cols.length) return layout;
    const [g] = cols[c].splice(i, 1);
    cols[t].splice(Math.min(i, cols[t].length), 0, g);
  }
  return fromColumns(layout, cols);
}

export function updateGadget(layout: DashboardLayout, id: string, patch: Partial<Gadget>): DashboardLayout {
  return { ...layout, gadgets: layout.gadgets.map((g) => (g.id === id ? { ...g, ...patch, config: { ...g.config, ...patch.config } } : g)) };
}

export function removeGadget(layout: DashboardLayout, id: string): DashboardLayout {
  return { ...layout, gadgets: layout.gadgets.filter((g) => g.id !== id) };
}

export function addGadget(layout: DashboardLayout, type: GadgetType): DashboardLayout {
  // New gadgets land at the top of the first column, like the catalog's "Add" does.
  return { ...layout, gadgets: [newGadget(type, 0), ...layout.gadgets] };
}

// ─── Data ───

export interface FilterQuery { status?: string[]; priority?: string[]; dueDate?: string }

type Dated = { status: string; dueDate: string | Date | null };

export const isOpen = (t: { status: string }) => t.status !== 'DONE' && t.status !== 'CANCELLED' && t.status !== 'REJECTED';

const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Same semantics as the saved-filters page. */
export function matchesFilter(task: Task, q: FilterQuery | null | undefined, now = new Date()): boolean {
  if (!q) return true;
  if (q.status?.length && !q.status.includes(task.status)) return false;
  if (q.priority?.length && !q.priority.includes(task.priority)) return false;
  const due = task.dueDate ? new Date(task.dueDate) : null;
  switch (q.dueDate) {
    case 'overdue': return isOverdue(task, now);
    case 'today': return !!due && sameDay(due, now);
    case 'this_week': {
      if (!due) return false;
      const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - start.getDay());
      const end = new Date(start); end.setDate(end.getDate() + 7);
      return due >= start && due < end;
    }
    case 'no_date': return !due;
    default: return true;
  }
}

/**
 * The one overdue rule for every screen, matching the reminder job: still open, and the due day
 * (stored as UTC midnight of the picked date) is before the viewer's today.
 */
export function isOverdue(task: Dated, now = new Date()) {
  if (!isOpen(task) || !task.dueDate) return false;
  return new Date(task.dueDate).toISOString().slice(0, 10) < localDay(now);
}

export function isAssignedTo(task: Task, userId: string | undefined) {
  return !!userId && !!task.assignments?.some((a) => a.user.id === userId);
}

function statValues(task: Task, stat: Statistic): { key: string; label: string }[] {
  switch (stat) {
    case 'status': return [{ key: task.status, label: task.status.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) }];
    case 'priority': return [{ key: task.priority, label: task.priority.charAt(0) + task.priority.slice(1).toLowerCase() }];
    case 'project': return [{ key: task.projectId, label: task.project?.name ?? 'Unknown' }];
    case 'issueType': return [task.issueType ? { key: task.issueType.id, label: task.issueType.name } : { key: '-', label: 'None' }];
    case 'assignee': {
      const a = task.assignments ?? [];
      return a.length ? a.map(({ user }) => ({ key: user.id, label: user.name || user.email })) : [{ key: '-', label: 'Unassigned' }];
    }
  }
}

export interface StatRow { key: string; label: string; count: number }

/** Counts per value, largest first. Multi-assignee tasks count once per assignee. */
export function groupBy(tasks: Task[], stat: Statistic): StatRow[] {
  const m = new Map<string, StatRow>();
  for (const t of tasks) for (const v of statValues(t, stat)) {
    const row = m.get(v.key) ?? { ...v, count: 0 };
    row.count++;
    m.set(v.key, row);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function crossTab(tasks: Task[], x: Statistic, y: Statistic) {
  const cols = groupBy(tasks, x);
  const rows = groupBy(tasks, y);
  const cells: Record<string, Record<string, number>> = {};
  for (const t of tasks) for (const yv of statValues(t, y)) for (const xv of statValues(t, x)) {
    (cells[yv.key] ??= {})[xv.key] = (cells[yv.key]?.[xv.key] ?? 0) + 1;
  }
  return { cols, rows, cells };
}

/** One point per day for the last `days` days: created that day, and how many of those are now done. */
export function createdSeries(tasks: Task[], days: number, now = new Date()) {
  const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (days - 1));
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const byDay = new Map<string, { date: string; label: string; created: number; done: number }>();
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(start); d.setDate(d.getDate() + i);
    const point = { date: key(d), label: `${d.getMonth() + 1}/${d.getDate()}`, created: 0, done: 0 };
    byDay.set(point.date, point);
    return point;
  });
  for (const t of tasks) {
    const point = byDay.get(key(new Date(t.createdAt)));
    if (!point) continue;
    point.created++;
    if (t.status === 'DONE') point.done++;
  }
  return series;
}
