import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle,
  KanbanSquare,
  Repeat,
  Bug,
  ClipboardList,
  LayoutDashboard,
  Workflow,
  Zap,
  Layers,
  BarChart3,
  Sparkles,
  ShieldCheck,
  Plug,
} from 'lucide-react';
import FeatureTabs from '@/components/landing/FeatureTabs';
import TestimonialCarousel from '@/components/landing/TestimonialCarousel';
import LandingNav from '@/components/landing/LandingNav';
import ProductPreview from '@/components/landing/ProductPreview';
import BrandLogo from '@/components/landing/BrandLogo';
import WorkIllustration from '@/components/landing/WorkIllustration';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export const metadata = { alternates: { canonical: '/' } };

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', name: 'TaskFlow', url: APP_URL, logo: `${APP_URL}/icon.svg` },
    { '@type': 'WebSite', name: 'TaskFlow', url: APP_URL },
    {
      '@type': 'SoftwareApplication',
      name: 'TaskFlow',
      url: APP_URL,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      description: 'Project management platform to organize tasks, track progress and collaborate in real time.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'NGN' },
    },
  ],
};

const INTEGRATIONS = ['GitHub', 'GitLab', 'Bitbucket', 'Slack', 'Figma', 'Zendesk', 'Salesforce', 'Google'];

const USE_CASES = [
  { icon: Repeat, name: 'Scrum', desc: 'Plan sprints from a backlog, track the board, review with sprint reports.', tint: 'bg-sky-500/10 text-sky-600' },
  { icon: KanbanSquare, name: 'Kanban', desc: 'Visualise flow on a continuous board with WIP-friendly columns.', tint: 'bg-emerald-500/10 text-emerald-600' },
  { icon: Bug, name: 'Bug tracking', desc: 'Capture, prioritise and close bugs with types, links and automations.', tint: 'bg-red-500/10 text-red-600' },
  { icon: ClipboardList, name: 'Project management', desc: 'Epics, child items and due dates for cross-team projects.', tint: 'bg-violet-500/10 text-violet-600' },
];

const CAPABILITIES = [
  { icon: Layers, title: 'Epics and child items', desc: 'Break big goals into work you can ship, and see progress roll up.' },
  { icon: KanbanSquare, title: 'Boards and sprints', desc: 'Scrum or Kanban boards with drag and drop, backlog and sprint planning.' },
  { icon: LayoutDashboard, title: 'Dashboards', desc: 'Gadgets for workload, overdue work, created vs done and activity.' },
  { icon: Workflow, title: 'Custom workflows', desc: 'Your own statuses, transitions, work types and custom fields.' },
  { icon: Zap, title: 'Automations', desc: 'Rules that move, assign and notify so the busywork does itself.' },
  { icon: BarChart3, title: 'Reports', desc: 'Status, priority and project breakdowns for every team.' },
  { icon: Sparkles, title: 'AI assist', desc: 'Draft tasks, generate subtasks and summarise long threads.' },
  { icon: ShieldCheck, title: 'Secure by default', desc: 'Roles, space permissions, two-factor sign-in and audit logs.' },
];

const PLANS = [
  {
    name: 'Free',
    price: '₦0',
    period: 'forever',
    desc: 'For small teams getting started.',
    features: ['Up to 5 team members', 'Unlimited projects', 'Boards, sprints and epics', 'Dashboards', 'Email notifications'],
    cta: 'Get it free',
    popular: false,
  },
  {
    name: 'Pro',
    price: '₦3,500',
    period: 'per month',
    desc: 'One flat price for your whole organisation.',
    features: ['Unlimited team members', 'Everything in Free', 'Automations and custom workflows', 'File attachments', 'Priority support'],
    cta: 'Try Pro',
    popular: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    desc: 'For organisations with advanced needs.',
    features: ['Everything in Pro', 'SSO / SAML', 'Audit logs', 'Dedicated support', 'SLA guarantees'],
    cta: 'Get started',
    popular: false,
  },
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold uppercase tracking-wider text-primary mb-3">{children}</p>;
}

