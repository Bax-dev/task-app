import { BrandMark } from './BrandLogo';

// Decorative board preview for the hero. Pure markup, no data, hidden from screen readers.
const COLUMNS = [
  {
    name: 'To do',
    cards: [
      { title: 'Draft onboarding checklist', type: 'bg-emerald-500', key: 'TF-24', who: 'AM', pts: 3 },
      { title: 'Audit billing webhooks', type: 'bg-red-500', key: 'TF-27', who: 'JO', pts: 2 },
      { title: 'Q3 roadmap review', type: 'bg-violet-500', key: 'TF-19', who: 'SK', pts: 5 },
    ],
  },
  {
    name: 'In progress',
    cards: [
      { title: 'Sprint report export', type: 'bg-emerald-500', key: 'TF-21', who: 'LN', pts: 5, epic: 'Reporting' },
      { title: 'Fix timezone on due dates', type: 'bg-red-500', key: 'TF-22', who: 'AM', pts: 1 },
    ],
  },
  {
    name: 'Done',
    cards: [
      { title: 'Two-factor sign-in', type: 'bg-emerald-500', key: 'TF-14', who: 'JO', pts: 8, epic: 'Security', done: true },
      { title: 'Board drag and drop', type: 'bg-emerald-500', key: 'TF-11', who: 'SK', pts: 3, done: true },
    ],
  },
];

export default function ProductPreview() {
  return (
    <div aria-hidden="true" className="relative select-none">
      <div className="absolute -inset-6 rounded-3xl bg-gradient-to-br from-primary/20 via-brand-tint to-transparent blur-2xl" />
      <div className="relative rounded-xl border border-border bg-card shadow-2xl shadow-primary/10 overflow-hidden">
        {/* window bar */}
        <div className="flex items-center gap-1.5 px-3 h-8 border-b border-border bg-muted/50">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
        </div>
        <div className="flex">
          {/* sidebar */}
          <div className="hidden sm:flex flex-col gap-2 w-36 shrink-0 border-r border-border p-3 bg-muted/30">
            <div className="flex items-center gap-1.5 mb-2"><BrandMark className="w-4 h-4" /><span className="text-[11px] font-semibold text-brand-navy">Product team</span></div>
            {['Board', 'Backlog', 'Dashboards', 'Reports', 'Automations'].map((n, i) => (
              <div key={n} className={`text-[11px] px-2 py-1 rounded ${i === 0 ? 'bg-primary/10 text-primary font-semibold' : 'text-muted-foreground'}`}>{n}</div>
            ))}
          </div>
          {/* board */}
          <div className="flex-1 p-3 min-w-0">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[10px] text-muted-foreground">Projects / Product team</p>
                <p className="text-sm font-semibold text-brand-navy">Sprint 12 board</p>
              </div>
              <div className="flex -space-x-1.5">
                {['AM', 'JO', 'SK', 'LN'].map((i, n) => (
                  <span key={i} className={`w-5 h-5 rounded-full border-2 border-card text-[8px] font-bold text-white flex items-center justify-center ${['bg-sky-500', 'bg-amber-500', 'bg-pink-500', 'bg-teal-500'][n]}`}>{i}</span>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {COLUMNS.map((col) => (
                <div key={col.name} className="rounded-md bg-muted/60 p-1.5 min-w-0">
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground px-1 mb-1.5">{col.name} {col.cards.length}</p>
                  <div className="space-y-1.5">
                    {col.cards.map((c) => (
                      <div key={c.key} className="rounded bg-card border border-border p-1.5 shadow-sm">
                        <p className={`text-[10px] leading-snug text-foreground ${'done' in c && c.done ? 'line-through text-muted-foreground' : ''}`}>{c.title}</p>
                        {'epic' in c && c.epic && <span className="inline-block mt-1 text-[8px] font-semibold px-1 rounded bg-violet-500/15 text-violet-600">{c.epic}</span>}
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="flex items-center gap-1">
                            <span className={`w-2 h-2 rounded-sm ${c.type}`} />
                            <span className="text-[8px] text-muted-foreground font-medium">{c.key}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="text-[8px] px-1 rounded-full bg-muted text-muted-foreground">{c.pts}</span>
                            <span className="w-3.5 h-3.5 rounded-full bg-primary/80 text-[6px] text-white font-bold flex items-center justify-center">{c.who}</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
