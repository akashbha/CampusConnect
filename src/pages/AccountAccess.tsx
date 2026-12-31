import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { KeyRound, Mail, UserPlus } from 'lucide-react';
import { api } from '../api/client';

export default function AccountAccess({ invite = false }: { invite?: boolean }) {
  const location = useLocation();
  const isLink = location.pathname === '/account-access';
  const [token] = useState(() => isLink ? window.location.hash.slice(1) : '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (isLink && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, [isLink]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError(''); setMessage('');
    if (isLink && values.password !== values.confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const response = await api.post(invite ? '/institution/faculty-invites' : isLink ? '/auth/account-link' : '/auth/recovery', { ...values, ...(isLink ? { token } : {}) });
      if (!response.success) throw new Error(response.error?.message || 'Unable to complete the request.');
      setMessage(invite ? 'Invitation sent. The link expires in 48 hours.' : isLink ? 'Password saved. You can now sign in.' : 'If an eligible account exists, a recovery email has been sent.');
      setDone(true);
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }

  const Icon = invite ? UserPlus : isLink ? KeyRound : Mail;
  const fieldClass = 'mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 focus:outline-brand-600';
  return <main className={`min-h-screen px-4 py-10 flex items-center justify-center ${invite ? 'campus-app invite-page' : 'bg-[#f6f5ed]'}`}>
    <section className="w-full max-w-md rounded-2xl border border-brand-900/15 bg-white p-6 sm:p-8 shadow-sm">
      <div className="mb-5 inline-flex rounded-xl bg-brand-100 p-3 text-brand-800"><Icon size={24} /></div>
      <p className="text-sm font-semibold text-brand-700">Campus Connect</p>
      <h1 className="mt-2 text-2xl font-semibold text-brand-950">{invite ? 'Invite a faculty member' : isLink ? 'Set your password' : 'Recover your account'}</h1>
      <p className="mt-3 mb-6 text-sm leading-6 text-slate-600">{invite ? 'Your colleague will receive a link to create their faculty account.' : isLink ? 'Choose a unique password between 12 and 72 characters.' : 'Enter your account email to request a password reset link.'}</p>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="mb-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">{message}</p>}
      {isLink && !token && !done && <p role="alert" className="text-sm text-red-800">This link is missing its token. Open the full link from your email or request a new one.</p>}
      {!done && (!isLink || token) && <form onSubmit={submit} className="space-y-4">
        {invite && <><label className="block text-sm font-semibold">Full name<input required name="name" maxLength={120} className={fieldClass} /></label><label className="block text-sm font-semibold">Department<input required name="department" maxLength={120} className={fieldClass} /></label></>}
        {!isLink && <label className="block text-sm font-semibold">Email<input required type="email" name="email" autoComplete="email" className={fieldClass} /></label>}
        {isLink && <><label className="block text-sm font-semibold">New password<input required type="password" name="password" autoComplete="new-password" minLength={12} maxLength={72} className={fieldClass} /></label><label className="block text-sm font-semibold">Confirm password<input required type="password" name="confirm" autoComplete="new-password" minLength={12} maxLength={72} className={fieldClass} /></label></>}
        <button disabled={busy} className="w-full rounded-xl bg-brand-700 p-3 font-semibold text-white hover:bg-brand-800 disabled:opacity-60">{busy ? 'Please wait…' : invite ? 'Send invitation' : isLink ? 'Save password' : 'Send recovery email'}</button>
      </form>}
      <div className="mt-6 flex flex-wrap gap-4 text-sm font-semibold text-brand-700">
        {invite && done && <button className="underline" onClick={() => { setDone(false); setMessage(''); }}>Invite another</button>}
        {isLink && !done && <Link className="underline" to="/recover-account">Request recovery</Link>}
        <Link className="underline" to={invite ? '/institution/dashboard' : '/login'}>{invite ? 'Back to dashboard' : 'Back to sign in'}</Link>
      </div>
    </section>
  </main>;
}
