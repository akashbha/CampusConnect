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
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto w-full">
        {/* Top Branding & Banner */}
        <div className="text-center mb-12 flex flex-col items-center">
          <Link to="/" className="inline-flex items-center gap-3 mb-5 hover:opacity-95 transition-all group" title="Campus Connect Home">
            <div className="p-3 bg-white rounded-3xl border border-slate-200/80 shadow-md group-hover:shadow-lg group-hover:border-blue-300 transition-all flex items-center justify-center">
              <img
                src="/rvce-logo.png"
                alt="R.V. College of Engineering Logo"
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain"
              />
            </div>
          </Link>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold uppercase tracking-wider mb-4 shadow-sm">
            <GraduationCap className="w-4 h-4 text-blue-600" />
            R.V. College of Engineering • Campus Connect
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            Welcome to Campus Connect
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
            Choose your portal to sign in or register with verified <span className="font-semibold text-slate-800">@rvce.edu.in</span> institutional credentials.
          </p>

          {/* Quick Demo Login Banner */}
          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 bg-gradient-to-r from-blue-600 to-indigo-700 text-white px-5 py-2.5 rounded-2xl shadow-md hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Zap className="w-4 h-4 text-amber-300" />
              <span>Need instant sandbox access without typing credentials?</span>
            </div>
            <Link
              to="/demo-login"
              className="inline-flex items-center gap-1.5 bg-white text-blue-700 text-xs font-bold px-3 py-1.5 rounded-xl hover:bg-blue-50 transition-colors"
            >
              <span>Open Demo Login Sandbox ({demoAccounts.length} Accounts)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Three Portal Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {/* Card 1: Student Portal */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-8 flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-2 bg-blue-600" />

            <div>
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <GraduationCap className="w-8 h-8" />
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-100">
                  Students
                </span>
                <span className="text-xs text-slate-400 font-medium">VTU / RVCE</span>
              </div>

              <h2 className="text-2xl font-bold text-slate-900 mb-3">Student Portal</h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Find collaborators and build together.
              </p>

              <div className="space-y-2.5 mb-8 border-t border-slate-100 pt-5 text-xs text-slate-600">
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
                className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>Student Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/student/signup"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
              >
                Register as Student (@rvce.edu.in)
              </Link>
            </div>
          </div>

          {/* Card 2: Professor / Faculty Portal */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-8 flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-2 bg-emerald-600" />

            <div>
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <BookOpen className="w-8 h-8" />
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
                  Faculty & Mentors
                </span>
                <span className="text-xs text-slate-400 font-medium">Research</span>
              </div>

              <h2 className="text-2xl font-bold text-slate-900 mb-3">Professor Portal</h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Discover students and lead meaningful projects.
              </p>

              <div className="space-y-2.5 mb-8 border-t border-slate-100 pt-5 text-xs text-slate-600">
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
                className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>Professor Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/professor/signup"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
              >
                Register as Faculty
              </Link>
            </div>
          </div>

          {/* Card 3: College Head / Institution Portal */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-8 flex flex-col justify-between relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-2 bg-purple-600" />

            <div>
              <div className="w-14 h-14 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <Building2 className="w-8 h-8" />
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-100">
                  Principal & Admins
                </span>
                <span className="text-xs text-slate-400 font-medium">Institution</span>
              </div>

              <h2 className="text-2xl font-bold text-slate-900 mb-3">Institution Portal</h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Connect your campus and measure collaboration.
              </p>

              <div className="space-y-2.5 mb-8 border-t border-slate-100 pt-5 text-xs text-slate-600">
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
                className="w-full py-3 px-4 rounded-xl text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>Institution Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/institution/signup"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
              >
                Setup Institution Portal
              </Link>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <div className="text-center border-t border-slate-200 pt-8 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            Campus Connect is an unofficial, student-built platform engineered for R.V. College of Engineering.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/demo-login" className="font-semibold text-blue-600 hover:underline">
              Demo Credentials Page
            </Link>
            <span>•</span>
            <span className="font-mono text-slate-400">v2.4.0 RBAC Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}
