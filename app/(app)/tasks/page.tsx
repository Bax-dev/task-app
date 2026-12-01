'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import CreateTaskForm, { getTaskSpaceOptions } from '@/components/tasks/CreateTaskForm';
import { selectTaskPrefs, setTaskPrefs } from '@/store/slices/preferencesSlice';
import { isOverdue as isTaskOverdue } from '@/lib/dashboard-gadgets';
import { PRIORITY_BADGE, STATUS_DOT, STATUS_LABELS } from '@/lib/task-styles';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadMore } from '@/components/ui/load-more';
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle,
  Circle,
  Loader2,
  Plus,
  Search,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { ViewToggle } from '@/components/ui/view-toggle';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setView, selectView } from '@/store/slices/viewSlice';
import { selectDueSoonEnabled } from '@/store/slices/preferencesSlice';
import { toast } from 'sonner';
import {
  useCreateTaskMutation,
  useGetProjectsQuery,
  useGetUserTasksPageInfiniteQuery,
  useUpdateTaskMutation,
} from '@/store/api';

type SortMode = 'due-soon' | 'urgent-first' | 'recently-updated' | 'alphabetical';

export default function TasksPage() {
  const dispatch = useAppDispatch();
  const view = useAppSelector(selectView('tasks'));
  const dueSoonEnabled = useAppSelector(selectDueSoonEnabled);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>(
    dueSoonEnabled ? 'due-soon' : 'recently-updated'
  );
  const [open, setOpen] = useState(false);

  // The top bar's global "+ Create" lands here with ?create=1.
  const searchParams = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    if (searchParams.get('create') !== '1') return;
    setOpen(true);
    router.replace('/tasks', { scroll: false });
  }, [searchParams, router]);
  const [selectedAssignees, setSelectedAssignees] = useState<Set<string>>(new Set());
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());

  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Status, search and sort run server-side so they cover every task, not just loaded pages.
  const {
    data: taskPages,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useGetUserTasksPageInfiniteQuery({
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    q: debouncedSearch || undefined,
    sort: sortMode,
  });
  const tasks = useMemo(() => taskPages?.pages.flatMap((page) => page.items) ?? [], [taskPages]);
  const statusCounts = taskPages?.pages[0]?.statusCounts ?? {};
  const totalCount = Object.values(statusCounts).reduce((sum: number, n) => sum + (n ?? 0), 0);
  const { data: projects = [] } = useGetProjectsQuery();
  const [updateTask] = useUpdateTaskMutation();

  const allAssignees = useMemo(() => {
    const map = new Map<string, { id: string; name: string | null; email: string }>();
    tasks.forEach((task: any) => {
      task.assignments?.forEach((assignment: any) => {
        if (!map.has(assignment.user.id)) map.set(assignment.user.id, assignment.user);
      });
    });
    return Array.from(map.values()).sort((a, b) =>
      (a.name || a.email).localeCompare(b.name || b.email)
    );
  }, [tasks]);

  // The people filter applies to loaded tasks only (assignee options come from loaded tasks too).
  const filteredByAssignee = useMemo(() => {
    if (selectedAssignees.size === 0) return tasks;
    return tasks.filter((task: any) =>
      task.assignments?.some((assignment: any) => selectedAssignees.has(assignment.user.id))
    );
  }, [tasks, selectedAssignees]);

  const groupedTasks = useMemo(() => {
    const groups: Record<string, any[]> = { TODO: [], IN_PROGRESS: [], DONE: [], REJECTED: [], CANCELLED: [] };
    for (const task of filteredByAssignee as any[]) {
      const key = groups[task.status] ? task.status : 'TODO';
      groups[key].push(task);
    }
    return [
      { key: 'TODO', label: STATUS_LABELS.TODO, tasks: groups.TODO, dot: STATUS_DOT.TODO, icon: Circle },
      { key: 'IN_PROGRESS', label: STATUS_LABELS.IN_PROGRESS, tasks: groups.IN_PROGRESS, dot: STATUS_DOT.IN_PROGRESS, icon: AlertCircle },
      { key: 'DONE', label: STATUS_LABELS.DONE, tasks: groups.DONE, dot: STATUS_DOT.DONE, icon: CheckCircle },
      { key: 'REJECTED', label: STATUS_LABELS.REJECTED, tasks: groups.REJECTED, dot: STATUS_DOT.REJECTED, icon: XCircle },
      { key: 'CANCELLED', label: STATUS_LABELS.CANCELLED, tasks: groups.CANCELLED, dot: STATUS_DOT.CANCELLED, icon: XCircle },
    ];
  }, [filteredByAssignee]);

  const focusStats = useMemo(() => {
    let dueSoon = 0, urgent = 0;
    for (const task of filteredByAssignee as any[]) {
      if (task.status === 'DONE') continue;
      if (task.dueDate) dueSoon++;
      if (task.priority === 'URGENT') urgent++;
    }
    return { dueSoon, urgent };
  }, [filteredByAssignee]);

  const visibleSections = statusFilter === 'ALL'
    ? groupedTasks
    : groupedTasks.filter((section) => section.key === statusFilter);
  const populatedSections = visibleSections.filter((section) => section.tasks.length > 0);
  const visibleTaskIds = populatedSections.flatMap((section) => section.tasks.map((task: any) => task.id));
  const allVisibleSelected = visibleTaskIds.length > 0 && visibleTaskIds.every((taskId) => selectedTaskIds.has(taskId));

  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (selectedAssignees.size > 0 ? 1 : 0) +
    (search.trim() ? 1 : 0);

  useEffect(() => {
    if (!dueSoonEnabled && sortMode === 'due-soon') {
      setSortMode('recently-updated');
    }
    if (dueSoonEnabled && sortMode === 'recently-updated' && tasks.length === 0) {
      setSortMode('due-soon');
    }
  }, [dueSoonEnabled, sortMode, tasks.length]);

  async function updateTasksWithUndo(taskIds: string[], newStatus: string) {
    const snapshot = tasks
      .filter((task: any) => taskIds.includes(task.id))
      .map((task: any) => ({ id: task.id, status: task.status }));

    try {
      await Promise.all(
        taskIds.map((taskId) => updateTask({ id: taskId, status: newStatus }).unwrap())
      );

      if (taskIds.length === 1) {
        toast.success('Task updated', {
          action: snapshot[0]
            ? {
                label: 'Undo',
                onClick: async () => {
                  try {
                    await updateTask({ id: snapshot[0].id, status: snapshot[0].status }).unwrap();
                    toast.success('Change undone');
                  } catch (error: any) {
                    toast.error(error?.data?.message || error?.message || 'Failed to undo');
                  }
                },
              }
            : undefined,
        });
      } else {
        toast.success(`${taskIds.length} tasks updated`, {
          action: {
            label: 'Undo',
            onClick: async () => {
              try {
                await Promise.all(
                  snapshot.map((item) =>
                    updateTask({ id: item.id, status: item.status }).unwrap()
                  )
                );
                toast.success('Bulk change undone');
              } catch (error: any) {
                toast.error(error?.data?.message || error?.message || 'Failed to undo');
              }
            },
          },
        });
      }
    } catch (error: any) {
      toast.error(error?.data?.message || error?.message || 'Failed to update');
      throw error;
    }
  }

  async function handleStatusUpdate(taskId: string, newStatus: string) {
    try {
      await updateTasksWithUndo([taskId], newStatus);
    } catch {}
  }

  async function handleBulkStatusUpdate(newStatus: string) {
    if (selectedTaskIds.size === 0) return;
    try {
      await updateTasksWithUndo(Array.from(selectedTaskIds), newStatus);
      setSelectedTaskIds(new Set());
    } catch {}
  }

  function clearFilters() {
    setSearch('');
    setStatusFilter('ALL');
    setSelectedAssignees(new Set());
    setSortMode('due-soon');
  }

  function toggleTaskSelection(taskId: string) {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }

  if (isLoading) {
    return <TasksPageSkeleton />;
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="flex flex-col gap-4 mb-5">
        {/* Compact header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">My Tasks</h1>
            <span className="text-xs text-muted-foreground tabular-nums">
              {totalCount}{selectedTaskIds.size > 0 ? ` · ${selectedTaskIds.size} selected` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ViewToggle
              view={view}
              onViewChange={(mode) => dispatch(setView({ page: 'tasks', mode }))}
            />
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogContent
                className="max-w-xl max-h-[80vh] overflow-y-auto p-5"
                // Escape in an open picker (e.g. assignees) closes the picker, not the form with everything typed.
                onEscapeKeyDown={(e) => { if (document.activeElement?.getAttribute('aria-expanded') === 'true') e.preventDefault(); }}
              >
                <DialogHeader className="mb-1">
                  <DialogTitle className="text-base">Create a task</DialogTitle>
                </DialogHeader>
                <CreateTaskForm projects={projects} onCreated={() => setOpen(false)} onCancel={() => setOpen(false)} />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {projects.length > 0 && <QuickTaskAdd projects={projects} onOpenFullForm={() => setOpen(true)} />}

        {/* Filter bar with inline focus counts */}
        <div className="rounded-xl border border-border bg-card p-3 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search tasks, projects, issue types"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-8 h-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {focusStats.urgent > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-red-500/10 px-2 py-1 text-xs font-medium text-red-600">
                  <Zap className="h-3 w-3" />
                  {focusStats.urgent} urgent
                </span>
              )}
              {dueSoonEnabled && focusStats.dueSoon > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-600">
                  <CalendarClock className="h-3 w-3" />
                  {focusStats.dueSoon} dated
                </span>
              )}
              <Select value={sortMode} onValueChange={(value: SortMode) => setSortMode(value)}>
                <SelectTrigger className="w-[160px] h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {dueSoonEnabled && <SelectItem value="due-soon">Due Soon</SelectItem>}
                  <SelectItem value="urgent-first">Urgent First</SelectItem>
                  <SelectItem value="recently-updated">Recently Updated</SelectItem>
                  <SelectItem value="alphabetical">Alphabetical</SelectItem>
                </SelectContent>
              </Select>
              {activeFilterCount > 0 && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 gap-1">
                  <X className="h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'ALL', label: 'All' },
              { key: 'TODO', label: STATUS_LABELS.TODO, dot: STATUS_DOT.TODO },
              { key: 'IN_PROGRESS', label: STATUS_LABELS.IN_PROGRESS, dot: STATUS_DOT.IN_PROGRESS },
              { key: 'DONE', label: STATUS_LABELS.DONE, dot: STATUS_DOT.DONE },
              { key: 'REJECTED', label: STATUS_LABELS.REJECTED, dot: STATUS_DOT.REJECTED },
              { key: 'CANCELLED', label: STATUS_LABELS.CANCELLED, dot: STATUS_DOT.CANCELLED },
            ].map((filter) => (
              <button
                key={filter.key}
                onClick={() => setStatusFilter(filter.key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  statusFilter === filter.key
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                {filter.dot && <span className={`h-1.5 w-1.5 rounded-full ${filter.dot}`} />}
                {filter.label}
                <span className="tabular-nums opacity-70">
                  {/* Server counts cover all tasks; with a people filter, count the loaded matches instead. */}
                  {selectedAssignees.size === 0
                    ? filter.key === 'ALL' ? totalCount : statusCounts[filter.key] ?? 0
                    : filter.key === 'ALL'
                      ? filteredByAssignee.length
                      : groupedTasks.find((section) => section.key === filter.key)?.tasks.length ?? 0}
                </span>
              </button>
            ))}
          </div>

          {allAssignees.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border">
              <span className="text-xs text-muted-foreground pr-1">People</span>
              {allAssignees.map((user) => {
                const isSelected = selectedAssignees.has(user.id);
                return (
                  <button
                    key={user.id}
                    onClick={() =>
                      setSelectedAssignees((prev) => {
                        const next = new Set(prev);
                        if (next.has(user.id)) next.delete(user.id);
                        else next.add(user.id);
                        return next;
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs transition-colors ${
                      isSelected
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                    title={user.name || user.email}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-semibold ${
                        isSelected ? 'bg-primary text-primary-foreground' : 'bg-primary/15 text-primary'
                      }`}
                    >
                      {(user.name?.[0] || user.email[0]).toUpperCase()}
                    </span>
                    <span className="max-w-[90px] truncate">
                      {user.name || user.email.split('@')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {visibleTaskIds.length > 0 && selectedTaskIds.size > 0 && (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-card px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 rounded border-border"
                  checked={allVisibleSelected}
                  onChange={() =>
                    setSelectedTaskIds((prev) => {
                      const next = new Set(prev);
                      if (allVisibleSelected) {
                        visibleTaskIds.forEach((taskId) => next.delete(taskId));
                      } else {
                        visibleTaskIds.forEach((taskId) => next.add(taskId));
                      }
                      return next;
                    })
                  }
                />
                {selectedTaskIds.size} selected
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleBulkStatusUpdate('TODO')}>To Do</Button>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleBulkStatusUpdate('IN_PROGRESS')}>Start</Button>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleBulkStatusUpdate('DONE')}>Done</Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSelectedTaskIds(new Set())}>Clear</Button>
            </div>
          </div>
        )}
      </div>

      {tasks.length === 0 && statusFilter === 'ALL' && !debouncedSearch ? (
        <TasksEmptyState onCreate={() => setOpen(true)} />
      ) : filteredByAssignee.length === 0 ? (
        <FilteredEmptyState onClear={clearFilters} onCreate={() => setOpen(true)} />
      ) : populatedSections.length === 0 ? (
        <FilteredEmptyState onClear={clearFilters} onCreate={() => setOpen(true)} />
      ) : view === 'grid' ? (
        <div className="space-y-8">
          {populatedSections.map((section) => (
            <TaskSection
              key={section.key}
              section={section}
              view="grid"
              priorityColors={PRIORITY_BADGE}
              onStatusUpdate={handleStatusUpdate}
              selectedTaskIds={selectedTaskIds}
              onToggleTaskSelection={toggleTaskSelection}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {populatedSections.map((section) => (
            <TaskSection
              key={section.key}
              section={section}
              view="list"
              priorityColors={PRIORITY_BADGE}
              onStatusUpdate={handleStatusUpdate}
              selectedTaskIds={selectedTaskIds}
              onToggleTaskSelection={toggleTaskSelection}
            />
          ))}
        </div>
      )}
      {selectedAssignees.size > 0 && hasNextPage && (
        <p className="pt-4 text-center text-xs text-muted-foreground">People filter applies to loaded tasks. Load more to include older ones.</p>
      )}
      <LoadMore hasMore={hasNextPage} loading={isFetchingNextPage} onLoadMore={() => fetchNextPage()} />
    </div>
  );
}

function TasksPageSkeleton() {
  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-5 w-80 max-w-full" />
      </div>
      <Skeleton className="h-20 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-40 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function TasksEmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <Empty className="border border-border bg-card rounded-xl">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CheckCircle className="h-5 w-5" />
        </EmptyMedia>
        <EmptyTitle>No tasks yet</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button size="sm" onClick={onCreate} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" />
          Create task
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function FilteredEmptyState({
  onClear,
  onCreate,
}: {
  onClear: () => void;
  onCreate: () => void;
}) {
  return (
    <Empty className="border border-border bg-card rounded-xl">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Search className="h-5 w-5" />
        </EmptyMedia>
        <EmptyTitle>No matches</EmptyTitle>
      </EmptyHeader>
      <EmptyContent className="sm:flex-row sm:justify-center">
        <Button size="sm" variant="outline" onClick={onClear}>Clear filters</Button>
        <Button size="sm" onClick={onCreate} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" />
          New task
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function TaskSection({
  section,
  view,
  priorityColors,
  onStatusUpdate,
  selectedTaskIds,
  onToggleTaskSelection,
}: {
  section: any;
  view: 'grid' | 'list';
  priorityColors: Record<string, string>;
  onStatusUpdate: (taskId: string, newStatus: string) => void;
  selectedTaskIds: Set<string>;
  onToggleTaskSelection: (taskId: string) => void;
}) {
  const Icon = section.icon;

  return (
    <section>
      <div className="flex items-center gap-2 mb-3">
        <div className={`h-2 w-2 rounded-full ${section.dot}`} />
        <h2 className="text-sm font-semibold text-foreground">{section.label}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{section.tasks.length}</span>
      </div>

      {section.tasks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-3 py-4 text-xs text-muted-foreground flex items-center gap-2">
          <Icon className="h-3.5 w-3.5" />
          Empty
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {section.tasks.map((task: any) => (
            <TaskGridCard
              key={task.id}
              task={task}
              priorityColors={priorityColors}
              onStatusUpdate={onStatusUpdate}
              selected={selectedTaskIds.has(task.id)}
              onToggleTaskSelection={onToggleTaskSelection}
            />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[760px]">
            <thead className="bg-secondary/30 border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Task</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Project</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Priority</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Due</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Assignees</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">Next step</th>
              </tr>
            </thead>
            <tbody>
              {section.tasks.map((task: any) => (
                <TaskListRow
                  key={task.id}
                  task={task}
                  priorityColors={priorityColors}
                  onStatusUpdate={onStatusUpdate}
                  selected={selectedTaskIds.has(task.id)}
                  onToggleTaskSelection={onToggleTaskSelection}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TaskGridCard({
  task,
  priorityColors,
  onStatusUpdate,
  selected,
  onToggleTaskSelection,
}: {
  task: any;
  priorityColors: Record<string, string>;
  onStatusUpdate: (taskId: string, newStatus: string) => void;
  selected: boolean;
  onToggleTaskSelection: (taskId: string) => void;
}) {
  const isOverdue = isTaskOverdue(task);

  return (
    <div
      className={`rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 ${
        selected
          ? 'border-primary ring-2 ring-primary/15'
          : isOverdue
            ? 'border-red-300 dark:border-red-900'
            : 'border-border'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-border"
            checked={selected}
            onChange={() => onToggleTaskSelection(task.id)}
          />
          <div className="min-w-0">
          <Link
            href={`/projects/${task.projectId}/tasks/${task.id}`}
            className="text-sm font-semibold text-foreground hover:text-primary line-clamp-2"
          >
            {task.title}
          </Link>
          <p className="mt-1 text-xs text-muted-foreground truncate">
            {task.project?.name || 'No project'}
          </p>
          </div>
        </div>
        <Badge className={priorityColors[task.priority] || priorityColors.MEDIUM}>
          {task.priority || 'MEDIUM'}
        </Badge>
      </div>

      {task.description && (
        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{task.description}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {task.issueType?.name && <Badge variant="outline">{task.issueType.name}</Badge>}
        {task.dueDate && (
          <Badge
            variant="outline"
            className={isOverdue ? 'border-red-300 text-red-700 dark:text-red-300' : ''}
          >
            {isOverdue ? 'Overdue' : 'Due'} {new Date(task.dueDate).toLocaleDateString()}
          </Badge>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <TaskAssignees task={task} />
        <TaskActions task={task} onStatusUpdate={onStatusUpdate} />
      </div>
    </div>
  );
}

function TaskListRow({
  task,
  priorityColors,
  onStatusUpdate,
  selected,
  onToggleTaskSelection,
}: {
  task: any;
  priorityColors: Record<string, string>;
  onStatusUpdate: (taskId: string, newStatus: string) => void;
  selected: boolean;
  onToggleTaskSelection: (taskId: string) => void;
}) {
  const isOverdue = isTaskOverdue(task);

  return (
    <tr className={`border-b border-border last:border-b-0 hover:bg-secondary/20 ${selected ? 'bg-primary/5' : ''}`}>
      <td className="px-4 py-3">
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-border"
            checked={selected}
            onChange={() => onToggleTaskSelection(task.id)}
          />
          <div>
            <Link
              href={`/projects/${task.projectId}/tasks/${task.id}`}
              className="text-sm font-medium text-foreground hover:text-primary"
            >
              {task.title}
            </Link>
            {task.description && (
              <p className="mt-1 max-w-md truncate text-xs text-muted-foreground">{task.description}</p>
            )}
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-muted-foreground">{task.project?.name || '-'}</td>
      <td className="px-4 py-3">
        <Badge className={priorityColors[task.priority] || priorityColors.MEDIUM}>
          {task.priority || 'MEDIUM'}
        </Badge>
      </td>
      <td className="px-4 py-3 text-sm">
        {task.dueDate ? (
          <span className={isOverdue ? 'font-medium text-red-700 dark:text-red-300' : 'text-muted-foreground'}>
            {new Date(task.dueDate).toLocaleDateString()}
          </span>
        ) : (
          <span className="text-muted-foreground">No date</span>
        )}
      </td>
      <td className="px-4 py-3">
        <TaskAssignees task={task} />
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end">
          <TaskActions task={task} onStatusUpdate={onStatusUpdate} />
        </div>
      </td>
    </tr>
  );
}

function TaskAssignees({ task }: { task: any }) {
  if (!task.assignments || task.assignments.length === 0) {
    return <span className="text-xs text-muted-foreground">Unassigned</span>;
  }

  return (
    <div className="flex -space-x-2">
      {task.assignments.slice(0, 4).map((assignment: any) => (
        <div
          key={assignment.user.id}
          title={assignment.user.name || assignment.user.email}
          className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-primary/15 text-[10px] font-semibold text-primary"
        >
          {(assignment.user.name?.[0] || assignment.user.email[0]).toUpperCase()}
        </div>
      ))}
      {task.assignments.length > 4 && (
        <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-muted-foreground">
          +{task.assignments.length - 4}
        </div>
      )}
    </div>
  );
}

function TaskActions({
  task,
  onStatusUpdate,
}: {
  task: any;
  onStatusUpdate: (taskId: string, newStatus: string) => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {task.status !== 'TODO' && (
        <button
          onClick={() => onStatusUpdate(task.id, 'TODO')}
          className="rounded-md bg-blue-500/10 px-2 py-1 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-500/20 dark:text-blue-300"
        >
          To Do
        </button>
      )}
      {task.status !== 'IN_PROGRESS' && task.status !== 'DONE' && (
        <button
          onClick={() => onStatusUpdate(task.id, 'IN_PROGRESS')}
          className="rounded-md bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
        >
          Start
        </button>
      )}
      {task.status !== 'DONE' && (
        <button
          onClick={() => onStatusUpdate(task.id, 'DONE')}
          className="rounded-md bg-green-500/10 px-2 py-1 text-xs font-medium text-green-700 transition-colors hover:bg-green-500/20 dark:text-green-300"
        >
          Done
        </button>
      )}
    </div>
  );
}

function QuickTaskAdd({
  projects,
  onOpenFullForm,
}: {
  projects: any[];
  onOpenFullForm: () => void;
}) {
  const spaceOptions = useMemo(() => getTaskSpaceOptions(projects), [projects]);
  const dispatch = useAppDispatch();
  const prefs = useAppSelector(selectTaskPrefs);
  const [quickSpaceId, setQuickSpaceId] = useState(prefs.quickSpaceId || '');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickProjectId, setQuickProjectId] = useState(prefs.quickProjectId || '');
  const [quickPriority, setQuickPriority] = useState('MEDIUM');
  const [isExpanded, setIsExpanded] = useState(false);
  const [createTask, { isLoading: isQuickCreating }] = useCreateTaskMutation();
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredProjects = useMemo(
    () => projects.filter((project: any) => !quickSpaceId || project.spaceId === quickSpaceId),
    [projects, quickSpaceId]
  );

  // A remembered space can disappear: clear it so quick add falls back to all projects.
  useEffect(() => {
    if (quickSpaceId && projects.length && !projects.some((project: any) => project.spaceId === quickSpaceId)) setQuickSpaceId('');
  }, [projects, quickSpaceId]);

  useEffect(() => {
    if (!filteredProjects.some((project: any) => project.id === quickProjectId)) {
      setQuickProjectId(filteredProjects[0]?.id || '');
    }
  }, [filteredProjects, quickProjectId]);

  useEffect(() => {
    dispatch(setTaskPrefs({ quickSpaceId, quickProjectId }));
  }, [quickProjectId, quickSpaceId, dispatch]);

  async function handleQuickCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!quickTitle.trim() || !quickProjectId) return;

    try {
      await createTask({
        title: quickTitle.trim(),
        projectId: quickProjectId,
        priority: quickPriority,
        status: 'TODO',
      }).unwrap();
      toast.success('Task created');
      setQuickTitle('');
      inputRef.current?.focus();
    } catch (error: any) {
      toast.error(error?.data?.message || error?.message || 'Failed to create task');
    }
  }

  return (
    <form onSubmit={handleQuickCreate} className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2">
        <Plus className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        <Input
          ref={inputRef}
          value={quickTitle}
          onChange={(event) => {
            setQuickTitle(event.target.value);
            if (!isExpanded && event.target.value) setIsExpanded(true);
          }}
          onFocus={() => setIsExpanded(true)}
          placeholder="Add a task"
          disabled={isQuickCreating}
          className="h-8 border-0 shadow-none focus-visible:ring-0 px-0 text-sm"
        />
        <div className="flex items-center gap-1 flex-shrink-0">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setIsExpanded((value) => !value)}
            className="hidden sm:inline-flex h-7 text-xs"
          >
            {isExpanded ? 'Hide' : 'Options'}
          </Button>
          <Button type="submit" size="sm" className="h-7 text-xs" disabled={isQuickCreating || !quickTitle.trim() || !quickProjectId}>
            {isQuickCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Add'}
          </Button>
        </div>
      </div>

      {isExpanded && (
        <div className="grid grid-cols-1 gap-2 border-t border-border bg-secondary/20 px-3 py-2.5 md:grid-cols-[1fr_1fr_140px_auto]">
          <Select
            value={quickSpaceId || '__all__'}
            onValueChange={(value) => setQuickSpaceId(value === '__all__' ? '' : value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="All spaces" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All spaces</SelectItem>
              {spaceOptions.map((space) => (
                <SelectItem key={space.id} value={space.id}>
                  {space.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={quickProjectId} onValueChange={setQuickProjectId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a project" />
            </SelectTrigger>
            <SelectContent>
              {filteredProjects.map((project: any) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={quickPriority} onValueChange={setQuickPriority}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="LOW">Low</SelectItem>
              <SelectItem value="MEDIUM">Medium</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
            </SelectContent>
          </Select>

          <Button type="button" variant="outline" onClick={onOpenFullForm}>
            Full form
          </Button>
        </div>
      )}
    </form>
  );
}

