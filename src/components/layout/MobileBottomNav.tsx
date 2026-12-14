import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Megaphone,
  Search,
  MessageSquare,
  Menu,
  SlidersHorizontal,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';

interface MobileBottomNavProps {
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onOpenMenu }) => {
  const { user } = useAuth();
  const { unreadNotificationCount } = useSocket();

  const isFaculty = user?.role === 'FACULTY' || user?.role === 'PROFESSOR';
  const isAdmin = user?.role === 'COLLEGE_ADMIN' || user?.role === 'ADMIN';

  const homePath = isAdmin
    ? '/institution/dashboard'
    : isFaculty
    ? '/professor/dashboard'
    : '/student/dashboard';

  const thirdItem = isAdmin
    ? { icon: SlidersHorizontal, label: 'Manage', path: '/announcements/manage' }
    : isFaculty
    ? { icon: ClipboardCheck, label: 'Mentoring', path: '/professor/counselling' }
    : { icon: Search, label: 'Discover', path: '/discover' };

  const items: {
    icon: React.ComponentType<{ size?: number; className?: string }>;
    label: string;
    path: string;
    showDot?: boolean;
  }[] = [
    { icon: Home, label: 'Home', path: homePath },
    { icon: Megaphone, label: 'Notices', path: '/announcements', showDot: unreadNotificationCount > 0 },
    thirdItem,
    { icon: MessageSquare, label: 'Chat', path: '/messages' },
  ];

  return (
    <nav
      id="mobile-bottom-nav"
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/92 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-4px_24px_rgba(15,23,42,0.08)] pb-safe"
    >
      <div className="grid grid-cols-5 items-center h-14 px-1">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
                isActive ? 'text-blue-600' : 'text-slate-600 hover:text-slate-900'
              }`
            }
          >
            <span className="relative">
              <item.icon size={19} />
              {item.showDot && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-blue-600 ring-2 ring-white" />
              )}
            </span>
            <span className="leading-none truncate max-w-full">{item.label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold text-slate-600 hover:text-slate-900 transition-colors"
          aria-label="Open full navigation menu"
        >
          <Menu size={19} />
          <span className="leading-none">More</span>
        </button>
      </div>
    </nav>
  );
};
