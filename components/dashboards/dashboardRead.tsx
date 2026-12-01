'use client';

import { useState, useMemo } from 'react';
import { LayoutDashboard, Loader2, Trash2, Search, Pencil, Star } from 'lucide-react';
import { Input } from '@/components/ui/input';
import DashboardView from './dashboardView';

// ─── Main Component ───

interface DashboardReadProps {
  dashboards: any[];
  isLoading: boolean;
  selectedDashboardId: string | null;
  onSelectDashboard: (id: string | null) => void;
  onEditDashboard: (dashboard: any) => void;
  onDeleteDashboard: (dashboard: any) => void;
  isGuest: boolean;
}

export default function DashboardRead({
  dashboards,
  isLoading,
  selectedDashboardId,
  onSelectDashboard,
  onEditDashboard,
  onDeleteDashboard,
  isGuest,
}: DashboardReadProps) {
  const [search, setSearch] = useState('');

  const activeDashboard = useMemo(
    () => dashboards.find((d: any) => d.id === selectedDashboardId),
    [dashboards, selectedDashboardId]
  );

  // ─── Dashboard View (gadgets) ───
  if (activeDashboard) {
    return (
      <DashboardView
        key={activeDashboard.id}
        dashboard={activeDashboard}
        canEdit={!isGuest}
        onBack={() => onSelectDashboard(null)}
        onRename={() => onEditDashboard(activeDashboard)}
        onDelete={() => onDeleteDashboard(activeDashboard)}
        onOpen={onSelectDashboard}
      />
    );
  }

  // ─── Loading ───
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // ─── Dashboard List View ───
  // Starred dashboards first, then most recently updated.
  const filtered = dashboards
    .filter((d: any) => d.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a: any, b: any) => Number(!!b.layout?.starred) - Number(!!a.layout?.starred) || b.updatedAt.localeCompare(a.updatedAt));

  if (filtered.length > 0) {
    return (
      <>
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search dashboards..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 max-w-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((dashboard: any) => (
            <div key={dashboard.id} className="relative group">
              <div
                className="bg-card border border-border rounded-lg p-4 sm:p-6 hover:border-primary/50 transition-colors h-full cursor-pointer"
                onClick={() => onSelectDashboard(dashboard.id)}
              >
                <div className="flex items-start gap-3 mb-3">
                  <LayoutDashboard className="w-5 h-5 text-primary mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-foreground group-hover:text-primary transition-colors truncate flex items-center gap-1.5">
                      {dashboard.layout?.starred && <Star className="w-3.5 h-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Starred" />}
                      <span className="truncate">{dashboard.name}</span>
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      by {dashboard.createdBy?.name || dashboard.createdBy?.email}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {dashboard.layout?.gadgets?.length ?? 'Default'} gadgets &middot; Updated {new Date(dashboard.updatedAt).toLocaleDateString()}
                </p>
              </div>
              {!isGuest && (
                <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                  <button
                    className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                    onClick={(e) => { e.stopPropagation(); onEditDashboard(dashboard); }}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                    onClick={(e) => { e.stopPropagation(); onDeleteDashboard(dashboard); }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </>
    );
  }

  if (dashboards.length > 0) {
    return (
      <>
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search dashboards..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 max-w-sm"
          />
        </div>
        <div className="text-center py-12">
          <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">No dashboards match &quot;{search}&quot;</p>
        </div>
      </>
    );
  }

  return (
    <div className="text-center py-12">
      <LayoutDashboard className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
      <h3 className="text-lg font-bold text-foreground mb-2">No dashboards yet</h3>
      <p className="text-muted-foreground mb-4">Create your first dashboard to get started</p>
    </div>
  );
}
