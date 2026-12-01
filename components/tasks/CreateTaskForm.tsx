'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Users, X, Loader2, Paperclip, Upload, FileText, Image as ImageIcon, AtSign,
  Circle, Square, Triangle, Star, Zap, Bug, Bookmark, Flag, Target, Layers,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useCreateTaskMutation, useGetProjectQuery, useGetOrgMembersQuery, useGetOrgIssueTypesQuery } from '@/store/api';
import { api } from '@/lib/api-client';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectTaskPrefs, setTaskPrefs } from '@/store/slices/preferencesSlice';
import AiTaskSuggestion from '@/components/ai/AiTaskSuggestion';
import type { Member } from '@/types/organization';
import type { Task } from '@/types/task';
import { PRIORITY_DOT, PRIORITY_LABELS } from '@/lib/task-styles';

const ICON_MAP: Record<string, LucideIcon> = {
  circle: Circle, square: Square, triangle: Triangle, star: Star,
  zap: Zap, bug: Bug, bookmark: Bookmark, flag: Flag, target: Target, layers: Layers,
};

// ─── Space options for the picker (also used by My Tasks' quick add) ───

export function getTaskSpaceOptions(projects: any[]) {
  const spaces = new Map<string, { id: string; name: string; organizationId: string; organizationName?: string }>();
  projects.forEach((project: any) => {
    if (!project.space?.id || spaces.has(project.space.id)) return;
    spaces.set(project.space.id, {
      id: project.space.id,
      name: project.space.name,
      organizationId: project.space.organizationId,
      organizationName: project.space.organization?.name,
    });
  });
  return Array.from(spaces.values()).sort((a, b) => a.name.localeCompare(b.name));
}

interface UploadedFile { id: string; fileName: string; fileSize: number; mimeType: string }

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * The one create-task form. Pass `projectId` to create inside a fixed project,
 * or `projects` to let the user pick a space and project (remembered between visits).
 */
