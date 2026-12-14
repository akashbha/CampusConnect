import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Megaphone,
  Plus,
  Search,
  Eye,
  Edit3,
  BarChart3,
  Send,
  Ban,
  Archive,
  ShieldCheck,
  Users,
  CheckCircle2,
  AlertTriangle,
  Pin,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Trash2,
  History,
  FileText,
  Lock,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import {
  Announcement,
  AnnouncementAuditLog,
  AnnouncementPermission,
  OfficialDesignation,
  PublisherPermissionRecord,
} from '../shared/types';
import { RVCE_DEPARTMENTS } from '../utils/rvce';
import {
  OFFICIAL_ANNOUNCEMENT_CATEGORIES,
  OFFICIAL_DESIGNATIONS,
  PERMISSION_LABELS,
  formatAudienceSummary,
  formatISTDateTime,
  getPriorityBadge,
  getStatusBadge,
} from '../utils/announcements';
import {
  AnnouncementEditorModal,
  PublisherAuthorityInfo,
} from '../components/announcements/AnnouncementEditorModal';
import { AnnouncementDetailModal } from '../components/announcements/AnnouncementDetailModal';
import { AnnouncementAnalyticsModal } from '../components/announcements/AnnouncementAnalyticsModal';

interface ManagementSummary {
  total: number;
  published: number;
  scheduled: number;
  drafts: number;
  expired: number;
  cancelled: number;
  archived: number;
}

interface PublishersPayload {
  publishers: PublisherPermissionRecord[];
  eligibleUsers: {
    id: string;
    name: string;
    email: string;
    role: string;
    department: string;
    designation?: string;
  }[];
  allPermissions: AnnouncementPermission[];
  defaultDesignationPermissions: Record<
    OfficialDesignation,
    { permissions: AnnouncementPermission[]; allowedCategories?: string[] }
  >;
  auditLogs: AnnouncementAuditLog[];
}

