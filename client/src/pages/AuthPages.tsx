/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { Suspense, lazy, useState } from 'react';
import { Link, useLocation, useRoute } from 'wouter';
import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { useKiviAuth } from '../contexts/AuthContext';
import { apiFetch, ApiError } from '../lib/api';
import { Credit, FloatingWhatsApp, KiviLogo } from '../components/kivi/Credit';

const ListeningField3D = lazy(() =>
  import('../components/kivi/ListeningField3D').then((m) => ({ default: m.ListeningField3D })),
);

const DEMO_ACCOUNTS = [
  { email: 'owner@voiceworks.demo', label: 'Owner', desc: 'Full agency access' },
  { email: 'qa@voiceworks.demo', label: 'QA lead', desc: 'Evaluations, tests, incidents' },
  { email: 'reviewer@voiceworks.demo', label: 'Reviewer', desc: 'Replay & overrides' },
  { email: 'dev@voiceworks.demo', label: 'Developer', desc: 'Webhooks, no audio playback' },
  { email: 'client@smilepoint.demo', label: 'Client viewer', desc: 'Smile Point Dental only' },
  { email: 'admin@kivi.demo', label: 'Platform admin', desc: 'Admin console' },
];

function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex flex-col">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-6 flex flex-col justify-between p-6 md:p-12 max-w-[540px] w-full mx-auto">
          <div>
            <Link href="/">
              <KiviLogo size="md" showKannada />
            </Link>
            <h1 className="type-h1 text-[var(--ink)] mt-8">{title}</h1>
            <p className="type-body-sm text-[var(--ink-2)] mt-1">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          <div className="pt-8 mt-8 border-t border-[var(--line)]">
            <Credit />
          </div>
        </div>

        <div className="hidden lg:flex lg:col-span-6 bg-[var(--surface)] border-l border-[var(--line)] p-12 flex-col justify-between">
          <div>
            <span className="type-label text-[var(--primary)]">Quiet control room</span>
            <h2 className="type-h1 text-[var(--ink)] mt-2 max-w-md">
              Every call scored, redacted, and ready to replay.
            </h2>
            <p className="type-body-sm text-[var(--ink-2)] mt-2 max-w-md">
              VoiceWorks Studio monitors Smile Point Dental, Malnad Hill Stays, and QuickFix Appliances across English, Kannada, and Hindi.
            </p>
          </div>
          <Suspense fallback={<div className="h-[380px] rounded-[var(--radius-lg)] bg-[var(--paper)]" />}>
            <ListeningField3D mode="drift" className="w-full h-[380px]" />
          </Suspense>
          <div className="type-body-sm text-[var(--ink-2)]">
            Demo password for all seeded accounts: <code className="font-mono text-[var(--ink)]">Demo@12345</code>
          </div>
        </div>
      </div>
      <FloatingWhatsApp />
    </div>
  );
}

