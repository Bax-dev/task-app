'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { isMfaChallenge, isVerificationRequired, useLoginMutation } from '@/store/api';
import OTPVerifyForm from './OTPVerifyForm';
import GoogleSignInButton from './GoogleSignInButton';
import MfaChallengeForm from './MfaChallengeForm';
import { Eye, EyeOff } from 'lucide-react';
import { safeRedirect } from '@/lib/utils';

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const prefillEmail = searchParams.get('email') || '';
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // Email first, then password (two steps on one form).
  const [step, setStep] = useState<'email' | 'password'>('email');
  const [login, { isLoading }] = useLoginMutation();
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);

  // Google sign-in for an account with MFA lands here with the challenge in the URL fragment.
  useEffect(() => {
    const readHash = () => {
      const token = new URLSearchParams(window.location.hash.slice(1)).get('mfaToken');
      if (!token) return;
      setMfaToken(token);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    };
    readHash();
    window.addEventListener('hashchange', readHash);
    return () => window.removeEventListener('hashchange', readHash);
  }, []);

  const finishSignIn = () => {
    toast.success('Logged in successfully!');
    window.location.href = safeRedirect(redirect);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'email') {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) setStep('password');
      else toast.error('Enter a valid email address');
      return;
    }
    try {
      const result = await login({ email, password }).unwrap();
      if (isMfaChallenge(result)) {
        setMfaToken(result.mfaToken);
        setPassword('');
        return;
      }
      if (isVerificationRequired(result)) {
        setVerifyEmail(result.email); // password is kept: the code form must send it
        toast.info('Confirm your email to finish signing in. We sent you a code.');
        return;
      }
      finishSignIn();
    } catch (error: any) {
      toast.error(error?.data?.message || error?.message || 'Invalid credentials');
    }
  };

  if (verifyEmail) {
    return (
      <OTPVerifyForm
        email={verifyEmail}
        purpose="verify-email"
        password={password}
        onBack={() => setVerifyEmail(null)}
        onVerified={(result) => {
          setVerifyEmail(null);
          setPassword('');
          if (isMfaChallenge(result)) setMfaToken(result.mfaToken);
          else finishSignIn();
        }}
      />
    );
  }

  if (mfaToken) {
    return <MfaChallengeForm mfaToken={mfaToken} onSignedIn={finishSignIn} onRestart={() => setMfaToken(null)} />;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 w-full">
      {redirect && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
          You&apos;ll continue to your invitation or previous page right after you sign in.
        </div>
      )}

      {step === 'email' ? (
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            className="placeholder:opacity-50"
          />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
            <span className="truncate text-foreground">{email}</span>
            <button
              type="button"
              className="shrink-0 text-primary hover:underline"
              onClick={() => { setStep('email'); setPassword(''); }}
            >
              Change
            </button>
          </div>
          {/* Keeps the email in the form for password managers. */}
          <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoFocus
                disabled={isLoading}
                minLength={8}
                className="pr-10 placeholder:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </>
      )}

      <Button type="submit" className="w-full font-semibold" disabled={isLoading}>
        {step === 'email' ? 'Continue' : isLoading ? 'Logging in...' : 'Log in'}
      </Button>

      <GoogleSignInButton />

      <p className="pt-2 flex items-center justify-center gap-2 text-sm">
        <a href="/forgot-password" className="text-primary hover:underline">Can&apos;t log in?</a>
        <span aria-hidden="true" className="text-muted-foreground">•</span>
        <a href={`/signup${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`} className="text-primary hover:underline">
          Create an account
        </a>
      </p>
    </form>
  );
}
