import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Search,
  Users,
  Shield,
  LogOut,
  ChevronDown,
  UserCheck,
  Sparkles,
  Menu,
  X,
  Radio,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { TrustBadge } from '../common/TrustBadge';
import { UserAvatar } from '../common/UserAvatar';
import { ThemeSwitch } from '../common/ThemeSwitch';

function displayShortName(fullName?: string): string {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length >= 2 && /^(dr|prof|mr|ms|mrs)\.?$/i.test(parts[0])) {
    return `${parts[0]} ${parts[parts.length - 1]}`;
  }
  return parts[0];
}

export const Navbar: React.FC<{ onToggleSidebar: () => void }> = ({ onToggleSidebar }) => {
  const { user, logout, demoAccounts, switchDemoAccount } = useAuth();
  const {
    isConnected,
    unreadNotificationCount,
    notifications,
    markNotificationRead,
    pushPermission,
    requestPushPermission,
  } = useSocket();
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const menusRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!showAccountMenu && !showNotifMenu) return;
    const handleOutside = (event: MouseEvent) => {
      if (menusRef.current && !menusRef.current.contains(event.target as Node)) {
        setShowAccountMenu(false);
        setShowNotifMenu(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAccountMenu(false);
        setShowNotifMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [showAccountMenu, showNotifMenu]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/discover?search=${encodeURIComponent(searchQuery.trim())}`);
      setShowMobileSearch(false);
    }
  };

  return (
    <div className="sticky top-0 z-30">
    <header
      id="main-navbar"
      className="flex items-center justify-between h-16 px-3 sm:px-4 md:px-8 bg-[#fffefa] border-b border-[#d5d9cc]"
    >
      {/* Left section */}
      <div className="flex items-center gap-2 sm:gap-3 md:gap-4 min-w-0">
        <button
          id="sidebar-toggle-btn"
          type="button"
          onClick={onToggleSidebar}
          className="p-2 -ml-1 text-slate-800 rounded-xl hover:bg-slate-100 md:hidden transition-colors shrink-0"
          aria-label="Toggle Navigation"
        >
          <Menu size={20} />
        </button>

        <Link to="/dashboard" className="flex items-center gap-2 group min-w-0 md:hidden" aria-label="Campus Connect Home">
          <div className="p-1 rounded-xl bg-slate-50 border border-[#d5d9cc] shrink-0">
            <img
              src="/rvce-logo.png"
              alt="RVCE Logo"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain"
            />
          </div>
          <div className="hidden sm:flex flex-col min-w-0">
            <span className="text-sm sm:text-base font-semibold tracking-tight text-slate-900 flex items-center gap-1.5 leading-tight truncate">
              Campus Connect
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-lg bg-brand-100 text-brand-900 border border-brand-200 hidden md:inline-block ml-1">
                RVCE Hub
              </span>
            </span>
            <span className="text-[11px] text-slate-600 font-medium leading-none mt-0.5 truncate">
              R.V. College of Engineering
            </span>
          </div>
        </Link>
      </div>

      {/* Center Search Input */}
      <div className="flex-1 max-w-md mr-4 hidden md:block">
        <form onSubmit={handleSearch} className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            id="navbar-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search campus"
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-[#d5d9cc] rounded-xl focus:outline-none focus:border-brand-600 focus:bg-[#fffefa] transition-colors placeholder:text-slate-500 text-slate-900"
          />
        </form>
      </div>

      {/* Right controls */}
      <div ref={menusRef} className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Mobile Search Toggle */}
        <button
          type="button"
          onClick={() => {
            setShowMobileSearch((prev) => !prev);
            setShowAccountMenu(false);
            setShowNotifMenu(false);
          }}
          className="md:hidden p-2 text-slate-800 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#d5d9cc] transition-colors"
          aria-label="Search campus"
        >
          {showMobileSearch ? <X size={17} /> : <Search size={17} />}
        </button>

        <ThemeSwitch />
        {/* Real-time Presence Indicator */}
        <div
          id="realtime-status-pill"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-50 text-slate-700 border border-[#d5d9cc]"
          title={isConnected ? 'Real-time WebSocket connected' : 'Connecting to real-time service...'}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-emerald-600' : 'bg-amber-500'
            }`}
          />
          <span className="text-[11px] font-semibold">{isConnected ? 'Live' : 'Connecting'}</span>
        </div>

        {/* Demo Switcher Quick Chip */}
        {import.meta.env.DEV && (
        <div className="relative">
          <button
            id="demo-switcher-btn"
            type="button"
            aria-haspopup="menu"
            aria-expanded={showAccountMenu}
            onClick={() => {
              setShowAccountMenu((prev) => !prev);
              setShowNotifMenu(false);
              setShowMobileSearch(false);
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl bg-white/45 sm:bg-white/25  border border-white/35 text-slate-800 hover:bg-white/60 shadow-sm hover:shadow-sm transition-all "
            title="Switch student or admin demo persona"
          >
            <UserCheck size={14} className="text-brand-600" />
            <span className="hidden sm:inline">Demo Switcher</span>
            <ChevronDown size={13} className="text-slate-500" />
          </button>

          {showAccountMenu && (
            <div
              id="demo-accounts-dropdown"
              className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[4.25rem] sm:top-auto sm:mt-2 sm:w-72 bg-white rounded-lg shadow-md border border-slate-200 py-1.5 z-50 animate-in fade-in"
            >
              <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/70">
                <p className="text-xs font-bold text-slate-900">Switch Demo Persona</p>
                <p className="text-[11px] text-slate-600 font-medium">Test collaboration requests between departments</p>
              </div>
              <div className="max-h-72 overflow-y-auto py-1">
                {demoAccounts.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    onClick={async () => {
                      await switchDemoAccount(account.id);
                      setShowAccountMenu(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-left hover:bg-white/40 transition-colors ${
                      user?.id === account.id ? 'bg-brand-500/15 font-semibold' : ''
                    }`}
                  >
                    <UserAvatar
                      src={account.avatar}
                      name={account.name}
                      role={account.role}
                      id={account.id}
                      className="w-7 h-7 rounded-full shrink-0 shadow-2xs border border-white/40"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                        {account.name}
                        {account.role === 'ADMIN' && (
                          <span className="text-[9px] px-1 py-0.2 bg-brand-500/15 text-brand-800 font-bold rounded border border-brand-300/40">
                            ADMIN
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-600 font-medium truncate">
                        {account.department}
                        {account.role === 'STUDENT' && Number(account.year) > 0
                          ? ` • Year ${account.year}`
                          : ` • ${account.role.replace(/_/g, ' ')}`}
                      </p>
                    </div>
                    {user?.id === account.id && (
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-600 shrink-0 shadow-xs" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        )}

        {/* Notifications Icon & Popover */}
        <div className="relative">
          <button
            id="notifications-bell-btn"
            type="button"
            aria-haspopup="menu"
            aria-expanded={showNotifMenu}
            onClick={() => {
              setShowNotifMenu((prev) => !prev);
              setShowAccountMenu(false);
              setShowMobileSearch(false);
            }}
            className="relative p-2 text-slate-700 rounded-xl bg-white/45 sm:bg-white/20 hover:bg-white/60  border border-white/30 transition-all shadow-xs"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadNotificationCount > 0 && (
              <span
                id="unread-notifications-count"
                className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-[16px] px-1 text-[9px] font-bold text-white bg-brand-600 rounded-full shadow-sm"
              >
                {unreadNotificationCount}
              </span>
            )}
          </button>

          {showNotifMenu && (
            <div
              id="notifications-dropdown-menu"
              className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[4.25rem] sm:top-auto sm:mt-2 sm:w-96 bg-white rounded-lg shadow-md border border-slate-200 py-1.5 z-50 animate-in fade-in"
            >
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/70">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">Notifications</span>
                  {unreadNotificationCount > 0 && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-500/20 text-brand-800 font-bold border border-brand-400/30">
                      {unreadNotificationCount} new
                    </span>
                  )}
                </div>
                <Link
                  to="/notifications"
                  onClick={() => setShowNotifMenu(false)}
                  className="text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
                >
                  View all
                </Link>
              </div>

              {pushPermission !== 'granted' && pushPermission !== 'denied' && pushPermission !== 'unsupported' && (
                <div className="px-3.5 py-2 bg-brand-500/10 border-b border-brand-200/40 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-brand-950 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-brand-600 animate-pulse" />
                    <span>Real-time push alerts available</span>
                  </div>
                  <button
                    type="button"
                    onClick={requestPushPermission}
                    className="text-[11px] font-bold text-white bg-brand-600 hover:bg-brand-700 px-2.5 py-0.5 rounded-lg shadow-sm transition-colors"
                  >
                    Enable
                  </button>
                </div>
              )}

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 font-medium">No notifications yet</div>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <button
                      type="button"
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setShowNotifMenu(false);
                        if (n.type.startsWith('COUNSELLING_')) {
                          if (user?.role === 'FACULTY' || user?.role === 'PROFESSOR') {
                            navigate('/professor/counselling');
                          } else if (user?.role === 'COLLEGE_ADMIN' || user?.role === 'ADMIN') {
                            navigate('/institution/counselling');
                          } else {
                            navigate('/student/counsellor');
                          }
                        } else if (n.type === 'ADMIN_ANNOUNCEMENT' || n.relatedAnnouncementId) {
                          navigate(
                            n.relatedAnnouncementId
                              ? `/announcements?id=${n.relatedAnnouncementId}`
                              : '/announcements'
                          );
                        } else if (n.type.includes('REQUEST')) navigate('/requests');
                        else if (n.type === 'NEW_MESSAGE') navigate('/messages');
                        else if (n.type === 'EVENT_REGISTRATION') navigate('/events');
                        else if (n.relatedUserId) navigate(`/profile/${n.relatedUserId}`);
                      }}
                      className={`w-full p-3 text-left hover:bg-slate-50 cursor-pointer transition-colors ${
                        !n.read ? 'bg-brand-500/10' : ''
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900">{n.title}</p>
                      <p className="text-[11px] text-slate-600 font-medium line-clamp-2 mt-0.5">{n.message}</p>
                      <p className="text-[10px] text-slate-500 mt-1">
                        {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Current User Profile Pill */}
        {user ? (
          <div className="flex items-center gap-2 pl-2 border-l border-white/25">
            <Link
              to={`/profile/${user.id}`}
              className="flex items-center gap-2 p-1 px-2 rounded-xl bg-white/20 hover:bg-white/35  border border-white/25 transition-all shadow-2xs hover:scale-[1.02]"
            >
              <UserAvatar
                src={user.avatar}
                name={user.name}
                role={user.role}
                id={user.id}
                className="w-7 h-7 rounded-full border border-white/40 shadow-xs"
              />
              <div className="hidden lg:flex flex-col text-left">
                <span className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1 whitespace-nowrap">
                  {displayShortName(user.name)}
                </span>
                <span className="text-[11px] text-slate-600 font-medium leading-tight truncate max-w-[120px]">
                  {user.department}
                </span>
              </div>
            </Link>
          </div>
        ) : (
          <Link
            to="/login"
            className="px-4 py-1.5 text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-sm transition-all "
          >
            Sign In
          </Link>
        )}
      </div>
    </header>

    {/* Expandable Mobile Search Bar */}
    {showMobileSearch && (
      <div className="md:hidden px-3 py-2.5 bg-white  border-b border-slate-200/80 shadow-sm">
        <form onSubmit={handleSearch} className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search skills, departments, students..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40 text-slate-900"
          />
        </form>
      </div>
    )}
    </div>
  );
};
