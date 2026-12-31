import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  FolderGit2,
  GraduationCap,
  Image as ImageIcon,
  Megaphone,
  Menu,
  MessageCircle,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { PwaInstallButton } from '../pwa/PwaProvider';
import './Landing.css';

type DropdownKey = 'explore' | 'campus' | 'institutions' | null;
type ToolKey = 'discover' | 'projects' | 'mentoring' | 'stories' | 'messages' | 'announcements';
type RoleDemoKey = 'faculty' | 'publish' | 'student';

const NAV_MENUS: Record<
  Exclude<DropdownKey, null>,
  { heading: string; to: string; groups: { title: string; links: { label: string; to: string }[] }[] }
> = {
  explore: {
    heading: 'Explore CampusConnect',
    to: '/discover',
    groups: [
      {
        title: 'Build Together',
        links: [
          { label: 'Discover teammates', to: '/discover' },
          { label: 'Project board', to: '/projects' },
          { label: 'Collaboration requests', to: '/requests' },
        ],
      },
      {
        title: 'On this page',
        links: [
          { label: 'See it in action', to: '#in-action' },
          { label: 'Core campus tools', to: '#tools' },
          { label: 'Why CampusConnect', to: '#benefits' },
        ],
      },
    ],
  },
  campus: {
    heading: 'Campus Life',
    to: '/campus',
    groups: [
      {
        title: 'Community',
        links: [
          { label: 'Campus stories', to: '/campus' },
          { label: 'Events & hackathons', to: '/events' },
          { label: 'Direct messages', to: '/messages' },
        ],
      },
      {
        title: 'Updates',
        links: [
          { label: 'Official announcements', to: '/announcements' },
          { label: 'My counsellor', to: '/student/counsellor' },
        ],
      },
    ],
  },
  institutions: {
    heading: 'For Faculty & Institutions',
    to: '/institution/login',
    groups: [
      {
        title: 'Mentorship & Research',
        links: [
          { label: 'Faculty sign in', to: '/professor/login' },
          { label: 'Counselling workspace', to: '/professor/counselling' },
          { label: 'Manage announcements', to: '/announcements/manage' },
        ],
      },
      {
        title: 'Administration',
        links: [
          { label: 'Institution portal', to: '/institution/login' },
          { label: 'Control portal', to: '/admin' },
          { label: 'Invite faculty', to: '/institution/invite' },
        ],
      },
    ],
  },
};

const CORE_TOOLS: { id: ToolKey; label: string; icon: typeof Compass; blurb: string }[] = [
  {
    id: 'discover',
    label: 'Discover teammates',
    icon: Compass,
    blurb: 'Filter verified students by skill, department, academic year, and availability.',
  },
  {
    id: 'projects',
    label: 'Project board',
    icon: FolderGit2,
    blurb: 'Share open ideas, recruit across branches, and track milestones as a team.',
  },
  {
    id: 'mentoring',
    label: 'Faculty mentoring',
    icon: GraduationCap,
    blurb: 'Connect with assigned faculty counsellors, review progress, and book guidance.',
  },
  {
    id: 'stories',
    label: 'Campus stories',
    icon: Sparkles,
    blurb: 'Post 24-hour snapshots, lab milestones, and team callouts for your campus.',
  },
  {
    id: 'messages',
    label: 'Messages',
    icon: MessageCircle,
    blurb: 'Turn accepted requests into instant conversations with image attachments and read cues.',
  },
  {
    id: 'announcements',
    label: 'Official announcements',
    icon: Megaphone,
    blurb: 'Deliver targeted department and college circulars with clear read acknowledgements.',
  },
];

const DEMO_QUERY = 'UI/UX';

