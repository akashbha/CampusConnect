import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  GraduationCap, 
  BookOpen, 
  Building2, 
  CheckCircle2, 
  ArrowRight, 
  Sparkles, 
  Copy, 
  Check, 
  Shield, 
  ExternalLink,
  Zap
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { UserAvatar } from '../components/common/UserAvatar';

export default function DemoLogin() {
  const { demoAccounts, switchDemoAccount, login } = useAuth();
  const navigate = useNavigate();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ALL' | 'STUDENT' | 'FACULTY' | 'COLLEGE_ADMIN'>('ALL');
  const [signingInId, setSigningInId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handle1ClickLogin = async (account: any) => {
    setSigningInId(account.id);
    setStatusMessage(`Authenticating ${account.name} (${account.role})...`);

    let targetRoute = '/student/dashboard';
    if (account.role === 'FACULTY' || account.role === 'PROFESSOR') {
      targetRoute = '/professor/dashboard';
    } else if (account.role === 'COLLEGE_ADMIN' || account.role === 'ADMIN') {
      targetRoute = '/institution/dashboard';
    }

    try {
      const ok = await switchDemoAccount(account.id);
      if (ok) {
        setStatusMessage(`Redirecting to ${account.role} portal...`);
        setTimeout(() => {
          navigate(targetRoute, { replace: true });
        }, 400);
      } else {
        let pwd = 'Student@123';
        if (account.role === 'FACULTY' || (account as any).role === 'PROFESSOR') {
          pwd = 'Faculty@123';
        } else if (account.role === 'COLLEGE_ADMIN') {
          pwd = 'Principal@123';
        } else if (account.role === 'ADMIN') {
          pwd = 'Admin@123';
        }

        let res = await login(account.email, pwd, account.role);
        if (!res.success) {
          res = await login(account.email, 'Student@123', account.role);
        }
        if (!res.success) {
          res = await login(account.email, pwd);
        }
        if (!res.success) {
          res = await login(account.email, 'Student@123');
        }

        if (res.success) {
          navigate(targetRoute, { replace: true });
        } else {
          setStatusMessage(`Could not log in: ${res.error || 'Check server'}`);
          setSigningInId(null);
        }
      }
    } catch (err: any) {
      setStatusMessage(`Error: ${err.message || 'Login failed'}`);
      setSigningInId(null);
    }
  };

  const filteredAccounts = demoAccounts.filter((acc) => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'FACULTY') return acc.role === 'FACULTY' || acc.role === 'PROFESSOR';
    if (activeTab === 'COLLEGE_ADMIN') return acc.role === 'COLLEGE_ADMIN' || acc.role === 'ADMIN';
    return acc.role === 'STUDENT';
  });

  return (
    <div className="min-h-screen relative overflow-hidden bg-slate-900/5 py-12 px-4 sm:px-6 lg:px-8">
      {/* Ambient Aurora Gradient Orbs for Frosted Glass Depth */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-10 left-10 w-96 h-96 rounded-full bg-blue-500/20 blur-[120px]" />
        <div className="absolute top-1/3 right-10 w-[30rem] h-[30rem] rounded-full bg-indigo-500/20 blur-[130px]" />
        <div className="absolute bottom-10 left-1/3 w-[32rem] h-[32rem] rounded-full bg-emerald-500/15 blur-[120px]" />
      </div>

      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10 flex flex-col items-center">
          <Link to="/login" className="inline-flex items-center justify-center mb-4 group" title="Return to Portal Selection">
            <div className="p-3 bg-white/30 backdrop-blur-xl rounded-3xl border border-white/40 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] group-hover:scale-105 group-hover:bg-white/40 transition-all flex items-center justify-center">
              <img
                src="/rvce-logo.png"
                alt="R.V. College of Engineering Logo"
                className="w-14 h-14 object-contain"
              />
            </div>
          </Link>
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/25 backdrop-blur-md border border-white/35 text-blue-900 text-xs font-bold uppercase tracking-wider mb-4 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            Testing Sandbox & Role Portals
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
            Campus Connect Demo Access
          </h1>
          <p className="mt-3 text-base sm:text-lg text-slate-700 font-medium max-w-2xl mx-auto">
            Experience role-specific features and access controls across <strong className="text-slate-900">Student</strong>, <strong className="text-slate-900">Professor / Faculty</strong>, and <strong className="text-slate-900">College Head / Principal</strong> portals with pre-configured R.V. College of Engineering accounts.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/student/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/30 hover:bg-white/50 backdrop-blur-md border border-white/35 text-sm font-bold text-slate-800 shadow-xs transition-all hover:-translate-y-0.5"
            >
              <GraduationCap className="w-4 h-4 text-blue-600" />
              Student Portal Login
            </Link>
            <Link
              to="/professor/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/30 hover:bg-white/50 backdrop-blur-md border border-white/35 text-sm font-bold text-slate-800 shadow-xs transition-all hover:-translate-y-0.5"
            >
              <BookOpen className="w-4 h-4 text-emerald-600" />
              Professor Portal Login
            </Link>
            <Link
              to="/institution/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/30 hover:bg-white/50 backdrop-blur-md border border-white/35 text-sm font-bold text-slate-800 shadow-xs transition-all hover:-translate-y-0.5"
            >
              <Building2 className="w-4 h-4 text-purple-600" />
              Institution Portal Login
            </Link>
          </div>
        </div>

        {/* Global credentials notice */}
        <div className="bg-white/25 backdrop-blur-xl border border-white/30 rounded-3xl p-5 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] mb-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/15 text-blue-700 border border-blue-400/30 backdrop-blur-md flex items-center justify-center shrink-0 shadow-xs">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black text-slate-900">Standard Test Password for All Accounts</p>
              <p className="text-xs text-slate-600 font-medium">Every seeded profile is protected with this institutional sandbox credential.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/40 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/40 font-mono text-sm text-slate-900 font-bold shadow-inner">
            <span>Student@123</span>
            <button
              onClick={() => handleCopy('Student@123', 'pwd_shared')}
              className="p-1 text-slate-500 hover:text-slate-800 rounded transition-colors"
              title="Copy password"
            >
              {copiedId === 'pwd_shared' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-blue-500/15 backdrop-blur-md text-blue-900 border border-blue-400/30 text-sm font-bold shadow-xs animate-pulse flex items-center justify-between">
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Frosted Glass Role Filter Tabs */}
        <div className="flex bg-white/20 backdrop-blur-xl p-1.5 rounded-2xl border border-white/30 mb-8 space-x-2 overflow-x-auto shadow-xs">
          <button
            onClick={() => setActiveTab('ALL')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap ${
              activeTab === 'ALL'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-700 hover:bg-white/30'
            }`}
          >
            All Accounts ({demoAccounts.length})
          </button>
          <button
            onClick={() => setActiveTab('STUDENT')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'STUDENT'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'text-slate-700 hover:bg-white/30'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Students ({demoAccounts.filter((a) => a.role === 'STUDENT').length})
          </button>
          <button
            onClick={() => setActiveTab('FACULTY')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'FACULTY'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/30'
                : 'text-slate-700 hover:bg-white/30'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Professors / Faculty ({demoAccounts.filter((a) => a.role === 'FACULTY' || a.role === 'PROFESSOR').length})
          </button>
          <button
            onClick={() => setActiveTab('COLLEGE_ADMIN')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'COLLEGE_ADMIN'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-500/30'
                : 'text-slate-700 hover:bg-white/30'
            }`}
          >
            <Building2 className="w-4 h-4" />
            College Head / Principal ({demoAccounts.filter((a) => a.role === 'COLLEGE_ADMIN' || a.role === 'ADMIN').length})
          </button>
        </div>

        {/* Frosted Glass Account Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredAccounts.map((account) => {
            const isStudent = account.role === 'STUDENT';
            const isFaculty = account.role === 'FACULTY' || account.role === 'PROFESSOR';
            const isAdmin = account.role === 'COLLEGE_ADMIN' || account.role === 'ADMIN';

            const roleBadgeStyle = isStudent
              ? 'bg-blue-500/15 text-blue-900 border-blue-400/30'
              : isFaculty
              ? 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
              : 'bg-purple-500/15 text-purple-900 border-purple-400/30';

            const portalLabel = isStudent
              ? 'Student Portal (/student/dashboard)'
              : isFaculty
              ? 'Professor Portal (/professor/dashboard)'
              : 'Institution Admin Portal (/institution/dashboard)';

            return (
              <div
                key={account.id}
                className="bg-white/25 hover:bg-white/35 backdrop-blur-xl border border-white/30 hover:border-white/50 rounded-3xl p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] hover:shadow-[0_16px_40px_0_rgba(0,0,0,0.16)] flex flex-col justify-between relative overflow-hidden transition-all duration-300 hover:-translate-y-1"
              >
                {/* Header ribbon indicator */}
                <div
                  className={`absolute top-0 left-0 right-0 h-1.5 ${
                    isStudent ? 'bg-blue-600' : isFaculty ? 'bg-emerald-600' : 'bg-purple-600'
                  }`}
                />

                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        src={account.avatar}
                        name={account.name}
                        role={account.role}
                        id={account.id}
                        className="w-12 h-12 rounded-2xl border border-white/40 shadow-xs"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-black text-slate-900">{account.name}</h3>
                          <span className={`text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full border backdrop-blur-xs ${roleBadgeStyle}`}>
                            {account.role}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 font-semibold mt-0.5">
                          {account.designation || account.department}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Frosted Glass Account detail meta */}
                  <div className="bg-white/30 backdrop-blur-md rounded-2xl p-4 space-y-2 border border-white/35 text-xs text-slate-700 font-medium mb-5 shadow-inner">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-semibold">Email / Username:</span>
                      <div className="flex items-center gap-1.5 font-mono text-slate-900 font-bold">
                        <span className="truncate max-w-[200px]">{account.email}</span>
                        <button
                          onClick={() => handleCopy(account.email, `email_${account.id}`)}
                          className="text-slate-400 hover:text-slate-700 p-0.5"
                          title="Copy email"
                        >
                          {copiedId === `email_${account.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isStudent && (account.usn || account.studentId) && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-semibold">RVCE VTU USN:</span>
                        <span className="font-mono font-black text-blue-800 bg-blue-500/15 px-2 py-0.5 rounded-lg border border-blue-400/30">
                          {account.usn || account.studentId}
                        </span>
                      </div>
                    )}

                    {isFaculty && account.facultyId && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-semibold">Faculty ID:</span>
                        <span className="font-mono font-black text-emerald-800 bg-emerald-500/15 px-2 py-0.5 rounded-lg border border-emerald-400/30">
                          {account.facultyId}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-semibold">Department:</span>
                      <span className="font-bold text-slate-900 text-right truncate max-w-[220px]">
                        {account.department}
                      </span>
                    </div>

                    {isStudent && account.year && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-semibold">Year & Semester:</span>
                        <span className="font-bold text-slate-900">
                          Year {account.year} • Semester {account.semester || Number(account.year) * 2 - 1}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-semibold">Password:</span>
                      <div className="flex items-center gap-1.5 font-mono text-slate-900 font-bold">
                        <span>{isFaculty ? 'Faculty@123' : isAdmin ? 'Principal@123' : 'Student@123'}</span>
                        <button
                          onClick={() => handleCopy(isFaculty ? 'Faculty@123' : isAdmin ? 'Principal@123' : 'Student@123', `pwd_${account.id}`)}
                          className="text-slate-400 hover:text-slate-700 p-0.5"
                          title="Copy password"
                        >
                          {copiedId === `pwd_${account.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-semibold">Portal Target:</span>
                      <span className="font-bold text-slate-800 text-[11px] truncate">{portalLabel}</span>
                    </div>
                  </div>
                </div>

                {/* 1-Click Action Button */}
                <div>
                  <button
                    onClick={() => handle1ClickLogin(account)}
                    disabled={signingInId === account.id}
                    className={`w-full py-2.5 px-4 rounded-xl text-sm font-extrabold text-white shadow-md flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 ${
                      isStudent
                        ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/25'
                        : isFaculty
                        ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
                        : 'bg-purple-600 hover:bg-purple-700 shadow-purple-500/25'
                    } disabled:opacity-50`}
                  >
                    {signingInId === account.id ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Logging in...</span>
                      </>
                    ) : (
                      <>
                        <span>1-Click Sign In as {account.name.split(' ')[0]}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom helper */}
        <div className="mt-12 text-center text-xs font-medium text-slate-600">
          <p>Academic collaboration platform for R.V. College of Engineering (RVCE).</p>
          <p className="mt-1">
            Need to register a brand new user?{' '}
            <Link to="/student/signup" className="text-blue-700 hover:underline font-bold">
              Student Registration
            </Link>{' '}
            •{' '}
            <Link to="/professor/signup" className="text-emerald-700 hover:underline font-bold">
              Faculty Registration
            </Link>{' '}
            •{' '}
            <Link to="/institution/signup" className="text-purple-700 hover:underline font-bold">
              Institution Setup
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
