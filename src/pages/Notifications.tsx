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
  Radio,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { useSocket } from '../contexts/SocketContext';
import { useAuth } from '../contexts/AuthContext';
import { Notification } from '../shared/types';

export const Notifications: React.FC = () => {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    pushPermission,
    requestPushPermission,
    soundEnabled,
    setSoundEnabled,
    sendTestPushNotification,
  } = useSocket();

  const { user } = useAuth();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const [testingPush, setTestingPush] = useState(false);
  const navigate = useNavigate();

  const filtered = notifications.filter((n) => (filter === 'UNREAD' ? !n.read : true));

  const handleTestNotification = async () => {
    setTestingPush(true);
    try {
      await sendTestPushNotification();
    } finally {
      setTimeout(() => setTestingPush(false), 600);
    }
  };

  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'REQUEST_RECEIVED':
      case 'REQUEST_ACCEPTED':
      case 'REQUEST_REJECTED':
      case 'PROJECT_INVITE':
        return <GitPullRequest size={18} className="text-brand-600" />;
      case 'NEW_MESSAGE':
        return <MessageSquare size={18} className="text-emerald-600" />;
      case 'EVENT_REGISTRATION':
        return <Calendar size={18} className="text-brand-600" />;
      case 'NEW_REVIEW':
        return <Star size={18} className="text-amber-500 fill-amber-500" />;
      case 'ADMIN_ANNOUNCEMENT':
        return <Radio size={18} className="text-amber-600" />;
      default:
        return <Bell size={18} className="text-slate-600" />;
    }
  };

  const handleClick = (n: Notification) => {
    markNotificationRead(n.id);
    if (n.type === 'ADMIN_ANNOUNCEMENT' || n.relatedAnnouncementId) {
      navigate(
        n.relatedAnnouncementId
          ? `/announcements?id=${n.relatedAnnouncementId}`
          : '/announcements'
      );
    } else if (n.type.includes('REQUEST')) {
      navigate('/requests');
    } else if (n.type === 'NEW_MESSAGE') {
      navigate('/messages');
    } else if (n.type === 'EVENT_REGISTRATION') {
      navigate('/events');
    } else if (n.type.startsWith('COUNSELLING_')) {
      navigate(user?.role === 'STUDENT' ? '/student/counsellor' : user?.role === 'FACULTY' ? '/professor/counselling' : '/institution/counselling');
    } else if (n.relatedUserId) {
      navigate(`/profile/${n.relatedUserId}`);
    }
  };

  return (
    <div id="notifications-page" className="max-w-3xl mx-auto space-y-6 animate-in fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight flex items-center gap-2">
            <Bell size={24} className="text-brand-600" />
            Real-Time Push Notifications
          </h1>
          <p className="text-xs text-slate-500">
            Instant WebSocket and OS-level browser push alerts for interdisciplinary activities
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
              soundEnabled
                ? 'bg-brand-50 text-brand-700 border-brand-200 hover:bg-brand-100'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
            title={soundEnabled ? 'Chime sound enabled' : 'Chime sound muted'}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>{soundEnabled ? 'Chimes On' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={() => markAllNotificationsRead()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200"
          >
            <CheckCheck size={14} />
            Mark all read
          </button>
        </div>
      </div>

      {/* Realtime Push Notification Status Banner */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 shadow-xs ${
                pushPermission === 'granted'
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : pushPermission === 'denied'
                  ? 'bg-amber-50 text-amber-600 border border-amber-200'
                  : 'bg-brand-50 text-brand-600 border border-brand-200'
              }`}
            >
              {pushPermission === 'granted' ? (
                <Radio size={20} className="animate-pulse" />
              ) : pushPermission === 'denied' ? (
                <AlertCircle size={20} />
              ) : (
                <Bell size={20} />
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Browser Desktop Push Alerts</h3>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                    pushPermission === 'granted'
                      ? 'bg-emerald-100 text-emerald-800'
                      : pushPermission === 'denied'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-brand-100 text-brand-800'
                  }`}
                >
                  {pushPermission === 'granted'
                    ? 'Active & Enabled'
                    : pushPermission === 'denied'
                    ? 'Blocked by Browser'
                    : 'Permission Required'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                {pushPermission === 'granted'
                  ? 'You will receive real-time OS desktop & mobile notifications even when working in other tabs.'
                  : pushPermission === 'denied'
                  ? 'Desktop notifications were blocked in browser site permissions. In-app push banners and audio chimes remain active.'
                  : 'Grant browser permission so you never miss collaboration requests, messages, or circulars.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            {pushPermission !== 'granted' && pushPermission !== 'denied' && pushPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={requestPushPermission}
                className="px-3.5 py-1.5 text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-xs transition-colors"
              >
                Enable Desktop Push
              </button>
            )}

            <button
              type="button"
              disabled={testingPush}
              onClick={handleTestNotification}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shadow-xs transition-all disabled:opacity-50"
            >
              <Send size={12} className={testingPush ? 'animate-spin' : ''} />
              <span>{testingPush ? 'Dispatching...' : 'Test Push Alert'}</span>
            </button>
          </div>
        </div>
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
            filter === 'UNREAD' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Unread ({notifications.filter((n) => !n.read).length})
        </button>
      </div>

      {/* Notifications list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-400">
            No notifications in this view.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className={`p-4 rounded-lg bg-white border border-slate-200 hover:border-slate-300 shadow-xs hover:shadow-sm transition-all cursor-pointer flex items-start gap-3.5 ${
                !n.read ? 'bg-brand-50/40 border-brand-200' : ''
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
                <span className="w-2.5 h-2.5 rounded-full bg-brand-600 shrink-0 mt-1.5" />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
