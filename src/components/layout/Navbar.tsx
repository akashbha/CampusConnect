import React, { useState } from 'react';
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

export const Navbar: React.FC<{ onToggleSidebar: () => void }> = ({ onToggleSidebar }) => {
  const { user, logout, demoAccounts, switchDemoAccount } = useAuth();
  const { isConnected, unreadNotificationCount, notifications, markNotificationRead } = useSocket();
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/discover?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header
      id="main-navbar"
      className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-8 bg-white border-b border-[#E2E8F0]"
    >
      {/* Left section */}
      <div className="flex items-center gap-3 md:gap-4">
        <button
          id="sidebar-toggle-btn"
          type="button"
          onClick={onToggleSidebar}
          className="p-1.5 -ml-1.5 text-slate-500 rounded-md hover:bg-slate-100 lg:hidden"
          aria-label="Toggle Navigation"
        >
          <Menu size={20} />
        </button>

        <Link to="/dashboard" className="flex items-center gap-2.5 group">
          <img
            src="/rvce-logo.png"
            alt="RVCE Logo"
            className="w-10 object-contain"
          />
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-[#0F172A] flex items-center gap-1.5 leading-tight">
              Campus Connect
              <span className="text-[10px] uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] border border-blue-200/60 hidden md:inline-block ml-1">
                RVCE Hub
              </span>
            </span>
            <span className="text-[11px] text-[#64748B] font-medium leading-none mt-0.5 hidden sm:inline">
              R.V College of Engineering
            </span>
          </div>
        </Link>
      </div>

      {/* Center Search Input */}
      <div className="flex-1 max-w-md mx-4 hidden md:block">
        <form onSubmit={handleSearch} className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="navbar-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by skill, department, student, or project..."
            className="w-full pl-10 pr-4 py-1.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-1 focus:ring-[#2563EB] focus:border-[#2563EB] transition-all placeholder:text-slate-400 text-[#1E293B]"
          />
        </form>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Real-time Presence Indicator */}
        <div
          id="realtime-status-pill"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]"
          title={isConnected ? 'Real-time WebSocket connected' : 'Connecting to real-time service...'}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <span className="text-[11px]">{isConnected ? 'Live' : 'Connecting'}</span>
        </div>

        {/* Demo Switcher Quick Chip */}
        <div className="relative">
          <button
            id="demo-switcher-btn"
            type="button"
            onClick={() => setShowAccountMenu(!showAccountMenu)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white border border-[#E2E8F0] text-[#1E293B] hover:bg-[#F8FAFC] shadow-xs transition-colors"
            title="Switch student or admin demo persona"
          >
            <UserCheck size={14} className="text-[#2563EB]" />
            <span className="hidden sm:inline">Demo Switcher</span>
            <ChevronDown size={13} className="text-slate-400" />
          </button>

          {showAccountMenu && (
            <div
              id="demo-accounts-dropdown"
              className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-sm border border-[#E2E8F0] py-1 z-50 animate-in fade-in"
            >
              <div className="px-3 py-2 border-b border-[#F1F5F9]">
                <p className="text-xs font-semibold text-[#0F172A]">Switch Demo Persona</p>
                <p className="text-[11px] text-[#64748B]">Test collaboration requests between departments</p>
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
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[#F8FAFC] transition-colors ${
                      user?.id === account.id ? 'bg-[#EFF6FF]' : ''
                    }`}
                  >
                    <UserAvatar
                      src={account.avatar}
                      name={account.name}
                      role={account.role}
                      id={account.id}
                      className="w-7 h-7 rounded-full shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#0F172A] truncate flex items-center gap-1">
                        {account.name}
                        {account.role === 'ADMIN' && (
                          <span className="text-[9px] px-1 py-0.2 bg-purple-50 text-purple-700 font-bold rounded border border-purple-200">
                            ADMIN
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">
                        {account.department} • {account.year}
                      </p>
                    </div>
                    {user?.id === account.id && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Notifications Icon & Popover */}
        <div className="relative">
          <button
            id="notifications-bell-btn"
            type="button"
            onClick={() => setShowNotifMenu(!showNotifMenu)}
            className="relative p-2 text-[#64748B] rounded-md hover:bg-[#F1F5F9] transition-colors"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadNotificationCount > 0 && (
              <span
                id="unread-notifications-count"
                className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-[16px] px-1 text-[9px] font-bold text-white bg-[#2563EB] rounded-full"
              >
                {unreadNotificationCount}
              </span>
            )}
          </button>

          {showNotifMenu && (
            <div
              id="notifications-dropdown-menu"
              className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-sm border border-[#E2E8F0] py-1 z-50 animate-in fade-in"
            >
              <div className="flex items-center justify-between px-4 py-2 border-b border-[#F1F5F9]">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#0F172A]">Notifications</span>
                  {unreadNotificationCount > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] font-bold border border-blue-200/60">
                      {unreadNotificationCount} new
                    </span>
                  )}
                </div>
                <Link
                  to="/notifications"
                  onClick={() => setShowNotifMenu(false)}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  View all
                </Link>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#94A3B8]">No notifications yet</div>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setShowNotifMenu(false);
                        if (n.type.includes('REQUEST')) navigate('/requests');
                        else if (n.type === 'NEW_MESSAGE') navigate('/messages');
                        else if (n.type === 'EVENT_REGISTRATION') navigate('/events');
                        else if (n.relatedUserId) navigate(`/profile/${n.relatedUserId}`);
                      }}
                      className={`p-3 text-left hover:bg-[#F8FAFC] cursor-pointer transition-colors ${
                        !n.read ? 'bg-[#EFF6FF]/40' : ''
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#0F172A]">{n.title}</p>
                      <p className="text-[11px] text-[#64748B] line-clamp-2 mt-0.5">{n.message}</p>
                      <p className="text-[10px] text-[#94A3B8] mt-1">
                        {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Current User Profile Pill */}
        {user ? (
          <div className="flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
            <Link
              to={`/profile/${user.id}`}
              className="flex items-center gap-2 p-1 rounded-md hover:bg-[#F8FAFC] transition-colors"
            >
              <UserAvatar
                src={user.avatar}
                name={user.name}
                role={user.role}
                id={user.id}
                className="w-7 h-7 rounded-full"
              />
              <div className="hidden lg:flex flex-col text-left">
                <span className="text-xs font-semibold text-[#0F172A] leading-tight flex items-center gap-1">
                  {user.name.split(' ')[0]}
                </span>
                <span className="text-[10px] text-[#64748B] leading-tight truncate max-w-[90px]">
                  {user.department}
                </span>
              </div>
            </Link>
          </div>
        ) : (
          <Link
            to="/login"
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md shadow-sm transition-all"
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
};
