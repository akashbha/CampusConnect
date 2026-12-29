import React, { useState, useRef } from 'react';
import {
  X,
  Send,
  Save,
  Eye,
  Paperclip,
  Trash2,
  Calendar,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Pin,
  CheckCircle2,
  Upload,
  FileText,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import {
  Announcement,
  AnnouncementAttachment,
  AnnouncementAudienceType,
  AnnouncementPermission,
  AnnouncementPriority,
  OfficialAnnouncementCategory,
  OfficialDesignation,
} from '../../shared/types';
import { RVCE_DEPARTMENTS, RVCE_PG_PROGRAMS, RVCE_UG_PROGRAMS } from '../../utils/rvce';
import {
  AUDIENCE_OPTIONS,
  OFFICIAL_ANNOUNCEMENT_CATEGORIES,
  formatBytes,
} from '../../utils/announcements';
import { AnnouncementDetailModal } from './AnnouncementDetailModal';

export interface PublisherAuthorityInfo {
  canAccessManagement: boolean;
  isActive: boolean;
  designation?: OfficialDesignation;
  permissions: AnnouncementPermission[];
  allowedDepartments: string[];
  availableCategories: OfficialAnnouncementCategory[];
  studentGroups: { id: string; label: string }[];
  timezone: string;
}

interface AnnouncementEditorModalProps {
  authority: PublisherAuthorityInfo;
  initialAnnouncement?: Announcement | null;
  onClose: () => void;
  onSaved: (announcement: Announcement, message: string) => void;
}

function toDatetimeLocalIST(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  // Convert to IST (+05:30) for datetime-local input display
  const istMs = d.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 16);
}

