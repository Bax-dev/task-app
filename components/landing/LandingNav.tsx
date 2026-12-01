'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useGetMeQuery, useLogoutMutation, apiSlice } from '@/store/api';
import { useAppDispatch } from '@/store/hooks';
import { toast } from 'sonner';
import ThemeToggle from '@/components/ThemeToggle';
import MobileNav from './MobileNav';
import BrandLogo from './BrandLogo';

export default function LandingNav() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: user } = useGetMeQuery();
  const isLoggedIn = !!user;
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Still clear state even if API call fails
    }
    dispatch(apiSlice.util.resetApiState());
    toast.success('Logged out successfully');
    router.push('/login');
  };

  const link = 'px-3 py-2 rounded text-sm font-medium text-brand-navy hover:bg-brand-tint hover:text-primary transition-colors';

  return (
    <nav className="brand-surface border-b border-border bg-background/95 backdrop-blur sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <BrandLogo />
          <div className="hidden lg:flex items-center gap-1">
            <a href="/#features" className={link}>Features</a>
            <a href="/#use-cases" className={link}>Use cases</a>
            <a href="/#pricing" className={link}>Pricing</a>
            <Link href="/user-manual" className={link}>User Manual</Link>
            <Link href="/faq" className={link}>FAQs</Link>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <ThemeToggle />
          {isLoggedIn ? (
            <>
              <Link href="/dashboard" className="hidden sm:inline-block">
                <Button size="sm">Dashboard</Button>
              </Link>
              <Button size="sm" variant="outline" className="hidden sm:inline-flex" onClick={handleLogout} disabled={isLoggingOut}>
                {isLoggingOut ? 'Logging out...' : 'Logout'}
              </Button>
            </>
          ) : (
            <>
              <Link href="/login" className={`hidden sm:inline-flex ${link}`}>
                Sign in
              </Link>
              <Link href="/signup" className="hidden sm:inline-block">
                <Button size="sm" className="font-semibold">Get it free</Button>
              </Link>
            </>
          )}
          <MobileNav />
        </div>
      </div>
    </nav>
  );
}
