'use client';

import { useState } from 'react';
import { taskKey } from '@/lib/task-key';
import Link from 'next/link';
import { X, Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateTaskMutation, useGetProjectTasksQuery, useUpdateTaskMutation } from '@/store/api';
import type { Task } from '@/types/task';
import { STATUS_DOT, STATUS_LABELS } from '@/lib/task-styles';

const NONE = '__none__';
const slugOf = (t: Task) => t.project?.space?.organization?.slug;
const fail = (e: any, msg: string) => toast.error(e?.data?.message || e?.message || msg);

/** Tasks that may sit under a parent: no parent of their own and no children. */
const canBeChild = (t: Task) => !t.parentId && !t._count?.children;

export function ParentField({ task, readOnly }: { task: Task; readOnly?: boolean }) {
  const { data: projectTasks = [] } = useGetProjectTasksQuery(task.projectId, { skip: readOnly });
  const [updateTask, { isLoading }] = useUpdateTaskMutation();
  const hasChildren = (task._count?.children ?? task.children?.length ?? 0) > 0;
  const options = projectTasks.filter((t) => t.id !== task.id && !t.parentId);

  const link = task.parent ? (
    <Link href={`/projects/${task.parent.projectId}/tasks/${task.parent.id}`} className="text-sm text-primary hover:underline truncate block">
      {taskKey(task.parent, slugOf(task))} {task.parent.title}
    </Link>
  ) : <span className="text-sm text-muted-foreground">None</span>;

  if (readOnly) return link;
  if (hasChildren) return <span className="text-xs text-muted-foreground">Has child items, so it can&apos;t have a parent.</span>;

  return (
    <div className="space-y-1">
      <Select
        value={task.parentId ?? NONE}
        disabled={isLoading}
        onValueChange={async (v) => {
          try {
            await updateTask({ id: task.id, parentId: v === NONE ? null : v }).unwrap();
            toast.success(v === NONE ? 'Parent removed' : 'Parent set');
          } catch (e) { fail(e, 'Failed to set parent'); }
        }}
      >
        <SelectTrigger className="h-8 border-0 shadow-none bg-transparent hover:bg-secondary/50 px-2" aria-label="Parent">
          <SelectValue placeholder="None">
            {task.parent ? `${taskKey(task.parent, slugOf(task))} ${task.parent.title}` : undefined}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>None</SelectItem>
          {/* Keep the current parent selectable even if it lives in another project. */}
          {task.parent && !options.some((o) => o.id === task.parent!.id) && (
            <SelectItem value={task.parent.id}>{taskKey(task.parent, slugOf(task))} {task.parent.title}</SelectItem>
          )}
          {options.map((t) => <SelectItem key={t.id} value={t.id}>{taskKey(t)} {t.title}</SelectItem>)}
        </SelectContent>
      </Select>
      {task.parent && <div className="px-2">{link}</div>}
    </div>
  );
}

export function ChildItems({ task, readOnly }: { task: Task; readOnly?: boolean }) {
  const children = task.children ?? [];
  const { data: projectTasks = [] } = useGetProjectTasksQuery(task.projectId, { skip: readOnly || !!task.parentId });
  const [updateTask] = useUpdateTaskMutation();
  const [createTask, { isLoading: creating }] = useCreateTaskMutation();
  const [title, setTitle] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const done = children.filter((c) => c.status === 'DONE').length;
  const pct = children.length ? Math.round((done / children.length) * 100) : 0;
  const candidates = projectTasks.filter((t) => t.id !== task.id && canBeChild(t));

  const setParent = async (childId: string, parentId: string | null) => {
    setBusyId(childId);
    try { await updateTask({ id: childId, parentId }).unwrap(); }
    catch (e) { fail(e, parentId ? 'Failed to add child' : 'Failed to remove child'); }
    finally { setBusyId(null); }
  };

  if (task.parentId) {
    return <p className="text-sm text-muted-foreground">This item is a child of another item, so it can&apos;t have children of its own.</p>;
  }

  return (
    <div className="space-y-3">
      {children.length > 0 && (
        <div>
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>{done} of {children.length} done</span><span>{pct}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Child items done">
            <div className="h-full bg-green-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {children.length === 0 ? (
        <p className="text-sm text-muted-foreground">No child items yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {children.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-1.5 text-sm">
              <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[c.status] ?? 'bg-gray-400'}`} title={c.status} />
              <span className="text-xs text-muted-foreground shrink-0">{taskKey(c, slugOf(task))}</span>
              <Link href={`/projects/${c.projectId}/tasks/${c.id}`} className="flex-1 min-w-0 truncate hover:underline">{c.title}</Link>
              <span className="text-xs text-muted-foreground shrink-0 hidden sm:inline">{STATUS_LABELS[c.status] ?? c.status}</span>
              {!readOnly && (
                <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" aria-label={`Remove ${c.title} from this item`} disabled={busyId === c.id} onClick={() => setParent(c.id, null)}>
                  {busyId === c.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <div className="flex flex-col sm:flex-row gap-2">
          <form
            className="flex gap-2 flex-1"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!title.trim()) return;
              try {
                await createTask({ title: title.trim(), projectId: task.projectId, parentId: task.id }).unwrap();
                setTitle('');
              } catch (err) { fail(err, 'Failed to create child'); }
            }}
          >
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New child item title" maxLength={500} className="h-8" aria-label="New child item title" />
            <Button type="submit" size="sm" className="h-8 gap-1 shrink-0" disabled={creating || !title.trim()}>
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Create
            </Button>
          </form>
          {candidates.length > 0 && (
            <Select value="" onValueChange={(v) => setParent(v, task.id)}>
              <SelectTrigger className="h-8 sm:w-56" aria-label="Add an existing item as a child"><SelectValue placeholder="Add existing…" /></SelectTrigger>
              <SelectContent>
                {candidates.map((t) => <SelectItem key={t.id} value={t.id}>{taskKey(t)} {t.title}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
      )}
    </div>
  );
}
