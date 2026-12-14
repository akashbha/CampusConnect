import React from 'react';
import {
  X,
  ShieldCheck,
  Calendar,
  Clock,
  Paperclip,
  Download,
  CheckCircle2,
  Eye,
  AlertTriangle,
  Pin,
  Users,
  FileText,
  Ban,
} from 'lucide-react';
import { Announcement } from '../../shared/types';
import {
  downloadAttachment,
  formatAudienceSummary,
  formatBytes,
  formatISTDateTime,
  getPriorityBadge,
  getStatusBadge,
} from '../../utils/announcements';

interface AnnouncementDetailModalProps {
  announcement: Announcement;
  isPreview?: boolean;
  onClose: () => void;
  onMarkRead?: (id: string) => Promise<void> | void;
  onAcknowledge?: (id: string) => Promise<void> | void;
  acknowledging?: boolean;
  markingRead?: boolean;
}

export const AnnouncementDetailModal: React.FC<AnnouncementDetailModalProps> = ({
  announcement,
  isPreview = false,
  onClose,
  onMarkRead,
  onAcknowledge,
  acknowledging = false,
  markingRead = false,
}) => {
  const priority = getPriorityBadge(announcement.priority);
  const status = getStatusBadge(announcement.status);
  const bodyText = announcement.description || announcement.content || '';
  const isCancelled = announcement.status === 'CANCELLED';
  const showAckButton =
    !isPreview &&
    announcement.requiresAcknowledgement &&
    announcement.status === 'PUBLISHED' &&
    Boolean(onAcknowledge);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={announcement.title}
    >
      <div className="bg-white/95 backdrop-blur-2xl rounded-t-3xl sm:rounded-3xl border border-white/50 shadow-[0_24px_60px_rgba(15,23,42,0.28)] max-w-2xl w-full max-h-[94dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Official Institutional Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#0F214D] via-[#1E3A8A] to-[#1D4ED8] text-white flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-2 rounded-2xl bg-white/95 shadow-sm shrink-0">
              <img src="/rvce-logo.png" alt="RVCE Logo" className="w-10 h-10 object-contain" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-100">
                <ShieldCheck size={13} className="text-emerald-300 shrink-0" />
                <span>R.V. College of Engineering • Official Circular</span>
                {isPreview && (
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-400/25 text-amber-200 border border-amber-300/40 text-[10px]">
                    Preview Mode
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-white mt-0.5 truncate">
                {announcement.publisherDesignation}, R.V. College of Engineering
              </p>
              {announcement.publisherName && (
                <p className="text-[11px] text-blue-200/90 font-medium truncate">
                  Issued by {announcement.publisherName}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
            aria-label="Close announcement"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Cancelled Alert Banner */}
          {isCancelled && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3">
              <Ban size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-rose-800">
                  Official Notice Cancelled
                </p>
                <p className="text-xs text-rose-700 font-medium mt-0.5">
                  {announcement.cancellationReason ||
                    'This announcement has been cancelled by an authorized university official.'}
                </p>
                {announcement.cancelledAt && (
                  <p className="text-[11px] text-rose-600 mt-1">
                    Cancelled on {formatISTDateTime(announcement.cancelledAt)}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Badges Row */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide border ${priority.className}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${priority.dotClass}`} />
              {priority.label}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
              {announcement.category}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${status.className}`}
            >
              {status.label}
            </span>
            {announcement.isPinned && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <Pin size={11} /> Pinned
              </span>
            )}
            {announcement.requiresAcknowledgement && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
                <AlertTriangle size={11} /> Acknowledgement Required
              </span>
            )}
          </div>

          {/* Title */}
          <div>
            <h2 className={`text-xl sm:text-2xl font-black text-slate-900 leading-snug ${isCancelled ? 'line-through opacity-75' : ''}`}>
              {announcement.title}
            </h2>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
            <div className="flex items-start gap-2">
              <Calendar size={14} className="text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {announcement.status === 'SCHEDULED' ? 'Scheduled For' : 'Published Date'}
                </p>
                <p className="font-bold text-slate-800">
                  {formatISTDateTime(
                    announcement.publishedAt || announcement.publishAt || announcement.createdAt
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Users size={14} className="text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Target Audience
                </p>
                <p className="font-bold text-slate-800">{formatAudienceSummary(announcement)}</p>
              </div>
            </div>

            {announcement.expiresAt && (
              <div className="flex items-start gap-2 sm:col-span-2 pt-1 border-t border-slate-200/60">
                <Clock size={14} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Valid Until (Expiry)
                  </p>
                  <p className="font-bold text-slate-800">{formatISTDateTime(announcement.expiresAt)}</p>
                </div>
              </div>
            )}
          </div>

          {/* Official Description */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line font-medium">
              {bodyText}
            </p>
          </div>

          {/* Attachments */}
          {announcement.attachments && announcement.attachments.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Paperclip size={13} className="text-blue-600" />
                Official Circular Attachments ({announcement.attachments.length})
              </h3>
              <div className="space-y-2">
                {announcement.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <FileText size={17} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{att.name}</p>
                        <p className="text-[11px] text-slate-500 font-medium">
                          {att.mimeType} • {formatBytes(att.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadAttachment(att)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors shrink-0 shadow-xs"
                    >
                      <Download size={13} />
                      Download Circular
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 pb-safe sm:pb-4 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            {!isPreview && announcement.isRead && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <Eye size={14} /> Read {announcement.readAt ? `• ${formatISTDateTime(announcement.readAt)}` : ''}
              </span>
            )}
            {!isPreview && announcement.isAcknowledged && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold border border-emerald-200">
                <CheckCircle2 size={13} /> Acknowledged
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            {!isPreview && !announcement.isRead && onMarkRead && (
              <button
                type="button"
                disabled={markingRead}
                onClick={() => onMarkRead(announcement.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold transition-colors disabled:opacity-60"
              >
                <Eye size={14} />
                {markingRead ? 'Marking...' : 'Mark as Read'}
              </button>
            )}

            {showAckButton && !announcement.isAcknowledged && (
              <button
                type="button"
                disabled={acknowledging}
                onClick={() => onAcknowledge!(announcement.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-all shadow-sm hover:-translate-y-0.5 disabled:opacity-60"
              >
                <CheckCircle2 size={15} />
                {acknowledging ? 'Recording...' : 'I Have Read and Acknowledge'}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
