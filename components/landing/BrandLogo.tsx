import Link from 'next/link';

/** TaskFlow mark: two stacked flow chevrons in a rounded tile. Own design. */
export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-primary" />
      <path d="M9 10.5l5.5 5.5L9 21.5" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 10.5L22 16l-5.5 5.5" fill="none" stroke="white" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function BrandLogo({ size = 'md', href = '/' }: { size?: 'md' | 'lg'; href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-brand-navy" aria-label="TaskFlow home">
      <BrandMark className={size === 'lg' ? 'w-9 h-9' : 'w-7 h-7'} />
      <span className={`font-semibold tracking-tight ${size === 'lg' ? 'text-2xl' : 'text-xl'}`}>TaskFlow</span>
    </Link>
  );
}
