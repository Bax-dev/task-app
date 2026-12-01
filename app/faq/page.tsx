import Link from 'next/link';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import LandingNav from '@/components/landing/LandingNav';

export const metadata = {
  title: 'FAQs',
  description: 'Answers to common questions about TaskFlow accounts, teams, pricing, security and data.',
  alternates: { canonical: '/faq' },
};

const groups = [
  {
    title: 'Getting started',
    faqs: [
      {
        q: 'What is TaskFlow?',
        a: 'TaskFlow is a project management app for teams. Work is organized as Organization > Space > Project > Task, with boards, sprints, calendars, dashboards, reports and automations on top.',
      },
      {
        q: 'How do I sign up?',
        a: 'Click "Get Started Free" and register with your email and password, or continue with Google. Email sign-ups confirm their address with a one-time code.',
      },
      {
        q: 'How do I invite my team?',
        a: 'Open your organization and choose Invite. Each person gets an email invitation link. Pending invitations can be resent or revoked at any time.',
      },
    ],
  },
  {
    title: 'Pricing',
    faqs: [
      {
        q: 'Is TaskFlow free?',
        a: 'Yes. The Free plan costs ₦0 forever. Pro is ₦3,500 per month for your whole organisation, not per user, and Enterprise is priced to fit larger teams. See the pricing section on the home page for what each plan includes.',
      },
    ],
  },
  {
    title: 'Teams and permissions',
    faqs: [
      {
        q: 'What roles are there?',
        a: 'Each organization has Admins (full control), Members (create and edit) and Guests (view only). Your role applies per organization, so you can be an Admin in one and a Guest in another.',
      },
      {
        q: 'Who can see my projects and tasks?',
        a: 'Only members of the organization that owns them. Data is scoped to organizations; people outside it cannot see your work.',
      },
    ],
  },
  {
    title: 'Security and account',
    faqs: [
      {
        q: 'Does TaskFlow support two-factor authentication?',
        a: 'Yes. Turn on two-factor authentication in Settings using an authenticator app. You also get recovery codes to use if you lose your device. Keep them somewhere safe.',
      },
      {
        q: 'I forgot my password. What now?',
        a: 'Use "Forgot password" on the login page. We will email you a link to set a new one.',
      },
    ],
  },
  {
    title: 'AI features',
    faqs: [
      {
        q: 'What do the AI features do?',
        a: 'AI can suggest tasks, break a task into subtasks, summarize content and answer questions in chat. They only run when you use them.',
      },
      {
        q: 'Is my data used to train AI models?',
        a: 'No. When you use an AI feature, the relevant content is sent to our AI provider (Amazon Bedrock) only to produce your result. It is not used to train models.',
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary">
      <LandingNav />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-12">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4">Frequently Asked Questions</h1>
          <p className="text-lg text-muted-foreground">
            Can&apos;t find your answer? Read the{' '}
            <Link href="/user-manual" className="text-primary hover:underline">User Manual</Link>.
          </p>
        </div>

        <div className="space-y-12">
          {groups.map((group) => (
            <section key={group.title}>
              <h2 className="text-2xl font-bold text-foreground mb-4">{group.title}</h2>
              <div className="space-y-3">
                {group.faqs.map((faq) => (
                  <details key={faq.q} className="group bg-card border border-border rounded-xl p-5">
                    <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-semibold text-foreground">
                      {faq.q}
                      <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="mt-3 text-muted-foreground leading-relaxed">{faq.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
