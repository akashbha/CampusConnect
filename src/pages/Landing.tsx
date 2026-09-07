import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ShieldCheck, Search, MessageSquare, ArrowRight, FolderGit2 } from 'lucide-react';

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 max-w-7xl mx-auto border-b border-slate-100">
        <div className="flex items-center gap-3">
          <img
            src="/rvce-logo.png"
            alt="R.V. College of Engineering Logo"
            className="w-9 h-9 object-contain"
          />
          <div className="flex flex-col">
            <span className="text-xl font-bold tracking-tight text-slate-900 leading-none">Campus Connect</span>
            <span className="text-[10px] text-slate-500 font-semibold tracking-wider uppercase mt-0.5">R.V. College of Engineering</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/login" className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">Log in</Link>
          <Link to="/register" className="text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full transition-colors shadow-sm">Get Started</Link>
        </div>
      </nav>

      {/* Hero */}
      <main>
        <div className="max-w-7xl mx-auto px-6 py-20 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold uppercase tracking-wider mb-8">
            <ShieldCheck size={14} /> Trust Before Contact
          </div>
          <h1 className="text-5xl md:text-6xl font-black text-slate-900 tracking-tight leading-tight mb-6">
            The exclusive student <br className="hidden md:block" /> collaboration network.
          </h1>
          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto mb-10 leading-relaxed">
            Discover students across departments, showcase your skills, and build cross-disciplinary teams for hackathons, research, and startups.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link to="/register" className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-full font-bold text-lg transition-all shadow-lg shadow-blue-200">
              Explore Network <ArrowRight size={20} />
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="bg-slate-50 py-24 border-t border-slate-100">
          <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-slate-900 mb-4">Everything you need to collaborate</h2>
              <p className="text-slate-600 max-w-xl mx-auto">A premium academic platform designed specifically for university students, combining the best of professional networking and modern messaging.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                { icon: Search, title: 'Smart Discovery', desc: 'Find collaborators based on complementary skills, department diversity, and shared interests.' },
                { icon: ShieldCheck, title: 'Verified Identity', desc: 'Connect with confidence. Every student is verified through their institutional email address.' },
                { icon: FolderGit2, title: 'Portfolio Showcase', desc: 'Show off your projects, GitHub repositories, and achievements on a beautiful profile.' },
                { icon: MessageSquare, title: 'Structured Requests', desc: 'No awkward cold messaging. Send structured collaboration requests based on project needs.' },
                { icon: GraduationCap, title: 'Real-time Chat', desc: 'Once a request is accepted, jump into instant real-time messaging with your new team.' },
                { icon: ArrowRight, title: 'Opportunity Board', desc: 'Browse and apply to open projects, hackathons, and research fellowships across campus.' }
              ].map((f, i) => (
                <div key={i} className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6">
                    <f.icon size={24} />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3">{f.title}</h3>
                  <p className="text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-100 py-12 text-center text-slate-500">
        <p>© 2026 Campus Connect. All rights reserved.</p>
      </footer>
    </div>
  );
}
