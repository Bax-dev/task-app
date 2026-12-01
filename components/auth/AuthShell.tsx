import Link from 'next/link';
import BrandLogo from '@/components/landing/BrandLogo';
import BoardIllustration from '@/components/landing/BoardIllustration';

/** Centered auth card on a quiet branded backdrop. Used by login, signup and password reset. */
export default function AuthShell({ title, subtitle, children }: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="brand-surface relative min-h-screen overflow-hidden bg-brand-tint/70 flex flex-col items-center px-4 py-10 sm:py-14">
      {/* Decorative corner shapes, desktop only */}
      <svg aria-hidden="true" className="hidden lg:block absolute -left-24 bottom-0 w-[420px] h-[420px] text-primary/10" viewBox="0 0 200 200">
        <path fill="currentColor" d="M0 200V80c40 0 60-40 100-40s70 40 100 60v100z" />
        <rect x="40" y="110" width="44" height="30" rx="4" className="fill-primary/20" />
        <rect x="96" y="96" width="44" height="44" rx="4" className="fill-primary/25" />
      </svg>
      <BoardIllustration className="hidden lg:block absolute right-8 xl:right-20 bottom-8 w-[300px]" />

      <main className="relative w-full max-w-[400px]">
        <div className="rounded-md bg-card px-6 py-8 sm:px-10 sm:py-10 shadow-[0_0_10px_rgba(9,30,66,0.12)] border border-border/60">
          <div className="flex justify-center mb-6"><BrandLogo size="lg" /></div>
          <h1 className="text-center text-base font-semibold text-brand-navy">{title}</h1>
          {subtitle && <p className="mt-1 text-center text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          <div className="mt-8 border-t border-border pt-5 text-center">
            <nav aria-label="Legal" className="flex items-center justify-center gap-3 text-xs text-muted-foreground">
              <Link href="/privacy" className="hover:text-primary hover:underline">Privacy Policy</Link>
              <span aria-hidden="true">•</span>
              <Link href="/cookies" className="hover:text-primary hover:underline">Cookies</Link>
              <span aria-hidden="true">•</span>
              <Link href="/faq" className="hover:text-primary hover:underline">Help</Link>
            </nav>
          </div>
        </div>
      </main>
    </div>
  );
}
