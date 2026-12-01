'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGetOrgMembersQuery, useGetOrgLabelsQuery, useGetOrgSprintsQuery, useGetProjectsQuery } from '@/store/api';
import { STATUS_LABELS, PRIORITY_LABELS } from '@/lib/task-styles';

export type RuleConfig = Record<string, string | undefined>;

const ANY = '__any__';
const ASSIGNEES = '__assignees__';

/** Mirrors actionConfigSchemas on the server: which fields each action needs before it can be saved. */
export function isConfigComplete(action: string, c: RuleConfig): boolean {
  switch (action) {
    case 'ASSIGN_USER': return !!c.userId;
    case 'CHANGE_STATUS': return !!c.status;
    case 'ADD_LABEL': return !!c.labelId;
    case 'ADD_COMMENT': return !!c.content?.trim();
    case 'SEND_NOTIFICATION': return !!c.message?.trim();
    case 'MOVE_TO_SPRINT': return !!c.sprintId;
    default: return false;
  }
}

/** Drops empty values so the server sees only what was chosen. */
export const compact = (o: RuleConfig) => Object.fromEntries(Object.entries(o).filter(([, v]) => v)) as Record<string, string>;

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

/** The action's settings plus optional conditions, for both the create and edit dialogs. */
export default function RuleSettings({ orgId, action, config, onConfigChange, conditions, onConditionsChange }: {
  orgId: string;
  action: string;
  config: RuleConfig;
  onConfigChange: (c: RuleConfig) => void;
  conditions: RuleConfig;
  onConditionsChange: (c: RuleConfig) => void;
}) {
  const { data: members = [] } = useGetOrgMembersQuery(orgId, { skip: !orgId });
  const { data: labels = [] } = useGetOrgLabelsQuery(orgId, { skip: !orgId || action !== 'ADD_LABEL' });
  const { data: sprints = [] } = useGetOrgSprintsQuery(orgId, { skip: !orgId || action !== 'MOVE_TO_SPRINT' });
  const { data: allProjects = [] } = useGetProjectsQuery();
  const projects = allProjects.filter((p: any) => p.space?.organizationId === orgId);

  const set = (patch: RuleConfig) => onConfigChange({ ...config, ...patch });
  const setCond = (key: string, v: string) => onConditionsChange({ ...conditions, [key]: v === ANY ? undefined : v });

  const memberOptions = members.map((m: any) => <SelectItem key={m.id} value={m.id}>{m.name || m.email}</SelectItem>);

  return (
    <div className="space-y-3">
      {action === 'ASSIGN_USER' && (
        <Field id="rule-user" label="Assign to">
          <Select value={config.userId ?? ''} onValueChange={(v) => set({ userId: v })}>
            <SelectTrigger id="rule-user" className="h-8 text-xs"><SelectValue placeholder="Choose a member" /></SelectTrigger>
            <SelectContent>{memberOptions}</SelectContent>
          </Select>
        </Field>
      )}
      {action === 'CHANGE_STATUS' && (
        <Field id="rule-status" label="Set status to">
          <Select value={config.status ?? ''} onValueChange={(v) => set({ status: v })}>
            <SelectTrigger id="rule-status" className="h-8 text-xs"><SelectValue placeholder="Choose a status" /></SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      )}
      {action === 'ADD_LABEL' && (
        <Field id="rule-label" label="Add label">
          <Select value={config.labelId ?? ''} onValueChange={(v) => set({ labelId: v })}>
            <SelectTrigger id="rule-label" className="h-8 text-xs"><SelectValue placeholder={labels.length ? 'Choose a label' : 'No labels yet'} /></SelectTrigger>
            <SelectContent>{labels.map((l: any) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
      )}
      {action === 'ADD_COMMENT' && (
        <Field id="rule-comment" label="Comment">
          <Input id="rule-comment" className="h-8 text-xs" maxLength={2000} placeholder="e.g. Thanks, we're on it." value={config.content ?? ''} onChange={(e) => set({ content: e.target.value })} />
        </Field>
      )}
      {action === 'SEND_NOTIFICATION' && (
        <>
          <Field id="rule-message" label="Message">
            <Input id="rule-message" className="h-8 text-xs" maxLength={500} placeholder="e.g. needs review" value={config.message ?? ''} onChange={(e) => set({ message: e.target.value })} />
          </Field>
          <Field id="rule-recipient" label="Notify">
            <Select value={config.userId ?? ASSIGNEES} onValueChange={(v) => set({ userId: v === ASSIGNEES ? undefined : v })}>
              <SelectTrigger id="rule-recipient" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ASSIGNEES}>The task&apos;s assignees</SelectItem>
                {memberOptions}
              </SelectContent>
            </Select>
          </Field>
        </>
      )}
      {action === 'MOVE_TO_SPRINT' && (
        <Field id="rule-sprint" label="Move to sprint">
          <Select value={config.sprintId ?? ''} onValueChange={(v) => set({ sprintId: v })}>
            <SelectTrigger id="rule-sprint" className="h-8 text-xs"><SelectValue placeholder="Choose an open sprint" /></SelectTrigger>
            <SelectContent>
              {sprints.filter((s: any) => s.status !== 'COMPLETED').map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      )}

      <details className="group rounded border border-border px-3 py-2" open={Object.values(conditions).some(Boolean)}>
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Only if… (optional)</summary>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
          <Field id="rule-cond-project" label="Project">
            <Select value={conditions.projectId ?? ANY} onValueChange={(v) => setCond('projectId', v)}>
              <SelectTrigger id="rule-cond-project" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>Any project</SelectItem>
                {projects.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field id="rule-cond-status" label="Status is">
            <Select value={conditions.status ?? ANY} onValueChange={(v) => setCond('status', v)}>
              <SelectTrigger id="rule-cond-status" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>Any status</SelectItem>
                {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field id="rule-cond-priority" label="Priority is">
            <Select value={conditions.priority ?? ANY} onValueChange={(v) => setCond('priority', v)}>
              <SelectTrigger id="rule-cond-priority" className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>Any priority</SelectItem>
                {Object.entries(PRIORITY_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </details>
    </div>
  );
}
