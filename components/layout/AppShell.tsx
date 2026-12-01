'use client';

import { ReactNode, useEffect, useState } from 'react';
import Sidebar from '@/components/layout/Sidebar';
import Navbar from '@/components/layout/Navbar';
import Breadcrumbs from '@/components/layout/Breadcrumbs';
import CommandPalette from '@/components/CommandPalette';
import AiAssistantPanel from '@/components/ai/AiAssistantPanel';
import SSEProvider from '@/components/SSEProvider';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectSidebarCollapsed, setSidebarCollapsed } from '@/store/slices/preferencesSlice';

export default function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Saved in the user's account preferences, not the browser.
  const dispatch = useAppDispatch();
  const collapsed = useAppSelector(selectSidebarCollapsed);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);

  // Navbar advertises Ctrl/⌘+K for the command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleCollapse = () => dispatch(setSidebarCollapsed(!collapsed));

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />
      <AiAssistantPanel open={aiPanelOpen} onOpenChange={setAiPanelOpen} />
      <SSEProvider />

      {/* Full-width top bar, sidebar and content below it (Jira layout) */}
      <Navbar
        onMenuToggle={() => setSidebarOpen(true)}
        onDesktopToggle={toggleCollapse}
        sidebarCollapsed={collapsed}
        onSearchClick={() => setCommandPaletteOpen(true)}
        onAiClick={() => setAiPanelOpen(true)}
      />

      <div className="flex flex-1 min-h-0">
        {/* Mobile sidebar */}
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="w-64 p-0 pt-10 gap-0 md:hidden">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Sidebar onClose={() => setSidebarOpen(false)} collapsed={false} />
          </SheetContent>
        </Sheet>

        {/* Desktop sidebar */}
        <div className="hidden md:block">
          <Sidebar collapsed={collapsed} />
        </div>

        <main className="flex-1 min-w-0 overflow-auto">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  );
}
