import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LayoutDashboard } from 'lucide-react';
import BrandLogo from '@/components/landing/BrandLogo';
import NotFoundIllustration from '@/components/landing/NotFoundIllustration';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="px-6 py-5">
        <BrandLogo />
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 pb-16 text-center">
        <NotFoundIllustration className="w-full max-w-sm h-auto mb-8" />

        <p className="text-sm font-semibold text-primary mb-2">404</p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-3">
          This page isn&apos;t on the board
        </h1>
        <p className="text-muted-foreground max-w-md mb-8">
          The link may be broken, or the page was moved or deleted. Check the URL, or pick up where you left off.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button asChild>
            <Link href="/dashboard">
              <LayoutDashboard />
              Go to dashboard
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <ArrowLeft />
              Back to home
            </Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
