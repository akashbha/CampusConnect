import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  GraduationCap,
  ShieldCheck,
  Search,
  MessageSquare,
  ArrowRight,
  FolderGit2,
  Sparkles,
  Zap,
  Users,
  UserPlus,
  Rocket,
  Menu,
  X,
  Calendar,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Discover',
    desc: 'Find fellow RVCE students across departments by complementary skills, academic interests, and project readiness.',
    icon: Search,
    badgeClass: 'bg-blue-50 text-blue-600 border-blue-100',
    numClass: 'text-blue-600 bg-blue-50/90 border-blue-100',
  },
  {
    step: '02',
    title: 'Connect',
    desc: 'Send purposeful, structured collaboration requests tailored to project roles instead of cold awkward messages.',
    icon: UserPlus,
    badgeClass: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    numClass: 'text-indigo-600 bg-indigo-50/90 border-indigo-100',
  },
  {
    step: '03',
    title: 'Collaborate',
    desc: 'Coordinate effortlessly in real-time team chat, join campus events, and align multidisciplinary teammates in one place.',
    icon: MessageSquare,
    badgeClass: 'bg-violet-50 text-violet-600 border-violet-100',
    numClass: 'text-violet-600 bg-violet-50/90 border-violet-100',
  },
  {
    step: '04',
    title: 'Create',
    desc: 'Turn shared ideas into hackathon builds, research publications, and portfolio projects you are proud to showcase.',
    icon: Rocket,
    badgeClass: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    numClass: 'text-emerald-600 bg-emerald-50/90 border-emerald-100',
  },
];

const CORE_FEATURES = [
  {
    icon: Search,
    title: 'Smart Discovery',
    desc: 'Find collaborators based on complementary skills, department diversity, and shared interests.',
    iconStyle: 'text-blue-600 bg-blue-50 border-blue-100',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Identity',
    desc: 'Connect with confidence. Every student is verified through their institutional email address & USN.',
    iconStyle: 'text-emerald-600 bg-emerald-50 border-emerald-100',
  },
  {
    icon: FolderGit2,
    title: 'Portfolio Showcase',
    desc: 'Show off your projects, GitHub repositories, and achievements on a beautiful profile.',
    iconStyle: 'text-purple-600 bg-purple-50 border-purple-100',
  },
  {
    icon: MessageSquare,
    title: 'Structured Requests',
    desc: 'No awkward cold messaging. Send structured collaboration requests based on project needs.',
    iconStyle: 'text-amber-600 bg-amber-50 border-amber-100',
  },
  {
    icon: GraduationCap,
    title: 'Real-time Chat',
    desc: 'Once a request is accepted, jump into instant real-time messaging with your new team.',
    iconStyle: 'text-indigo-600 bg-indigo-50 border-indigo-100',
  },
  {
    icon: Sparkles,
    title: 'Opportunity Board',
    desc: 'Browse and apply to open projects, hackathons, and research fellowships across campus.',
    iconStyle: 'text-rose-600 bg-rose-50 border-rose-100',
  },
];

