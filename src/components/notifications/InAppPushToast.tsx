import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  MessageSquare,
  GitPullRequest,
  CheckCircle2,
  Calendar,
  Radio,
  X,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useSocket, InAppToast } from '../../contexts/SocketContext';
import { UserAvatar } from '../common/UserAvatar';

const ToastItem: React.FC<{ toast: InAppToast; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss,
}) => {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 6000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const getIcon = () => {
    switch (toast.type) {
      case 'NEW_MESSAGE':
        return <MessageSquare size={16} className="text-emerald-600" />;
      case 'REQUEST_RECEIVED':
      case 'REQUEST_ACCEPTED':
        return <GitPullRequest size={16} className="text-blue-600" />;
      case 'ANNOUNCEMENT':
        return <Radio size={16} className="text-amber-600" />;
      case 'EVENT_REGISTRATION':
        return <Calendar size={16} className="text-purple-600" />;
      default:
        return <Sparkles size={16} className="text-blue-600" />;
    }
  };

  const handleClickAction = () => {
    onDismiss(toast.id);
    if (toast.actionUrl) {
      navigate(toast.actionUrl);
    }
  };

  return (
    <div
      className="pointer-events-auto bg-white/40 hover:bg-white/50 backdrop-blur-xl border border-white/40 shadow-[0_8px_32px_0_rgba(0,0,0,0.15)] rounded-2xl p-4 flex items-start gap-3.5 transition-all duration-300 transform hover:scale-[1.01] animate-in slide-in-from-top-2 fade-in"
      role="alert"
    >
      {toast.avatar ? (
        <UserAvatar
          src={toast.avatar}
          name={toast.title}
          className="w-9 h-9 rounded-xl shrink-0 border border-white/40 shadow-xs"
        />
      ) : (
        <div className="w-9 h-9 rounded-xl bg-white/40 border border-white/40 backdrop-blur-md flex items-center justify-center shrink-0 shadow-xs">
          {getIcon()}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <p className="text-xs font-black text-slate-900 truncate">{toast.title}</p>
          <span className="text-[10px] text-slate-500 shrink-0 font-semibold">Just now</span>
        </div>
        <p className="text-xs text-slate-700 font-medium line-clamp-2 mt-0.5 leading-snug">{toast.message}</p>

        {toast.actionLabel && (
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={handleClickAction}
              className="inline-flex items-center gap-1 text-[11px] font-extrabold text-blue-800 hover:text-blue-900 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 px-3 py-1 rounded-xl transition-all shadow-xs"
            >
              {toast.actionLabel}
              <ArrowRight size={12} />
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="text-slate-400 hover:text-slate-700 p-1 -mr-1 -mt-1 rounded-lg hover:bg-white/40 transition-colors"
        aria-label="Dismiss Notification"
      >
        <X size={14} />
      </button>
    </div>
  );
};

export const InAppPushToast: React.FC = () => {
  const { activeToasts, dismissToast } = useSocket();

  if (activeToasts.length === 0) return null;

  return (
    <div
      id="in-app-push-toast-container"
      className="fixed top-16 sm:top-4 left-3 right-3 sm:left-auto sm:right-4 z-50 flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {activeToasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
};
