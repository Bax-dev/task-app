'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Bell,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useGetMeQuery, useGetUnreadCountQuery, useLogoutMutation, apiSlice } from '@/store/api';
import { useAppDispatch } from '@/store/hooks';
import ThemeToggle from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { BrandMark } from '@/components/landing/BrandLogo';

export default function Navbar({
  onMenuToggle,
  onDesktopToggle,
  sidebarCollapsed,
  onSearchClick,
  onAiClick,
}: {
  onMenuToggle?: () => void;
  onDesktopToggle?: () => void;
  sidebarCollapsed?: boolean;
  onSearchClick?: () => void;
  onAiClick?: () => void;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const { data: user } = useGetMeQuery();
  const { data: unreadData } = useGetUnreadCountQuery();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const unreadCount = unreadData?.count ?? 0;
  const displayName = user?.name || user?.email || 'User';
  const initials = user?.name
    ? user.name
        .split(' ')
        .map((part: string) => part[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || 'U';

  async function handleLogout() {
    try {
      await logout().unwrap();
    } catch {
      // Clear client state even if the network request fails.
    }
    dispatch(apiSlice.util.resetApiState());
    toast.success('Logged out successfully');
    router.push('/login');
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-2 sm:px-3">
      {onMenuToggle && (
        <button onClick={onMenuToggle} aria-label="Open navigation menu" className="rounded p-2 text-muted-foreground hover:bg-muted md:hidden">
          <Menu className="h-5 w-5" />
        </button>
      )}
      {onDesktopToggle && (
        <button
          onClick={onDesktopToggle}
          className="hidden md:inline-flex rounded p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
        </button>
      )}

      <Link href="/dashboard" className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-muted shrink-0" aria-label="TaskFlow home">
        <BrandMark className="h-6 w-6" />
        <span className="hidden sm:inline text-base font-semibold text-brand-navy">TaskFlow</span>
      </Link>

      {/* Centered search + Create, Jira-style */}
      <div className="flex flex-1 items-center justify-center gap-2 min-w-0 px-2">
        <button
          onClick={onSearchClick}
          className="flex h-8 w-full max-w-xl items-center gap-2 rounded border border-input bg-background px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted"
          aria-label="Search (Ctrl+K)"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Search</span>
          <kbd className="ml-auto hidden rounded border border-border px-1.5 py-0.5 text-[10px] font-mono sm:inline">Ctrl+K</kbd>
        </button>
        <Button asChild size="sm" className="h-8 gap-1.5 px-3 font-semibold shrink-0">
          <Link href="/tasks?create=1">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Create</span>
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-0.5">
        <button
          onClick={onAiClick}
          className="rounded p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          title="TaskFlow AI"
          aria-label="Open TaskFlow AI assistant"
        >
          <Sparkles className="h-[18px] w-[18px]" />
        </button>

        <ThemeToggle />

        <Link
          href="/notifications"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          className="relative rounded p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Bell className="h-[18px] w-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
            </span>
          )}
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button aria-label={`Account menu for ${displayName}`} className="flex items-center gap-2 rounded-full p-1 hover:bg-muted">
              <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary text-primary-foreground">
                {user?.avatar ? (
                  <Image
                    src={user.avatar}
                    alt=""
                    width={32}
                    height={32}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] font-semibold">{initials}</span>
                )}
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal py-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-primary/15">
                  {user?.avatar ? (
                    <Image
                      src={user.avatar}
                      alt=""
                      width={36}
                      height={36}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-semibold text-primary">{initials}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <Link href="/settings">
              <DropdownMenuItem className="cursor-pointer">
                <User className="mr-2 h-4 w-4" />
                Profile
              </DropdownMenuItem>
            </Link>
            <Link href="/settings">
              <DropdownMenuItem className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
            </Link>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="cursor-pointer" disabled={isLoggingOut}>
              <LogOut className="mr-2 h-4 w-4" />
              {isLoggingOut ? 'Logging out...' : 'Log out'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
