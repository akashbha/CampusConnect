import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

export default function AccountAccess({ invite = false }: { invite?: boolean }) {
  const [token] = useState(() => window.location.hash.slice(1));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage(''); setBusy(true);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (token && values.password !== values.confirm) { setError('Passwords do not match.'); setBusy(false); return; }
    try {
      const response = await api.post(invite ? '/institution/faculty-invites' : token ? '/auth/account-link' : '/auth/recovery', { ...values, token });
      if (!response.success) throw new Error(response.error?.message || 'Unable to complete the request.');
      setMessage(invite ? 'Invitation sent. The link expires in 48 hours.' : token ? 'Password saved. You can now sign in.' : 'If an eligible account exists, a recovery email has been sent.');
      setDone(true);
      if (token) window.history.replaceState(null, '', window.location.pathname);
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-slate-50 p-5 flex items-center justify-center"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
    <h1 className="text-2xl text-slate-900 font-semibold">{invite ? 'Invite a faculty member' : token ? 'Set your password' : 'Recover your account'}</h1>
    <p className="mt-3 mb-6 text-sm text-slate-600">{invite ? 'Your colleague will receive a link to create their faculty account.' : token ? 'Choose a unique password between 12 and 72 characters.' : 'Enter your account email to receive a password reset link.'}</p>
    {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="mb-4 text-sm text-emerald-700">{message}</p>}
    {!done && <form onSubmit={submit} className="space-y-4">
      {invite && <><label className="block text-sm">Full name<input required name="name" maxLength={120} className="mt-1 w-full border rounded-lg p-3" /></label><label className="block text-sm">Department<input required name="department" maxLength={120} className="mt-1 w-full border rounded-lg p-3" /></label></>}
      {!token && <label className="block text-sm">Email<input required type="email" name="email" autoComplete="email" className="mt-1 w-full border rounded-lg p-3" /></label>}
      {token && <><label className="block text-sm">New password<input required type="password" name="password" autoComplete="new-password" minLength={12} maxLength={72} className="mt-1 w-full border rounded-lg p-3" /></label><label className="block text-sm">Confirm password<input required type="password" name="confirm" autoComplete="new-password" minLength={12} maxLength={72} className="mt-1 w-full border rounded-lg p-3" /></label></>}
      <button disabled={busy} className="w-full rounded-lg bg-emerald-700 text-white p-3 disabled:opacity-50">{busy ? 'Please wait…' : invite ? 'Send invitation' : token ? 'Save password' : 'Send recovery email'}</button>
    </form>}
    <Link className="inline-block mt-6 text-sm text-emerald-700 underline" to={invite ? '/institution/dashboard' : '/login'}>{invite ? 'Back to dashboard' : 'Back to sign in'}</Link>
  </section></main>;
}
