import {
  Announcement,
  AnnouncementAttachment,
  AnnouncementAudienceType,
  AnnouncementPermission,
  AnnouncementPriority,
  AnnouncementStatus,
  OfficialAnnouncementCategory,
  OfficialDesignation,
} from '../shared/types';

export const OFFICIAL_ANNOUNCEMENT_CATEGORIES: OfficialAnnouncementCategory[] = [
  'Holiday',
  'Academic Notice',
  'Examination',
  'Student Affairs',
  'Administrative Notice',
  'Events',
  'Research & Innovation',
  'Placement & Career',
  'Emergency',
  'General Notice',
];

export const OFFICIAL_DESIGNATIONS: OfficialDesignation[] = [
  'Principal',
  'Dean Academics',
  'Dean Student Affairs',
  'Dean Research',
  'Registrar',
  'Examination Controller',
  'HOD',
  'Authorized College Administrator',
];

export const AUDIENCE_OPTIONS: {
  value: AnnouncementAudienceType;
  label: string;
  description: string;
  requiresInstitutionScope: boolean;
}[] = [
  {
    value: 'ALL_STUDENTS',
    label: 'All RVCE Students',
    description: 'Broadcast to all active undergraduate and postgraduate students',
    requiresInstitutionScope: true,
  },
  {
    value: 'ALL_FACULTY',
    label: 'All Faculty',
    description: 'Broadcast to all RVCE faculty members and mentors',
    requiresInstitutionScope: true,
  },
  {
    value: 'ALL_STUDENTS_AND_FACULTY',
    label: 'All Students and Faculty',
    description: 'Campus-wide official circular for students, faculty, and administration',
    requiresInstitutionScope: true,
  },
  {
    value: 'SPECIFIC_DEPARTMENT',
    label: 'Specific Department',
    description: 'Target one or more academic departments (supports combined filters)',
    requiresInstitutionScope: false,
  },
  {
    value: 'SPECIFIC_ACADEMIC_YEAR',
    label: 'Specific Academic Year',
    description: 'Target students in selected academic years (1st–4th Year)',
    requiresInstitutionScope: true,
  },
  {
    value: 'SPECIFIC_PROGRAM',
    label: 'Specific Program',
    description: 'Target specific B.E., M.Tech, or MCA degree programs',
    requiresInstitutionScope: true,
  },
  {
    value: 'SELECTED_STUDENT_GROUPS',
    label: 'Selected Student Groups',
    description: 'Target curated cohorts (UG, PG, Final Year, Freshers, Verified)',
    requiresInstitutionScope: true,
  },
];

export const PERMISSION_LABELS: Record<AnnouncementPermission, string> = {
  'announcement.create': 'Create Drafts',
  'announcement.publish': 'Publish Notices',
  'announcement.edit.own': 'Edit Own Notices',
  'announcement.edit.any': 'Edit Any Notice',
  'announcement.delete': 'Delete Notices',
  'announcement.cancel': 'Cancel / Archive',
  'announcement.schedule': 'Schedule Publishing',
  'announcement.publish.institution': 'Institution-Wide Scope',
  'announcement.publish.department': 'Department-Scoped Only',
  'announcement.view.analytics': 'View Read/Ack Analytics',
  'announcement.manage.publishers': 'Manage Publishers',
};

export function getPriorityBadge(priority?: AnnouncementPriority | string) {
  switch ((priority || 'GENERAL').toUpperCase()) {
    case 'URGENT':
      return {
        label: 'Urgent',
        className: 'bg-rose-500/15 text-rose-800 border-rose-400/40',
        dotClass: 'bg-rose-600 animate-pulse',
      };
    case 'IMPORTANT':
      return {
        label: 'Important',
        className: 'bg-amber-500/15 text-amber-900 border-amber-400/40',
        dotClass: 'bg-amber-500',
      };
    default:
      return {
        label: 'General',
        className: 'bg-blue-500/15 text-blue-800 border-blue-400/35',
        dotClass: 'bg-blue-500',
      };
  }
}

