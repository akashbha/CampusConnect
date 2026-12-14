import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Megaphone,
  Search,
  Paperclip,
  CheckCircle2,
  Eye,
  Clock,
  Pin,
  Download,
  AlertTriangle,
  ShieldCheck,
  SlidersHorizontal,
  Ban,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { Announcement } from '../shared/types';
import {
  OFFICIAL_ANNOUNCEMENT_CATEGORIES,
  downloadAttachment,
  formatAudienceSummary,
  formatISTDateTime,
  getPriorityBadge,
  getStatusBadge,
} from '../utils/announcements';
import { AnnouncementDetailModal } from '../components/announcements/AnnouncementDetailModal';

interface FeedSummary {
  totalActive: number;
  unreadCount: number;
  pendingAcknowledgementCount: number;
}

export default function Announcements() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { id: routeId } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryId = searchParams.get('id') || routeId;

  const [items, setItems] = useState<Announcement[]>([]);
  const [summary, setSummary] = useState<FeedSummary>({
    totalActive: 0,
    unreadCount: 0,
    pendingAcknowledgementCount: 0,
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [priority, setPriority] = useState('ALL');
  const [viewMode, setViewMode] = useState<'ACTIVE' | 'UNREAD' | 'ACK_REQUIRED' | 'HISTORY'>('ACTIVE');

  // Detail modal state
  const [selected, setSelected] = useState<Announcement | null>(null);
  const [markingReadId, setMarkingReadId] = useState<string | null>(null);
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '10');
      if (category !== 'ALL') params.set('category', category);
      if (priority !== 'ALL') params.set('priority', priority);
      if (search.trim()) params.set('search', search.trim());
      if (viewMode === 'UNREAD') params.set('unreadOnly', 'true');
      if (viewMode === 'ACK_REQUIRED') params.set('requiresAckOnly', 'true');
      if (viewMode === 'HISTORY') params.set('includeHistory', 'true');

      const res = await api.get<Announcement[]>(`/announcements/student/feed?${params.toString()}`);
      if (res.success && res.data) {
        setItems(res.data);
        const anyRes = res as any;
        if (anyRes.summary) setSummary(anyRes.summary);
        if (anyRes.pagination?.totalPages) setTotalPages(anyRes.pagination.totalPages);
      }
    } catch (err) {
      console.error('Failed to load official announcements feed:', err);
    } finally {
      setLoading(false);
    }
  }, [page, category, priority, search, viewMode]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed, user?.id]);

  // Check if current user has publisher management authority (server-verified)
  useEffect(() => {
    let active = true;
    api.get<{ canAccessManagement: boolean }>('/announcements/my-authority').then((res) => {
      if (active && res.success && res.data) {
        setCanManage(Boolean(res.data.canAccessManagement));
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Open specific announcement if deep-linked via /announcements?id=... or /announcements/:id
  useEffect(() => {
    if (!queryId) return;
    let mounted = true;
    api.get<Announcement>(`/announcements/${queryId}`).then((res) => {
      if (mounted && res.success && res.data) {
        setSelected(res.data);
        if (!res.data.isRead) {
          handleMarkRead(res.data.id, true);
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [queryId]);

  // Real-time Socket.IO updates
  useEffect(() => {
    if (!socket) return;
    const onNewOrUpdated = () => {
      loadFeed();
    };
    socket.on('announcement:new', onNewOrUpdated);
    socket.on('announcement:updated', onNewOrUpdated);
    return () => {
      socket.off('announcement:new', onNewOrUpdated);
      socket.off('announcement:updated', onNewOrUpdated);
    };
  }, [socket, loadFeed]);

  const handleMarkRead = async (id: string, silent = false) => {
    setMarkingReadId(id);
    try {
      const res = await api.post<{ readAt: string }>(`/announcements/${id}/read`, {});
      if (res.success) {
        const readAt = res.data?.readAt || new Date().toISOString();
        setItems((prev) =>
          prev.map((a) => (a.id === id ? { ...a, isRead: true, readAt } : a))
        );
        setSelected((prev) =>
          prev && prev.id === id ? { ...prev, isRead: true, readAt } : prev
        );
        if (!(res as any).alreadyRead) {
          setSummary((prev) => ({ ...prev, unreadCount: Math.max(0, prev.unreadCount - 1) }));
        }
        if (!silent) {
          setToastMsg('Announcement marked as read.');
          setTimeout(() => setToastMsg(null), 2500);
        }
      }
    } finally {
      setMarkingReadId(null);
    }
  };

  const handleAcknowledge = async (id: string) => {
    setAcknowledgingId(id);
    try {
      const res = await api.post<{ acknowledgedAt: string }>(
        `/announcements/${id}/acknowledge`,
        {}
      );
      if (res.success) {
        const acknowledgedAt = res.data?.acknowledgedAt || new Date().toISOString();
        setItems((prev) =>
          prev.map((a) =>
            a.id === id
              ? { ...a, isRead: true, isAcknowledged: true, acknowledgedAt }
              : a
          )
        );
        setSelected((prev) =>
          prev && prev.id === id
            ? { ...prev, isRead: true, isAcknowledged: true, acknowledgedAt }
            : prev
        );
        if (!(res as any).alreadyAcknowledged) {
          setSummary((prev) => ({
            ...prev,
            pendingAcknowledgementCount: Math.max(0, prev.pendingAcknowledgementCount - 1),
          }));
        }
        setToastMsg('Official acknowledgement recorded.');
        setTimeout(() => setToastMsg(null), 3500);
      }
    } finally {
      setAcknowledgingId(null);
    }
  };

  const openAnnouncement = (ann: Announcement) => {
    setSelected(ann);
    // Opening marks read ONLY — never automatically acknowledges
    if (!ann.isRead) {
      handleMarkRead(ann.id, true);
    }
  };

  const closeDetail = () => {
    setSelected(null);
    if (searchParams.get('id')) {
      const next = new URLSearchParams(searchParams);
      next.delete('id');
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div id="official-announcements-page" className="space-y-6 pb-12">
      {/* Official RVCE Header Banner */}
      <div className="bg-gradient-to-r from-[#0F214D] via-[#1E3A8A] to-[#2563EB] rounded-3xl p-6 sm:p-8 text-white shadow-[0_12px_36px_rgba(15,33,77,0.22)] relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-2xl bg-white/95 shadow-md shrink-0">
              <img src="/rvce-logo.png" alt="RVCE Logo" className="w-11 h-11 object-contain" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold uppercase tracking-wider text-blue-100 mb-2">
                <ShieldCheck size={13} className="text-emerald-300" />
                <span>R.V. College of Engineering • Official Circulars</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2.5">
                <Megaphone size={26} className="text-amber-300 shrink-0" />
                <span>Official Announcements</span>
              </h1>
              <p className="text-xs sm:text-sm text-blue-100/95 font-medium mt-1 max-w-2xl">
                Verified notices, holiday circulars, examination updates, and academic directives published by authorized RVCE university authorities.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="px-4 py-2.5 rounded-2xl bg-white/15 border border-white/20 backdrop-blur-md text-center min-w-[92px]">
              <p className="text-xl font-black leading-none">{summary.unreadCount}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-100 mt-1">
                Unread
              </p>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-amber-500/25 border border-amber-300/35 backdrop-blur-md text-center min-w-[116px]">
              <p className="text-xl font-black leading-none">{summary.pendingAcknowledgementCount}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-100 mt-1">
                Action Required
              </p>
            </div>
            {canManage && (
              <Link
                to="/announcements/manage"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white hover:bg-blue-50 text-[#0F214D] text-xs font-extrabold shadow-md transition-all hover:-translate-y-0.5"
              >
                <SlidersHorizontal size={14} />
                <span>Announcement Management</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {toastMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 shadow-xs">
          <CheckCircle2 size={15} className="text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Filters & View Tabs */}
      <div className="bg-white/45 backdrop-blur-xl rounded-3xl border border-white/45 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ACTIVE', label: `Active Notices (${summary.totalActive})` },
                { id: 'UNREAD', label: `Unread (${summary.unreadCount})` },
                { id: 'ACK_REQUIRED', label: `Requires Acknowledgement (${summary.pendingAcknowledgementCount})` },
                { id: 'HISTORY', label: 'Past & Expired Archive' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setViewMode(tab.id);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                  viewMode === tab.id
                    ? 'bg-[#0F214D] text-white shadow-sm'
                    : 'bg-white/60 text-slate-700 hover:bg-white border border-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search notices, publisher, keywords..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white/80 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl bg-white/80 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
          >
            <option value="ALL">All Categories</option>
            {OFFICIAL_ANNOUNCEMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl bg-white/80 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
          >
            <option value="ALL">All Priority Levels</option>
            <option value="URGENT">Urgent Only</option>
            <option value="IMPORTANT">Important Only</option>
            <option value="GENERAL">General Notice</option>
          </select>
        </div>
      </div>

      {/* Announcements Feed */}
      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-500">
          Loading official RVCE announcements...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white/45 backdrop-blur-xl rounded-3xl border border-white/45 p-12 text-center space-y-2">
          <Megaphone size={32} className="mx-auto text-slate-400" />
          <p className="text-sm font-extrabold text-slate-800">No announcements match this filter</p>
          <p className="text-xs text-slate-500 font-medium">
            Official institutional circulars published for your audience will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((ann) => {
            const pBadge = getPriorityBadge(ann.priority);
            const sBadge = getStatusBadge(ann.status);
            const isCancelled = ann.status === 'CANCELLED';
            const body = ann.description || ann.content || '';
            const firstAttachment = ann.attachments?.[0];

            return (
              <article
                key={ann.id}
                className={`bg-white/60 hover:bg-white/80 backdrop-blur-xl rounded-3xl border p-5 sm:p-6 shadow-[0_8px_28px_rgba(15,23,42,0.06)] transition-all ${
                  !ann.isRead
                    ? 'border-blue-400/60 ring-1 ring-blue-500/15'
                    : 'border-white/50 hover:border-blue-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-2 min-w-0 flex-1">
                    {/* Top Metadata Pills */}
                    <div className="flex flex-wrap items-center gap-2">
                      {!ann.isRead && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                          Unread
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${pBadge.className}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${pBadge.dotClass}`} />
                        {pBadge.label}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {ann.category}
                      </span>
                      {ann.isPinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          <Pin size={10} /> Pinned
                        </span>
                      )}
                      {isCancelled && (
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${sBadge.className}`}>
                          <Ban size={11} /> Cancelled
                        </span>
                      )}
                      {ann.requiresAcknowledgement && ann.status === 'PUBLISHED' && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                            ann.isAcknowledged
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-purple-50 text-purple-800 border-purple-200'
                          }`}
                        >
                          {ann.isAcknowledged ? (
                            <>
                              <CheckCircle2 size={11} /> Acknowledged
                            </>
                          ) : (
                            <>
                              <AlertTriangle size={11} /> Acknowledgement Required
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h2
                      onClick={() => openAnnouncement(ann)}
                      className={`text-lg sm:text-xl font-black text-slate-900 hover:text-blue-700 cursor-pointer leading-snug ${
                        isCancelled ? 'line-through opacity-70' : ''
                      }`}
                    >
                      {ann.title}
                    </h2>

                    {/* Short Description */}
                    <p className="text-xs sm:text-sm text-slate-700 font-medium line-clamp-2 leading-relaxed">
                      {body}
                    </p>

                    {/* Publisher & Institutional Identity */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px] text-slate-600 font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-slate-800 font-bold">
                        <ShieldCheck size={13} className="text-blue-600 shrink-0" />
                        {ann.publisherDesignation}, R.V. College of Engineering
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} className="text-slate-400" />
                        {formatISTDateTime(ann.publishedAt || ann.createdAt)}
                      </span>
                      <span>Audience: {formatAudienceSummary(ann)}</span>
                      {ann.attachments && ann.attachments.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-blue-700 font-bold">
                          <Paperclip size={12} />
                          {ann.attachments.length} Circular File{ann.attachments.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div className="mt-4 pt-3.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAnnouncement(ann)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F214D] hover:bg-blue-800 text-white text-xs font-extrabold transition-colors shadow-xs"
                    >
                      <ExternalLink size={13} />
                      View Full Announcement
                    </button>

                    {firstAttachment && (
                      <button
                        type="button"
                        onClick={() => downloadAttachment(firstAttachment)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold transition-colors"
                      >
                        <Download size={13} />
                        Download Circular
                      </button>
                    )}

                    {!ann.isRead && (
                      <button
                        type="button"
                        disabled={markingReadId === ann.id}
                        onClick={() => handleMarkRead(ann.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        <Eye size={13} />
                        Mark as Read
                      </button>
                    )}
                  </div>

                  {ann.requiresAcknowledgement &&
                    ann.status === 'PUBLISHED' &&
                    !ann.isAcknowledged && (
                      <button
                        type="button"
                        disabled={acknowledgingId === ann.id}
                        onClick={() => handleAcknowledge(ann.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-all shadow-xs hover:-translate-y-0.5 disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} />
                        {acknowledgingId === ann.id
                          ? 'Recording...'
                          : 'I Have Read and Acknowledge'}
                      </button>
                    )}
                </div>
              </article>
            );
          })}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40"
              >
                <ChevronLeft size={14} /> Previous
              </button>
              <span className="text-xs font-bold text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Detailed Official Circular Modal */}
      {selected && (
        <AnnouncementDetailModal
          announcement={selected}
          onClose={closeDetail}
          onMarkRead={(id) => handleMarkRead(id)}
          onAcknowledge={handleAcknowledge}
          markingRead={markingReadId === selected.id}
          acknowledging={acknowledgingId === selected.id}
        />
      )}
    </div>
  );
}