export default function Home() {
  return (
    <div className="brand-surface min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      <LandingNav />

      {/* ─── Hero: headline + email capture, product preview ─── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-tint to-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-12 items-center">
          <div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.05] tracking-tight text-brand-navy">
              Move work forward, together.
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-xl">
              Plan, track and <em className="font-medium text-primary">ship every project</em> in one place, from
              the <em className="font-medium text-primary">first idea</em> to the <em className="font-medium text-primary">last release</em>.{' '}
              <span className="font-medium text-brand-navy">Boards, sprints, epics and dashboards</span> your whole team can use.
            </p>

            <form action="/signup" method="get" className="mt-8 flex flex-col sm:flex-row gap-3 max-w-lg">
              <label htmlFor="hero-email" className="sr-only">Work email</label>
              <input
                id="hero-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                className="flex-1 h-12 rounded-md border border-input bg-background px-4 text-base focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <Button type="submit" size="lg" className="h-12 px-6 font-semibold">
                Sign up, it&apos;s free
              </Button>
            </form>
            <p className="mt-3 text-sm text-muted-foreground">
              Free for teams of up to 5. No credit card needed.
            </p>
          </div>

          <ProductPreview />
        </div>
      </section>

      {/* ─── Integrations strip ─── */}
      <section className="border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-center gap-6">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground shrink-0">
            <Plug className="w-4 h-4" /> Integrations coming soon
          </p>
          <ul className="flex flex-wrap justify-center md:justify-start gap-x-8 gap-y-3">
            {INTEGRATIONS.map((name) => (
              <li key={name} className="text-base font-semibold text-muted-foreground/80">{name}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* ─── Product tour ─── */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 scroll-mt-16">
        <div className="max-w-3xl mb-12">
          <Eyebrow>Product tour</Eyebrow>
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-brand-navy">
            One place for planning, tracking and shipping
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Pick a capability to see how it fits into <em className="font-medium text-primary">your team&apos;s day</em>.
          </p>
        </div>
        <FeatureTabs />
      </section>

      {/* ─── Use cases ─── */}
      <section id="use-cases" className="bg-brand-tint/60 border-y border-border scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <Eyebrow>Use cases</Eyebrow>
              <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-brand-navy">Set it up for the way your team works</h2>
              <p className="mt-3 text-muted-foreground">Columns, statuses, work types and fields are <em className="font-medium text-primary">all yours</em> to change, any time.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {USE_CASES.map(({ icon: Icon, name, desc, tint }) => (
              <div key={name} className="bg-card border border-border rounded-lg p-6">
                <span className={`w-11 h-11 rounded-md flex items-center justify-center mb-5 ${tint}`}><Icon className="w-5 h-5" /></span>
                <h3 className="font-semibold text-lg text-brand-navy">{name}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Capabilities grid ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <div className="max-w-3xl mb-14">
          <Eyebrow>Everything your team needs</Eyebrow>
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-brand-navy">Built for every kind of team</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12">
          {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
            <div key={title}>
              <Icon className="w-7 h-7 text-primary mb-4" />
              <h3 className="font-semibold text-brand-navy mb-2">{title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Testimonials ─── */}
      <section id="testimonials" className="border-y border-border bg-muted/30 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center mb-12">
            <Eyebrow>Customer stories</Eyebrow>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-brand-navy">Teams that ship with TaskFlow</h2>
          </div>
          <TestimonialCarousel />
        </div>
      </section>

      {/* ─── Pricing ─── */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 scroll-mt-16">
        <div className="text-center mb-14">
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-brand-navy">A plan for every stage</h2>
          <p className="mt-4 text-lg text-muted-foreground"><em className="font-medium text-primary">Start free.</em> Upgrade when your team grows.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-lg bg-card p-8 ${plan.popular ? 'border-2 border-primary shadow-xl shadow-primary/10' : 'border border-border'}`}
            >
              {plan.popular && (
                <span className="absolute -top-3 left-8 px-3 py-0.5 bg-primary text-primary-foreground text-xs font-semibold rounded">
                  Recommended
                </span>
              )}
              <h3 className="text-lg font-semibold text-brand-navy">{plan.name}</h3>
              <p className="text-sm text-muted-foreground mt-1">{plan.desc}</p>
              <p className="mt-6">
                <span className="text-4xl font-semibold text-brand-navy">{plan.price}</span>
                {plan.period && <span className="ml-1.5 text-sm text-muted-foreground">{plan.period}</span>}
              </p>
              <ul className="space-y-3 my-8 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-foreground/80">
                    <CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button asChild className="w-full font-semibold" variant={plan.popular ? 'default' : 'outline'} size="lg">
                <Link href="/signup">{plan.cta}</Link>
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Final CTA band ─── */}
      <section className="bg-primary text-primary-foreground overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">Get your team on TaskFlow</h2>
            <p className="mt-3 text-primary-foreground/80 text-lg">Set up in minutes. <em className="font-medium text-primary-foreground">Free forever</em> for small teams.</p>
            <Button asChild size="lg" variant="secondary" className="mt-8 h-12 px-8 font-semibold">
              <Link href="/signup">Get it free <ArrowRight className="ml-2 w-4 h-4" /></Link>
            </Button>
          </div>
          <WorkIllustration className="hidden md:block w-64 lg:w-80 shrink-0" />
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className="bg-muted/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-8 mb-12">
            <div className="col-span-2 md:col-span-1">
              <BrandLogo />
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed max-w-xs">
                Project and issue tracking for <em className="font-medium text-primary">teams that ship</em>.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-brand-navy mb-4 text-sm">Product</h4>
              <ul className="space-y-2.5">
                <li><a href="#features" className="text-sm text-muted-foreground hover:text-primary">Features</a></li>
                <li><a href="#use-cases" className="text-sm text-muted-foreground hover:text-primary">Use cases</a></li>
                <li><a href="#pricing" className="text-sm text-muted-foreground hover:text-primary">Pricing</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-brand-navy mb-4 text-sm">Resources</h4>
              <ul className="space-y-2.5">
                <li><Link href="/user-manual" className="text-sm text-muted-foreground hover:text-primary">User Manual</Link></li>
                <li><Link href="/faq" className="text-sm text-muted-foreground hover:text-primary">FAQs</Link></li>
                <li><Link href="/privacy" className="text-sm text-muted-foreground hover:text-primary">Privacy Policy</Link></li>
                <li><Link href="/cookies" className="text-sm text-muted-foreground hover:text-primary">Cookie Policy</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-border pt-6">
            <p className="text-sm text-muted-foreground">&copy; {new Date().getFullYear()} TaskFlow. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