export function getStatusBadge(status?: AnnouncementStatus | string) {
  switch ((status || 'PUBLISHED').toUpperCase()) {
    case 'PUBLISHED':
      return { label: 'Published', className: 'bg-emerald-500/15 text-emerald-800 border-emerald-400/35' };
    case 'SCHEDULED':
      return { label: 'Scheduled', className: 'bg-indigo-500/15 text-indigo-800 border-indigo-400/35' };
    case 'DRAFT':
      return { label: 'Draft', className: 'bg-slate-500/15 text-slate-700 border-slate-400/35' };
    case 'CANCELLED':
      return { label: 'Cancelled', className: 'bg-rose-500/15 text-rose-800 border-rose-400/35' };
    case 'EXPIRED':
      return { label: 'Expired', className: 'bg-amber-500/15 text-amber-800 border-amber-400/35' };
    case 'ARCHIVED':
      return { label: 'Archived', className: 'bg-slate-500/15 text-slate-600 border-slate-300/40' };
    default:
      return { label: String(status || 'Published'), className: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
}

export function formatISTDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }) + ' IST';
}

export function formatAudienceSummary(ann: Partial<Announcement>): string {
  const parts: string[] = [];
  switch (ann.targetAudience) {
    case 'ALL_STUDENTS':
      parts.push('All RVCE Students');
      break;
    case 'ALL_FACULTY':
      parts.push('All Faculty');
      break;
    case 'ALL_STUDENTS_AND_FACULTY':
      parts.push('All Students & Faculty');
      break;
    case 'SPECIFIC_DEPARTMENT':
      parts.push(
        ann.departmentIds && ann.departmentIds.length > 0
          ? `Dept: ${ann.departmentIds.join(', ')}`
          : 'Specific Department'
      );
      break;
    case 'SPECIFIC_ACADEMIC_YEAR':
      parts.push(
        ann.academicYears && ann.academicYears.length > 0
          ? `Year ${ann.academicYears.join(', ')}`
          : 'Specific Year'
      );
      break;
    case 'SPECIFIC_PROGRAM':
      parts.push(
        ann.programs && ann.programs.length > 0
          ? ann.programs.slice(0, 2).join(', ')
          : 'Specific Program'
      );
      break;
    case 'SELECTED_STUDENT_GROUPS':
      parts.push('Selected Student Groups');
      break;
    default:
      parts.push('All RVCE Students');
  }

  if (ann.targetAudience !== 'SPECIFIC_DEPARTMENT' && ann.departmentIds && ann.departmentIds.length > 0) {
    parts.push(`Dept: ${ann.departmentIds.join(', ')}`);
  }
  if (ann.targetAudience !== 'SPECIFIC_ACADEMIC_YEAR' && ann.academicYears && ann.academicYears.length > 0) {
    parts.push(`Yr ${ann.academicYears.join(', ')}`);
  }
  if (ann.targetAudience !== 'SPECIFIC_PROGRAM' && ann.programs && ann.programs.length > 0) {
    parts.push(ann.programs.slice(0, 1).join(', '));
  }

  return parts.join(' • ');
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'File';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const SAFE_DOWNLOAD_DATA_PREFIXES = [
  'data:application/pdf;base64,',
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:application/msword;base64,',
  'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,',
  'data:text/plain;base64,',
];

function isSafeAttachmentUrl(url: string): boolean {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();
  if (SAFE_DOWNLOAD_DATA_PREFIXES.some((prefix) => trimmed.toLowerCase().startsWith(prefix))) {
    return true;
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function downloadAttachment(att: AnnouncementAttachment) {
  if (!isSafeAttachmentUrl(att.url)) return;
  const link = document.createElement('a');
  link.href = att.url;
  link.rel = 'noopener noreferrer';
  link.download = (att.name || 'rvce-circular.pdf').replace(/[\\/]/g, '_');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
