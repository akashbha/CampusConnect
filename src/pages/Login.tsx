import React from 'react';
import { Link } from 'react-router-dom';
import { 
  GraduationCap, 
  BookOpen, 
  Building2, 
  ArrowRight, 
  Sparkles, 
  ShieldCheck, 
  Users, 
  Layers, 
  CheckCircle2, 
  Zap 
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const { demoAccounts } = useAuth();

  return (
    <div className="min-h-screen relative overflow-hidden bg-slate-900/5 flex flex-col justify-between py-12 px-4 sm:px-6 lg:px-8">
      {/* Ambient Aurora Gradient Orbs for Frosted Glass Depth */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-10 left-10 w-96 h-96 rounded-full bg-blue-500/20 blur-[110px]" />
        <div className="absolute top-1/3 right-10 w-[30rem] h-[30rem] rounded-full bg-indigo-500/20 blur-[130px]" />
        <div className="absolute bottom-10 left-1/3 w-[32rem] h-[32rem] rounded-full bg-emerald-500/15 blur-[120px]" />
      </div>

      <div className="max-w-5xl mx-auto w-full">
        {/* Top Branding & Banner */}
        <div className="text-center mb-12 flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-3 mb-5 hover:opacity-95 transition-all group" title="Campus Connect Home">
            <div className="p-3 bg-white/30 backdrop-blur-xl rounded-3xl border border-white/40 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] group-hover:scale-105 group-hover:bg-white/40 transition-all flex items-center justify-center">
              <img
                src="/rvce-logo.png"
                alt="R.V. College of Engineering Logo"
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-sm"
              />
            </div>
          </Link>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/25 backdrop-blur-md border border-white/35 text-blue-900 text-xs font-bold uppercase tracking-wider mb-4 shadow-xs">
            <GraduationCap className="w-4 h-4 text-blue-600" />
            R.V. College of Engineering • Campus Connect
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            Welcome to Campus Connect
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-700 font-medium max-w-2xl mx-auto">
            Choose your portal to sign in or register with verified <span className="font-extrabold text-slate-900">@rvce.edu.in</span> institutional credentials.
          </p>

          {/* Quick Demo Login Banner */}
          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 bg-gradient-to-r from-blue-600/90 to-indigo-700/90 backdrop-blur-xl border border-white/25 text-white px-5 py-3 rounded-2xl shadow-[0_8px_24px_rgba(37,99,235,0.25)] hover:shadow-[0_12px_32px_rgba(37,99,235,0.35)] transition-all">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Zap className="w-4 h-4 text-amber-300" />
              <span>Need instant sandbox access without typing credentials?</span>
            </div>
            <Link
              to="/demo-login"
              className="inline-flex items-center gap-1.5 bg-white text-blue-800 text-xs font-extrabold px-3.5 py-1.5 rounded-xl hover:bg-blue-50 transition-colors shadow-xs"
            >
              <span>Open Demo Login Sandbox ({demoAccounts.length} Accounts)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Three Frosted Glass Portal Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {/* Card 1: Student Portal */}
          <div className="bg-white/25 hover:bg-white/35 backdrop-blur-xl border border-white/30 hover:border-white/50 rounded-3xl shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] hover:shadow-[0_16px_40px_0_rgba(0,0,0,0.16)] p-8 flex flex-col justify-between relative overflow-hidden group transition-all duration-300 hover:-translate-y-1">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-blue-600 shadow-xs" />

            <div>
              <div className="w-14 h-14 rounded-2xl bg-blue-500/15 text-blue-700 border border-blue-400/30 backdrop-blur-md flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-xs">
                <GraduationCap className="w-8 h-8" />
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-800 bg-blue-500/15 px-2.5 py-0.5 rounded-full border border-blue-400/30">
                  Students
                </span>
                <span className="text-xs text-slate-500 font-semibold">VTU / RVCE</span>
              </div>

              <h2 className="text-2xl font-black text-slate-900 mb-3">Student Portal</h2>
              <p className="text-sm text-slate-700 font-medium leading-relaxed mb-6">
                Find collaborators and build together.
              </p>

              <div className="space-y-2.5 mb-8 border-t border-white/20 pt-5 text-xs text-slate-700 font-semibold">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Discover cross-department talent & smart match</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Verified USN & portfolio showcase</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Join hackathon, research & startup projects</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Link
                to="/student/login"
                className="w-full py-3 px-4 rounded-xl text-sm font-extrabold text-white bg-blue-600 hover:bg-blue-700 shadow-[0_4px_16px_rgba(37,99,235,0.35)] flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5"
              >
                <span>Student Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/student/signup"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-800 bg-white/30 hover:bg-white/50 backdrop-blur-md border border-white/35 flex items-center justify-center transition-all shadow-xs"
              >
                Register as Student (@rvce.edu.in)
              </Link>
            </div>
          </div>

          {/* Card 2: Professor / Faculty Portal */}
          <div className="bg-white/25 hover:bg-white/35 backdrop-blur-xl border border-white/30 hover:border-white/50 rounded-3xl shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] hover:shadow-[0_16px_40px_0_rgba(0,0,0,0.16)] p-8 flex flex-col justify-between relative overflow-hidden group transition-all duration-300 hover:-translate-y-1">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-emerald-600 shadow-xs" />

            <div>
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-700 border border-emerald-400/30 backdrop-blur-md flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-xs">
                <BookOpen className="w-8 h-8" />
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                  Faculty & Mentors
                </span>
                <span className="text-xs text-slate-500 font-semibold">Research</span>
              </div>

              <h2 className="text-2xl font-black text-slate-900 mb-3">Professor Portal</h2>
              <p className="text-sm text-slate-700 font-medium leading-relaxed mb-6">
                Discover students and lead meaningful projects.
              </p>

              <div className="space-y-2.5 mb-8 border-t border-white/20 pt-5 text-xs text-slate-700 font-semibold">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Publish funded research & lab opportunities</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Skill-based student discovery & application review</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Award academic credits & collaboration reviews</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Link
                to="/professor/login"
                className="w-full py-3 px-4 rounded-xl text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 shadow-[0_4px_16px_rgba(16,185,129,0.35)] flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5"
              >
                <span>Professor Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/professor/signup"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-800 bg-white/30 hover:bg-white/50 backdrop-blur-md border border-white/35 flex items-center justify-center transition-all shadow-xs"
              >
                Register as Faculty
              </Link>
            </div>
          </div>

          {/* Card 3: College Head / Institution Portal */}
          <div className="bg-white/25 hover:bg-white/35 backdrop-blur-xl border border-white/30 hover:border-white/50 rounded-3xl shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] hover:shadow-[0_16px_40px_0_rgba(0,0,0,0.16)] p-8 flex flex-col justify-between relative overflow-hidden group transition-all duration-300 hover:-translate-y-1">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-purple-600 shadow-xs" />

            <div>
              <div className="w-14 h-14 rounded-2xl bg-purple-500/15 text-purple-700 border border-purple-400/30 backdrop-blur-md flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-xs">
                <Building2 className="w-8 h-8" />
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-800 bg-purple-500/15 px-2.5 py-0.5 rounded-full border border-purple-400/30">
                  Principal & Admins
                </span>
                <span className="text-xs text-slate-500 font-semibold">Institution</span>
              </div>

              <h2 className="text-2xl font-black text-slate-900 mb-3">Institution Portal</h2>
              <p className="text-sm text-slate-700 font-medium leading-relaxed mb-6">
                Connect your campus and measure collaboration.
              </p>

              <div className="space-y-2.5 mb-8 border-t border-white/20 pt-5 text-xs text-slate-700 font-semibold">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>Campus-wide analytics & inter-dept collaboration index</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>Manage student verification & department quotas</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>Official announcements & institutional reports</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Link
                to="/institution/login"
                className="w-full py-3 px-4 rounded-xl text-sm font-extrabold text-white bg-purple-600 hover:bg-purple-700 shadow-[0_4px_16px_rgba(147,51,234,0.35)] flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5"
              >
                <span>Institution Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/institution/signup"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-800 bg-white/30 hover:bg-white/50 backdrop-blur-md border border-white/35 flex items-center justify-center transition-all shadow-xs"
              >
                Setup Institution Portal
              </Link>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <div className="text-center border-t border-white/20 pt-8 text-xs font-medium text-slate-600 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            Campus Connect is an academic collaboration platform engineered for R.V. College of Engineering.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/demo-login" className="font-bold text-blue-700 hover:text-blue-800 hover:underline">
              Demo Credentials Page
            </Link>
            <span>•</span>
            <span className="font-mono text-slate-500 font-semibold">v2.4.0 RBAC Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}