export default function AnnouncementManagement() {
  const { user } = useAuth();

  const [authority, setAuthority] = useState<PublisherAuthorityInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ANNOUNCEMENTS' | 'PUBLISHERS'>('ANNOUNCEMENTS');

  // Table state
  const [items, setItems] = useState<Announcement[]>([]);
  const [summary, setSummary] = useState<ManagementSummary>({
    total: 0,
    published: 0,
    scheduled: 0,
    drafts: 0,
    expired: 0,
    cancelled: 0,
    archived: 0,
  });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [publisherFilter, setPublisherFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Modals
  const [showEditor, setShowEditor] = useState(false);
  const [editingItem, setEditingItem] = useState<Announcement | null>(null);
  const [viewingItem, setViewingItem] = useState<Announcement | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [analyticsItem, setAnalyticsItem] = useState<Announcement | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Announcement | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [archiveTarget, setArchiveTarget] = useState<Announcement | null>(null);

  // Publishers tab state
  const [pubData, setPubData] = useState<PublishersPayload | null>(null);
  const [pubLoading, setPubLoading] = useState(false);
  const [grantUserId, setGrantUserId] = useState('');
  const [grantDesignation, setGrantDesignation] = useState<OfficialDesignation>('Dean Academics');
  const [grantPermissions, setGrantPermissions] = useState<AnnouncementPermission[]>([]);
  const [grantDepartments, setGrantDepartments] = useState<string[]>([]);
  const [grantNotes, setGrantNotes] = useState('');
  const [savingPublisher, setSavingPublisher] = useState(false);

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4500);
  };

  // 1. Load backend-verified authority
  useEffect(() => {
    let mounted = true;
    setAuthLoading(true);
    api.get<PublisherAuthorityInfo>('/announcements/my-authority').then((res) => {
      if (!mounted) return;
      if (res.success && res.data) {
        setAuthority(res.data);
      } else {
        setAuthority(null);
      }
      setAuthLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  // 2. Load announcements table
  const loadAnnouncements = useCallback(async () => {
    if (!authority?.canAccessManagement) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ mode: 'manage', page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      if (priorityFilter !== 'ALL') params.set('priority', priorityFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (deptFilter !== 'ALL') params.set('department', deptFilter);
      if (publisherFilter !== 'ALL') params.set('publisherId', publisherFilter);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);

      const res = await api.get<Announcement[]>(`/announcements?${params.toString()}`);
      if (res.success && res.data) {
        setItems(res.data);
        const anyRes = res as any;
        if (anyRes.summary) setSummary(anyRes.summary);
        if (anyRes.pagination?.totalPages) setTotalPages(anyRes.pagination.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [
    authority?.canAccessManagement,
    page,
    search,
    categoryFilter,
    priorityFilter,
    statusFilter,
    deptFilter,
    publisherFilter,
    fromDate,
    toDate,
  ]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  // 3. Load publisher management data
  const loadPublishers = useCallback(async () => {
    if (!authority?.permissions.includes('announcement.manage.publishers')) return;
    setPubLoading(true);
    try {
      const res = await api.get<PublishersPayload>('/announcements/publishers');
      if (res.success && res.data) {
        setPubData(res.data);
        if (!grantUserId && res.data.eligibleUsers.length > 0) {
          setGrantUserId(res.data.eligibleUsers[0].id);
        }
        if (grantPermissions.length === 0 && res.data.defaultDesignationPermissions[grantDesignation]) {
          setGrantPermissions(res.data.defaultDesignationPermissions[grantDesignation].permissions);
        }
      }
    } finally {
      setPubLoading(false);
    }
  }, [authority, grantDesignation, grantPermissions.length, grantUserId]);

  useEffect(() => {
    if (activeTab === 'PUBLISHERS') {
      loadPublishers();
    }
  }, [activeTab, loadPublishers]);

  const handlePublishDraft = async (ann: Announcement) => {
    const res = await api.post(`/announcements/${ann.id}/publish`, {});
    if (res.success) {
      showToast('success', `"${ann.title}" published and notifications queued!`);
      loadAnnouncements();
    } else {
      showToast('error', res.error?.message || 'Unable to publish draft.');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    const res = await api.post(`/announcements/${cancelTarget.id}/cancel`, {
      reason: cancelReason.trim(),
    });
    if (res.success) {
      showToast('success', `"${cancelTarget.title}" has been cancelled.`);
      setCancelTarget(null);
      setCancelReason('');
      loadAnnouncements();
    } else {
      showToast('error', res.error?.message || 'Unable to cancel announcement.');
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    const res = await api.post(`/announcements/${archiveTarget.id}/archive`, {});
    if (res.success) {
      showToast('success', `"${archiveTarget.title}" archived.`);
      setArchiveTarget(null);
      loadAnnouncements();
    } else {
      showToast('error', res.error?.message || 'Unable to archive announcement.');
    }
  };

  const handleGrantPublisher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantUserId) return;
    setSavingPublisher(true);
    try {
      const res = await api.post('/announcements/publishers', {
        userId: grantUserId,
        designation: grantDesignation,
        permissions: grantPermissions,
        allowedDepartments: grantDepartments,
        notes: grantNotes.trim() || undefined,
      });
      if (res.success) {
        showToast('success', res.message || 'Publisher permissions saved.');
        setGrantNotes('');
        loadPublishers();
      } else {
        showToast('error', res.error?.message || 'Could not update publisher permissions.');
      }
    } finally {
      setSavingPublisher(false);
    }
  };

  const handleRevokePublisher = async (record: PublisherPermissionRecord) => {
    const res = await api.delete(`/announcements/publishers/${record.id}`);
    if (res.success) {
      showToast('success', `Revoked publisher access for ${record.user?.name || record.userId}.`);
      loadPublishers();
    } else {
      showToast('error', res.error?.message || 'Unable to revoke publisher.');
    }
  };

  const handleDesignationSelect = (desig: OfficialDesignation) => {
    setGrantDesignation(desig);
    const bundle = pubData?.defaultDesignationPermissions?.[desig];
    if (bundle) {
      setGrantPermissions(bundle.permissions);
    }
  };

  const toggleGrantPerm = (perm: AnnouncementPermission) => {
    setGrantPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  if (authLoading) {
    return (
      <div className="py-16 text-center text-xs font-bold text-slate-500">
        Verifying official publisher credentials...
      </div>
    );
  }

  if (!authority?.canAccessManagement) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white/60 backdrop-blur-xl rounded-3xl border border-rose-200 p-8 text-center space-y-4 shadow-md">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
          <Lock size={26} />
        </div>
        <h1 className="text-xl font-black text-slate-900">Publisher Authorization Required</h1>
        <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
          Only verified RVCE officials with active announcement publishing permissions (Principal,
          Deans, Registrar, Examination Controller, authorized HODs, or College Admin) can access
          Announcement Management.
        </p>
        <Link
          to="/announcements"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F214D] text-white text-xs font-extrabold hover:bg-blue-800 transition-colors"
        >
          <Megaphone size={14} />
          Go to Official Announcements Feed
        </Link>
      </div>
    );
  }

  const canManagePublishers = authority.permissions.includes('announcement.manage.publishers');
  const canCreate = authority.permissions.includes('announcement.create');
  const canPublish = authority.permissions.includes('announcement.publish');
  const canCancel = authority.permissions.includes('announcement.cancel');
  const canViewAnalytics = authority.permissions.includes('announcement.view.analytics');
  const canEditAny = authority.permissions.includes('announcement.edit.any');
  const canEditOwn = authority.permissions.includes('announcement.edit.own');

  // Unique publishers seen in items for filter dropdown
  const publisherOptions = Array.from(
    new Map(
      items.map((a) => [a.publisherId, `${a.publisherName || a.authorName} (${a.publisherDesignation})`])
    ).entries()
  );

  return (
    <div id="announcement-management-page" className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0F214D] via-[#1E3A8A] to-[#1D4ED8] rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-2xl bg-white/95 shadow-md shrink-0">
            <img src="/rvce-logo.png" alt="RVCE Logo" className="w-11 h-11 object-contain" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold uppercase tracking-wider text-blue-100 mb-2">
              <ShieldCheck size={13} className="text-emerald-300" />
              <span>Authorized Authority: {authority.designation}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Announcement Management
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/95 font-medium mt-1">
              Draft, schedule, publish, and monitor official R.V. College of Engineering circulars and student acknowledgements.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/announcements"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors"
          >
            <Eye size={14} />
            Student View
          </Link>
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setShowEditor(true);
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-white hover:bg-blue-50 text-[#0F214D] text-xs sm:text-sm font-black shadow-md transition-all hover:-translate-y-0.5"
            >
              <Plus size={16} />
              + Create Announcement
            </button>
          )}
        </div>
      </div>

      {/* Feedback Toast */}
      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 size={15} className="text-emerald-600" />
          ) : (
            <AlertTriangle size={15} className="text-rose-600" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Total Announcements', value: summary.total, accent: 'text-slate-900', bg: 'bg-white/60 border-white/50' },
          { label: 'Published', value: summary.published, accent: 'text-emerald-700', bg: 'bg-emerald-50/70 border-emerald-200/70' },
          { label: 'Scheduled', value: summary.scheduled, accent: 'text-indigo-700', bg: 'bg-indigo-50/70 border-indigo-200/70' },
          { label: 'Drafts', value: summary.drafts, accent: 'text-slate-700', bg: 'bg-slate-100/80 border-slate-200' },
          { label: 'Expired', value: summary.expired, accent: 'text-amber-800', bg: 'bg-amber-50/70 border-amber-200/70' },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 backdrop-blur-xl shadow-xs ${card.bg}`}
          >
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              {card.label}
            </p>
            <p className={`text-2xl sm:text-3xl font-black mt-1 ${card.accent}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('ANNOUNCEMENTS')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
            activeTab === 'ANNOUNCEMENTS'
              ? 'bg-[#0F214D] text-white shadow-sm'
              : 'bg-white/60 text-slate-700 border border-slate-200 hover:bg-white'
          }`}
        >
          <FileText size={14} />
          Announcements Register ({summary.total})
        </button>

        {canManagePublishers && (
          <button
            type="button"
            onClick={() => setActiveTab('PUBLISHERS')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
              activeTab === 'PUBLISHERS'
                ? 'bg-[#0F214D] text-white shadow-sm'
                : 'bg-white/60 text-slate-700 border border-slate-200 hover:bg-white'
            }`}
          >
            <Users size={14} />
            Authorized Publishers &amp; Permissions
          </button>
        )}
      </div>

      {/* TAB 1: ANNOUNCEMENT MANAGEMENT TABLE */}
      {activeTab === 'ANNOUNCEMENTS' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white/55 backdrop-blur-xl rounded-3xl border border-white/50 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative lg:col-span-2">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by title, publisher, or notice content..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-900"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Categories</option>
              {OFFICIAL_ANNOUNCEMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="IMPORTANT">Important</option>
              <option value="GENERAL">General</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="DRAFT">Draft</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="EXPIRED">Expired</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Departments</option>
              {RVCE_DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>

            <select
              value={publisherFilter}
              onChange={(e) => {
                setPublisherFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Publishers</option>
              {publisherOptions.map(([pid, label]) => (
                <option key={pid} value={pid}>
                  {label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                aria-label="From date"
                className="w-1/2 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                aria-label="To date"
                className="w-1/2 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
              />
            </div>
          </div>

          {/* Table */}
          <div className="bg-white/70 backdrop-blur-xl rounded-3xl border border-white/50 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs font-bold text-slate-500">
                Loading announcements register...
              </div>
            ) : items.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <p className="text-sm font-extrabold text-slate-800">No announcements found</p>
                <p className="text-xs text-slate-500">
                  Adjust your filters or click "+ Create Announcement" to issue a new circular.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile & Tablet Card Register (zero horizontal table scrolling) */}
                <div className="lg:hidden divide-y divide-slate-200/70">
                  {items.map((ann) => {
                    const pBadge = getPriorityBadge(ann.priority);
                    const sBadge = getStatusBadge(ann.status);
                    const canEditThis =
                      (canEditAny || (canEditOwn && ann.publisherId === user?.id)) &&
                      ann.status !== 'CANCELLED' &&
                      ann.status !== 'ARCHIVED';
                    const canPublishThis =
                      canPublish &&
                      (ann.status === 'DRAFT' || ann.status === 'SCHEDULED') &&
                      (ann.publisherId === user?.id || canEditAny || canManagePublishers);
                    const canCancelThis =
                      canCancel &&
                      (ann.status === 'PUBLISHED' || ann.status === 'SCHEDULED') &&
                      (ann.publisherId === user?.id || canEditAny || canManagePublishers);

                    return (
                      <div key={ann.id} className="p-4 space-y-3 bg-white/80">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${sBadge.className}`}>
                            {sBadge.label}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${pBadge.className}`}>
                            {pBadge.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold text-[10px]">
                            {ann.category}
                          </span>
                          {ann.isPinned && <Pin size={12} className="text-amber-600" />}
                        </div>

                        <div>
                          <p className="text-sm font-black text-slate-900 leading-snug">{ann.title}</p>
                          <p className="text-[11px] font-semibold text-slate-600 mt-1">
                            {ann.publisherDesignation} • {formatAudienceSummary(ann)}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatISTDateTime(ann.publishedAt || ann.publishAt || ann.createdAt)}
                          </p>
                          {ann.stats && ann.status === 'PUBLISHED' && (
                            <p className="text-[11px] font-bold text-blue-700 mt-1">
                              Read {ann.stats.readCount}/{ann.stats.totalTargeted} ({ann.stats.readPercentage}%)
                              {ann.requiresAcknowledgement
                                ? ` • Ack ${ann.stats.acknowledgedCount}/${ann.stats.totalTargeted}`
                                : ''}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewMode(ann.status === 'DRAFT' || ann.status === 'SCHEDULED');
                              setViewingItem(ann);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold"
                          >
                            <Eye size={13} /> View
                          </button>
                          {canEditThis && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(ann);
                                setShowEditor(true);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold"
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                          )}
                          {canPublishThis && (
                            <button
                              type="button"
                              onClick={() => handlePublishDraft(ann)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                            >
                              <Send size={13} /> Publish
                            </button>
                          )}
                          {canViewAnalytics && (
                            <button
                              type="button"
                              onClick={() => setAnalyticsItem(ann)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-bold"
                            >
                              <BarChart3 size={13} /> Analytics
                            </button>
                          )}
                          {canCancelThis && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(ann)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
                            >
                              <Ban size={13} /> Cancel
                            </button>
                          )}
                          {ann.status !== 'ARCHIVED' && canCancel && (
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(ann)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                            >
                              <Archive size={13} /> Archive
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Register Table */}
                <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/90 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-600 font-extrabold">
                    <tr>
                      <th className="px-4 py-3.5">Title</th>
                      <th className="px-3 py-3.5">Category</th>
                      <th className="px-3 py-3.5">Priority</th>
                      <th className="px-3 py-3.5">Publisher</th>
                      <th className="px-3 py-3.5">Target Audience</th>
                      <th className="px-3 py-3.5">Publication Date</th>
                      <th className="px-3 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((ann) => {
                      const pBadge = getPriorityBadge(ann.priority);
                      const sBadge = getStatusBadge(ann.status);
                      const canEditThis =
                        (canEditAny || (canEditOwn && ann.publisherId === user?.id)) &&
                        ann.status !== 'CANCELLED' &&
                        ann.status !== 'ARCHIVED';
                      const canPublishThis =
                        canPublish &&
                        (ann.status === 'DRAFT' || ann.status === 'SCHEDULED') &&
                        (ann.publisherId === user?.id || canEditAny || canManagePublishers);
                      const canCancelThis =
                        canCancel &&
                        (ann.status === 'PUBLISHED' || ann.status === 'SCHEDULED') &&
                        (ann.publisherId === user?.id || canEditAny || canManagePublishers);

                      return (
                        <tr key={ann.id} className="hover:bg-blue-50/35 transition-colors">
                          <td className="px-4 py-3.5 max-w-[240px]">
                            <div className="flex items-center gap-1.5">
                              {ann.isPinned && <Pin size={12} className="text-amber-600 shrink-0" />}
                              <p className="font-extrabold text-slate-900 truncate">{ann.title}</p>
                            </div>
                            {ann.stats && ann.status === 'PUBLISHED' && (
                              <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
                                Read {ann.stats.readCount}/{ann.stats.totalTargeted} ({ann.stats.readPercentage}%)
                                {ann.requiresAcknowledgement
                                  ? ` • Ack ${ann.stats.acknowledgedCount}/${ann.stats.totalTargeted}`
                                  : ''}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                              {ann.category}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${pBadge.className}`}
                            >
                              {pBadge.label}
                            </span>
                          </td>
                          <td className="px-3 py-3.5">
                            <p className="font-bold text-slate-800 whitespace-nowrap">
                              {ann.publisherDesignation}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate max-w-[140px]">
                              {ann.publisherName || ann.authorName}
                            </p>
                          </td>
                          <td className="px-3 py-3.5 max-w-[160px]">
                            <p className="font-semibold text-slate-700 truncate">
                              {formatAudienceSummary(ann)}
                            </p>
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap text-[11px] font-medium text-slate-600">
                            {formatISTDateTime(ann.publishedAt || ann.publishAt || ann.createdAt)}
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${sBadge.className}`}
                            >
                              {sBadge.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="View / Preview"
                                onClick={() => {
                                  setPreviewMode(ann.status === 'DRAFT' || ann.status === 'SCHEDULED');
                                  setViewingItem(ann);
                                }}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-800"
                              >
                                <Eye size={14} />
                              </button>

                              {canEditThis && (
                                <button
                                  type="button"
                                  title="Edit"
                                  onClick={() => {
                                    setEditingItem(ann);
                                    setShowEditor(true);
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-800"
                                >
                                  <Edit3 size={14} />
                                </button>
                              )}

                              {canPublishThis && (
                                <button
                                  type="button"
                                  title="Publish Now"
                                  onClick={() => handlePublishDraft(ann)}
                                  className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800"
                                >
                                  <Send size={14} />
                                </button>
                              )}

                              {canViewAnalytics && (
                                <button
                                  type="button"
                                  title="View Analytics"
                                  onClick={() => setAnalyticsItem(ann)}
                                  className="p-1.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-800"
                                >
                                  <BarChart3 size={14} />
                                </button>
                              )}

                              {canCancelThis && (
                                <button
                                  type="button"
                                  title="Cancel Announcement"
                                  onClick={() => setCancelTarget(ann)}
                                  className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700"
                                >
                                  <Ban size={14} />
                                </button>
                              )}

                              {ann.status !== 'ARCHIVED' && canCancel && (
                                <button
                                  type="button"
                                  title="Archive"
                                  onClick={() => setArchiveTarget(ann)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                                >
                                  <Archive size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </>
            )}

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">
                  Page {page} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-slate-200 font-bold disabled:opacity-40"
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-slate-200 font-bold disabled:opacity-40"
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUTHORIZED PUBLISHERS & PERMISSION AUDIT */}
      {activeTab === 'PUBLISHERS' && canManagePublishers && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Grant / Update Publisher Form */}
          <form
            onSubmit={handleGrantPublisher}
            className="lg:col-span-5 bg-white/70 backdrop-blur-xl rounded-3xl border border-white/50 p-6 shadow-sm space-y-4 h-fit"
          >
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <UserPlus size={18} className="text-blue-600" />
              Grant or Update Publisher Authority
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Select Faculty / Admin Official
              </label>
              <select
                value={grantUserId}
                onChange={(e) => setGrantUserId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
              >
                {(pubData?.eligibleUsers || []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.role} ({u.department})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Official University Designation
              </label>
              <select
                value={grantDesignation}
                onChange={(e) => handleDesignationSelect(e.target.value as OfficialDesignation)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-900"
              >
                {OFFICIAL_DESIGNATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Granular Permissions
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(Object.keys(PERMISSION_LABELS) as AnnouncementPermission[]).map((perm) => (
                  <label
                    key={perm}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={grantPermissions.includes(perm)}
                      onChange={() => toggleGrantPerm(perm)}
                      className="rounded text-blue-600"
                    />
                    <span className="truncate">{PERMISSION_LABELS[perm]}</span>
                  </label>
                ))}
              </div>
            </div>

            {grantDesignation === 'HOD' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Authorized Department(s) for HOD
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
                  {RVCE_DEPARTMENTS.map((d) => {
                    const active = grantDepartments.includes(d.name);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setGrantDepartments((prev) =>
                            prev.includes(d.name)
                              ? prev.filter((x) => x !== d.name)
                              : [...prev, d.name]
                          )
                        }
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {d.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Authorization Note (Optional)
              </label>
              <input
                type="text"
                value={grantNotes}
                onChange={(e) => setGrantNotes(e.target.value)}
                placeholder="e.g., Authorized for Examination circulars"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={savingPublisher}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition-colors shadow-sm disabled:opacity-50"
            >
              {savingPublisher ? 'Saving...' : 'Save Publisher Authority'}
            </button>
          </form>

          {/* Active Publishers + Permission Audit Log */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white/70 backdrop-blur-xl rounded-3xl border border-white/50 p-6 shadow-sm space-y-3">
              <h2 className="text-base font-black text-slate-900">
                Active Institutional Publishers
              </h2>
              {pubLoading ? (
                <p className="text-xs text-slate-500">Loading authorized publishers...</p>
              ) : (
                <div className="space-y-2.5">
                  {(pubData?.publishers || []).map((rec) => (
                    <div
                      key={rec.id}
                      className="p-4 rounded-2xl bg-white border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-black text-slate-900">
                            {rec.user?.name || rec.userId}
                          </p>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-800 border border-blue-200">
                            {rec.designation}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              rec.isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {rec.isActive ? 'Active' : 'Revoked'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium">
                          {rec.user?.email} • {rec.permissions.length} permissions
                          {rec.allowedDepartments.length > 0
                            ? ` • Depts: ${rec.allowedDepartments.join(', ')}`
                            : ' • Institution-wide'}
                        </p>
                      </div>

                      {rec.isActive && rec.userId !== user?.id && (
                        <button
                          type="button"
                          onClick={() => handleRevokePublisher(rec)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold shrink-0"
                        >
                          <Trash2 size={12} />
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Permission Audit Trail */}
            <div className="bg-white/70 backdrop-blur-xl rounded-3xl border border-white/50 p-6 shadow-sm space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <History size={14} className="text-indigo-600" />
                Permission Audit Trail
              </h3>
              {(pubData?.auditLogs || []).length === 0 ? (
                <p className="text-xs text-slate-500">No permission changes recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {pubData!.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-extrabold text-slate-900">{log.action}</span>
                        <span className="text-slate-600"> by {log.actorName || log.actorId}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        {formatISTDateTime(log.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showEditor && authority && (
        <AnnouncementEditorModal
          authority={authority}
          initialAnnouncement={editingItem}
          onClose={() => {
            setShowEditor(false);
            setEditingItem(null);
          }}
          onSaved={(_ann, msg) => {
            setShowEditor(false);
            setEditingItem(null);
            showToast('success', msg);
            loadAnnouncements();
          }}
        />
      )}

      {/* View / Preview Modal */}
      {viewingItem && (
        <AnnouncementDetailModal
          announcement={viewingItem}
          isPreview={previewMode}
          onClose={() => setViewingItem(null)}
        />
      )}

      {/* Analytics Modal */}
      {analyticsItem && (
        <AnnouncementAnalyticsModal
          announcement={analyticsItem}
          onClose={() => setAnalyticsItem(null)}
        />
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-rose-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Ban size={18} className="text-rose-600" />
              Cancel Official Announcement
            </h3>
            <p className="text-xs text-slate-600 font-medium">
              Cancelling <strong>"{cancelTarget.title}"</strong> preserves the institutional record
              and clearly marks it as <strong>Cancelled</strong> for students who already received it.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Cancellation Reason{' '}
                {(cancelTarget.priority === 'URGENT' || cancelTarget.priority === 'IMPORTANT') && '*'}
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Superseded by revised circular"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason('');
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                Keep Active
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {archiveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Archive size={18} className="text-slate-700" />
              Archive Official Announcement
            </h3>
            <p className="text-xs text-slate-600 font-medium">
              Archive <strong>"{archiveTarget.title}"</strong>? It will move out of active student
              feeds while remaining preserved in historical institutional records.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmArchive}
                className="px-4 py-2 rounded-xl bg-[#0F214D] hover:bg-blue-800 text-white text-xs font-extrabold"
              >
                Archive Notice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
