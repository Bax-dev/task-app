import { describe, it, expect } from 'vitest';
import {
  normalizeLayout, moveGadget, addGadget, removeGadget, columnsOf, layoutSchema,
  matchesFilter, groupBy, crossTab, createdSeries, isOverdue, type DashboardLayout,
} from '@/lib/dashboard-gadgets';
import type { Task } from '@/types/task';

const task = (over: Partial<Task>): Task => ({
  id: Math.random().toString(36), title: 't', description: null, status: 'TODO', priority: 'MEDIUM',
  dueDate: null, projectId: 'p1', createdById: 'u1', createdAt: new Date().toISOString(), ...over,
});

const layout = (): DashboardLayout => ({
  columns: 2,
  gadgets: [
    { id: 'a', type: 'assigned', column: 0, config: {} },
    { id: 'b', type: 'pie', column: 0, config: {} },
    { id: 'c', type: 'activity', column: 1, config: {} },
  ],
});

describe('dashboard layout', () => {
  it('falls back to the default layout for legacy null / bad data', () => {
    expect(normalizeLayout(null).gadgets.length).toBeGreaterThan(0);
    expect(normalizeLayout({ columns: 9, gadgets: 'x' }).columns).toBe(2);
  });

  it('shows everything in one column when narrowed, but keeps saved columns for switching back', () => {
    const narrowed = normalizeLayout({ ...layout(), columns: 1 });
    expect(columnsOf(narrowed)[0].map((g) => g.id)).toEqual(['a', 'b', 'c']);
    expect(columnsOf(normalizeLayout({ ...narrowed, columns: 2 }))[1].map((g) => g.id)).toEqual(['c']);
  });

  it('moves gadgets within and across columns, ignoring out-of-range moves', () => {
    expect(columnsOf(moveGadget(layout(), 'b', 'up'))[0].map((g) => g.id)).toEqual(['b', 'a']);
    expect(columnsOf(moveGadget(layout(), 'a', 'right'))[1].map((g) => g.id)).toEqual(['a', 'c']);
    expect(moveGadget(layout(), 'a', 'left')).toEqual(layout());
    expect(moveGadget(layout(), 'c', 'down')).toEqual(layout());
  });

  it('adds to the top of column one and removes by id', () => {
    const l = addGadget(layout(), 'overdue');
    expect(l.gadgets[0].type).toBe('overdue');
    expect(l.gadgets[0].column).toBe(0);
    expect(removeGadget(l, 'a').gadgets.some((g) => g.id === 'a')).toBe(false);
  });

  it('rejects unknown gadget types at the API boundary', () => {
    expect(layoutSchema.safeParse({ columns: 2, gadgets: [{ id: 'x', type: 'script', column: 0, config: {} }] }).success).toBe(false);
    expect(layoutSchema.safeParse(layout()).success).toBe(true);
  });
});

describe('gadget data', () => {
  const now = new Date('2026-06-10T12:00:00');

  it('applies saved-filter queries', () => {
    expect(matchesFilter(task({ status: 'DONE' }), { status: ['TODO'] })).toBe(false);
    expect(matchesFilter(task({ dueDate: '2026-06-01T00:00:00Z' }), { dueDate: 'overdue' }, now)).toBe(true);
    expect(matchesFilter(task({ dueDate: null }), { dueDate: 'no_date' }, now)).toBe(true);
    expect(matchesFilter(task({}), null)).toBe(true);
  });

  it('overdue: open work whose due day is before today, the same rule the reminder job uses', () => {
    expect(isOverdue(task({ dueDate: '2026-06-01T00:00:00Z' }), now)).toBe(true);
    for (const status of ['DONE', 'CANCELLED', 'REJECTED']) {
      expect(isOverdue(task({ dueDate: '2026-06-01T00:00:00Z', status }), now)).toBe(false);
    }
    // Due today is not overdue yet, even late in the day.
    expect(isOverdue(task({ dueDate: '2026-06-10T00:00:00Z' }), new Date('2026-06-10T23:00:00'))).toBe(false);
    expect(isOverdue(task({ dueDate: null }), now)).toBe(false);
  });

  it('the saved "overdue" filter uses the same rule', () => {
    expect(matchesFilter(task({ dueDate: '2026-06-01T00:00:00Z', status: 'DONE' }), { dueDate: 'overdue' }, now)).toBe(false);
  });

  it('groups by assignee, counting unassigned and multi-assignee work', () => {
    const u = (id: string) => ({ user: { id, name: id, email: `${id}@x` } });
    const rows = groupBy([task({ assignments: [u('ann'), u('bo')] }), task({ assignments: [u('ann')] }), task({})], 'assignee');
    expect(rows).toEqual([
      { key: 'ann', label: 'ann', count: 2 },
      { key: 'bo', label: 'bo', count: 1 },
      { key: '-', label: 'Unassigned', count: 1 },
    ]);
  });

  it('cross-tabs two fields', () => {
    const { cells } = crossTab([task({ status: 'DONE', priority: 'HIGH' }), task({ status: 'DONE', priority: 'HIGH' })], 'status', 'priority');
    expect(cells.HIGH.DONE).toBe(2);
  });

  it('buckets created tasks by local day and ignores older ones', () => {
    const s = createdSeries([
      task({ createdAt: '2026-06-10T09:00:00', status: 'DONE' }),
      task({ createdAt: '2026-06-09T23:30:00' }),
      task({ createdAt: '2026-01-01T00:00:00' }),
    ], 7, now);
    expect(s).toHaveLength(7);
    expect(s[6]).toMatchObject({ created: 1, done: 1 });
    expect(s[5]).toMatchObject({ created: 1, done: 0 });
    expect(s.reduce((n, p) => n + p.created, 0)).toBe(2);
  });
});
