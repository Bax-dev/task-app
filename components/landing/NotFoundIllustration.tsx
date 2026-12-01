// Decorative line-art for the 404 page: a board with an empty slot, a magnifier searching it, and the
// missing "404" card tumbling off the edge. Same ink/white palette as WorkIllustration.
const INK = '#1b2540';

export default function NotFoundIllustration({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 280" className={className} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      {/* board */}
      <rect x="16" y="24" width="264" height="184" rx="16" fill="#fff" />
      <path d="M16 64h264" strokeWidth="4" />
      <circle cx="38" cy="44" r="5" fill={INK} stroke="none" />
      <circle cx="56" cy="44" r="5" fill={INK} stroke="none" />
      <circle cx="74" cy="44" r="5" fill={INK} stroke="none" />
      <path d="M104 64v144M192 64v144" strokeWidth="3" />

      {/* column 1 cards */}
      <rect x="28" y="80" width="64" height="36" rx="8" />
      <path d="M40 98h40" strokeWidth="3.5" />
      <rect x="28" y="128" width="64" height="36" rx="8" />
      <path d="M40 146h28" strokeWidth="3.5" />

      {/* column 2: the empty slot */}
      <rect x="116" y="80" width="64" height="36" rx="8" strokeWidth="3" strokeDasharray="6 8" />

      {/* column 3: one card left, one gone */}
      <rect x="204" y="80" width="64" height="36" rx="8" />
      <circle cx="220" cy="98" r="7" className="fill-primary" stroke="none" />
      <path d="M234 98h22" strokeWidth="3.5" />
      <rect x="204" y="128" width="64" height="36" rx="8" strokeWidth="3" strokeDasharray="6 8" />

      {/* magnifier over the empty slot */}
      <path d="M170 128l30 30" strokeWidth="11" />
      <circle cx="148" cy="106" r="30" fill="#fff" />
      <text x="148" y="117" textAnchor="middle" fontSize="30" fontWeight="700" fill={INK} stroke="none">?</text>

      {/* falling 404 card */}
      <path d="M262 182l-6-10M284 178l2-12M306 184l8-9" strokeWidth="3.5" />
      <g transform="rotate(16 302 222)">
        <rect x="258" y="198" width="88" height="48" rx="10" fill="#fff" />
        <circle cx="278" cy="222" r="10" className="fill-primary" stroke="none" />
        <text x="314" y="230" textAnchor="middle" fontSize="20" fontWeight="800" fill={INK} stroke="none">404</text>
      </g>
    </svg>
  );
}