const HERO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function Landing() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const fadeUp = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.52, delay, ease: HERO_EASE },
        };

  const revealCard = (index: number) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.15 },
          transition: { duration: 0.45, delay: index * 0.06, ease: HERO_EASE },
        };

  return (
    <div className="min-h-screen bg-white text-[#0F214D] font-landing relative overflow-x-clip selection:bg-blue-100 selection:text-blue-900">
      {/* Subtle light-blue & lavender top atmospheric wash over clean white canvas */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden -z-0" aria-hidden="true">
        <div className="absolute -top-28 left-1/4 w-[28rem] h-[28rem] rounded-full bg-blue-100/65 blur-[110px]" />
        <div className="absolute -top-20 right-1/4 w-[26rem] h-[26rem] rounded-full bg-indigo-100/55 blur-[115px]" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent to-white" />
      </div>

      {/* Compact Clean Navigation Bar */}
      <div className="sticky top-0 z-40 px-4 sm:px-6 pt-3 sm:pt-4">
        <header className="max-w-7xl mx-auto bg-white/95 backdrop-blur-md border border-slate-200/85 rounded-2xl shadow-[0_8px_28px_rgba(15,33,77,0.05)] px-4 sm:px-6 py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-3">
            {/* Brand Left */}
            <Link to="/" className="flex items-center gap-3 shrink-0 group">
              <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs group-hover:border-blue-200 transition-colors">
                <img
                  src="/rvce-logo.png"
                  alt="R.V. College of Engineering Logo"
                  className="w-8 h-8 sm:w-9 sm:h-9 object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F214D] leading-none">
                  Campus Connect
                </span>
                <span className="text-[10px] text-slate-500 font-bold tracking-[0.08em] uppercase mt-1 leading-none">
                  R.V. COLLEGE OF ENGINEERING
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Right */}
            <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1 xl:gap-1.5">
              <a
                href="#features"
                className="px-3 py-1.5 rounded-xl text-[13px] font-semibold text-slate-600 hover:text-[#0F214D] hover:bg-slate-100/80 transition-colors whitespace-nowrap"
              >
                Features
              </a>
              <a
                href="#communities"
                className="px-3 py-1.5 rounded-xl text-[13px] font-semibold text-slate-600 hover:text-[#0F214D] hover:bg-slate-100/80 transition-colors whitespace-nowrap"
              >
                Communities
              </a>
              <Link
                to="/events"
                className="px-3 py-1.5 rounded-xl text-[13px] font-semibold text-slate-600 hover:text-[#0F214D] hover:bg-slate-100/80 transition-colors whitespace-nowrap"
              >
                Events
              </Link>
              <a
                href="#about"
                className="px-3 py-1.5 rounded-xl text-[13px] font-semibold text-slate-600 hover:text-[#0F214D] hover:bg-slate-100/80 transition-colors whitespace-nowrap"
              >
                About Us
              </a>

              <span className="h-5 w-px bg-slate-200 mx-1.5" aria-hidden="true" />

              <Link
                to="/login"
                className="px-3.5 py-2 rounded-xl text-[13px] font-bold text-[#0F214D] hover:bg-slate-100/85 border border-transparent hover:border-slate-200/80 transition-all whitespace-nowrap"
              >
                Sign In
              </Link>
              <Link
                to="/demo-login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100/85 border border-blue-200/75 transition-all whitespace-nowrap"
              >
                <Zap size={14} className="text-amber-500 fill-amber-400" />
                Demo Access
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-xl text-[13px] font-bold bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-all shadow-[0_6px_18px_-4px_rgba(37,99,235,0.45)] hover:shadow-[0_10px_22px_-4px_rgba(37,99,235,0.55)] hover:-translate-y-0.5 whitespace-nowrap"
              >
                Get Started
              </Link>
            </nav>

            {/* Mobile / Tablet Quick CTA & Drawer Toggle */}
            <div className="flex lg:hidden items-center gap-2">
              <Link
                to="/register"
                className="hidden sm:inline-flex px-4 py-2 rounded-xl text-xs font-bold bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-all shadow-sm"
              >
                Get Started
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
                className="p-2 rounded-xl text-[#0F214D] bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors"
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>

          {/* Mobile Menu Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden mt-3 pt-3 border-t border-slate-100 space-y-2 pb-1">
              <div className="grid grid-cols-2 gap-1.5">
                <a
                  href="#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0F214D]"
                >
                  Features
                </a>
                <a
                  href="#communities"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0F214D]"
                >
                  Communities
                </a>
                <Link
                  to="/events"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0F214D]"
                >
                  Events
                </Link>
                <a
                  href="#about"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0F214D]"
                >
                  About Us
                </a>
              </div>
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center px-4 py-2.5 rounded-xl text-sm font-bold text-[#0F214D] bg-slate-50 hover:bg-slate-100 border border-slate-200/80"
                >
                  Sign In
                </Link>
                <Link
                  to="/demo-login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/75"
                >
                  <Zap size={15} className="text-amber-500 fill-amber-400" />
                  Demo Access
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-sm"
                >
                  Get Started
                </Link>
              </div>
            </div>
          )}
        </header>
      </div>

      <main className="relative z-10">
        {/* Centered Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 md:pt-16 pb-6 sm:pb-10 text-center">
          <motion.div
            {...fadeUp(0)}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50/90 border border-blue-200/75 text-[#1D4ED8] text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.1em] mb-6 shadow-[0_2px_12px_rgba(37,99,235,0.06)]"
          >
            <ShieldCheck size={14} className="text-[#2563EB] shrink-0" />
            <span>RVCE STUDENT COLLABORATION NETWORK</span>
          </motion.div>

          <motion.h1
            {...fadeUp(0.06)}
            className="text-4xl sm:text-5xl md:text-[3.5rem] lg:text-[4rem] font-extrabold text-[#0F214D] tracking-tight leading-[1.09] max-w-4xl mx-auto"
          >
            Find Your People.
            <br />
            Build Something Great Together.
          </motion.h1>

          <motion.p
            {...fadeUp(0.12)}
            className="mt-5 sm:mt-6 text-base sm:text-lg md:text-[1.125rem] text-slate-600 font-medium max-w-2xl mx-auto leading-relaxed"
          >
            Discover talented students, connect across departments, showcase your skills, and form multidisciplinary teams for projects, hackathons, research, and innovation.
          </motion.p>

          <motion.div
            {...fadeUp(0.18)}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4"
          >
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-7 py-3.5 rounded-2xl font-bold text-sm sm:text-base transition-all shadow-[0_12px_28px_-6px_rgba(37,99,235,0.45)] hover:shadow-[0_16px_34px_-6px_rgba(37,99,235,0.55)] hover:-translate-y-0.5"
            >
              <span>Explore Network</span>
              <ArrowRight size={18} />
            </Link>
            <a
              href="#communities"
              className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-[#0F214D] border border-slate-200/90 hover:border-blue-200 px-7 py-3.5 rounded-2xl font-bold text-sm sm:text-base transition-all shadow-[0_4px_16px_rgba(15,33,77,0.05)] hover:-translate-y-0.5"
            >
              <Users size={18} className="text-[#2563EB]" />
              <span>Explore Communities</span>
            </a>
          </motion.div>

          {/* Signature 3D Student Group Illustration */}
          <motion.div
            {...fadeUp(0.24)}
            className="relative max-w-5xl mx-auto mt-6 sm:mt-8 md:mt-10"
          >
            {/* Soft blue/lavender atmospheric glow gently framing the group */}
            <div
              className="pointer-events-none absolute inset-x-8 sm:inset-x-20 top-14 bottom-6 rounded-full bg-gradient-to-r from-blue-100/55 via-indigo-100/40 to-sky-100/55 blur-3xl -z-10"
              aria-hidden="true"
            />
            <div className="relative overflow-hidden mx-auto">
              <img
                src="/assets/hero-students.jpg"
                alt="Diverse RVCE university students smiling and collaborating together with books, tablet, and laptop"
                className="w-full h-auto block object-contain brightness-[1.02] contrast-[1.01] select-none"
              />
              {/* Seamless studio white edge feathering (top headroom, sides, and soft bottom finish) */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-8 sm:h-14 bg-gradient-to-b from-white via-white/75 to-transparent"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-4 sm:w-10 bg-gradient-to-r from-white to-transparent"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-y-0 right-0 w-4 sm:w-10 bg-gradient-to-l from-white to-transparent"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-8 sm:h-12 bg-gradient-to-t from-white via-white/85 to-transparent"
                aria-hidden="true"
              />
            </div>
          </motion.div>
        </section>

        {/* Discover -> Connect -> Collaborate -> Create + Communities Section */}
        <section id="communities" className="relative py-16 sm:py-22 bg-gradient-to-b from-white via-[#F8FAFF] to-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-[11px] font-extrabold uppercase tracking-[0.09em] mb-4">
                Cross-Department Flow
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F214D] tracking-tight leading-tight">
                Discover <span className="text-blue-600">→</span> Connect <span className="text-blue-600">→</span> Collaborate <span className="text-blue-600">→</span> Create
              </h2>
              <p className="mt-3.5 text-slate-600 font-medium text-sm sm:text-base leading-relaxed">
                Whether you are looking for engineering peers, designers, or research partners, Campus Connect structures every stage of teamwork across departments.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
              {WORKFLOW_STEPS.map((item, idx) => (
                <motion.div
                  key={item.step}
                  {...revealCard(idx)}
                  className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/75 shadow-[0_6px_26px_-8px_rgba(15,33,77,0.07)] hover:shadow-[0_16px_36px_-10px_rgba(37,99,235,0.14)] hover:border-blue-200/80 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${item.badgeClass}`}>
                        <item.icon size={21} />
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold border ${item.numClass}`}>
                        {item.step}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-[#0F214D] mb-2">{item.title}</h3>
                    <p className="text-slate-600 text-sm font-medium leading-relaxed">{item.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Direct links into campus community spaces */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/discover"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50/70 text-[#0F214D] border border-slate-200/85 hover:border-blue-200 text-xs sm:text-sm font-bold shadow-2xs transition-all"
              >
                <Users size={15} className="text-blue-600" />
                Browse Student Communities
              </Link>
              <Link
                to="/projects"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50/70 text-[#0F214D] border border-slate-200/85 hover:border-blue-200 text-xs sm:text-sm font-bold shadow-2xs transition-all"
              >
                <FolderGit2 size={15} className="text-indigo-600" />
                Explore Open Projects
              </Link>
              <Link
                to="/events"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50/70 text-[#0F214D] border border-slate-200/85 hover:border-blue-200 text-xs sm:text-sm font-bold shadow-2xs transition-all"
              >
                <Calendar size={15} className="text-emerald-600" />
                View Campus Events
              </Link>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-16 sm:py-22 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-extrabold uppercase tracking-[0.09em] mb-4">
                Platform Capabilities
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F214D] tracking-tight">
                Everything You Need to Collaborate
              </h2>
              <p className="mt-3.5 text-slate-600 font-medium text-sm sm:text-base leading-relaxed">
                A premium academic platform designed specifically for university students, combining structured collaboration and modern messaging.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {CORE_FEATURES.map((feature, idx) => (
                <motion.div
                  key={feature.title}
                  {...revealCard(idx)}
                  className="bg-white rounded-3xl p-7 sm:p-8 border border-slate-200/75 shadow-[0_6px_28px_-8px_rgba(15,33,77,0.07)] hover:shadow-[0_18px_40px_-10px_rgba(37,99,235,0.14)] hover:border-blue-200/80 transition-all duration-300 hover:-translate-y-1 group"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-6 transition-transform duration-300 group-hover:scale-105 ${feature.iconStyle}`}
                  >
                    <feature.icon size={23} />
                  </div>
                  <h3 className="text-xl font-extrabold text-[#0F214D] mb-2.5">{feature.title}</h3>
                  <p className="text-slate-600 font-medium text-sm leading-relaxed">{feature.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* About Us / Campus Network CTA Section */}
        <section id="about" className="pb-16 sm:pb-22 pt-4 bg-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <motion.div
              {...revealCard(0)}
              className="rounded-3xl bg-gradient-to-br from-[#F4F8FF] via-white to-[#F5F3FF] border border-blue-100/90 p-8 sm:p-12 md:p-14 text-center shadow-[0_14px_42px_-12px_rgba(37,99,235,0.12)]"
            >
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/80 text-[#0F214D] text-xs font-bold mb-5 shadow-2xs">
                <img src="/rvce-logo.png" alt="RVCE Logo" className="w-4 h-4 object-contain" />
                <span>R.V. College of Engineering Community</span>
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#0F214D] tracking-tight max-w-2xl mx-auto leading-tight">
                Ready to connect with collaborators across campus?
              </h2>
              <p className="mt-4 text-slate-600 font-medium text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
                Campus Connect brings verified RVCE students and mentors together to form multidisciplinary project teams, share portfolios, and build meaningful work throughout college.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-7 py-3.5 rounded-2xl font-bold text-sm sm:text-base transition-all shadow-[0_10px_24px_-6px_rgba(37,99,235,0.45)] hover:-translate-y-0.5"
                >
                  <span>Get Started</span>
                  <ArrowRight size={18} />
                </Link>
                <Link
                  to="/demo-login"
                  className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-blue-700 border border-blue-200/80 px-6 py-3.5 rounded-2xl font-bold text-sm sm:text-base transition-all shadow-2xs hover:-translate-y-0.5"
                >
                  <Zap size={17} className="text-amber-500 fill-amber-400" />
                  <span>Demo Access</span>
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-[#0F214D] border border-slate-200/85 px-6 py-3.5 rounded-2xl font-bold text-sm sm:text-base transition-all shadow-2xs hover:-translate-y-0.5"
                >
                  <span>Sign In</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Clean White Minimal Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-slate-500">
          <p>© 2026 Campus Connect • R.V. College of Engineering. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" className="hover:text-[#0F214D] transition-colors">
              Features
            </a>
            <a href="#communities" className="hover:text-[#0F214D] transition-colors">
              Communities
            </a>
            <Link to="/events" className="hover:text-[#0F214D] transition-colors">
              Events
            </Link>
            <Link to="/login" className="hover:text-[#0F214D] transition-colors">
              Sign In
            </Link>
            <Link to="/demo-login" className="hover:text-[#0F214D] transition-colors">
              Demo Access
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
