'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileText,
  Filter,
  FolderOpen,
  GaugeCircle,
  Kanban,
  Layers,
  LayoutDashboard,
  Plus,
  Plug,
  Repeat2,
  Star,
  Tags,
  Users,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import {
  useCreateSpaceMutation,
  useGetOrganizationsQuery,
  useGetOrgSpacesQuery,
} from '@/store/api';

interface NavItem {
  name: string;
  href: string;
  icon: any;
  adminOnly?: boolean;
}

const primaryNav: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'My Tasks', href: '/tasks', icon: CheckSquare },
  { name: 'Calendar', href: '/calendar', icon: CalendarDays },
  { name: 'Favorites', href: '/favorites', icon: Star },
];

const workNav: NavItem[] = [
  { name: 'Projects', href: '/projects', icon: FolderOpen },
  { name: 'Boards', href: '/boards', icon: Kanban },
  { name: 'Sprints', href: '/sprints', icon: Repeat2 },
  { name: 'Notes', href: '/notes', icon: FileText },
  { name: 'Daily Reports', href: '/daily-reports', icon: CalendarCheck },
];

const peopleNav: NavItem[] = [
  { name: 'Organizations', href: '/organizations', icon: Building2 },
  { name: 'Members', href: '/team', icon: Users },
];

const insightsNav: NavItem[] = [
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'Dashboards', href: '/dashboards', icon: LayoutDashboard },
  { name: 'Saved Filters', href: '/saved-filters', icon: Filter },
  { name: 'Audit Logs', href: '/activity-logs', icon: Activity, adminOnly: true },
];

const configureNav: NavItem[] = [
  { name: 'Labels', href: '/labels', icon: Tags },
  { name: 'Issue Types', href: '/issue-types', icon: Layers, adminOnly: true },
  { name: 'Workflows', href: '/workflows', icon: GaugeCircle, adminOnly: true },
  { name: 'Automations', href: '/automations', icon: Zap, adminOnly: true },
  { name: 'Integrations', href: '/integrations', icon: Plug, adminOnly: true },
];

const SPACE_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#dc2626',
  '#db2777',
  '#7c3aed',
  '#0891b2',
  '#65a30d',
];

function isActivePath(pathname: string, href: string) {
  return pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
}

