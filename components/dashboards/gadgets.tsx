'use client';

import { useState } from 'react';
import { taskKey } from '@/lib/task-key';
import Link from 'next/link';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGetOrgActivityLogsInfiniteQuery } from '@/store/api';
import type { Task } from '@/types/task';
import type { SavedFilter } from '@/types/saved-filter';
import {
  GADGET_CATALOG, STATISTICS, STATISTIC_LABELS,
  type Gadget, type Statistic,
  matchesFilter, isOverdue, isAssignedTo, groupBy, crossTab, createdSeries,
} from '@/lib/dashboard-gadgets';
import { STATUS_DOT } from '@/lib/task-styles';

const PALETTE = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#94a3b8'];

export function gadgetTitle(g: Gadget) {
  return g.config.title || GADGET_CATALOG[g.type].name;
}

interface Ctx { tasks: Task[]; filters: SavedFilter[]; orgId: string; userId?: string }

function scoped(g: Gadget, ctx: Ctx) {
  const filter = g.config.filterId ? ctx.filters.find((f) => f.id === g.config.filterId) : null;
  // A deleted saved filter shows nothing rather than silently showing everything.
  if (g.config.filterId && !filter) return null;
  return ctx.tasks.filter((t) => matchesFilter(t, filter?.query));
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground py-4 text-center">{children}</p>;
}

function TaskTable({ tasks, limit = 10 }: { tasks: Task[]; limit?: number }) {
  if (!tasks.length) return <Empty>No work items to show.</Empty>;
  return (
    <div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground border-b border-border">
            <th className="py-1.5 pr-2 font-medium">Key</th>
            <th className="py-1.5 pr-2 font-medium">Summary</th>
            <th className="py-1.5 pr-2 font-medium hidden sm:table-cell">Priority</th>
            <th className="py-1.5 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {tasks.slice(0, limit).map((t) => (
            <tr key={t.id} className="border-b border-border last:border-0">
              <td className="py-1.5 pr-2 text-xs text-muted-foreground whitespace-nowrap">{taskKey(t) || '–'}</td>
              <td className="py-1.5 pr-2 max-w-0 w-full">
                <Link href={`/projects/${t.projectId}/tasks/${t.id}`} className="block truncate hover:underline text-foreground">{t.title}</Link>
              </td>
              <td className="py-1.5 pr-2 text-xs capitalize hidden sm:table-cell">{t.priority.toLowerCase()}</td>
              <td className="py-1.5 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5 text-xs">
                  <span className={`w-2 h-2 rounded-full ${STATUS_DOT[t.status] ?? 'bg-gray-400'}`} />
                  {t.status.replace(/_/g, ' ').toLowerCase()}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground mt-2">
        Showing {Math.min(limit, tasks.length)} of {tasks.length}
      </p>
    </div>
  );
}

