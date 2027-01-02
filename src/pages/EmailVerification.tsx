import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';

export function EmailVerification({ confirm = false }: { confirm?: boolean }) {
  const location = useLocation();
  const [token] = useState(() => confirm ? window.location.hash.slice(1) : '');
  const [email, setEmail] = useState(() => (location.state as { email?: string } | null)?.email || '');
  const [sent, setSent] = useState(() => (location.state as { sent?: boolean } | null)?.sent);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retryAt, setRetryAt] = useState(() => (location.state as { sent?: boolean } | null)?.sent ? Date.now() + 60000 : 0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (confirm && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, [confirm]);
  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || remaining) return;
    setBusy(true); setError('');
    const result = confirm
      ? await api.post('/auth/verify-student-email', { token })
      : await api.post('/auth/email-verification/resend', { email: email.trim() });
    if (result.success) {
      if (confirm) setDone(true);
      else { setSent(true); const time = Date.now(); setNow(time); setRetryAt(time + 60000); }
    } else {
      setError(result.error?.message || 'Please try again.');
      if (result.error?.code === 'RESEND_COOLDOWN' || result.error?.code === 'RATE_LIMITED') {
        const seconds = result.error.retryAfterSeconds || (result.error.code === 'RATE_LIMITED' ? 900 : 60);
        const time = Date.now(); setNow(time); setRetryAt(time + seconds * 1000);
      }
    }
    setBusy(false);
  }
  const Icon = done ? CheckCircle2 : confirm ? ShieldCheck : Mail;
  return <main className="min-h-screen bg-[#f6f5ed] px-4 py-10 flex items-center justify-center">
    <section className="w-full max-w-md rounded-2xl border border-brand-900/15 bg-white p-6 sm:p-8 shadow-sm">
      <div className="mb-5 inline-flex rounded-xl bg-brand-100 p-3 text-brand-800"><Icon size={24} /></div>
      <p className="text-sm font-semibold text-brand-700">Campus Connect</p>
      <h1 className="mt-2 text-2xl font-semibold text-brand-950">{done ? 'Email verified' : confirm ? 'Verify your email' : 'Check your email'}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">{done ? 'Your student account is ready. Sign in to continue.' : confirm ? 'Confirm your institutional email to activate your student account.' : sent === false ? 'Email delivery is unavailable in this environment. Contact your administrator or try again when email is configured.' : sent ? 'If an eligible account exists, a verification link has been sent. Check your inbox and spam folder.' : 'Enter your institutional email to request a new verification link.'}</p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {confirm && !token && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">This link is missing its token. Open the full link from your email or request a new one.</p>}
      {confirm && !done && token && <form onSubmit={submit} className="mt-5"><button disabled={busy} className="w-full rounded-xl bg-brand-700 px-4 py-3 font-semibold text-white hover:bg-brand-800 disabled:opacity-60">{busy ? 'Verifying…' : 'Confirm email'}</button></form>}
      {!confirm && <form onSubmit={submit} className="mt-5 space-y-3">
        <label className="block text-sm font-semibold text-slate-800">Institutional email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" /></label>
        <button disabled={busy || remaining > 0} className="w-full rounded-xl bg-brand-700 px-4 py-3 font-semibold text-white hover:bg-brand-800 disabled:opacity-60">{busy ? 'Sending…' : remaining ? `Try again in ${remaining}s` : 'Resend verification email'}</button>
      </form>}
      <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold text-brand-700">
        <Link to="/student/login" className="underline">Student sign in</Link>
        {confirm && !done && <Link to="/check-email" className="underline">Request a new link</Link>}
      </div>
    </section>
  </main>;
}