export default function Sidebar({
  onClose,
  collapsed = false,
  onToggleCollapse,
}: {
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const [expandedOrgs, setExpandedOrgs] = useState<Set<string>>(new Set());
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    workspace: true,
    people: true,
    insights: false,
    configure: false,
  });
  const [newSpaceOpen, setNewSpaceOpen] = useState(false);
  const [spaceName, setSpaceName] = useState('');
  const [spaceColor, setSpaceColor] = useState('#2563eb');
  const [spaceDesc, setSpaceDesc] = useState('');
  const [spaceOrgId, setSpaceOrgId] = useState('');

  const { data: organizations = [] } = useGetOrganizationsQuery();
  // Admin pages show if you administer any org; each page and the API still check the specific org.
  const isAdmin = organizations.some((org: any) => org.currentUserRole === 'ADMIN');
  const [createSpace, { isLoading: isCreatingSpace }] = useCreateSpaceMutation();

  const filteredPrimaryNav = useMemo(() => primaryNav.filter((item) => !item.adminOnly || isAdmin), [isAdmin]);
  const filteredWorkNav = useMemo(() => workNav.filter((item) => !item.adminOnly || isAdmin), [isAdmin]);
  const filteredPeopleNav = useMemo(() => peopleNav.filter((item) => !item.adminOnly || isAdmin), [isAdmin]);
  const filteredConfigureNav = useMemo(
    () => configureNav.filter((item) => !item.adminOnly || isAdmin),
    [isAdmin]
  );
  const filteredInsightsNav = useMemo(
    () => insightsNav.filter((item) => !item.adminOnly || isAdmin),
    [isAdmin]
  );

  async function handleCreateSpace(event: React.FormEvent) {
    event.preventDefault();
    try {
      await createSpace({
        name: spaceName,
        description: spaceDesc.trim() || undefined,
        color: spaceColor,
        organizationId: spaceOrgId,
      }).unwrap();
      toast.success('Space created');
      setNewSpaceOpen(false);
      setSpaceName('');
      setSpaceDesc('');
      setSpaceColor('#2563eb');
    } catch (error: any) {
      toast.error(error?.data?.message || error?.message || 'Failed to create space');
    }
  }

  function toggleSection(key: string) {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <aside className={`flex h-full ${collapsed ? 'w-14' : 'w-60'} flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-200`}>
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <nav aria-label="Main" className={`${collapsed ? 'p-2 space-y-1' : 'space-y-4 px-2 py-3'}`}>
          <div className="space-y-0.5">
            {filteredPrimaryNav.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                pathname={pathname}
                onClose={onClose}
                collapsed={collapsed}
              />
            ))}
          </div>

          <SidebarSection
            label="Work"
            expanded={expandedSections.workspace}
            onToggle={() => toggleSection('workspace')}
            collapsed={collapsed}
          >
            {filteredWorkNav.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                pathname={pathname}
                onClose={onClose}
                collapsed={collapsed}
              />
            ))}
          </SidebarSection>

          <SidebarSection
            label="People"
            expanded={expandedSections.people}
            onToggle={() => toggleSection('people')}
            collapsed={collapsed}
          >
            {filteredPeopleNav.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                pathname={pathname}
                onClose={onClose}
                collapsed={collapsed}
              />
            ))}
          </SidebarSection>

          {!collapsed && (
            <div>
              <div className="mb-0.5 flex items-center justify-between rounded px-2 py-1 text-xs font-semibold text-muted-foreground">
                <span>Spaces</span>
                <Dialog open={newSpaceOpen} onOpenChange={setNewSpaceOpen}>
                  <DialogTrigger asChild>
                    <button
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="Create space"
                      aria-label="Create space"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create Space</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateSpace} className="mt-4 space-y-4">
                      <div className="space-y-2">
                        <Label>Organization</Label>
                        <Select value={spaceOrgId} onValueChange={setSpaceOrgId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select organization" />
                          </SelectTrigger>
                          <SelectContent>
                            {organizations.map((org: any) => (
                              <SelectItem key={org.id} value={org.id}>
                                {org.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Space name</Label>
                        <Input
                          value={spaceName}
                          onChange={(event) => setSpaceName(event.target.value)}
                          placeholder="e.g. Product, Growth"
                          required
                          maxLength={100}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Description</Label>
                        <Textarea
                          value={spaceDesc}
                          onChange={(event) => setSpaceDesc(event.target.value)}
                          placeholder="What kind of work belongs here?"
                          rows={3}
                          maxLength={500}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Color</Label>
                        <div className="flex flex-wrap gap-2">
                          {SPACE_COLORS.map((color) => (
                            <button
                              key={color}
                              type="button"
                              onClick={() => setSpaceColor(color)}
                              aria-label={`Color ${color}`}
                              aria-pressed={spaceColor === color}
                              className={`h-7 w-7 rounded-full border-2 transition-transform ${
                                spaceColor === color ? 'scale-110 border-foreground' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                      </div>
                      <Button type="submit" className="w-full" disabled={isCreatingSpace || !spaceOrgId}>
                        {isCreatingSpace ? 'Creating...' : 'Create space'}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="space-y-1">
                {organizations.length === 0 ? (
                  <p className="px-2 py-1 text-xs text-muted-foreground">
                    Join an organization to see spaces.
                  </p>
                ) : (
                  organizations.map((org: any) => (
                    <OrgSpacesTree
                      key={org.id}
                      org={org}
                      expanded={expandedOrgs.has(org.id)}
                      onToggle={() =>
                        setExpandedOrgs((prev) => {
                          const next = new Set(prev);
                          if (next.has(org.id)) next.delete(org.id);
                          else next.add(org.id);
                          return next;
                        })
                      }
                      pathname={pathname}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          <SidebarSection
            label="Insights"
            expanded={expandedSections.insights}
            onToggle={() => toggleSection('insights')}
            collapsed={collapsed}
          >
            {filteredInsightsNav.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                pathname={pathname}
                onClose={onClose}
                collapsed={collapsed}
              />
            ))}
          </SidebarSection>

          {filteredConfigureNav.length > 0 && (
            <SidebarSection
              label="Configure"
              expanded={expandedSections.configure}
              onToggle={() => toggleSection('configure')}
              collapsed={collapsed}
            >
              {filteredConfigureNav.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  onClose={onClose}
                  collapsed={collapsed}
                />
              ))}
            </SidebarSection>
          )}
        </nav>
      </div>

    </aside>
  );
}

function SidebarSection({
  label,
  expanded,
  onToggle,
  collapsed,
  children,
}: {
  label: string;
  expanded: boolean;
  onToggle: () => void;
  collapsed: boolean;
  children: ReactNode;
}) {
  if (collapsed) {
    return (
      <div className="pt-2 mt-2 border-t border-border first:border-t-0 first:pt-0 first:mt-0 space-y-1">
        {children}
      </div>
    );
  }
  return (
    <div>
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-xs font-semibold text-muted-foreground hover:bg-muted"
      >
        {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        {label}
      </button>
      {expanded && <div className="mt-0.5 space-y-0.5">{children}</div>}
    </div>
  );
}

function SidebarLink({
  item,
  pathname,
  onClose,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  onClose?: () => void;
  collapsed: boolean;
}) {
  const Icon = item.icon;
  const active = isActivePath(pathname, item.href);

  const content = (
    <div
      className={`relative flex items-center ${collapsed ? 'justify-center h-8 w-8 mx-auto' : 'gap-2.5 h-8 px-2'} rounded text-sm transition-colors ${
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
          : 'text-sidebar-foreground hover:bg-muted hover:text-foreground'
      }`}
    >
      {active && !collapsed && <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-primary" />}
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span className="truncate">{item.name}</span>}
    </div>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link href={item.href} onClick={onClose} className="group block">
            {content}
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right" className="text-xs">
          {item.name}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Link href={item.href} onClick={onClose} aria-current={active ? 'page' : undefined} className="block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {content}
    </Link>
  );
}

function OrgSpacesTree({
  org,
  expanded,
  onToggle,
  pathname,
}: {
  org: any;
  expanded: boolean;
  onToggle: () => void;
  pathname: string;
}) {
  const { data: spaces = [] } = useGetOrgSpacesQuery(org.id, { skip: !expanded });

  return (
    <div>
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 rounded h-8 px-2 text-left text-sm text-sidebar-foreground hover:bg-muted hover:text-foreground"
      >
        {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        <Building2 className="h-4 w-4" />
        <span className="truncate">{org.name}</span>
      </button>

      {expanded && (
        <div className="space-y-0.5 pl-6 pb-1">
          {spaces.length === 0 ? (
            <p className="px-3 py-1 text-xs text-muted-foreground">No spaces yet</p>
          ) : (
            spaces.map((space: any) => {
              const active = pathname === `/spaces/${space.id}`;
              return (
                <Link key={space.id} href={`/spaces/${space.id}`}>
                  <div
                    className={`flex items-center gap-2 rounded h-8 px-2 text-sm transition-colors ${
                      active
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                        : 'text-sidebar-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: space.color || '#2563eb' }}
                    />
                    <span className="truncate">{space.name}</span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