export default function Landing() {
  const [openMenu, setOpenMenu] = useState<DropdownKey>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Section A non-looping interactive demo
  const [typedQuery, setTypedQuery] = useState(DEMO_QUERY);
  const [demoStep, setDemoStep] = useState<'ready' | 'typing' | 'selected' | 'sent'>('ready');
  const demoRef = useRef<HTMLElement>(null);
  const demoStartedRef = useRef(false);

  // Section B sticky core tools
  const [activeTool, setActiveTool] = useState<ToolKey>('discover');

  // Section D faculty/institution role demo
  const [roleDemo, setRoleDemo] = useState<RoleDemoKey>('faculty');
  const [requestReviewed, setRequestReviewed] = useState<'pending' | 'accepted'>('pending');
  const [noticePublished, setNoticePublished] = useState(false);

  const navRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // Scroll-triggered reveals (once per section)
  useEffect(() => {
    const targets = rootRef.current?.querySelectorAll('[data-reveal]');
    if (!targets) return;
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Non-looping Section A typing sequence on first scroll into view
  const runActionDemo = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTypedQuery(DEMO_QUERY);
      setDemoStep('sent');
      return;
    }
    setTypedQuery('');
    setDemoStep('typing');
    let idx = 0;
    const interval = window.setInterval(() => {
      idx += 1;
      setTypedQuery(DEMO_QUERY.slice(0, idx));
      if (idx >= DEMO_QUERY.length) {
        window.clearInterval(interval);
        window.setTimeout(() => setDemoStep('selected'), 420);
        window.setTimeout(() => setDemoStep('sent'), 1150);
      }
    }, 110);
  };

  useEffect(() => {
    const el = demoRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !demoStartedRef.current) {
          demoStartedRef.current = true;
          runActionDemo();
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const currentDropdown = openMenu ? NAV_MENUS[openMenu] : null;
  const activeToolMeta = CORE_TOOLS.find((t) => t.id === activeTool) || CORE_TOOLS[0];

  return (
    <div className="ccl-root" ref={rootRef}>
      {/* Sticky Balanced Navigation */}
      <header ref={navRef} className={`ccl-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="ccl-header-inner">
          <nav className="ccl-nav-left" aria-label="Primary navigation">
            {([
              ['explore', 'Explore'],
              ['campus', 'Campus Life'],
              ['institutions', 'For Institutions'],
            ] as [Exclude<DropdownKey, null>, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`ccl-nav-trigger ${openMenu === key ? 'is-open' : ''}`}
                aria-expanded={openMenu === key}
                onClick={() => setOpenMenu((cur) => (cur === key ? null : key))}
              >
                <span>{label}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            ))}
          </nav>

          <Link to="/" className="ccl-brand" aria-label="CampusConnect Home">
            CAMPUS<span>CONNECT</span>
          </Link>

          <div className="ccl-nav-right">
            <Link to="/login" className="ccl-nav-login">
              Log In
            </Link>
            <Link to="/student/signup" className="ccl-nav-cta">
              Get Started
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="ccl-mobile-toggle"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Desktop Grouped Dropdown */}
        {currentDropdown && (
          <div className="ccl-dropdown" role="menu">
            <Link to={currentDropdown.to} className="ccl-dropdown-head" onClick={() => setOpenMenu(null)}>
              <span>{currentDropdown.heading}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <div className="ccl-dropdown-grid">
              {currentDropdown.groups.map((group) => (
                <div key={group.title}>
                  <p className="ccl-dropdown-label">{group.title}</p>
                  {group.links.map((item) =>
                    item.to.startsWith('#') ? (
                      <a
                        key={item.label}
                        href={item.to}
                        className="ccl-dropdown-link"
                        onClick={() => setOpenMenu(null)}
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        key={item.label}
                        to={item.to}
                        className="ccl-dropdown-link"
                        onClick={() => setOpenMenu(null)}
                      >
                        {item.label}
                      </Link>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="ccl-mobile-drawer" role="dialog" aria-label="Mobile navigation menu">
            <div className="ccl-mobile-links">
              <a href="#in-action" onClick={() => setMobileMenuOpen(false)}>See it in action</a>
              <a href="#tools" onClick={() => setMobileMenuOpen(false)}>Core campus tools</a>
              <Link to="/discover" onClick={() => setMobileMenuOpen(false)}>Discover teammates</Link>
              <Link to="/projects" onClick={() => setMobileMenuOpen(false)}>Project board</Link>
              <Link to="/campus" onClick={() => setMobileMenuOpen(false)}>Campus life</Link>
              <Link to="/professor/login" onClick={() => setMobileMenuOpen(false)}>Faculty sign in</Link>
              <Link to="/institution/login" onClick={() => setMobileMenuOpen(false)}>Institution portal</Link>
            </div>
            <div className="ccl-mobile-actions">
              <Link to="/login" className="ccl-btn-secondary" onClick={() => setMobileMenuOpen(false)}>
                Log In
              </Link>
              <Link to="/student/signup" className="ccl-btn-primary" onClick={() => setMobileMenuOpen(false)}>
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="ccl-main">
        {/* HERO — Rounded Deep Evergreen Panel with Coordinated Entrance */}
        <section className="ccl-hero">
          <div className="ccl-hero-light" aria-hidden="true" />
          <div className="ccl-hero-grid" aria-hidden="true" />

          <div className="ccl-hero-content">
            <h1 className="ccl-h1 ccl-seq ccl-seq-1">
              Your campus, <span>connected.</span>
            </h1>
            <p className="ccl-hero-lead ccl-seq ccl-seq-2">
              Find cross-department teammates, work with faculty mentors, and share what you build — all in one verified campus workspace.
            </p>
            <div className="ccl-hero-ctas ccl-seq ccl-seq-3">
              <Link to="/student/signup" className="ccl-btn-lime">
                Get started
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link to="/login" className="ccl-btn-hero-ghost">
                Log in
              </Link>
            </div>
          </div>

          {/* Original HTML/CSS Workspace Preview */}
          <div className="ccl-hero-preview ccl-seq ccl-seq-4" aria-label="Interactive preview of CampusConnect workspace">
            <div className="ccl-prev-bar">
              <span className="ccl-prev-brand">
                CAMPUS<span>CONNECT</span>
              </span>
              <div className="ccl-prev-tabs">
                <span className="is-on">Discover</span>
                <span>Requests</span>
                <span>Stories</span>
              </div>
              <span className="ccl-prev-status">
                <i aria-hidden="true" /> Verified RVCE Hub
              </span>
            </div>

            <div className="ccl-prev-grid">
              <div className="ccl-prev-card ccl-seq ccl-seq-5">
                <div className="ccl-prev-card-head">
                  <Compass size={14} />
                  <span>Suggested teammate</span>
                </div>
                <div className="ccl-prev-person">
                  <span className="ccl-avatar-circle">PS</span>
                  <div>
                    <strong>Priya Sharma</strong>
                    <small>Design · UI/UX Systems</small>
                  </div>
                  <span className="ccl-tag-lime">Open</span>
                </div>
                <div className="ccl-prev-skills">
                  <span>Figma</span>
                  <span>Research</span>
                  <span>Prototyping</span>
                </div>
              </div>

              <div className="ccl-prev-card ccl-seq ccl-seq-6">
                <div className="ccl-prev-card-head">
                  <Send size={14} />
                  <span>Collaboration request</span>
                </div>
                <p className="ccl-prev-msg">
                  &ldquo;Looking for a UI/UX lead for our accessible campus wayfinding project.&rdquo;
                </p>
                <div className="ccl-prev-req-foot">
                  <span>CSE → Design</span>
                  <span className="ccl-tag-dark">Pending review</span>
                </div>
              </div>

              <div className="ccl-prev-card ccl-prev-story ccl-seq ccl-seq-7">
                <div className="ccl-prev-card-head">
                  <Sparkles size={14} />
                  <span>Campus story</span>
                </div>
                <div className="ccl-story-preview-box">
                  <img src="/assets/hero-students.jpg" alt="Students collaborating on campus" />
                  <span>24h update</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION A — CampusConnect in Action (Non-looping interactive search/request demo) */}
        <section id="in-action" className="ccl-section" ref={demoRef} data-reveal>
          <div className="ccl-section-head">
            <span className="ccl-kicker">CampusConnect in action</span>
            <h2>From searching a skill to forming a team.</h2>
            <p>Find the right classmate, review their focus, and send a structured invite without messy group chats.</p>
          </div>

          <div className="ccl-split">
            <div className="ccl-split-copy">
              <h3>Structured collaboration requests</h3>
              <p>
                Search by skill or department, pick someone who complements your strengths, and share the project goal and availability upfront.
              </p>
              <div className="ccl-inline-actions">
                <Link to="/discover" className="ccl-btn-primary">
                  Open Discover
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <button type="button" className="ccl-btn-text" onClick={runActionDemo}>
                  <RotateCcw size={14} aria-hidden="true" />
                  Replay demo
                </button>
              </div>
            </div>

            <div className="ccl-surface-stage">
              <div className="ccl-action-card">
                <div className="ccl-search-mock">
                  <Search size={15} aria-hidden="true" />
                  <span>
                    {typedQuery}
                    {demoStep === 'typing' && <i className="ccl-caret" aria-hidden="true" />}
                  </span>
                </div>

                <div className={`ccl-match-row ${demoStep === 'selected' || demoStep === 'sent' ? 'is-selected' : ''}`}>
                  <span className="ccl-avatar-circle is-dark">PS</span>
                  <div className="ccl-match-text">
                    <strong>Priya Sharma</strong>
                    <small>Department of Design · Figma, User Research</small>
                  </div>
                  {(demoStep === 'selected' || demoStep === 'sent') && (
                    <CheckCircle2 size={17} className="ccl-check-icon" aria-hidden="true" />
                  )}
                </div>

                <button
                  type="button"
                  className={`ccl-action-submit ${demoStep === 'sent' ? 'is-sent' : ''}`}
                  onClick={() => setDemoStep('sent')}
                >
                  {demoStep === 'sent' ? (
                    <>
                      <Check size={15} aria-hidden="true" />
                      Request sent to Priya
                    </>
                  ) : (
                    <>
                      Send collaboration request
                      <ArrowRight size={14} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION B — Core Campus Tools (Sticky Left Nav + Distinct Functional Panels) */}
        <section id="tools" className="ccl-section" data-reveal>
          <div className="ccl-section-head">
            <span className="ccl-kicker">Core campus tools</span>
            <h2>Every workflow your team uses in one place.</h2>
            <p>Switch between tools to preview how students, faculty mentors, and administrators work together.</p>
          </div>

          <div className="ccl-tools-layout">
            <div className="ccl-tools-nav" role="tablist" aria-label="Core campus tools">
              {CORE_TOOLS.map((tool) => {
                const Icon = tool.icon;
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`ccl-tool-tab ${active ? 'is-active' : ''}`}
                    onClick={() => setActiveTool(tool.id)}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{tool.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="ccl-tool-panel" role="tabpanel" key={activeTool}>
              <div className="ccl-tool-panel-head">
                <h3>{activeToolMeta.label}</h3>
                <p>{activeToolMeta.blurb}</p>
              </div>

              <div className="ccl-tool-stage">
                {activeTool === 'discover' && (
                  <div className="ccl-demo-list">
                    {[
                      ['RV', 'Rahul Verma', 'Mechanical · CAD & Robotics', 'Available'],
                      ['MN', 'Meera Nambiar', 'Biotechnology · Python & Data', 'Open'],
                      ['VP', 'Vivek Patel', 'ECE · Embedded & IoT', 'Available'],
                    ].map(([ini, name, info, status]) => (
                      <div key={name} className="ccl-demo-row">
                        <span className="ccl-avatar-circle">{ini}</span>
                        <div>
                          <strong>{name}</strong>
                          <small>{info}</small>
                        </div>
                        <span className="ccl-pill-subtle">{status}</span>
                      </div>
                    ))}
                  </div>
                )}

                {activeTool === 'projects' && (
                  <div className="ccl-demo-grid-2">
                    <div className="ccl-demo-tile">
                      <div className="ccl-demo-tile-top">
                        <strong>Accessible Campus Map</strong>
                        <span className="ccl-pill-subtle">Recruiting</span>
                      </div>
                      <small>Seeking UI designer &amp; mobile developer for indoor route mapping.</small>
                      <div className="ccl-bar">
                        <span style={{ width: '64%' }} />
                      </div>
                    </div>
                    <div className="ccl-demo-tile">
                      <div className="ccl-demo-tile-top">
                        <strong>Autonomous Solar Rover</strong>
                        <span className="ccl-pill-subtle">In progress</span>
                      </div>
                      <small>Soil sensor telemetry rig combining ECE, Mechanical, and CS students.</small>
                      <div className="ccl-bar">
                        <span style={{ width: '48%' }} />
                      </div>
                    </div>
                  </div>
                )}

                {activeTool === 'mentoring' && (
                  <div className="ccl-demo-list">
                    <div className="ccl-demo-row">
                      <span className="ccl-avatar-circle is-dark">RR</span>
                      <div>
                        <strong>Assigned faculty counsellor</strong>
                        <small>Track meetings, action items, and semester progress privately.</small>
                      </div>
                      <span className="ccl-pill-subtle">Active</span>
                    </div>
                    <div className="ccl-demo-note">
                      <BookOpen size={15} aria-hidden="true" />
                      <span>Private faculty notes remain visible only to the assigned mentor.</span>
                    </div>
                  </div>
                )}

                {activeTool === 'stories' && (
                  <div className="ccl-story-strip">
                    <div className="ccl-story-tile">
                      <img src="/assets/hero-students.jpg" alt="Team building session" />
                      <span>Demo day prep · 2h ago</span>
                    </div>
                    <div className="ccl-story-tile ccl-story-text-card">
                      <Sparkles size={18} aria-hidden="true" />
                      <strong>Need a PCB reviewer before Friday</strong>
                      <small>ECE Lab · 24h story</small>
                    </div>
                  </div>
                )}

                {activeTool === 'messages' && (
                  <div className="ccl-chat-mock">
                    <div className="ccl-bubble">Can you share the updated prototype frames?</div>
                    <div className="ccl-bubble is-me">
                      Sent! Let&apos;s review them together after the lab session.
                    </div>
                    <div className="ccl-bubble-meta">
                      <ImageIcon size={13} aria-hidden="true" />
                      <span>Supports image attachments, typing cues &amp; read receipts</span>
                    </div>
                  </div>
                )}

                {activeTool === 'announcements' && (
                  <div className="ccl-demo-list">
                    <div className="ccl-demo-row">
                      <span className="ccl-icon-chip">
                        <Megaphone size={15} aria-hidden="true" />
                      </span>
                      <div>
                        <strong>Department seminar notice</strong>
                        <small>Targeted audience · Read acknowledgement tracked</small>
                      </div>
                      <span className="ccl-pill-subtle">Official</span>
                    </div>
                    <div className="ccl-demo-row">
                      <span className="ccl-icon-chip">
                        <Bell size={15} aria-hidden="true" />
                      </span>
                      <div>
                        <strong>Project milestone deadline</strong>
                        <small>Delivered instantly via real-time notification</small>
                      </div>
                      <span className="ccl-pill-subtle">Pinned</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION C — Student Life */}
        <section className="ccl-section" data-reveal>
          <div className="ccl-section-head">
            <span className="ccl-kicker">Student life</span>
            <h2>Built for the moments between deadlines.</h2>
            <p>Share updates, celebrate milestones, and keep campus conversations connected to real projects.</p>
          </div>

          <div className="ccl-life-grid">
            <article className="ccl-life-card ccl-life-wide">
              <div className="ccl-life-copy">
                <h3>Campus stories &amp; photo updates</h3>
                <p>Post quick 24-hour updates with images, tag classmates, and keep your department in the loop.</p>
                <Link to="/campus" className="ccl-link-arrow">
                  Explore campus life <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="ccl-life-media">
                <img src="/assets/hero-students.jpg" alt="Students collaborating on campus projects" />
              </div>
            </article>

            <article className="ccl-life-card">
              <Sparkles size={18} className="ccl-card-icon" aria-hidden="true" />
              <h3>Project achievements</h3>
              <p>Showcase completed prototypes, hackathon builds, and verified faculty acknowledgements on your profile.</p>
            </article>

            <article className="ccl-life-card">
              <MessageCircle size={18} className="ccl-card-icon" aria-hidden="true" />
              <h3>Chat with image attachments</h3>
              <p>Share whiteboard sketches, circuit photos, and progress screenshots directly inside team conversations.</p>
            </article>

            <article className="ccl-life-card">
              <Calendar size={18} className="ccl-card-icon" aria-hidden="true" />
              <h3>Events &amp; campus posts</h3>
              <p>Browse hackathons, build rooms, and student-led sessions in one organized campus calendar.</p>
            </article>
          </div>
        </section>

        {/* SECTION D — Faculty & Institution Split with Interactive Demo */}
        <section className="ccl-section" data-reveal>
          <div className="ccl-split">
            <div className="ccl-split-copy">
              <span className="ccl-kicker">Faculty &amp; institutions</span>
              <h2>Clear workflows for mentoring and official notices.</h2>
              <p>
                Keep faculty reviews, counselling assignments, and targeted college circulars in one trusted workspace.
              </p>

              <div className="ccl-role-pills" role="tablist" aria-label="Role demonstrations">
                {([
                  ['faculty', 'Faculty review'],
                  ['publish', 'Publish notice'],
                  ['student', 'Student receives'],
                ] as [RoleDemoKey, string][]).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={roleDemo === key}
                    className={roleDemo === key ? 'is-active' : ''}
                    onClick={() => setRoleDemo(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ccl-surface-stage">
              <div className="ccl-role-card" role="tabpanel" key={roleDemo}>
                {roleDemo === 'faculty' && (
                  <>
                    <div className="ccl-demo-card-head">
                      <GraduationCap size={16} aria-hidden="true" />
                      <strong>Mentoring request</strong>
                    </div>
                    <p className="ccl-role-body">
                      A student team from CSE &amp; ECE is requesting faculty guidance for an IoT campus sensor project.
                    </p>
                    <button
                      type="button"
                      className={`ccl-action-submit ${requestReviewed === 'accepted' ? 'is-sent' : ''}`}
                      onClick={() =>
                        setRequestReviewed((cur) => (cur === 'pending' ? 'accepted' : 'pending'))
                      }
                    >
                      {requestReviewed === 'accepted' ? (
                        <>
                          <Check size={15} aria-hidden="true" /> Accepted &amp; notified team
                        </>
                      ) : (
                        'Approve mentoring request'
                      )}
                    </button>
                  </>
                )}

                {roleDemo === 'publish' && (
                  <>
                    <div className="ccl-demo-card-head">
                      <Megaphone size={16} aria-hidden="true" />
                      <strong>Official announcement</strong>
                    </div>
                    <p className="ccl-role-body">
                      Target audience: <strong>All departments</strong> · Attachments validated automatically before dispatch.
                    </p>
                    <button
                      type="button"
                      className={`ccl-action-submit ${noticePublished ? 'is-sent' : ''}`}
                      onClick={() => setNoticePublished((v) => !v)}
                    >
                      {noticePublished ? (
                        <>
                          <Check size={15} aria-hidden="true" /> Published to campus feed
                        </>
                      ) : (
                        'Publish circular'
                      )}
                    </button>
                  </>
                )}

                {roleDemo === 'student' && (
                  <>
                    <div className="ccl-demo-card-head">
                      <Bell size={16} aria-hidden="true" />
                      <strong>Student notification</strong>
                    </div>
                    <div className="ccl-demo-row">
                      <span className="ccl-icon-chip">
                        <Megaphone size={15} aria-hidden="true" />
                      </span>
                      <div>
                        <strong>New official circular</strong>
                        <small>Delivered immediately with link to full details</small>
                      </div>
                      <span className="ccl-pill-subtle">New</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION E — Dark Evergreen Feature Panel */}
        <section id="benefits" className="ccl-dark-panel" data-reveal>
          <div className="ccl-hero-light" aria-hidden="true" />
          <div className="ccl-dark-head">
            <span className="ccl-kicker is-lime">Built for RVCE</span>
            <h2>Three principles behind every interaction.</h2>
          </div>

          <div className="ccl-benefits-grid">
            {[
              {
                icon: Users,
                title: 'Cross-department collaboration',
                copy: 'Connect engineers, designers, researchers, and management students around shared project goals.',
              },
              {
                icon: GraduationCap,
                title: 'Faculty guidance',
                copy: 'Bring research opportunities, structured mentoring, and private counselling tracking into one portal.',
              },
              {
                icon: ShieldCheck,
                title: 'Trusted campus communication',
                copy: 'Institutional email verification, role-based access, and moderation keep conversations reliable.',
              },
            ].map(({ icon: Icon, title, copy }) => (
              <article key={title} className="ccl-benefit-card">
                <div className="ccl-benefit-icon">
                  <Icon size={20} aria-hidden="true" />
                </div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION F — Final CTA */}
        <section className="ccl-finale" data-reveal>
          <h2>Ready to build with your campus?</h2>
          <p>Create your verified student account or sign in as faculty or administration.</p>
          <div className="ccl-finale-actions">
            <Link to="/student/signup" className="ccl-btn-primary">
              Get started
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/institution/login" className="ccl-btn-secondary">
              Explore for institutions
            </Link>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer (Only real routes) */}
      <footer className="ccl-footer">
        <div className="ccl-footer-brand">
          <span className="ccl-brand">
            CAMPUS<span>CONNECT</span>
          </span>
          <small>R.V. College of Engineering</small>
        </div>
        <div className="ccl-footer-links">
          <Link to="/discover">Discover</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/campus">Campus Life</Link>
          <Link to="/announcements">Announcements</Link>
          <Link to="/login">Log In</Link>
          <PwaInstallButton />
        </div>
      </footer>
    </div>
  );
}
