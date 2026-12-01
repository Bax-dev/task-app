import { Suspense } from 'react';
import { Metadata } from 'next';
import SignupForm from '@/components/auth/SignupForm';
import AuthShell from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Sign Up',
  description: 'Create your TaskFlow account',
  alternates: { canonical: '/signup' },
};

export default function SignupPage() {
  return (
    <AuthShell title="Sign up to continue">
      <Suspense fallback={null}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
