import { Metadata } from 'next';
import ForgotPasswordForm from '@/components/auth/ForgotPasswordForm';
import AuthShell from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Forgot Password',
  description: 'Reset your TaskFlow password',
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Can't log in?" subtitle="We'll email you a code to reset your password.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
