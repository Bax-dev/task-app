'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Star, Pencil, Trash2, Copy, MoreHorizontal, Plus, Check, Columns2, Columns3, Square,
  ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Settings2, Minimize2, Maximize2, X, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  useGetUserTasksQuery, useGetOrgSavedFiltersQuery, useUpdateDashboardMutation, useCreateDashboardMutation,
} from '@/store/api';
import { useAuth } from '@/hooks/use-auth';
import type { Dashboard } from '@/types/dashboard';
import type { Task } from '@/types/task';
import {
  GADGET_CATALOG, GADGET_TYPES, normalizeLayout, columnsOf, moveGadget, updateGadget, removeGadget, addGadget,
  type DashboardLayout, type Gadget,
} from '@/lib/dashboard-gadgets';
import { GadgetBody, GadgetConfig, gadgetTitle } from './gadgets';

interface Props {
  dashboard: Dashboard;
  canEdit: boolean;
  onBack: () => void;
  onRename: () => void;
  onDelete: () => void;
  onOpen: (id: string) => void;
}

const GRID: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-1 lg:grid-cols-2', 3: 'grid-cols-1 lg:grid-cols-3' };

export default function DashboardView({ dashboard, canEdit, onBack, onRename, onDelete, onOpen }: Props) {
  const { user } = useAuth();
  const [layout, setLayout] = useState<DashboardLayout>(() => normalizeLayout(dashboard.layout));
  const [editing, setEditing] = useState(false);
  const [configuring, setConfiguring] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const { data: allTasks = [], isLoading } = useGetUserTasksQuery();
  const { data: filters = [] } = useGetOrgSavedFiltersQuery(dashboard.organizationId);
  const [updateDashboard] = useUpdateDashboardMutation();
  const [createDashboard, { isLoading: copying }] = useCreateDashboardMutation();

  // Pick up changes saved elsewhere (another tab, SSE refetch). Null layout keeps the local default.
  useEffect(() => {
    if (dashboard.layout) setLayout(normalizeLayout(dashboard.layout));
  }, [dashboard.updatedAt, dashboard.layout]);

  const tasks = useMemo(
    () => allTasks.filter((t: Task) => t.project?.space?.organizationId === dashboard.organizationId),
    [allTasks, dashboard.organizationId]
  );

  const save = async (next: DashboardLayout) => {
    const prev = layout;
    setLayout(next);
    try {
      await updateDashboard({ id: dashboard.id, layout: next }).unwrap();
    } catch (e: any) {
      setLayout(prev);
      toast.error(e?.data?.message || 'Could not save the dashboard');
    }
  };

  const copy = async () => {
    try {
      const created = await createDashboard({ name: `Copy of ${dashboard.name}`.slice(0, 200), layout: { ...layout, starred: false }, organizationId: dashboard.organizationId }).unwrap();
      toast.success('Dashboard copied');
      onOpen(created.id);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not copy the dashboard');
    }
  };

  const cols = columnsOf(layout);
  const ctx = { tasks, filters, orgId: dashboard.organizationId, userId: user?.id };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" onClick={onBack} className="shrink-0" aria-label="Back to all dashboards">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground truncate">{dashboard.name}</h1>
          {canEdit && (
            <Button
              variant="ghost" size="icon" className="shrink-0"
              aria-label={layout.starred ? 'Unstar dashboard' : 'Star dashboard'} aria-pressed={!!layout.starred}
              onClick={() => save({ ...layout, starred: !layout.starred })}
            >
              <Star className={`w-4 h-4 ${layout.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
            </Button>
          )}
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            {editing ? (
              <Button size="sm" className="gap-1.5" onClick={() => setEditing(false)}>
                <Check className="w-3.5 h-3.5" /> Done
              </Button>
            ) : (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEditing(true)}>
                <Pencil className="w-3.5 h-3.5" /> Edit
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-8 w-8" aria-label="More dashboard actions">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onRename}><Pencil className="w-4 h-4 mr-2" /> Rename</DropdownMenuItem>
                <DropdownMenuItem onClick={copy} disabled={copying}><Copy className="w-4 h-4 mr-2" /> Copy dashboard</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onDelete} className="text-red-600"><Trash2 className="w-4 h-4 mr-2" /> Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Edit toolbar */}
      {editing && (
        <div className="flex flex-wrap items-center gap-2 mb-4 p-3 rounded-lg border border-dashed border-primary/40 bg-primary/5">
          <Button size="sm" className="gap-1.5" onClick={() => setCatalogOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Add gadget
          </Button>
          <span className="text-xs text-muted-foreground ml-2 mr-1">Layout</span>
          <div role="radiogroup" aria-label="Number of columns" className="flex gap-1">
            {([1, 2, 3] as const).map((n) => {
              const Icon = n === 1 ? Square : n === 2 ? Columns2 : Columns3;
              return (
                <Button
                  key={n} size="icon" variant={layout.columns === n ? 'default' : 'outline'} className="h-8 w-8"
                  role="radio" aria-checked={layout.columns === n} aria-label={`${n} column${n > 1 ? 's' : ''}`}
                  onClick={() => save(normalizeLayout({ ...layout, columns: n }))}
                >
                  <Icon className="w-4 h-4" />
                </Button>
              );
            })}
          </div>
          <span className="text-xs text-muted-foreground ml-auto hidden sm:inline">Use each gadget&apos;s menu to move, configure or remove it.</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : layout.gadgets.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-border rounded-lg">
          <p className="text-muted-foreground mb-4">This dashboard has no gadgets yet.</p>
          {canEdit && (
            <Button className="gap-1.5" onClick={() => { setEditing(true); setCatalogOpen(true); }}>
              <Plus className="w-4 h-4" /> Add gadget
            </Button>
          )}
        </div>
      ) : (
        <div className={`grid gap-4 items-start ${GRID[layout.columns]}`}>
          {cols.map((col, ci) => (
            <div key={ci} className={`space-y-4 min-w-0 ${editing ? 'min-h-24 rounded-lg border border-dashed border-border p-2' : ''}`}>
              {col.map((g, gi) => (
                <GadgetFrame
                  key={g.id}
                  gadget={g}
                  canEdit={canEdit}
                  editing={editing}
                  configuring={configuring === g.id}
                  can={{ up: gi > 0, down: gi < col.length - 1, left: ci > 0, right: ci < cols.length - 1 }}
                  onMove={(dir) => save(moveGadget(layout, g.id, dir))}
                  onConfigure={() => setConfiguring(g.id)}
                  onToggleMin={() => save(updateGadget(layout, g.id, { minimized: !g.minimized }))}
                  onRemove={() => save(removeGadget(layout, g.id))}
                >
                  {configuring === g.id ? (
                    <GadgetConfig
                      gadget={g} filters={filters}
                      onCancel={() => setConfiguring(null)}
                      onSave={(config) => { setConfiguring(null); save(updateGadget(layout, g.id, { config })); }}
                    />
                  ) : (
                    <GadgetBody gadget={g} {...ctx} />
                  )}
                </GadgetFrame>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Gadget catalog */}
      <Dialog open={catalogOpen} onOpenChange={setCatalogOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Add a gadget</DialogTitle>
            <DialogDescription>Gadgets are added to the top of the first column.</DialogDescription>
          </DialogHeader>
          <ul className="divide-y divide-border max-h-[60vh] overflow-y-auto">
            {GADGET_TYPES.map((type) => (
              <li key={type} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-sm text-foreground">{GADGET_CATALOG[type].name}</p>
                  <p className="text-xs text-muted-foreground">{GADGET_CATALOG[type].description}</p>
                </div>
                <Button
                  size="sm" variant="outline" className="shrink-0"
                  onClick={() => {
                    const next = addGadget(layout, type);
                    save(next);
                    // Filter Results is useless until a filter is picked, so go straight to its settings.
                    if (type === 'filter') { setConfiguring(next.gadgets[0].id); setCatalogOpen(false); }
                    toast.success(`${GADGET_CATALOG[type].name} added`);
                  }}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GadgetFrame({ gadget, canEdit, editing, configuring, can, onMove, onConfigure, onToggleMin, onRemove, children }: {
  gadget: Gadget;
  canEdit: boolean;
  editing: boolean;
  configuring: boolean;
  can: Record<'up' | 'down' | 'left' | 'right', boolean>;
  onMove: (dir: 'up' | 'down' | 'left' | 'right') => void;
  onConfigure: () => void;
  onToggleMin: () => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  const title = gadgetTitle(gadget);
  const moves = [
    { dir: 'up', label: 'Move up', Icon: ChevronUp },
    { dir: 'down', label: 'Move down', Icon: ChevronDown },
    { dir: 'left', label: 'Move left', Icon: ChevronLeft },
    { dir: 'right', label: 'Move right', Icon: ChevronRight },
  ] as const;

  return (
    <section aria-label={title} className="bg-card border border-border rounded-lg">
      <header className="flex items-center gap-2 px-4 py-2.5 border-b border-border">
        <h2 className="font-semibold text-sm text-foreground truncate flex-1">{title}</h2>
        {canEdit && (
          <>
            {editing && (
              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove ${title}`} onClick={onRemove}>
                <X className="w-3.5 h-3.5" />
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`${title} actions`}>
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onConfigure} disabled={configuring}><Settings2 className="w-4 h-4 mr-2" /> Configure</DropdownMenuItem>
                <DropdownMenuItem onClick={onToggleMin}>
                  {gadget.minimized ? <><Maximize2 className="w-4 h-4 mr-2" /> Expand</> : <><Minimize2 className="w-4 h-4 mr-2" /> Minimize</>}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {moves.map(({ dir, label, Icon }) => (
                  <DropdownMenuItem key={dir} disabled={!can[dir]} onClick={() => onMove(dir)}>
                    <Icon className="w-4 h-4 mr-2" /> {label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onRemove} className="text-red-600"><Trash2 className="w-4 h-4 mr-2" /> Remove</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </header>
      {(!gadget.minimized || configuring) && <div className="p-4">{children}</div>}
    </section>
  );
}
