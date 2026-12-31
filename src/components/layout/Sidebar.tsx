import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Home, 
  Search, 
  FolderGit2, 
  MessageSquare, 
  Bell, 
  Settings,
  UserPlus,
  User,
  LogOut,
  X,
  GraduationCap,
  BookOpen,
  Building2,
  GitPullRequest,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Users,
  ClipboardCheck,
  UserCheck,
  Megaphone,
  SlidersHorizontal,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [canManageAnnouncements, setCanManageAnnouncements] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(media.matches);
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (!isOpen || !isMobile) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || []);
    focusable()[0]?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('keydown', keyboard); previous?.focus(); };
  }, [isOpen, isMobile, onClose]);

  const isStudent = user?.role === 'STUDENT';
  const isFaculty = user?.role === 'FACULTY' || user?.role === 'PROFESSOR';
  const isAdmin = user?.role === 'COLLEGE_ADMIN' || user?.role === 'ADMIN';

  useEffect(() => {
    let active = true;
    if (!user || user.role === 'STUDENT') {
      setCanManageAnnouncements(false);
      return;
    }
    api.get<{ canAccessManagement: boolean }>('/announcements/my-authority').then((res) => {
      if (active && res.success && res.data) {
        setCanManageAnnouncements(Boolean(res.data.canAccessManagement));
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  // Role-specific navigation arrays
  const getNavItems = () => {
    if (isFaculty) {
      return [
        { icon: Home, label: 'Faculty Dashboard', path: '/professor/dashboard' },
        { icon: Megaphone, label: 'Official Announcements', path: '/announcements' },
        ...(canManageAnnouncements
          ? [{ icon: SlidersHorizontal, label: 'Announcement Management', path: '/announcements/manage' }]
          : []),
        { icon: ClipboardCheck, label: 'My Counselling Students', path: '/professor/counselling' },
        { icon: GitPullRequest, label: 'Student Applications', path: '/requests' },
        { icon: FolderGit2, label: 'Research Projects', path: '/projects' },
        { icon: Users, label: 'Discover Students', path: '/discover' },
        { icon: MessageSquare, label: 'Direct Messages', path: '/messages' },
        { icon: Calendar, label: 'Events & Seminars', path: '/events' },
        { icon: Bell, label: 'Notifications', path: '/notifications' },
      ];
    }

    if (isAdmin) {
      return [
        { icon: Building2, label: 'Institution Governance', path: '/institution/dashboard' },
        { icon: ShieldCheck, label: 'Control Portal', path: '/admin' },
        { icon: UserPlus, label: 'Invite Faculty', path: '/institution/invite' },
        { icon: SlidersHorizontal, label: 'Announcement Management', path: '/announcements/manage' },
        { icon: Megaphone, label: 'Official Announcements', path: '/announcements' },
        { icon: ClipboardCheck, label: 'Counselling Allocation', path: '/institution/counselling' },
        { icon: Users, label: 'Student USN Directory', path: '/institution/dashboard?tab=STUDENTS' },
        { icon: FolderGit2, label: 'All Campus Projects', path: '/projects' },
        { icon: Search, label: 'Discover Campus', path: '/discover' },
        { icon: MessageSquare, label: 'Messages', path: '/messages' },
        { icon: Calendar, label: 'Campus Hackathons', path: '/events' },
        { icon: Bell, label: 'Notifications', path: '/notifications' },
      ];
    }

    // Default Student
    return [
      { icon: Home, label: 'Student Dashboard', path: '/student/dashboard' },
      { icon: Sparkles, label: 'Campus life', path: '/campus' },
      { icon: Megaphone, label: 'Official Announcements', path: '/announcements' },
      { icon: UserCheck, label: 'My Counsellor', path: '/student/counsellor' },
      { icon: Search, label: 'Discover Teammates', path: '/discover' },
      { icon: FolderGit2, label: 'Project Board', path: '/projects' },
      { icon: GitPullRequest, label: 'Collaboration Requests', path: '/requests' },
      { icon: MessageSquare, label: 'Messages', path: '/messages' },
      { icon: Calendar, label: 'Hackathons & Events', path: '/events' },
      { icon: Bell, label: 'Notifications', path: '/notifications' },
    ];
  };

  const navItems = getNavItems();

  const getPortalInfo = () => {
    if (isFaculty) {
      return {
        label: 'Faculty Portal',
        color: 'bg-emerald-500/15 text-emerald-800 border-emerald-400/30',
        activeClass: 'bg-emerald-500/15 text-emerald-800 border border-emerald-400/30  shadow-xs',
        icon: BookOpen,
      };
    }
    if (isAdmin) {
      return {
        label: 'Institution Portal',
        color: 'bg-brand-500/15 text-brand-800 border-brand-400/30',
        activeClass: 'bg-brand-500/15 text-brand-800 border border-brand-400/30  shadow-xs',
        icon: Building2,
      };
    }
    return {
      label: 'Student Portal',
      color: 'bg-brand-500/15 text-brand-800 border-brand-400/30',
      activeClass: 'bg-brand-500/15 text-brand-800 border border-brand-400/30  shadow-xs',
      icon: GraduationCap,
    };
  };

  const portal = getPortalInfo();

  const isNavItemActive = (itemPath: string, routerActive: boolean): boolean => {
    const [basePath, queryStr] = itemPath.split('?');
    if (queryStr) {
      const targetTab = new URLSearchParams(queryStr).get('tab');
      const currentTab = new URLSearchParams(location.search).get('tab');
      return location.pathname === basePath && currentTab === targetTab;
    }
    if (basePath === '/institution/dashboard') {
      const currentTab = new URLSearchParams(location.search).get('tab');
      return location.pathname === basePath && (!currentTab || currentTab.toUpperCase() === 'ANALYTICS');
    }
    return routerActive;
  };

  return (
    <>
      <div 
        className={`fixed inset-0 bg-slate-900/35 z-20 transition-opacity md:hidden ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      
      <div ref={menuRef} inert={isMobile && !isOpen} role={isMobile && isOpen ? 'dialog' : undefined} aria-modal={isMobile && isOpen ? true : undefined} aria-label="Campus navigation" className={`campus-sidebar fixed md:static inset-y-0 left-0 z-40 md:z-30 w-[82vw] max-w-72 md:w-64 bg-[#faf9f4] border-r border-[#d5d9cc] transform transition-transform duration-300 ease-in-out flex flex-col pb-safe md:pb-0 ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="h-16 flex items-center justify-between px-4 border-b border-[#d5d9cc] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1 rounded-xl bg-[#fffefa] border border-[#d5d9cc]">
              <img
                src="/rvce-logo.png"
                alt="RVCE Logo"
                className="w-7 h-7 object-contain shrink-0"
              />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-slate-900 block leading-none">Campus Connect</span>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border inline-block mt-1 ${portal.color}`}>
                {portal.label}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="md:hidden text-slate-600 hover:text-slate-900 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const [basePath] = item.path.split('?');
            const routerActive =
              basePath === '/announcements'
                ? location.pathname === '/announcements'
                : location.pathname === basePath || location.pathname.startsWith(`${basePath}/`);
            const active = isNavItemActive(item.path, routerActive);
            return (
              <Link
                key={item.label}
                to={item.path}
                onClick={() => onClose()}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-colors ${
                  active
                    ? 'bg-[#c8f084] text-[#132e26] font-semibold border border-[#b5e06a]'
                    : 'text-slate-700 font-medium hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                }`}
              >
                <item.icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#132e26]' : 'text-slate-600'}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#d5d9cc] space-y-1 shrink-0 text-[13px]">
          <Link
            to={`/profile/${user?.id}`}
            onClick={() => onClose()}
            aria-current={location.pathname === `/profile/${user?.id}` ? 'page' : undefined}
            className={`flex items-center gap-3 px-3 py-2 rounded-xl font-medium transition-colors ${
              location.pathname === `/profile/${user?.id}`
                ? 'bg-[#c8f084] text-[#132e26] font-semibold'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <User className="h-4 w-4 shrink-0" />
            <span>My Profile</span>
          </Link>
          
          <Link
            to="/settings"
            onClick={() => onClose()}
            aria-current={location.pathname === '/settings' ? 'page' : undefined}
            className={`flex items-center gap-3 px-3 py-2 rounded-xl font-medium transition-colors ${
              location.pathname === '/settings'
                ? 'bg-[#c8f084] text-[#132e26] font-semibold'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Settings</span>
          </Link>
          
          <button
            onClick={() => {
              logout();
              onClose();
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl font-bold text-rose-700 hover:bg-rose-500/15 hover:text-rose-900 border border-transparent hover:border-rose-400/20 transition-all"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </>
  );
}
