import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import LandingNav from '@/components/landing/LandingNav';

export const metadata = {
  title: 'Cookie Policy',
  description: 'The cookies TaskFlow uses and why.',
  alternates: { canonical: '/cookies' },
};

const LAST_UPDATED = 'December 1, 2026';

// Keep in sync with lib/auth/constants.ts and the cookie options in lib/auth.
const cookies = [
  { name: 'session', purpose: 'Keeps you signed in for the current visit.', duration: '15 minutes' },
  { name: 'refresh_token', purpose: 'Renews your sign-in without asking for your password again. Sent only to our sign-in endpoints.', duration: '30 days' },
  { name: 'refresh_session', purpose: 'Tells the app a renewable sign-in exists. Holds no account data.', duration: '30 days' },
  { name: 'google_oauth_state', purpose: 'Protects "Continue with Google" against forged sign-in requests. Set only during Google sign-in.', duration: '10 minutes' },
];

const sections: { title: string; paragraphs: string[] }[] = [
  {
    title: 'What cookies are',
    paragraphs: [
      'Cookies are small text files a website stores in your browser. TaskFlow uses them only to sign you in and keep your account secure.',
    ],
  },
  {
    title: 'What we do not use',
    paragraphs: [
      'We do not use analytics, advertising or third-party tracking cookies, and we do not sell cookie data. Your theme and other preferences are saved to your account, not in browser storage.',
    ],
  },
  {
    title: 'Third-party cookies',
    paragraphs: [
      'If you choose "Continue with Google", Google may set its own cookies on its sign-in pages. Those are covered by Google\'s privacy policy, not this one.',
    ],
  },
  {
    title: 'Managing cookies',
    paragraphs: [
      'You can block or delete cookies in your browser settings. All the cookies above are strictly necessary, so if you block them you will not be able to sign in. Signing out removes them.',
    ],
  },
  {
    title: 'Changes to this policy',
    paragraphs: [
      'If we add cookies, we will update this page and the date at the top. If we ever add non-essential cookies, we will ask for your consent first.',
    ],
  },
];

export default function CookiePolicyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary">
      <LandingNav />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-12">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4">Cookie Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>
        </div>

        <div className="space-y-10">
          <section>
            <h2 className="text-2xl font-bold text-foreground mb-3">Cookies we use</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              Every cookie TaskFlow sets is strictly necessary for signing in. They are first-party, cannot be read by
              page scripts, and are sent only over secure connections.
            </p>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Cookie</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Purpose</th>
                    <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">Expires after</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-muted-foreground">
                  {cookies.map((c) => (
                    <tr key={c.name}>
                      <td className="px-4 py-3 font-mono text-foreground whitespace-nowrap">{c.name}</td>
                      <td className="px-4 py-3 leading-relaxed">{c.purpose}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{c.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-2xl font-bold text-foreground mb-3">{section.title}</h2>
              {section.paragraphs.map((p) => (
                <p key={p} className="text-muted-foreground leading-relaxed mb-3">{p}</p>
              ))}
            </section>
          ))}

          <p className="text-muted-foreground leading-relaxed">
            For how we handle your data more broadly, see our{' '}
            <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
