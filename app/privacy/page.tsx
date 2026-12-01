import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import LandingNav from '@/components/landing/LandingNav';

export const metadata = {
  title: 'Privacy Policy',
  description: 'How TaskFlow collects, uses and protects your data.',
  alternates: { canonical: '/privacy' },
};

const LAST_UPDATED = 'December 1, 2026';

const sections: { title: string; intro?: string; items?: string[]; paragraphs?: string[] }[] = [
  {
    title: 'Information we collect',
    items: [
      'Account details: your name, email address and password (stored only as a secure hash). If you sign in with Google, we receive your name, email and profile picture from Google.',
      'Workspace content: organizations, spaces, projects, tasks, comments, notes, reports, files you upload and other content you or your team create.',
      'Usage and security data: activity logs of actions taken in your workspace, and technical data such as IP address and browser type used to keep accounts secure.',
      'Preferences: settings such as theme, dashboard layout and notification choices.',
    ],
  },
  {
    title: 'How we use your information',
    items: [
      'To provide and run TaskFlow, including syncing your workspace in real time.',
      'To send account emails such as verification codes, password resets, invitations, notifications and reminders.',
      'To protect your account, including two-factor authentication and detecting misuse.',
      'To produce results when you choose to use AI features.',
    ],
    paragraphs: ['We do not sell your personal information, and we do not use your content for advertising.'],
  },
  {
    title: 'Service providers',
    intro: 'We share data only with providers that help us run TaskFlow, and only as needed for that purpose:',
    items: [
      'Amazon Web Services: file storage and AI processing (Amazon Bedrock). Content sent to AI features is used only to generate your result and is not used to train models.',
      'Resend: delivery of transactional emails.',
      'Google: sign-in, if you choose "Continue with Google".',
    ],
  },
  {
    title: 'Who can see your data',
    paragraphs: [
      'Workspace content is visible only to members of the organization that owns it, according to their role (Admin, Member or Guest). Organization admins can manage members and see activity within their organization.',
    ],
  },
  {
    title: 'Cookies',
    paragraphs: [
      'We use essential cookies to keep you signed in and secure your session. We do not use advertising or third-party tracking cookies. Our Cookie Policy at /cookies lists each cookie and how long it lasts.',
    ],
  },
  {
    title: 'Data security',
    paragraphs: [
      'Data is sent over encrypted connections, passwords are hashed, and you can turn on two-factor authentication. No system is perfectly secure, but we work to protect your information.',
    ],
  },
  {
    title: 'Data retention and your rights',
    paragraphs: [
      'We keep your data while your account is active. You can view and update your profile in Settings at any time. You may ask us to access, correct, export or delete your personal data, and we will respond as required by applicable law.',
    ],
  },
  {
    title: 'Children',
    paragraphs: ['TaskFlow is not intended for children under 16, and we do not knowingly collect their data.'],
  },
  {
    title: 'Changes to this policy',
    paragraphs: [
      'We may update this policy from time to time. We will change the date at the top of this page and, for significant changes, notify you by email or in the app.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary">
      <LandingNav />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-12">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
        </div>

        <div className="space-y-10">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-2xl font-bold text-foreground mb-3">{section.title}</h2>
              {section.intro && <p className="text-muted-foreground leading-relaxed mb-3">{section.intro}</p>}
              {section.items && (
                <ul className="list-disc pl-5 space-y-2 text-muted-foreground leading-relaxed mb-3">
                  {section.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
              {section.paragraphs?.map((p) => (
                <p key={p} className="text-muted-foreground leading-relaxed mb-3">{p}</p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
