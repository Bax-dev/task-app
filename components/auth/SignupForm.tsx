'use client';

import { useState, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useAcceptInvitationMutation, useRegisterMutation } from '@/store/api';
import { safeRedirect } from '@/lib/utils';
import GoogleSignInButton from './GoogleSignInButton';
import OTPVerifyForm from './OTPVerifyForm';
import { Eye, EyeOff, Sparkles } from 'lucide-react';

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignupForm() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const prefillEmail = searchParams.get('email') || '';
  const invitedTo = searchParams.get('invitedTo') || '';
  const inviteRole = searchParams.get('inviteRole') || '';
  const inviteToken = useMemo(() => {
    if (!redirect) return null;
    const match = redirect.match(/^\/invite\/([^/?#]+)/);
    return match?.[1] ?? null;
  }, [redirect]);

  // Email first, then name + password. A prefilled email (hero form, invite) skips step one.
  const [step, setStep] = useState<'email' | 'details'>(EMAIL_RE.test(prefillEmail) ? 'details' : 'email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [register, { isLoading }] = useRegisterMutation();
  const [acceptInvitation] = useAcceptInvitationMutation();

  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: '', color: '' };
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    if (score <= 2) return { score, label: 'Weak', color: 'bg-red-500' };
    if (score <= 3) return { score, label: 'Fair', color: 'bg-yellow-500' };
    if (score <= 4) return { score, label: 'Good', color: 'bg-blue-500' };
    return { score, label: 'Strong', color: 'bg-green-500' };
  }, [password]);

  // Same rules as registerSchema on the server.
  const validateDetails = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (name.trim().length < 2) errs.name = 'Enter your full name';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 8) errs.password = 'Password must be at least 8 characters';
    else if (!/[A-Z]/.test(password)) errs.password = 'Password must contain at least one uppercase letter';
    else if (!/[a-z]/.test(password)) errs.password = 'Password must contain at least one lowercase letter';
    else if (!/[0-9]/.test(password)) errs.password = 'Password must contain at least one number';
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'email') {
      if (!EMAIL_RE.test(email.trim())) return setErrors({ email: 'Enter a valid email address' });
      setErrors({});
      setStep('details');
      return;
    }

    const validationErrors = validateDetails();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    try {
      const result = await register({ name: name.trim(), email: email.trim(), password }).unwrap();
      setPendingEmail(result.email);
      toast.success('Check your inbox for a 6-digit code to confirm your email.');
    } catch (error: any) {
      const msg = error?.data?.error || error?.data?.message || error?.message || 'Registration failed';
      if (msg.toLowerCase().includes('email')) {
        setErrors({ email: msg });
        setStep('email');
      } else {
        toast.error(msg);
      }
    }
  };

  // Runs once the emailed code is accepted and the session cookie is set.
  const finishSignup = async () => {
    const next = safeRedirect(redirect);
    if (inviteToken) {
      try {
        await acceptInvitation(inviteToken).unwrap();
        toast.success('Account created and invitation accepted!');
        window.location.href = '/dashboard';
        return;
      } catch (inviteError: any) {
        const status = inviteError?.status;
        const message =
          inviteError?.data?.error ||
          inviteError?.data?.message ||
          inviteError?.message ||
          '';

        // Fall back to the invite page when the fresh session is not ready yet.
        if (status === 401) {
          window.location.href = next;
          return;
        }

        toast.success('Account created successfully!');
        toast.error(message || 'We could not join the organization automatically. Please continue to accept the invitation.');
        window.location.href = next;
        return;
      }
    }

    toast.success('Account created successfully!');
    window.location.href = next;
  };

  if (pendingEmail) {
    return (
      <OTPVerifyForm
        email={pendingEmail}
        purpose="verify-email"
        password={password}
        onBack={() => setPendingEmail(null)}
        onVerified={finishSignup}
      />
    );
  }

  const errorText = (field: keyof FieldErrors) =>
    errors[field] ? <p id={`${field}-error`} className="text-xs text-red-500">{errors[field]}</p> : null;
  const errorClass = (field: keyof FieldErrors) => (errors[field] ? 'border-red-500 focus-visible:ring-red-500' : '');

  return (
    <form onSubmit={handleSubmit} className="space-y-4 w-full" noValidate>
      {inviteToken && invitedTo && (
        <div className="rounded-md border border-primary/30 bg-primary/5 p-3 flex items-start gap-3">
          <Sparkles className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
          <p className="text-sm text-foreground">
            You&apos;re joining <span className="font-semibold">{invitedTo}</span>
            {inviteRole ? <> as a {inviteRole.toLowerCase()}</> : null}. Finish signing up to accept the invitation.
          </p>
        </div>
      )}

      {step === 'email' ? (
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className={`placeholder:opacity-50 ${errorClass('email')}`}
          />
          {errorText('email')}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
            <span className="truncate text-foreground">{email}</span>
            {/* Invite emails are locked to the invited address. */}
            {!inviteToken && (
              <button type="button" className="shrink-0 text-primary hover:underline" onClick={() => setStep('email')}>
                Change
              </button>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              autoComplete="name"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              disabled={isLoading}
              maxLength={100}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? 'name-error' : undefined}
              className={`placeholder:opacity-50 ${errorClass('name')}`}
            />
            {errorText('name')}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                aria-invalid={!!errors.password}
                aria-describedby="password-hint"
                className={`pr-10 placeholder:opacity-50 ${errorClass('password')}`}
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
            {errors.password ? (
              <p id="password-hint" className="text-xs text-red-500">{errors.password}</p>
            ) : password ? (
              <div id="password-hint" className="flex items-center gap-2">
                <div className="flex gap-1 flex-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className={`h-1 flex-1 rounded-full ${i < passwordStrength.score ? passwordStrength.color : 'bg-muted'}`} />
                  ))}
                </div>
                <span className="text-xs text-muted-foreground w-12 text-right">{passwordStrength.label}</span>
              </div>
            ) : (
              <p id="password-hint" className="text-xs text-muted-foreground">At least 8 characters, with an uppercase letter and a number.</p>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            By signing up, you agree to the <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a>.
          </p>
        </>
      )}

      <Button type="submit" className="w-full font-semibold" disabled={isLoading}>
        {step === 'email' ? 'Sign up' : isLoading ? 'Creating account...' : 'Create account'}
      </Button>

      <GoogleSignInButton />

      <p className="pt-2 text-center text-sm">
        <a href={`/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`} className="text-primary hover:underline">
          Already have an account? Log in
        </a>
      </p>
    </form>
  );
}