export const AnnouncementEditorModal: React.FC<AnnouncementEditorModalProps> = ({
  authority,
  initialAnnouncement,
  onClose,
  onSaved,
}) => {
  const { user } = useAuth();
  const isEditing = Boolean(initialAnnouncement);
  const canInstitution = authority.permissions.includes('announcement.publish.institution');
  const canSchedule = authority.permissions.includes('announcement.schedule');
  const canPublish = authority.permissions.includes('announcement.publish');

  const allowedCategories =
    authority.availableCategories && authority.availableCategories.length > 0
      ? authority.availableCategories
      : OFFICIAL_ANNOUNCEMENT_CATEGORIES;

  const defaultAudience: AnnouncementAudienceType = initialAnnouncement?.targetAudience
    ? initialAnnouncement.targetAudience
    : canInstitution
    ? 'ALL_STUDENTS'
    : 'SPECIFIC_DEPARTMENT';

  const defaultDepts: string[] = initialAnnouncement?.departmentIds?.length
    ? initialAnnouncement.departmentIds
    : !canInstitution && authority.allowedDepartments.length > 0
    ? [authority.allowedDepartments[0]]
    : [];

  const [title, setTitle] = useState(initialAnnouncement?.title || '');
  const [description, setDescription] = useState(
    initialAnnouncement?.description || initialAnnouncement?.content || ''
  );
  const [category, setCategory] = useState<OfficialAnnouncementCategory>(
    (allowedCategories.includes(initialAnnouncement?.category as OfficialAnnouncementCategory)
      ? (initialAnnouncement?.category as OfficialAnnouncementCategory)
      : allowedCategories[0]) || 'General Notice'
  );
  const [priority, setPriority] = useState<AnnouncementPriority>(
    initialAnnouncement?.priority || 'IMPORTANT'
  );
  const [targetAudience, setTargetAudience] = useState<AnnouncementAudienceType>(defaultAudience);
  const [departmentIds, setDepartmentIds] = useState<string[]>(defaultDepts);
  const [academicYears, setAcademicYears] = useState<number[]>(
    initialAnnouncement?.academicYears || []
  );
  const [programs, setPrograms] = useState<string[]>(initialAnnouncement?.programs || []);
  const [studentGroupIds, setStudentGroupIds] = useState<string[]>(
    initialAnnouncement?.studentGroupIds || []
  );
  const [attachments, setAttachments] = useState<AnnouncementAttachment[]>(
    initialAnnouncement?.attachments || []
  );
  const [publishMode, setPublishMode] = useState<'PUBLISHED' | 'SCHEDULED' | 'DRAFT'>(
    initialAnnouncement?.status === 'SCHEDULED'
      ? 'SCHEDULED'
      : initialAnnouncement?.status === 'DRAFT'
      ? 'DRAFT'
      : 'PUBLISHED'
  );
  const [publishAt, setPublishAt] = useState(toDatetimeLocalIST(initialAnnouncement?.publishAt));
  const [expiresAt, setExpiresAt] = useState(toDatetimeLocalIST(initialAnnouncement?.expiresAt));
  const [isPinned, setIsPinned] = useState(Boolean(initialAnnouncement?.isPinned));
  const [requiresAcknowledgement, setRequiresAcknowledgement] = useState(
    Boolean(initialAnnouncement?.requiresAcknowledgement)
  );
  const [editReason, setEditReason] = useState('');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmUrgentModal, setConfirmUrgentModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allPrograms = [...RVCE_UG_PROGRAMS, ...RVCE_PG_PROGRAMS];

  const availableDepartments = canInstitution
    ? RVCE_DEPARTMENTS
    : RVCE_DEPARTMENTS.filter((d) =>
        authority.allowedDepartments.length === 0
          ? true
          : authority.allowedDepartments.some(
              (ad) =>
                ad.toLowerCase() === d.id.toLowerCase() ||
                ad.toLowerCase() === d.code.toLowerCase() ||
                d.name.toLowerCase().includes(ad.toLowerCase()) ||
                ad.toLowerCase().includes(d.name.toLowerCase())
            )
      );

  const toggleDepartment = (deptName: string) => {
    setDepartmentIds((prev) =>
      prev.includes(deptName) ? prev.filter((d) => d !== deptName) : [...prev, deptName]
    );
  };

  const toggleYear = (yr: number) => {
    setAcademicYears((prev) =>
      prev.includes(yr) ? prev.filter((y) => y !== yr) : [...prev, yr].sort()
    );
  };

  const toggleProgram = (progName: string) => {
    setPrograms((prev) =>
      prev.includes(progName) ? prev.filter((p) => p !== progName) : [...prev, progName]
    );
  };

  const toggleGroup = (groupId: string) => {
    setStudentGroupIds((prev) =>
      prev.includes(groupId) ? prev.filter((g) => g !== groupId) : [...prev, groupId]
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.txt'];
    const lowerName = file.name.toLowerCase();
    if (!allowedExtensions.some((ext) => lowerName.endsWith(ext))) {
      setError('Unsupported file type. Upload PDF, JPG, PNG, WEBP, DOC, DOCX, or TXT files.');
      e.target.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Attachment size must be 10 MB or smaller.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const res = await api.post<AnnouncementAttachment>('/announcements/upload-attachment', {
        name: file.name,
        dataUri,
      });

      if (res.success && res.data) {
        setAttachments((prev) => [...prev, res.data!]);
      } else {
        setError(res.error?.message || 'File upload validation failed.');
      }
    } catch (err: any) {
      setError(err.message || 'Unable to upload attachment.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const buildPreviewAnnouncement = (): Announcement => {
    const nowIso = new Date().toISOString();
    return {
      id: initialAnnouncement?.id || 'preview_draft',
      institutionId: 'inst_rvce',
      title: title.trim() || 'Untitled Official Announcement',
      description: description.trim() || 'No announcement content entered yet.',
      content: description.trim() || 'No announcement content entered yet.',
      category,
      priority,
      publisherId: user?.id || 'preview',
      publisherName: user?.name || 'Authorized Official',
      publisherDesignation: authority.designation || 'Authorized College Administrator',
      targetAudience,
      targetRole:
        targetAudience === 'ALL_FACULTY'
          ? 'FACULTY'
          : targetAudience === 'ALL_STUDENTS_AND_FACULTY'
          ? 'ALL'
          : 'STUDENT',
      departmentIds,
      academicYears,
      programs,
      studentGroupIds,
      attachments,
      status: publishMode,
      publishAt: publishMode === 'SCHEDULED' && publishAt ? `${publishAt}:00+05:30` : undefined,
      publishedAt: publishMode === 'PUBLISHED' ? nowIso : undefined,
      expiresAt: expiresAt ? `${expiresAt}:00+05:30` : undefined,
      isPinned,
      pinned: isPinned,
      requiresAcknowledgement,
      authorId: user?.id || 'preview',
      authorName: user?.name || 'Authorized Official',
      authorRole: user?.role || 'COLLEGE_ADMIN',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  };

  const needsUrgentInstitutionConfirmation = (mode: 'PUBLISHED' | 'SCHEDULED' | 'DRAFT') => {
    const isInstitutionWide =
      targetAudience === 'ALL_STUDENTS' ||
      targetAudience === 'ALL_FACULTY' ||
      targetAudience === 'ALL_STUDENTS_AND_FACULTY';
    return mode === 'PUBLISHED' && priority === 'URGENT' && isInstitutionWide;
  };

  const performSubmit = async (modeOverride: 'PUBLISHED' | 'SCHEDULED' | 'DRAFT') => {
    setError(null);
    if (!title.trim() || !description.trim()) {
      setError('Announcement Title and Description are required.');
      return;
    }

    if (targetAudience === 'SPECIFIC_DEPARTMENT' && departmentIds.length === 0) {
      setError('Please select at least one target department.');
      return;
    }

    if (modeOverride === 'SCHEDULED' && !publishAt) {
      setError('Please choose a publication date and time (Asia/Kolkata) to schedule.');
      return;
    }

    if (
      isEditing &&
      initialAnnouncement?.status === 'PUBLISHED' &&
      (initialAnnouncement.priority === 'URGENT' || initialAnnouncement.priority === 'IMPORTANT') &&
      !editReason.trim()
    ) {
      setError('Please provide an audit reason for editing a published Urgent or Important circular.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        targetAudience,
        departmentIds,
        academicYears,
        programs,
        studentGroupIds,
        attachments,
        publishMode: modeOverride,
        publishAt: modeOverride === 'SCHEDULED' ? publishAt : undefined,
        expiresAt: expiresAt || undefined,
        isPinned,
        requiresAcknowledgement,
        editReason: editReason.trim() || undefined,
      };

      const res = isEditing
        ? await api.patch<Announcement>(`/announcements/${initialAnnouncement!.id}`, payload)
        : await api.post<Announcement>('/announcements', payload);

      if (res.success && res.data) {
        const actionMsg = isEditing
          ? 'Announcement updated and recorded in audit trail.'
          : modeOverride === 'DRAFT'
          ? 'Announcement saved as draft.'
          : modeOverride === 'SCHEDULED'
          ? 'Announcement scheduled for automated publication (IST).'
          : 'Official announcement published and notifications dispatched!';
        onSaved(res.data, actionMsg);
      } else {
        setError(res.error?.message || 'Unable to save announcement.');
      }
    } catch (err: any) {
      setError(err.message || 'Network error while saving announcement.');
    } finally {
      setSubmitting(false);
      setConfirmUrgentModal(false);
    }
  };

  const handleActionClick = (mode: 'PUBLISHED' | 'SCHEDULED' | 'DRAFT') => {
    if (!isEditing && needsUrgentInstitutionConfirmation(mode)) {
      setConfirmUrgentModal(true);
      return;
    }
    performSubmit(mode);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50  animate-in fade-in"
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Edit Official Announcement' : 'Create Official Announcement'}
      >
        <div className="bg-white  rounded-t-3xl sm:rounded-xl border border-white/50 shadow-sm max-w-4xl w-full max-h-[95dvh] sm:max-h-[92dvh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 bg-brand-900 text-white flex items-center justify-between gap-4 shrink-0">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-brand-100">
                <ShieldCheck size={14} className="text-emerald-300" />
                <span>Verified Publisher: {authority.designation}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight mt-0.5">
                {isEditing ? 'Edit Official Announcement' : 'Create Official Announcement'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>

          {/* Scrollable Form */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {error && (
              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertTriangle size={15} className="text-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* A. Basic Information */}
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                A. Basic Information
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Announcement Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., College Holiday Announcement — Institutional Holiday"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
                    maxLength={200}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as OfficialAnnouncementCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                  >
                    {allowedCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Official Publisher Designation (Server-Verified)
                  </label>
                  <div className="px-3.5 py-2.5 rounded-xl border border-brand-200 bg-brand-50/70 text-sm font-bold text-brand-950 flex items-center gap-2">
                    <ShieldCheck size={15} className="text-brand-600 shrink-0" />
                    <span className="truncate">{authority.designation}, R.V. College of Engineering</span>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Priority Level *
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          val: 'URGENT',
                          label: 'Urgent',
                          hint: 'High visibility & confirmation',
                          active: 'bg-rose-50 border-rose-500 text-rose-900 ring-2 ring-rose-500/20',
                        },
                        {
                          val: 'IMPORTANT',
                          label: 'Important',
                          hint: 'Highlighted official notice',
                          active: 'bg-amber-50 border-amber-500 text-amber-950 ring-2 ring-amber-500/20',
                        },
                        {
                          val: 'GENERAL',
                          label: 'General',
                          hint: 'Standard campus circular',
                          active: 'bg-brand-50 border-brand-500 text-brand-950 ring-2 ring-brand-500/20',
                        },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.val}
                        type="button"
                        onClick={() => setPriority(p.val)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          priority === p.val
                            ? p.active
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-xs font-semibold">{p.label}</p>
                        <p className="text-[10px] opacity-80 font-medium mt-0.5">{p.hint}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Announcement Description *
                  </label>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write the official notice details, dates, instructions, and relevant references..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
                    maxLength={6000}
                  />
                </div>
              </div>
            </div>

            {/* B. Audience Targeting */}
            <div className="space-y-4 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  B. Audience Targeting
                </h3>
                <span className="text-[11px] font-bold text-slate-500">
                  {canInstitution
                    ? 'Institution-wide & combined filters permitted'
                    : 'Department-scoped authority (HOD)'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {AUDIENCE_OPTIONS.map((opt) => {
                  const disabled = opt.requiresInstitutionScope && !canInstitution;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setTargetAudience(opt.value)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        targetAudience === opt.value
                          ? 'bg-brand-50 border-brand-500 ring-2 ring-brand-500/20 text-brand-950'
                          : disabled
                          ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-60'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-brand-300'
                      }`}
                    >
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className="text-[11px] opacity-75 font-medium mt-0.5">{opt.description}</p>
                    </button>
                  );
                })}
              </div>

              {/* Combined / Specific Filter Controls */}
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 space-y-4">
                {/* Department Filter */}
                {(targetAudience === 'SPECIFIC_DEPARTMENT' ||
                  targetAudience === 'SPECIFIC_ACADEMIC_YEAR' ||
                  targetAudience === 'SPECIFIC_PROGRAM' ||
                  !canInstitution) && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Target Department(s) {targetAudience === 'SPECIFIC_DEPARTMENT' ? '*' : '(Optional Combined Filter)'}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {availableDepartments.map((dept) => {
                        const active = departmentIds.includes(dept.name);
                        return (
                          <button
                            key={dept.id}
                            type="button"
                            onClick={() => toggleDepartment(dept.name)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              active
                                ? 'bg-brand-600 text-white border-brand-600'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-brand-400'
                            }`}
                          >
                            {dept.code} — {dept.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Academic Year Combined Filter */}
                {(targetAudience === 'SPECIFIC_ACADEMIC_YEAR' ||
                  targetAudience === 'SPECIFIC_DEPARTMENT' ||
                  targetAudience === 'SPECIFIC_PROGRAM') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Academic Year {targetAudience === 'SPECIFIC_ACADEMIC_YEAR' ? '*' : '(Optional Combined Filter)'}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {[1, 2, 3, 4].map((yr) => {
                        const active = academicYears.includes(yr);
                        return (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => toggleYear(yr)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              active
                                ? 'bg-brand-600 text-white border-brand-600'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-brand-400'
                            }`}
                          >
                            Year {yr}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Program Filter */}
                {(targetAudience === 'SPECIFIC_PROGRAM' || targetAudience === 'SPECIFIC_DEPARTMENT') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Degree Program {targetAudience === 'SPECIFIC_PROGRAM' ? '*' : '(Optional Combined Filter)'}
                    </label>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {allPrograms.map((prog) => {
                        const active = programs.includes(prog.name);
                        return (
                          <button
                            key={prog.id}
                            type="button"
                            onClick={() => toggleProgram(prog.name)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                              active
                                ? 'bg-brand-600 text-white border-brand-600'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-brand-400'
                            }`}
                          >
                            {prog.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Student Groups */}
                {targetAudience === 'SELECTED_STUDENT_GROUPS' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Select Student Group(s) *
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(authority.studentGroups || []).map((grp) => {
                        const active = studentGroupIds.includes(grp.id);
                        return (
                          <button
                            key={grp.id}
                            type="button"
                            onClick={() => toggleGroup(grp.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              active
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
                            }`}
                          >
                            {grp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* C. Official Circular Attachments */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  C. Official Attachments (PDF, Images, Docs — Max 10 MB)
                </h3>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.txt"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || attachments.length >= 5}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 text-xs font-bold transition-colors disabled:opacity-50"
                >
                  <Upload size={13} />
                  {uploading ? 'Uploading...' : 'Attach Circular File'}
                </button>
              </div>

              {attachments.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  No circular files attached yet. Upload PDF circulars, notices, or schedule images.
                </p>
              ) : (
                <div className="space-y-2">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText size={16} className="text-brand-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{att.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {att.mimeType} • {formatBytes(att.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                        }
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                        aria-label="Remove attachment"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* D. Publishing Options */}
            <div className="space-y-4 pt-4 border-t border-slate-200">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                D. Publishing & Tracking Options (Timezone: Asia/Kolkata)
              </h3>

              {!isEditing && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={!canPublish}
                    onClick={() => setPublishMode('PUBLISHED')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      publishMode === 'PUBLISHED'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/20'
                        : 'bg-white border-slate-200 text-slate-700 disabled:opacity-50'
                    }`}
                  >
                    <p className="text-xs font-semibold">Publish Immediately</p>
                    <p className="text-[11px] opacity-75">Deliver now to targeted users</p>
                  </button>

                  <button
                    type="button"
                    disabled={!canSchedule}
                    onClick={() => setPublishMode('SCHEDULED')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      publishMode === 'SCHEDULED'
                        ? 'bg-brand-50 border-brand-500 text-brand-950 ring-2 ring-brand-500/20'
                        : 'bg-white border-slate-200 text-slate-700 disabled:opacity-50'
                    }`}
                  >
                    <p className="text-xs font-semibold">Schedule for Later</p>
                    <p className="text-[11px] opacity-75">Auto-publish on server (IST)</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPublishMode('DRAFT')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      publishMode === 'DRAFT'
                        ? 'bg-slate-100 border-slate-500 text-slate-900 ring-2 ring-slate-400/20'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold">Save as Draft</p>
                    <p className="text-[11px] opacity-75">Visible only to creator & admins</p>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(publishMode === 'SCHEDULED' || initialAnnouncement?.status === 'SCHEDULED') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <Calendar size={13} className="text-brand-600" />
                      Schedule Publish Time (IST) *
                    </label>
                    <input
                      type="datetime-local"
                      value={publishAt}
                      onChange={(e) => setPublishAt(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <Clock size={13} className="text-amber-600" />
                    Expiry Date & Time (Optional, IST)
                  </label>
                  <input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <Pin size={13} className="text-amber-600" />
                  Pin Announcement to Top
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={requiresAcknowledgement}
                    onChange={(e) => setRequiresAcknowledgement(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <CheckCircle2 size={13} className="text-emerald-600" />
                  Require Mandatory Student Acknowledgement
                </label>
              </div>

              {isEditing && initialAnnouncement?.status === 'PUBLISHED' && (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Audit Reason for Editing Published Notice
                    {(initialAnnouncement.priority === 'URGENT' ||
                      initialAnnouncement.priority === 'IMPORTANT') &&
                      ' *'}
                  </label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="Explain why this published circular is being updated..."
                    className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50/40 text-xs font-semibold text-slate-900"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer Actions */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 pb-safe sm:pb-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold transition-colors"
            >
              <Eye size={14} />
              Preview
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isEditing && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleActionClick('DRAFT')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors disabled:opacity-50"
                >
                  <Save size={14} />
                  Save Draft
                </button>
              )}

              <button
                type="button"
                disabled={submitting || (!isEditing && publishMode === 'PUBLISHED' && !canPublish)}
                onClick={() => handleActionClick(isEditing ? (initialAnnouncement!.status as any) : publishMode)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-all shadow-sm  disabled:opacity-50"
              >
                <Send size={14} />
                {submitting
                  ? 'Saving...'
                  : isEditing
                  ? 'Save Changes'
                  : publishMode === 'SCHEDULED'
                  ? 'Schedule Announcement'
                  : publishMode === 'DRAFT'
                  ? 'Save Draft'
                  : 'Publish Announcement'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Preview Modal */}
      {showPreview && (
        <AnnouncementDetailModal
          announcement={buildPreviewAnnouncement()}
          isPreview
          onClose={() => setShowPreview(false)}
        />
      )}

      {/* Confirmation Dialog for Institution-Wide Urgent Announcements */}
      {confirmUrgentModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 "
          role="alertdialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-rose-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Confirm Urgent Campus-Wide Broadcast
                </h3>
                <p className="text-xs text-slate-600 font-medium mt-1 leading-relaxed">
                  You are about to publish an <strong>URGENT</strong> official circular (
                  <em>"{title}"</em>) across RVCE. Targeted recipients will receive immediate
                  in-app and real-time notifications.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmUrgentModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => performSubmit('PUBLISHED')}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm disabled:opacity-60"
              >
                {submitting ? 'Publishing...' : 'Confirm & Publish Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
