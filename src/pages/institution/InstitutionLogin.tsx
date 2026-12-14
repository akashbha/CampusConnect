import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Building2, Mail, Lock, ArrowRight, AlertCircle, Sparkles, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { UserAvatar } from '../../components/common/UserAvatar';

export default function InstitutionLogin() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mismatchData, setMismatchData] = useState<{ message: string; suggestedRoute: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const { login, demoAccounts, switchDemoAccount } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/institution/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMismatchData(null);

    const res = await login(identifier, password, 'COLLEGE_ADMIN');
    setLoading(false);

    if (res.success) {
      navigate(from, { replace: true });
    } else {
      if (res.actualRole && res.suggestedRoute) {
        setMismatchData({
          message: res.error || 'Role mismatch',
          suggestedRoute: res.suggestedRoute,
        });
      } else {
        setError(res.error || 'Invalid administrator credentials. Please verify your institutional email.');
      }
    }
  };

  const handleQuickDemo = async (accountId: string) => {
    setLoading(true);
    setError(null);
    setMismatchData(null);
    const ok = await switchDemoAccount(accountId);
    setLoading(false);
    if (ok) {
      navigate('/institution/dashboard', { replace: true });
    } else {
      setError('Unable to sign in with demo account. Please try again or enter credentials below.');
    }
  };

  const adminDemos = demoAccounts.filter((a) => a.role === 'COLLEGE_ADMIN' || a.role === 'ADMIN');

  return (
    <div className="min-h-screen relative overflow-hidden bg-slate-900/5 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Ambient Aurora Gradient Orbs for Frosted Glass Depth */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-10 left-10 w-96 h-96 rounded-full bg-purple-500/20 blur-[120px]" />
        <div className="absolute bottom-10 right-10 w-[30rem] h-[30rem] rounded-full bg-blue-500/20 blur-[130px]" />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-6 flex flex-col items-center">
        <Link to="/login" className="inline-flex items-center justify-center mb-4 group" title="Return to Portal Selection">
          <div className="p-3 bg-white/30 backdrop-blur-xl rounded-2xl border border-white/40 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] group-hover:scale-105 group-hover:bg-white/40 transition-all">
            <img
              src="/rvce-logo.png"
              alt="R.V. College of Engineering Logo"
              className="w-14 h-14 object-contain"
            />
          </div>
        </Link>
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-white/25 backdrop-blur-md border border-white/35 text-purple-900 rounded-full text-xs font-bold uppercase tracking-wider mb-2 shadow-xs">
          <Building2 className="w-3.5 h-3.5 text-purple-600" />
          Institution / Principal Portal
        </div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight">Institution Sign In</h2>
        <p className="mt-1 text-sm text-slate-700 font-medium">
          Campus-wide collaboration governance & interdisciplinary analytics
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white/25 backdrop-blur-xl py-8 px-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.12)] rounded-3xl border border-white/30">
          {/* 1-Click Demo Admin Frosted Pill Box */}
          {adminDemos.length > 0 && (
            <div className="mb-6 p-4 rounded-2xl bg-white/30 backdrop-blur-md border border-white/35 shadow-xs">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-extrabold text-purple-950 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  1-Click Demo Principal / Admin
                </span>
                <Link to="/demo-login" className="text-[11px] font-bold text-purple-700 hover:underline">
                  Credentials
                </Link>
              </div>
              <div className="space-y-2">
                {adminDemos.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => handleQuickDemo(demo.id)}
                    className="w-full flex items-center justify-between p-2.5 bg-white/40 hover:bg-white/60 backdrop-blur-md rounded-xl border border-white/40 text-left transition-all hover:shadow-xs hover:-translate-y-0.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar
                        src={demo.avatar}
                        name={demo.name}
                        role={demo.role}
                        id={demo.id}
                        className="w-8 h-8 rounded-xl shrink-0 border border-white/40 shadow-2xs"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{demo.name}</p>
                        <p className="text-[10px] text-slate-600 font-semibold truncate">{demo.designation || 'College Head'}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-extrabold text-purple-800 bg-purple-500/15 px-2.5 py-0.5 rounded-lg border border-purple-400/30">
                      Sign In
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Role Mismatch Warning */}
          {mismatchData && (
            <div className="mb-5 p-4 rounded-2xl bg-amber-500/15 backdrop-blur-md border border-amber-400/30 text-amber-950 text-xs shadow-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{mismatchData.message}</p>
                  <Link
                    to={mismatchData.suggestedRoute}
                    className="mt-2 inline-flex items-center gap-1 font-bold text-amber-900 bg-amber-200/80 px-2.5 py-1 rounded-lg hover:bg-amber-200 shadow-2xs"
                  >
                    <span>Proceed to your portal</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 bg-rose-500/15 backdrop-blur-md text-rose-950 p-3.5 rounded-2xl text-xs font-bold border border-rose-400/30 flex items-center gap-2 shadow-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-black text-slate-800 uppercase tracking-wider mb-1.5">
                Institutional Admin Email or Staff ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-slate-500" />
                </div>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="block w-full pl-10 pr-3.5 py-2.5 bg-white/40 focus:bg-white/70 backdrop-blur-md border border-white/35 rounded-xl text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-transparent transition-all font-semibold text-slate-900 shadow-inner"
                  placeholder="e.g. principal@apex.edu, PRIN-ADM-001, or principal@rvce.edu.in"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-black text-slate-800 uppercase tracking-wider">
                  Password
                </label>
                <span className="text-[11px] text-slate-600 font-mono font-semibold">Demo: Principal@123</span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="h-4 w-4 text-slate-500" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3.5 py-2.5 bg-white/40 focus:bg-white/70 backdrop-blur-md border border-white/35 rounded-xl text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-transparent transition-all font-semibold text-slate-900 shadow-inner"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl text-sm font-extrabold text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 transition-all shadow-[0_4px_16px_rgba(147,51,234,0.35)] hover:-translate-y-0.5 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Verifying Admin Permissions...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Institution Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/20 text-center space-y-3">
            <p className="text-xs text-slate-700 font-medium">
              Setting up an institutional administration seat?{' '}
              <Link to="/institution/signup" className="font-bold text-purple-700 hover:underline">
                Register Office Account
              </Link>
            </p>

            <div className="flex items-center justify-center gap-4 text-xs font-semibold text-slate-600 pt-1">
              <Link to="/student/login" className="hover:text-slate-900 transition-colors">
                ← Student Sign In
              </Link>
              <span>•</span>
              <Link to="/professor/login" className="hover:text-slate-900 transition-colors">
                Faculty Sign In →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