function ActivityStream({ orgId, limit }: { orgId: string; limit: number }) {
  const { data, isLoading, isError } = useGetOrgActivityLogsInfiniteQuery(orgId);
  const items = (data?.pages.flatMap((p) => p.items) ?? []).slice(0, limit);
  if (isLoading) return <Empty>Loading…</Empty>;
  if (isError) return <Empty>Couldn&apos;t load activity.</Empty>;
  if (!items.length) return <Empty>No activity yet.</Empty>;
  return (
    <ul className="space-y-3">
      {items.map((a) => (
        <li key={a.id} className="text-sm">
          <span className="font-medium text-foreground">{a.createdBy?.name || a.createdBy?.email || 'Someone'}</span>{' '}
          <span className="text-muted-foreground">{a.description}</span>
          {a.task && (
            <Link href={`/projects/${a.task.projectId}/tasks/${a.task.id}`} className="block truncate text-xs text-primary hover:underline">{a.task.title}</Link>
          )}
          <span className="block text-xs text-muted-foreground">{new Date(a.loggedAt || a.createdAt).toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}

export function GadgetBody({ gadget: g, ...ctx }: { gadget: Gadget } & Ctx) {
  if (g.type === 'activity') return <ActivityStream orgId={ctx.orgId} limit={g.config.limit ?? 10} />;
  if (g.type === 'filter' && !g.config.filterId) return <Empty>Pick a saved filter in this gadget&apos;s settings.</Empty>;

  const tasks = scoped(g, ctx);
  if (!tasks) return <Empty>The saved filter for this gadget no longer exists.</Empty>;

  switch (g.type) {
    case 'assigned':
      return <TaskTable tasks={tasks.filter((t) => isAssignedTo(t, ctx.userId) && t.status !== 'DONE' && t.status !== 'CANCELLED')} limit={g.config.limit} />;
    case 'filter':
      return <TaskTable tasks={tasks} limit={g.config.limit} />;
    case 'overdue':
      return <TaskTable tasks={tasks.filter((t) => isOverdue(t))} limit={g.config.limit} />;
    case 'pie': {
      const rows = groupBy(tasks, g.config.statistic ?? 'status');
      if (!rows.length) return <Empty>No work items to chart.</Empty>;
      return (
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie data={rows} dataKey="count" nameKey="label" innerRadius={45} outerRadius={80} paddingAngle={2}>
              {rows.map((r, i) => <Cell key={r.key} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      );
    }
    case 'stats': {
      const rows = groupBy(tasks, g.config.statistic ?? 'priority');
      if (!rows.length) return <Empty>No work items to count.</Empty>;
      const total = tasks.length;
      return (
        <div className="space-y-2.5">
          {rows.map((r, i) => (
            <div key={r.key}>
              <div className="flex justify-between text-xs mb-1">
                <span className="truncate mr-2 text-foreground">{r.label}</span>
                <span className="text-muted-foreground shrink-0">{r.count} · {Math.round((r.count / total) * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${(r.count / total) * 100}%`, background: PALETTE[i % PALETTE.length] }} />
              </div>
            </div>
          ))}
          <p className="text-xs text-muted-foreground pt-1">Total: {total}</p>
        </div>
      );
    }
    case 'twoD': {
      const x = g.config.statistic ?? 'status';
      const y = g.config.yStatistic ?? 'assignee';
      const { cols, rows, cells } = crossTab(tasks, x, y);
      if (!rows.length) return <Empty>No work items to count.</Empty>;
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="text-left py-1.5 pr-2 font-medium">{STATISTIC_LABELS[y]} \ {STATISTIC_LABELS[x]}</th>
                {cols.map((c) => <th key={c.key} className="text-right py-1.5 px-2 font-medium whitespace-nowrap">{c.label}</th>)}
                <th className="text-right py-1.5 pl-2 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-border last:border-0">
                  <td className="py-1.5 pr-2 truncate max-w-[10rem]">{r.label}</td>
                  {cols.map((c) => <td key={c.key} className="text-right py-1.5 px-2">{cells[r.key]?.[c.key] ?? 0}</td>)}
                  <td className="text-right py-1.5 pl-2 font-medium">{r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'created': {
      const data = createdSeries(tasks, g.config.days ?? 30);
      return (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={28} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="created" name="Created" fill="#ef4444" radius={[3, 3, 0, 0]} />
            <Bar dataKey="done" name="Done" fill="#10b981" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      );
    }
  }
}

// ─── Configure (in place, inside the gadget frame) ───

const NONE = '__none__';

export function GadgetConfig({ gadget: g, filters, onSave, onCancel }: {
  gadget: Gadget;
  filters: SavedFilter[];
  onSave: (config: Gadget['config']) => void;
  onCancel: () => void;
}) {
  const [c, setC] = useState(g.config);
  const set = (patch: Partial<Gadget['config']>) => setC((prev) => ({ ...prev, ...patch }));
  const usesFilter = g.type !== 'assigned' && g.type !== 'activity';
  const usesStat = g.type === 'pie' || g.type === 'stats' || g.type === 'twoD';
  const usesLimit = ['assigned', 'filter', 'overdue', 'activity'].includes(g.type);

  const statSelect = (id: string, label: string, value: Statistic | undefined, onChange: (s: Statistic) => void) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={(v) => onChange(v as Statistic)}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent>
          {STATISTICS.map((s) => <SelectItem key={s} value={s}>{STATISTIC_LABELS[s]}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSave({ ...c, title: c.title?.trim() || undefined }); }}>
      <div className="space-y-1.5">
        <Label htmlFor={`${g.id}-title`}>Title</Label>
        <Input id={`${g.id}-title`} value={c.title ?? ''} placeholder={GADGET_CATALOG[g.type].name} maxLength={100} onChange={(e) => set({ title: e.target.value })} />
      </div>
      {usesFilter && (
        <div className="space-y-1.5">
          <Label htmlFor={`${g.id}-filter`}>Saved filter{g.type === 'filter' ? '' : ' (optional)'}</Label>
          {/* Filter Results has no "All" option: an unmatched value would render blank, so show the placeholder. */}
          <Select value={c.filterId ?? (g.type === 'filter' ? '' : NONE)} onValueChange={(v) => set({ filterId: v === NONE ? null : v })}>
            <SelectTrigger id={`${g.id}-filter`}><SelectValue placeholder="Choose a filter" /></SelectTrigger>
            <SelectContent>
              {g.type !== 'filter' && <SelectItem value={NONE}>All work items</SelectItem>}
              {filters.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {!filters.length && <p className="text-xs text-muted-foreground">No saved filters yet. Create one on the Saved Filters page.</p>}
        </div>
      )}
      {usesStat && statSelect(`${g.id}-stat`, g.type === 'twoD' ? 'Columns' : 'Statistic', c.statistic, (s) => set({ statistic: s }))}
      {g.type === 'twoD' && statSelect(`${g.id}-ystat`, 'Rows', c.yStatistic, (s) => set({ yStatistic: s }))}
      {usesLimit && (
        <div className="space-y-1.5">
          <Label htmlFor={`${g.id}-limit`}>Number of results</Label>
          <Input id={`${g.id}-limit`} type="number" min={1} max={50} value={c.limit ?? 10} onChange={(e) => set({ limit: Math.min(50, Math.max(1, Number(e.target.value) || 1)) })} />
        </div>
      )}
      {g.type === 'created' && (
        <div className="space-y-1.5">
          <Label htmlFor={`${g.id}-days`}>Period</Label>
          <Select value={String(c.days ?? 30)} onValueChange={(v) => set({ days: Number(v) })}>
            <SelectTrigger id={`${g.id}-days`}><SelectValue /></SelectTrigger>
            <SelectContent>
              {[7, 14, 30, 60, 90].map((d) => <SelectItem key={d} value={String(d)}>Last {d} days</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={g.type === 'filter' && !c.filterId}>Save</Button>
      </div>
    </form>
  );
}
