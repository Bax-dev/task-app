// Decorative line-art: someone placing a card into the Done column of a board. Same ink/white palette as
// WorkIllustration so the two read as one set; the done card and shirt follow the brand primary.
const INK = '#1b2540';

export default function BoardIllustration({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 340" className={className} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      {/* board with three columns */}
      <rect x="16" y="40" width="204" height="184" rx="14" fill="#fff" />
      <path d="M84 62v148M152 62v148" strokeWidth="3.5" />
      <path d="M30 58h28M98 58h28M166 58h28" strokeWidth="4" />
      <rect x="26" y="74" width="48" height="30" rx="6" fill="#fff" strokeWidth="4" />
      <rect x="26" y="114" width="48" height="30" rx="6" fill="#fff" strokeWidth="4" />
      <rect x="94" y="74" width="48" height="30" rx="6" fill="#fff" strokeWidth="4" />
      <path d="M34 86h28M34 126h20M102 86h24" strokeWidth="3.5" />
      <rect x="162" y="74" width="48" height="30" rx="6" className="fill-primary" strokeWidth="4" />
      <path d="M176 89l5 5 10-10" stroke="#fff" strokeWidth="4" />
      <rect x="162" y="114" width="48" height="30" rx="6" strokeWidth="3" strokeDasharray="6 6" />

      {/* plant */}
      <path d="M40 300c-8-26-2-48 14-58M54 300c2-24 14-40 30-44M48 300c-14-14-24-18-34-16" strokeWidth="4" />
      <path d="M28 296h44l-6 32H34z" fill="#fff" />

      {/* standing person */}
      <circle cx="280" cy="64" r="14" fill={INK} />
      <path d="M250 112v18h22v-18" fill={INK} />
      <circle cx="262" cy="92" r="26" fill={INK} />
      <path d="M244 72c10-10 28-10 38 0" stroke="#fff" strokeWidth="4" />
      <circle cx="240" cy="102" r="5" fill="#fff" />
      <path d="M236 134c10-8 42-8 52 0l8 90h-68z" className="fill-primary" />
      <path d="M230 224h66l-6 88h-22l-6-58-6 58h-22z" fill="#fff" />
      <path d="M216 312h28v10h-32zM266 312h26l8 10h-34z" fill={INK} />
      <path d="M288 140c10 30 10 56 2 78" />

      {/* arm reaching up with a card */}
      <rect x="170" y="112" width="46" height="28" rx="6" fill="#fff" strokeWidth="4" transform="rotate(-8 193 126)" />
      <path d="M178 124h22" strokeWidth="3.5" />
      <path d="M240 142c-10-8-20-12-30-13" strokeWidth="6" />
      <circle cx="210" cy="129" r="7" fill={INK} />
    </svg>
  );
}