export default function CreateTaskForm({ projectId: fixedProjectId, projects = [], onCreated, onCancel }: {
  projectId?: string;
  projects?: any[];
  onCreated: (task: Task) => void;
  onCancel: () => void;
}) {
  const spaceOptions = useMemo(() => getTaskSpaceOptions(projects), [projects]);
  // Last pick is remembered in the user's account preferences.
  const dispatch = useAppDispatch();
  const prefs = useAppSelector(selectTaskPrefs);
  const [spaceId, setSpaceId] = useState(prefs.createSpaceId || spaceOptions[0]?.id || '');
  const [pickedProjectId, setPickedProjectId] = useState(prefs.createProjectId || '');
  const projectId = fixedProjectId ?? pickedProjectId;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [status, setStatus] = useState('TODO');
  const [dueDate, setDueDate] = useState('');
  const [issueTypeId, setIssueTypeId] = useState('');
  const [assignToSpace, setAssignToSpace] = useState(false);
  const [assignedUsers, setAssignedUsers] = useState<Member[]>([]);
  const [assignSearch, setAssignSearch] = useState('');
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const assignInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const spaceProjects = useMemo(() => projects.filter((p: any) => p.spaceId === spaceId), [projects, spaceId]);
  const { data: fixedProject } = useGetProjectQuery(fixedProjectId!, { skip: !fixedProjectId });
  const pickedProject = projects.find((p: any) => p.id === projectId);
  const orgId =
    fixedProject?.space?.organizationId ||
    pickedProject?.space?.organizationId ||
    spaceOptions.find((s) => s.id === spaceId)?.organizationId ||
    '';
  const { data: members = [] } = useGetOrgMembersQuery(orgId, { skip: !orgId });
  const { data: issueTypes = [] } = useGetOrgIssueTypesQuery(orgId, { skip: !orgId });
  const [createTask, { isLoading: isCreating }] = useCreateTaskMutation();

  // Picker mode: keep the project inside the chosen space, and remember the choice.
  // A remembered space can disappear (deleted, or access removed): fall back to the first one available.
  useEffect(() => {
    if (fixedProjectId || !spaceOptions.length) return;
    if (!spaceOptions.some((s) => s.id === spaceId)) setSpaceId(spaceOptions[0].id);
  }, [fixedProjectId, spaceOptions, spaceId]);

  useEffect(() => {
    if (fixedProjectId) return;
    if (!spaceProjects.some((p: any) => p.id === pickedProjectId)) setPickedProjectId(spaceProjects[0]?.id || '');
  }, [fixedProjectId, spaceProjects, pickedProjectId]);
  useEffect(() => {
    if (!fixedProjectId) dispatch(setTaskPrefs({ createSpaceId: spaceId, createProjectId: pickedProjectId }));
  }, [fixedProjectId, spaceId, pickedProjectId, dispatch]);

  // Members and work types belong to the project's org: reset them when the project changes.
  useEffect(() => {
    setAssignedUsers([]);
    setAssignSearch('');
    setIssueTypeId('');
  }, [projectId]);

  // Whole-space assignment replaces individual assignees.
  useEffect(() => {
    if (!assignToSpace) return;
    setAssignedUsers([]);
    setAssignSearch('');
    setShowAssignDropdown(false);
  }, [assignToSpace]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowAssignDropdown(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const filteredMembers = useMemo(() => {
    const assignedIds = new Set(assignedUsers.map((u) => u.id));
    const search = assignSearch.replace(/^@/, '').toLowerCase();
    return members.filter(
      (m: Member) => !assignedIds.has(m.id) && (m.name?.toLowerCase().includes(search) || m.email.toLowerCase().includes(search)),
    );
  }, [members, assignedUsers, assignSearch]);

  const handleAssignInput = (value: string) => {
    setAssignSearch(value);
    if (value.toLowerCase() === '@all') {
      const assignedIds = new Set(assignedUsers.map((u) => u.id));
      const newMembers = members.filter((m: Member) => !assignedIds.has(m.id));
      setAssignedUsers([...assignedUsers, ...newMembers]);
      setAssignSearch('');
      setShowAssignDropdown(false);
      toast.success(`Assigned all ${newMembers.length} member${newMembers.length !== 1 ? 's' : ''}`);
      return;
    }
    setShowAssignDropdown(value.length > 0);
  };

  const addAssignee = (member: Member) => {
    setAssignedUsers((prev) => [...prev, member]);
    setAssignSearch('');
    setShowAssignDropdown(false);
    assignInputRef.current?.focus();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size exceeds 5MB limit');
      return;
    }
    setIsUploading(true);
    try {
      const res = await api.post<{ uploadUrl: string; attachment: UploadedFile }>('/api/upload', {
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      });
      await fetch(res.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      setUploadedFiles((prev) => [...prev, res.attachment]);
      toast.success('File uploaded');
    } catch (error: any) {
      toast.error(error.message || 'Upload failed');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreate = async () => {
    try {
      const task = await createTask({
        title,
        description: description || undefined,
        priority,
        status,
        assignToSpace,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        projectId,
        assigneeIds: !assignToSpace && assignedUsers.length > 0 ? assignedUsers.map((u) => u.id) : undefined,
        issueTypeId: issueTypeId || null,
      }).unwrap();

      // Uploads happen before the task exists; link them now.
      const failed = (
        await Promise.allSettled(uploadedFiles.map((f) => api.patch(`/api/upload/${f.id}`, { taskId: task.id })))
      ).filter((r) => r.status === 'rejected').length;
      if (failed) toast.error(`${failed} attachment${failed > 1 ? 's' : ''} could not be linked`);

      toast.success('Task created');
      onCreated(task);
    } catch (error: any) {
      toast.error(error?.data?.message || error?.message || 'Failed to create task');
    }
  };

  const initial = (m: Member) => (m.name?.[0] || m.email[0]).toUpperCase();

  return (
    <form onSubmit={(e) => { e.preventDefault(); handleCreate(); }} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="task-title">Title</Label>
        <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="What needs to be done?" className="text-base" autoFocus maxLength={500} />
      </div>

      {!fixedProjectId && (
        <div className="flex flex-wrap items-center gap-2 rounded border border-border bg-muted/30 px-3 py-2">
          <Label className="text-xs font-medium text-muted-foreground shrink-0">Space</Label>
          <Select value={spaceId} onValueChange={setSpaceId}>
            <SelectTrigger className="h-8 w-auto min-w-[160px] border-0 bg-transparent shadow-none focus:ring-0" aria-label="Space">
              <SelectValue placeholder="Pick a space" />
            </SelectTrigger>
            <SelectContent>
              {spaceOptions.map((space) => (
                <SelectItem key={space.id} value={space.id}>
                  {space.name}{space.organizationName ? ` · ${space.organizationName}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {spaceProjects.length > 1 && (
            <>
              <span className="text-xs text-muted-foreground">/</span>
              <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Project">
                {spaceProjects.map((project: any) => {
                  const active = project.id === projectId;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPickedProjectId(project.id)}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
                        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:bg-accent'
                      }`}
                    >
                      {project.name}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {spaceProjects.length === 1 && (
            <>
              <span className="text-xs text-muted-foreground">/</span>
              <span className="text-xs font-medium text-foreground">{spaceProjects[0].name}</span>
            </>
          )}
          {spaceId && spaceProjects.length === 0 && <span className="text-xs text-destructive">No projects in this space</span>}
        </div>
      )}

      {projectId && (
        <AiTaskSuggestion
          projectId={projectId}
          onApply={(suggestion) => {
            setTitle(suggestion.title);
            setDescription(suggestion.description);
            if (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(suggestion.priority)) setPriority(suggestion.priority);
          }}
        />
      )}

      <div className="space-y-2">
        <Label htmlFor="task-description">Description</Label>
        <Textarea id="task-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add more details..." rows={4} maxLength={5000} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Priority</Label>
          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger aria-label="Priority"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  <span className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${PRIORITY_DOT[v]}`} /> {l}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="TODO">To Do</SelectItem>
              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              <SelectItem value="DONE">Done</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-due">Due date</Label>
          <Input id="task-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
      </div>

      {issueTypes.length > 0 && (
        <div className="space-y-2">
          <Label>Work type</Label>
          <Select value={issueTypeId} onValueChange={setIssueTypeId}>
            <SelectTrigger aria-label="Work type"><SelectValue placeholder="Select type (optional)" /></SelectTrigger>
            <SelectContent>
              {issueTypes.map((it: any) => {
                const Icon = ICON_MAP[it.icon] || Circle;
                return (
                  <SelectItem key={it.id} value={it.id}>
                    <span className="flex items-center gap-2"><Icon className="w-3.5 h-3.5" style={{ color: it.color }} />{it.name}</span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between rounded border border-border px-3 py-2">
          <div>
            <Label htmlFor="task-assign-space" className="flex items-center gap-1.5"><Users className="w-4 h-4" />Assign to whole space</Label>
            <p className="text-xs text-muted-foreground mt-1">Everyone in this task&apos;s space will be notified.</p>
          </div>
          <Switch id="task-assign-space" checked={assignToSpace} onCheckedChange={setAssignToSpace} />
        </div>

        {!assignToSpace && projectId && (
          <>
            <p className="text-xs text-muted-foreground">
              Type <kbd className="px-1 py-0.5 rounded bg-muted text-[10px] font-mono">@name</kbd> to assign a member or{' '}
              <kbd className="px-1 py-0.5 rounded bg-muted text-[10px] font-mono">@all</kbd> to assign everyone
            </p>
            {assignedUsers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {assignedUsers.map((member) => (
                  <Badge key={member.id} variant="secondary" className="gap-1 pr-1 text-xs">
                    <span className="w-4 h-4 rounded-full bg-primary/20 flex items-center justify-center text-[8px] font-bold text-primary">{initial(member)}</span>
                    {member.name || member.email}
                    <button type="button" onClick={() => setAssignedUsers((prev) => prev.filter((u) => u.id !== member.id))} className="ml-0.5 p-0.5 rounded-full hover:bg-muted" aria-label={`Remove ${member.name || member.email}`}>
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <div className="relative" ref={dropdownRef}>
              <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                ref={assignInputRef}
                value={assignSearch}
                onChange={(e) => handleAssignInput(e.target.value)}
                onFocus={() => { if (assignSearch.length > 0) setShowAssignDropdown(true); }}
                onKeyDown={(e) => {
                  // Escape closes the member list only, not the whole create dialog (and its typed fields).
                  if (e.key === 'Escape' && showAssignDropdown) { e.stopPropagation(); e.preventDefault(); setShowAssignDropdown(false); }
                }}
                placeholder="Type @name or @all..."
                className="pl-9"
                aria-label="Assign members"
                aria-expanded={showAssignDropdown}
              />
              {showAssignDropdown && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded shadow-lg z-50 max-h-48 overflow-auto">
                  {assignSearch.toLowerCase().startsWith('@al') && assignSearch.toLowerCase() !== '@all' && (
                    <button type="button" onClick={() => handleAssignInput('@all')} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-secondary/50 text-left border-b border-border">
                      <Users className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium text-foreground">Assign everyone ({members.length})</span>
                    </button>
                  )}
                  {filteredMembers.length > 0 ? (
                    filteredMembers.map((member: Member) => (
                      <button key={member.id} type="button" onClick={() => addAssignee(member)} className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-secondary/50 text-left">
                        <span className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">{initial(member)}</span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-foreground truncate">{member.name || 'No name'}</span>
                          <span className="block text-xs text-muted-foreground truncate">{member.email}</span>
                        </span>
                        <span className="text-[10px] text-muted-foreground ml-auto shrink-0 capitalize">{member.role.toLowerCase()}</span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-3 text-sm text-muted-foreground text-center">No matching members</div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div className="space-y-2">
        <Label className="flex items-center gap-1.5"><Paperclip className="w-4 h-4" />Attachments</Label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          onChange={handleFileUpload}
          className="hidden"
        />
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="w-full border-2 border-dashed border-border rounded p-4 text-center hover:border-primary/50 transition-colors disabled:opacity-50">
          {isUploading ? (
            <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
          ) : (
            <>
              <Upload className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-sm text-muted-foreground">Click to upload (max 5MB)</p>
              <p className="text-xs text-muted-foreground">Images, PDF, Word, Text</p>
            </>
          )}
        </button>
        {uploadedFiles.length > 0 && (
          <div className="space-y-1.5">
            {uploadedFiles.map((file) => (
              <div key={file.id} className="flex items-center gap-2 px-3 py-2 rounded bg-secondary/50">
                {file.mimeType.startsWith('image/') ? <ImageIcon className="w-4 h-4 text-blue-500 shrink-0" /> : <FileText className="w-4 h-4 text-orange-500 shrink-0" />}
                <span className="text-sm text-foreground truncate flex-1">{file.fileName}</span>
                <span className="text-xs text-muted-foreground shrink-0">{formatSize(file.fileSize)}</span>
                <button type="button" onClick={() => setUploadedFiles((prev) => prev.filter((f) => f.id !== file.id))} className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground" aria-label={`Remove ${file.fileName}`}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        {assignedUsers.length > 0 && (
          <span className="text-xs text-muted-foreground mr-auto">{assignedUsers.length} assignee{assignedUsers.length !== 1 ? 's' : ''}</span>
        )}
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isCreating}>Cancel</Button>
        <Button type="submit" disabled={isCreating || isUploading || !title.trim() || !projectId} className="gap-1.5">
          {isCreating ? <><Loader2 className="w-4 h-4 animate-spin" />Creating...</> : 'Create task'}
        </Button>
      </div>
    </form>
  );
}
