import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  GitPullRequest,
  MessageSquare,
  Calendar,
  Star,
  CheckCheck,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useSocket } from '../contexts/SocketContext';
import { Notification } from '../shared/types';

export const Notifications: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useSocket();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const navigate = useNavigate();

  const filtered = notifications.filter((n) => (filter === 'UNREAD' ? !n.read : true));

  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'REQUEST_RECEIVED':
      case 'REQUEST_ACCEPTED':
      case 'REQUEST_REJECTED':
      case 'PROJECT_INVITE':
        return <GitPullRequest size={18} className="text-blue-600" />;
      case 'NEW_MESSAGE':
        return <MessageSquare size={18} className="text-emerald-600" />;
      case 'EVENT_REGISTRATION':
        return <Calendar size={18} className="text-purple-600" />;
      case 'NEW_REVIEW':
        return <Star size={18} className="text-amber-500 fill-amber-500" />;
      default:
        return <Bell size={18} className="text-slate-600" />;
    }
  };

  const handleClick = (n: Notification) => {
    markNotificationRead(n.id);
    if (n.type.includes('REQUEST')) {
      navigate('/requests');
    } else if (n.type === 'NEW_MESSAGE') {
      navigate('/messages');
    } else if (n.type === 'EVENT_REGISTRATION') {
      navigate('/events');
    } else if (n.relatedUserId) {
      navigate(`/profile/${n.relatedUserId}`);
    }
  };

  return (
    <div id="notifications-page" className="max-w-3xl mx-auto space-y-6 animate-in fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Bell size={24} className="text-blue-600" />
            Notifications
          </h1>
          <p className="text-xs text-slate-500">Real-time alerts for collaboration updates and community activity</p>
        </div>

        <button
          type="button"
          onClick={() => markAllNotificationsRead()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200"
        >
          <CheckCheck size={14} />
          Mark all as read
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-bold">
        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            filter === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('UNREAD')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            filter === 'UNREAD' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Unread ({notifications.filter((n) => !n.read).length})
        </button>
      </div>

      {/* Notifications list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-400">
            No notifications in this view.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className={`p-4 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 shadow-xs hover:shadow-sm transition-all cursor-pointer flex items-start gap-3.5 ${
                !n.read ? 'bg-blue-50/40 border-blue-200' : ''
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                {getIcon(n.type)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {n.title}
                  </h4>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
              </div>

              {!n.read && (
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0 mt-1.5" />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
