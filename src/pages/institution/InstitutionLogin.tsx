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
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-6 flex flex-col items-center">
        <Link to="/login" className="inline-flex items-center justify-center mb-4 group" title="Return to Portal Selection">
          <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-md group-hover:border-purple-400 group-hover:shadow-lg transition-all">
            <img
              src="/rvce-logo.png"
              alt="R.V. College of Engineering Logo"
              className="w-14 h-14 object-contain"
            />
          </div>
        </Link>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
          <Building2 className="w-3.5 h-3.5 text-purple-600" />
          Institution / Principal Portal
        </div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight">Institution Sign In</h2>
        <p className="mt-1 text-sm text-slate-600">
          Campus-wide collaboration governance & interdisciplinary analytics
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl shadow-slate-200/50 rounded-3xl border border-slate-100">
          {/* 1-Click Demo Admin Pill Box */}
          {adminDemos.length > 0 && (
            <div className="mb-6 p-4 rounded-2xl bg-purple-50/70 border border-purple-100">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold text-purple-900 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  1-Click Demo Principal / Admin
                </span>
                <Link to="/demo-login" className="text-[11px] font-semibold text-purple-700 hover:underline">
                  Credentials
                </Link>
              </div>
              <div className="space-y-2">
                {adminDemos.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => handleQuickDemo(demo.id)}
                    className="w-full flex items-center justify-between p-2.5 bg-white rounded-xl border border-purple-200 hover:border-purple-400 text-left transition-all hover:shadow-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar
                        src={demo.avatar}
                        name={demo.name}
                        role={demo.role}
                        id={demo.id}
                        className="w-8 h-8 rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{demo.name}</p>
                        <p className="text-[10px] text-slate-500 truncate">{demo.designation || 'College Head'}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      Sign In
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Role Mismatch Warning */}
          {mismatchData && (
            <div className="mb-5 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{mismatchData.message}</p>
                  <Link
                    to={mismatchData.suggestedRoute}
                    className="mt-2 inline-flex items-center gap-1 font-bold text-amber-800 bg-amber-200/70 px-2.5 py-1 rounded-lg hover:bg-amber-200"
                  >
                    <span>Proceed to your portal</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 bg-red-50 text-red-700 p-3.5 rounded-2xl text-xs font-semibold border border-red-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Institutional Admin Email or Staff ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="block w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all font-medium"
                  placeholder="e.g. principal@apex.edu, PRIN-ADM-001, or principal@rvce.edu.in"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
                <span className="text-[11px] text-slate-400 font-mono">Demo: Principal@123 or Student@123</span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all font-medium"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 transition-all shadow-md shadow-purple-500/20 disabled:opacity-60 flex items-center justify-center gap-2"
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

          <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-3">
            <p className="text-xs text-slate-600">
              Setting up an institutional administration seat?{' '}
              <Link to="/institution/signup" className="font-bold text-purple-600 hover:underline">
                Register Office Account
              </Link>
            </p>

            <div className="flex items-center justify-center gap-4 text-xs text-slate-400 pt-1">
              <Link to="/student/login" className="hover:text-slate-700 transition-colors">
                ← Student Sign In
              </Link>
              <span>•</span>
              <Link to="/professor/login" className="hover:text-slate-700 transition-colors">
                Faculty Sign In →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
