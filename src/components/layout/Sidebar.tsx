import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Home, 
  Search, 
  FolderGit2, 
  MessageSquare, 
  Bell, 
  Settings, 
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
  Users
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth();

  const isStudent = user?.role === 'STUDENT';
  const isFaculty = user?.role === 'FACULTY' || user?.role === 'PROFESSOR';
  const isAdmin = user?.role === 'COLLEGE_ADMIN' || user?.role === 'ADMIN';

  // Role-specific navigation arrays
  const getNavItems = () => {
    if (isFaculty) {
      return [
        { icon: Home, label: 'Faculty Dashboard', path: '/professor/dashboard' },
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
        { icon: ShieldCheck, label: 'Student USN Directory', path: '/institution/dashboard' },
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
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: BookOpen,
      };
    }
    if (isAdmin) {
      return {
        label: 'Institution Portal',
        color: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: Building2,
      };
    }
    return {
      label: 'Student Portal',
      color: 'bg-blue-50 text-blue-700 border-blue-200',
      icon: GraduationCap,
    };
  };

  const portal = getPortalInfo();

  return (
    <>
      <div 
        className={`fixed inset-0 bg-slate-900/50 z-20 transition-opacity md:hidden ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      
      <div className={`fixed md:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-slate-200 transform transition-transform duration-300 ease-in-out flex flex-col ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src="/rvce-logo.png"
              alt="RVCE Logo"
              className="w-8 h-8 object-contain shrink-0"
            />
            <div>
              <span className="text-sm font-bold tracking-tight text-slate-900 block leading-none">Campus Connect</span>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border inline-block mt-1 ${portal.color}`}>
                {portal.label}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="md:hidden text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-5 px-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.path}
              onClick={() => onClose()}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  isActive 
                    ? isFaculty 
                      ? 'bg-emerald-50 text-emerald-800 font-bold'
                      : isAdmin 
                      ? 'bg-purple-50 text-purple-800 font-bold'
                      : 'bg-blue-50 text-blue-700 font-bold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-1 shrink-0 text-xs">
          <NavLink
            to={`/profile/${user?.id}`}
            onClick={() => onClose()}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-xl font-medium transition-colors ${
                isActive 
                  ? 'bg-slate-100 text-slate-900 font-bold' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            <User className="h-4 w-4 shrink-0" />
            <span>My Profile</span>
          </NavLink>
          
          <NavLink
            to="/settings"
            onClick={() => onClose()}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-xl font-medium transition-colors ${
                isActive 
                  ? 'bg-slate-100 text-slate-900 font-bold' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Settings</span>
          </NavLink>
          
          <button
            onClick={() => {
              logout();
              onClose();
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl font-semibold text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </>
  );
}
