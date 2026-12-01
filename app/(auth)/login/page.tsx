import { Suspense } from 'react';
import { Metadata } from 'next';
import LoginForm from '@/components/auth/LoginForm';
import AuthShell from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Log In',
  description: 'Log in to your TaskFlow account',
  alternates: { canonical: '/login' },
};

export default function LoginPage() {
  return (
    <AuthShell title="Log in to continue">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
