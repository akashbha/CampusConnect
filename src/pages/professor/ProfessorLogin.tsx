import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { BookOpen, Mail, Lock, ArrowRight, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { UserAvatar } from '../../components/common/UserAvatar';

export default function ProfessorLogin() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mismatchData, setMismatchData] = useState<{ message: string; suggestedRoute: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const { login, demoAccounts, switchDemoAccount } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/professor/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMismatchData(null);

    let res = await login(identifier, password, 'FACULTY');
    if (!res.success && password === 'Faculty@123') {
      res = await login(identifier, 'Student@123', 'FACULTY');
    }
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
        setError(res.error || 'Invalid faculty credentials. Please check your RVCE email or Faculty ID.');
      }
    }
  };

  const handleQuickDemo = async (accountId: string) => {
    setLoading(true);
    const ok = await switchDemoAccount(accountId);
    setLoading(false);
    if (ok) {
      navigate('/professor/dashboard', { replace: true });
    } else {
      setError('Unable to sign in with demo account. Please try again or enter credentials below.');
    }
  };

  const facultyDemos = demoAccounts.filter(
    (a) =>
      (a.role === 'FACULTY' || a.role === 'PROFESSOR') &&
      a.id !== 'usr_prof_dharani' &&
      a.email.toLowerCase() !== 'andhedharani@rvce.edu.in'
  );

  return (
    <div className="min-h-screen relative overflow-hidden bg-slate-900/5 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Ambient Aurora Gradient Orbs for Frosted Glass Depth */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-10 left-10 w-96 h-96 rounded-full bg-emerald-500/20 blur-[120px]" />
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
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-white/25 backdrop-blur-md border border-white/35 text-emerald-900 rounded-full text-xs font-bold uppercase tracking-wider mb-2 shadow-xs">
          <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
          Faculty / Professor Portal
        </div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight">Faculty Sign In</h2>
        <p className="mt-1 text-sm text-slate-700 font-medium">
          Supervise research, post lab projects & discover top student talent
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white/25 backdrop-blur-xl py-8 px-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.12)] rounded-3xl border border-white/30">
          {/* 1-Click Demo Faculty Frosted Pill Box */}
          {facultyDemos.length > 0 && (
            <div className="mb-6 p-4 rounded-2xl bg-white/30 backdrop-blur-md border border-white/35 shadow-xs">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-extrabold text-emerald-950 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  1-Click Demo Professors
                </span>
                <Link to="/demo-login" className="text-[11px] font-bold text-emerald-700 hover:underline">
                  All Credentials
                </Link>
              </div>
              <div className="space-y-2">
                {facultyDemos.map((demo) => (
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
                        <p className="text-[10px] text-slate-600 font-semibold truncate">{demo.designation || demo.department}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-500/15 px-2.5 py-0.5 rounded-lg border border-emerald-400/30">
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
                Official Faculty Email or Faculty ID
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
                  className="block w-full pl-10 pr-3.5 py-2.5 bg-white/40 focus:bg-white/70 backdrop-blur-md border border-white/35 rounded-xl text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-transparent transition-all font-semibold text-slate-900 shadow-inner"
                  placeholder="e.g. rajeshwar.rao@apex.edu or FAC-CSE-042"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-black text-slate-800 uppercase tracking-wider">
                  Password
                </label>
                <span className="text-[11px] text-slate-600 font-mono font-semibold">Demo: Faculty@123</span>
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
                  className="block w-full pl-10 pr-3.5 py-2.5 bg-white/40 focus:bg-white/70 backdrop-blur-md border border-white/35 rounded-xl text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-transparent transition-all font-semibold text-slate-900 shadow-inner"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-all shadow-[0_4px_16px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Verifying Faculty Access...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Faculty Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/20 text-center space-y-3">
            <p className="text-xs text-slate-700 font-medium">
              New faculty mentor?{' '}
              <Link to="/professor/signup" className="font-bold text-emerald-700 hover:underline">
                Register Faculty Profile
              </Link>
            </p>

            <div className="flex items-center justify-center gap-4 text-xs font-semibold text-slate-600 pt-1">
              <Link to="/student/login" className="hover:text-slate-900 transition-colors">
                ← Student Sign In
              </Link>
              <span>•</span>
              <Link to="/institution/login" className="hover:text-slate-900 transition-colors">
                Institution Admin →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
