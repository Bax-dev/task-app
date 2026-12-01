// Decorative line-art: someone sitting with a laptop while a task card ticks off. Fixed ink/white colours
// so it reads the same on blue bands and in dark mode; only the laptop and check follow the brand primary.
const INK = '#1b2540';

export default function WorkIllustration({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 340" className={className} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      {/* floating task card */}
      <g transform="rotate(-6 250 60)">
        <rect x="196" y="28" width="112" height="62" rx="12" fill="#fff" />
        <circle cx="222" cy="59" r="12" className="fill-primary" stroke="none" />
        <path d="M216 59l4.5 4.5 8-9" stroke="#fff" strokeWidth="4" />
        <path d="M244 52h48M244 67h30" strokeWidth="4" />
      </g>

      {/* crossed legs */}
      <path d="M62 262c0-30 40-44 96-44s104 12 104 40c0 22-30 30-60 30l-88 2c-30 0-52-8-52-28z" fill="#fff" />
      <path d="M118 290c26-16 56-28 92-34" />
      {/* shoes */}
      <path d="M40 252c-10 6-10 26 6 30l34 6c8 0 10-10 4-16l-22-22c-8-4-16-2-22 2z" fill="#fff" />
      <path d="M238 282c6 14 22 18 40 16l10-2c10-4 8-18-4-20l-30-4c-10-2-18 2-16 10z" fill="#fff" />
      <path d="M52 262l14 4M56 272l14 4M258 284l2 10M268 284l2 10" strokeWidth="3.5" />

      {/* torso */}
      <path d="M112 132c14-10 30-14 46-14s32 4 46 14l12 92H100z" fill="#fff" />
      <path d="M140 122c4 8 10 12 18 12s14-4 18-12" />

      {/* head, wrap, earring */}
      <path d="M146 106v14h24v-14" fill={INK} />
      <circle cx="158" cy="80" r="30" fill={INK} />
      <path d="M126 76c-4-30 16-50 36-50 24 0 40 18 34 46-10-14-24-22-40-22-12 0-22 8-30 26z" fill="#fff" />
      <circle cx="132" cy="96" r="7" fill="#fff" />
      <path d="M170 82l6-2" stroke="#fff" strokeWidth="3.5" />

      {/* arms, hands hidden behind the screen */}
      <path d="M116 138c-12 28-12 58 2 80l40 2" />
      <path d="M200 138c6 24 6 48-2 70" />

      {/* laptop */}
      <path d="M176 150h86l-20 76h-86z" className="fill-primary" />
      <path d="M200 178h26M194 194h34" stroke="#fff" strokeWidth="4" />
      <path d="M118 226h132l-4 8H112z" className="fill-primary" />
    </svg>
  );
}