export function LoginPage() {
  const { login, demoMode } = useKiviAuth();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('owner@voiceworks.demo');
  const [password, setPassword] = useState('Demo@12345');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(email, password);
      setLocation(u.platformRole === 'platform_admin' ? '/admin' : '/app');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Demo@12345');
    setError('');
    setBusy(true);
    try {
      const u = await login(demoEmail, 'Demo@12345');
      setLocation(u.platformRole === 'platform_admin' ? '/admin' : '/app');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Sign in to Kivi" subtitle="Use your workspace email and password or try a seeded demo role.">
      {demoMode && (
        <div className="mb-6 p-4 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)]">
          <div className="type-label text-[var(--ink-2)] mb-2.5">Try a demo account (one click)</div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={busy}
                onClick={() => quickLogin(acc.email)}
                className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] hover:border-[var(--primary)] text-left transition-colors"
              >
                <div className="type-body-sm font-semibold text-[var(--ink)]">{acc.label}</div>
                <div className="text-[11px] text-[var(--ink-2)] truncate">{acc.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={submit} className="flex flex-col gap-4">
        {error && (
          <div role="alert" className="p-3 rounded-[var(--radius-sm)] bg-[var(--failing)]/15 border border-[var(--failing)]/40 text-[var(--failing)] type-body-sm">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="login-email" className="block type-label text-[var(--ink-2)] mb-1.5">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="type-label text-[var(--ink-2)]">
              Password
            </label>
            <Link href="/forgot-password" className="type-label text-[var(--primary)] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Lock className="w-4 h-4" />
          <span>{busy ? 'Signing in...' : 'Sign in'}</span>
        </button>
        <p className="type-body-sm text-[var(--ink-2)] text-center">
          New agency or business?{' '}
          <Link href="/signup" className="text-[var(--primary)] font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function SignupPage() {
  const { refresh } = useKiviAuth();
  const [, setLocation] = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orgName, setOrgName] = useState('');
  const [orgKind, setOrgKind] = useState<'agency' | 'business'>('agency');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiFetch('/api/v1/auth/signup', {
        method: 'POST',
        json: { name, email, orgName, orgKind, password },
      });
      await refresh();
      setLocation('/app');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your Kivi workspace" subtitle="Demo plan, no billing. Start monitoring voice agents in minutes.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        {error && (
          <div role="alert" className="p-3 rounded-[var(--radius-sm)] bg-[var(--failing)]/15 border border-[var(--failing)]/40 text-[var(--failing)] type-body-sm">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="su-name" className="block type-label text-[var(--ink-2)] mb-1.5">Your name</label>
          <input id="su-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
        </div>
        <div>
          <label htmlFor="su-org" className="block type-label text-[var(--ink-2)] mb-1.5">Organisation name</label>
          <input id="su-org" required value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
        </div>
        <div>
          <label htmlFor="su-kind" className="block type-label text-[var(--ink-2)] mb-1.5">Workspace type</label>
          <select id="su-kind" value={orgKind} onChange={(e) => setOrgKind(e.target.value as 'agency' | 'business')} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm">
            <option value="agency">Voice AI agency (multiple clients)</option>
            <option value="business">Single business</option>
          </select>
        </div>
        <div>
          <label htmlFor="su-email" className="block type-label text-[var(--ink-2)] mb-1.5">Work email</label>
          <input id="su-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
        </div>
        <div>
          <label htmlFor="su-pw" className="block type-label text-[var(--ink-2)] mb-1.5">Password (min 10 chars, letter + number)</label>
          <input id="su-pw" type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
        </div>
        <button type="submit" disabled={busy} className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold inline-flex items-center justify-center gap-2">
          <span>{busy ? 'Creating workspace...' : 'Create workspace'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <p className="type-body-sm text-[var(--ink-2)] text-center">
          Already have an account? <Link href="/login" className="text-[var(--primary)] font-semibold hover:underline">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [demoUrl, setDemoUrl] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ ok: boolean; demoResetUrl?: string }>('/api/v1/auth/forgot-password', {
      method: 'POST',
      json: { email },
    });
    setSent(true);
    setDemoUrl(res.demoResetUrl ?? null);
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your account email to receive a single-use 30-minute reset link.">
      {sent ? (
        <div className="p-4 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[var(--good)] type-body-sm font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            <span>Reset link created</span>
          </div>
          <p className="type-body-sm text-[var(--ink-2)]">
            If that email is registered, a reset email has been logged in the simulated outbox.
          </p>
          {demoUrl && (
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)]">
              <div className="type-label text-[var(--review)] mb-1">Demo mode: this link would be emailed.</div>
              <Link href={demoUrl} className="type-body-sm text-[var(--primary)] underline break-all">
                {demoUrl}
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="fp-email" className="block type-label text-[var(--ink-2)] mb-1.5">Email address</label>
            <input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
          </div>
          <button type="submit" className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold">
            Send reset link
          </button>
          <Link href="/login" className="type-body-sm text-[var(--primary)] text-center hover:underline">Back to sign in</Link>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [, params] = useRoute('/reset-password/:token');
  const [, setLocation] = useLocation();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/v1/auth/reset-password', {
        method: 'POST',
        json: { token: params?.token, password },
      });
      setLocation('/login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reset failed.');
    }
  };

  return (
    <AuthLayout title="Choose a new password" subtitle="Minimum 10 characters with a letter and a number.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        {error && <div role="alert" className="p-3 rounded bg-[var(--failing)]/15 text-[var(--failing)] type-body-sm">{error}</div>}
        <div>
          <label htmlFor="rp-pw" className="block type-label text-[var(--ink-2)] mb-1.5">New password</label>
          <input id="rp-pw" type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
        </div>
        <button type="submit" className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold">
          Update password
        </button>
      </form>
    </AuthLayout>
  );
}

export function InvitePage() {
  const [, params] = useRoute('/invite/:token');
  const [, setLocation] = useLocation();
  const { refresh } = useKiviAuth();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/v1/auth/invites/${params?.token}/accept`, {
        method: 'POST',
        json: { name, password },
      });
      await refresh();
      setLocation('/app');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not accept invite.');
    }
  };

  return (
    <AuthLayout title="Accept workspace invite" subtitle="Set your name and password to join the team on Kivi.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        {error && <div role="alert" className="p-3 rounded bg-[var(--failing)]/15 text-[var(--failing)] type-body-sm">{error}</div>}
        <div>
          <label htmlFor="inv-name" className="block type-label text-[var(--ink-2)] mb-1.5">Your full name</label>
          <input id="inv-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
        </div>
        <div>
          <label htmlFor="inv-pw" className="block type-label text-[var(--ink-2)] mb-1.5">Create password (10+ chars)</label>
          <input id="inv-pw" type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] type-body-sm" />
        </div>
        <button type="submit" className="h-10 px-4 rounded-[var(--radius-md)] bg-[var(--primary)] text-[var(--on-primary)] type-body-sm font-semibold">
          Accept &amp; sign in
        </button>
      </form>
    </AuthLayout>
  );
}
