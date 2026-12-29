import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  Filter,
  Plus,
  ChevronRight,
  BookOpen,
  GraduationCap,
  ClipboardList,
  ShieldCheck,
  Sparkles,
  MessageSquareWarning,
  ArrowUpRight,
  X,
  Video,
  MapPin,
  FileText,
  Lock,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  CounsellingSession,
  CounsellingActionItem,
  CounsellingConcern,
  CounsellingSessionType,
  CounsellingSessionMode,
} from '../../shared/types';

interface AssignedStudentRecord {
  assignmentId: string;
  assignedAt: string;
  student: any;
  cgpa: number;
  attendancePercentage: number;
  activeBacklogs: number;
  academicStanding: 'EXCELLENT' | 'GOOD' | 'WARNING' | 'PROBATION';
  requiresFollowUp: boolean;
  followUpReason?: string;
  lastCounsellingDate: string | null;
  nextFollowUpDate: string | null;
  openConcernsCount: number;
  pendingActionItemsCount: number;
  updatedAt: string;
}

const SESSION_TYPES: CounsellingSessionType[] = [
  'Academic Review',
  'Attendance Follow-up',
  'Career & Placement Guidance',
  'Research & Project Mentoring',
  'Personal / Well-being Support',
  'General Check-in',
];

const SESSION_MODES: CounsellingSessionMode[] = ['In-Person', 'Online / Video', 'Lab / Office Visit'];

export default function MyCounsellingStudents() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalAssigned: 0,
    maxCapacity: 15,
    requiringFollowUpCount: 0,
    upcomingSessionsCount: 0,
    pendingActionItemsCount: 0,
    openConcernsCount: 0,
  });
  const [assignedStudents, setAssignedStudents] = useState<AssignedStudentRecord[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<CounsellingSession[]>([]);
  const [pendingActionItems, setPendingActionItems] = useState<CounsellingActionItem[]>([]);
  const [openConcerns, setOpenConcerns] = useState<CounsellingConcern[]>([]);
  const [recentlyUpdated, setRecentlyUpdated] = useState<AssignedStudentRecord[]>([]);

  // Search and Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'FOLLOW_UP' | 'LOW_ATTENDANCE' | 'EXCELLENT'>('ALL');
  const [sortBy, setSortBy] = useState<'followup' | 'attendance_asc' | 'cgpa_desc' | 'name'>('followup');

  // Schedule Session Modal State
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedStudentForSession, setSelectedStudentForSession] = useState<AssignedStudentRecord | null>(null);
  const [sessionForm, setSessionForm] = useState({
    studentId: '',
    date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    time: '14:30',
    sessionType: 'Academic Review' as CounsellingSessionType,
    mode: 'In-Person' as CounsellingSessionMode,
    locationOrLink: user?.officeHours ? `Faculty Cabin (${user.officeHours})` : 'Faculty Cabin, Department Block',
    agenda: '',
  });
  const [submittingSession, setSubmittingSession] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get<any>('/counselling/faculty/dashboard');
      if (res.success && res.data) {
        setSummary(res.data.summary);
        setAssignedStudents(res.data.assignedStudents || []);
        setUpcomingSessions(res.data.upcomingSessions || []);
        setPendingActionItems(res.data.pendingActionItems || []);
        setOpenConcerns(res.data.openConcerns || []);
        setRecentlyUpdated(res.data.recentlyUpdatedRecords || []);
      }
    } catch (err) {
      console.error('Failed to load faculty counselling dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const departments = useMemo(() => {
    const set = new Set<string>();
    assignedStudents.forEach((r) => {
      if (r.student?.department) set.add(r.student.department);
    });
    return ['ALL', ...Array.from(set)];
  }, [assignedStudents]);

  const todayStr = new Date().toISOString().split('T')[0];

  const filteredStudents = useMemo(() => {
    return assignedStudents
      .filter((record) => {
        const stu = record.student;
        if (!stu) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = stu.name?.toLowerCase().includes(q);
          const matchUsn = (stu.usn || stu.studentId || '').toLowerCase().includes(q);
          const matchDept = stu.department?.toLowerCase().includes(q);
          const matchSkill = (stu.skills || []).some((s: string) => s.toLowerCase().includes(q));
          if (!matchName && !matchUsn && !matchDept && !matchSkill) return false;
        }

        if (departmentFilter !== 'ALL' && stu.department !== departmentFilter) {
          return false;
        }

        const isFollowUpNeeded =
          record.requiresFollowUp ||
          record.attendancePercentage < 75 ||
          record.academicStanding === 'WARNING' ||
          record.academicStanding === 'PROBATION' ||
          (record.nextFollowUpDate && record.nextFollowUpDate <= todayStr);

        if (statusFilter === 'FOLLOW_UP' && !isFollowUpNeeded) return false;
        if (statusFilter === 'LOW_ATTENDANCE' && record.attendancePercentage >= 78) return false;
        if (statusFilter === 'EXCELLENT' && record.academicStanding !== 'EXCELLENT') return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'followup') {
          const aNeeds = a.requiresFollowUp || a.attendancePercentage < 75 ? 1 : 0;
          const bNeeds = b.requiresFollowUp || b.attendancePercentage < 75 ? 1 : 0;
          if (bNeeds !== aNeeds) return bNeeds - aNeeds;
          return a.attendancePercentage - b.attendancePercentage;
        }
        if (sortBy === 'attendance_asc') return a.attendancePercentage - b.attendancePercentage;
        if (sortBy === 'cgpa_desc') return b.cgpa - a.cgpa;
        return (a.student?.name || '').localeCompare(b.student?.name || '');
      });
  }, [assignedStudents, searchQuery, departmentFilter, statusFilter, sortBy, todayStr]);

  const openScheduleModal = (record?: AssignedStudentRecord) => {
    if (record) {
      setSelectedStudentForSession(record);
      setSessionForm({
        studentId: record.student.id,
        date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
        time: '14:30',
        sessionType: record.attendancePercentage < 75 ? 'Attendance Follow-up' : 'Academic Review',
        mode: 'In-Person',
        locationOrLink: 'Faculty Cabin, Department Block',
        agenda: record.followUpReason || `Semester progress & academic review with ${record.student.name}`,
      });
    } else {
      setSelectedStudentForSession(null);
      setSessionForm({
        studentId: assignedStudents[0]?.student?.id || '',
        date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
        time: '14:30',
        sessionType: 'Academic Review',
        mode: 'In-Person',
        locationOrLink: 'Faculty Cabin, Department Block',
        agenda: '',
      });
    }
    setShowScheduleModal(true);
  };

  const handleScheduleSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionForm.studentId || !sessionForm.date || !sessionForm.time) return;

    setSubmittingSession(true);
    try {
      const res = await api.post<CounsellingSession>('/counselling/sessions', sessionForm);
      if (res.success && res.data) {
        setShowScheduleModal(false);
        setNotice({
          type: 'success',
          message: `Counselling session scheduled with ${res.data.studentName} for ${res.data.date} at ${res.data.time}.`,
        });
        setTimeout(() => setNotice(null), 5000);
        await loadDashboard();
      } else {
        setNotice({ type: 'error', message: res.error?.message || 'Could not schedule session.' });
      }
    } catch (err) {
      setNotice({ type: 'error', message: 'Network error while scheduling session.' });
    } finally {
      setSubmittingSession(false);
    }
  };

  const handleQuickApproveSession = async (sessionId: string) => {
    try {
      const res = await api.put(`/counselling/sessions/${sessionId}`, { status: 'PENDING' });
      if (res.success) {
        setNotice({ type: 'success', message: 'Student appointment request approved and confirmed!' });
        setTimeout(() => setNotice(null), 4000);
        await loadDashboard();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Top Hero Banner */}
      <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-900 border border-emerald-800/30 rounded-xl p-6 sm:p-8 text-white shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold uppercase tracking-wider mb-3">
              <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
              <span>Faculty Counselling & Student Monitoring</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              My Counselling Students
            </h1>
            <p className="text-emerald-100/90 text-xs sm:text-sm mt-1.5 max-w-2xl font-medium">
              Monitor academic performance, attendance thresholds, career trajectories, and confidential mentoring sessions for your assigned cohort of up to {summary.maxCapacity} students.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openScheduleModal()}
              disabled={assignedStudents.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-sm  disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule Counselling Session</span>
            </button>
          </div>
        </div>

        {/* 5 Key Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 mt-7 pt-6 border-t border-white/15">
          <div className="bg-white/10  rounded-lg p-4 border border-white/15">
            <div className="flex items-center justify-between text-emerald-200 text-xs font-bold">
              <span>Assigned Students</span>
              <Users className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold text-white">{summary.totalAssigned}</span>
              <span className="text-xs text-emerald-200/80 font-semibold">/ {summary.maxCapacity} max</span>
            </div>
            <div className="w-full h-1.5 bg-white/15 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full"
                style={{ width: `${summary.maxCapacity > 0 ? Math.min(100, (summary.totalAssigned / summary.maxCapacity) * 100) : 0}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'FOLLOW_UP' ? 'ALL' : 'FOLLOW_UP')}
            className={`text-left bg-white/10 hover:bg-white/20  rounded-lg p-4 border transition-all ${
              statusFilter === 'FOLLOW_UP' ? 'border-amber-300 ring-2 ring-amber-400/40' : 'border-white/15'
            }`}
          >
            <div className="flex items-center justify-between text-amber-200 text-xs font-bold">
              <span>Requiring Follow-Up</span>
              <AlertTriangle className="w-4 h-4 text-amber-300" />
            </div>
            <p className="text-2xl font-semibold text-amber-300 mt-1.5">{summary.requiringFollowUpCount}</p>
            <p className="text-[11px] text-emerald-100/75 mt-1 font-medium">
              {statusFilter === 'FOLLOW_UP' ? 'Showing filtered →' : 'Click to filter priority'}
            </p>
          </button>

          <div className="bg-white/10  rounded-lg p-4 border border-white/15">
            <div className="flex items-center justify-between text-brand-200 text-xs font-bold">
              <span>Upcoming Sessions</span>
              <Calendar className="w-4 h-4 text-brand-300" />
            </div>
            <p className="text-2xl font-semibold text-white mt-1.5">{summary.upcomingSessionsCount}</p>
            <p className="text-[11px] text-emerald-100/75 mt-1 font-medium">Scheduled & requested</p>
          </div>

          <div className="bg-white/10  rounded-lg p-4 border border-white/15">
            <div className="flex items-center justify-between text-brand-200 text-xs font-bold">
              <span>Pending Action Items</span>
              <ClipboardList className="w-4 h-4 text-brand-300" />
            </div>
            <p className="text-2xl font-semibold text-white mt-1.5">{summary.pendingActionItemsCount}</p>
            <p className="text-[11px] text-emerald-100/75 mt-1 font-medium">Student follow-up tasks</p>
          </div>

          <div className="bg-white/10  rounded-lg p-4 border border-white/15 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-rose-200 text-xs font-bold">
              <span>Student Concerns</span>
              <MessageSquareWarning className="w-4 h-4 text-rose-300" />
            </div>
            <p className="text-2xl font-semibold text-rose-200 mt-1.5">{summary.openConcernsCount}</p>
            <p className="text-[11px] text-emerald-100/75 mt-1 font-medium">Open assistance requests</p>
          </div>
        </div>
      </div>

      {/* Action Feedback Toast */}
      {notice && (
        <div
          className={`p-4 rounded-lg border  flex items-center justify-between text-xs sm:text-sm font-bold shadow-md ${
            notice.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-950'
              : 'bg-rose-500/15 border-rose-400/30 text-rose-950'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice.message}</span>
          </div>
          <button onClick={() => setNotice(null)} className="text-slate-500 hover:text-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search and Filter Controls */}
      <div className="bg-white  border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assigned student by name, USN (e.g. 1RV21CS089), or skill..."
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-white/45 focus:bg-white/75  border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/50 font-semibold text-slate-900 placeholder:text-slate-500"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-white/45 focus:bg-white/75  border border-slate-200 rounded-xl text-slate-800 focus:outline-none"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'ALL' ? 'All Assigned Departments' : d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-white/45 focus:bg-white/75  border border-slate-200 rounded-xl text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="FOLLOW_UP">Requires Follow-Up</option>
              <option value="LOW_ATTENDANCE">Attendance &lt; 78%</option>
              <option value="EXCELLENT">Excellent Standing</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-white/45 focus:bg-white/75  border border-slate-200 rounded-xl text-slate-800 focus:outline-none"
            >
              <option value="followup">Priority Follow-Up</option>
              <option value="attendance_asc">Lowest Attendance</option>
              <option value="cgpa_desc">Highest CGPA</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Layout: Left 2 Cols (Assigned Student Cards) + Right 1 Col (Upcoming Sessions, Pending Action Items, Recently Updated) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns: Assigned Student Cards */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-emerald-600" />
              <span>Assigned Counselling Cohort ({filteredStudents.length})</span>
            </h2>
            {(searchQuery || departmentFilter !== 'ALL' || statusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDepartmentFilter('ALL');
                  setStatusFilter('ALL');
                }}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="p-12 rounded-xl bg-white  border border-slate-200 text-center text-xs font-bold text-slate-600">
              Loading your assigned counselling students...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-12 rounded-xl bg-white  border border-slate-200 text-center space-y-2">
              <Users className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">No assigned students match the current filter</p>
              <p className="text-xs text-slate-600 font-medium">
                Try clearing your search or status filter to view all assigned students.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredStudents.map((record) => {
                const stu = record.student;
                const isLowAtt = record.attendancePercentage < 75;
                const isModAtt = record.attendancePercentage >= 75 && record.attendancePercentage < 85;
                const isOverdue = record.nextFollowUpDate && record.nextFollowUpDate < todayStr;
                const needsAttention = record.requiresFollowUp || isLowAtt || isOverdue;

                return (
                  <div
                    key={record.assignmentId}
                    className={`bg-white hover:border-slate-300  rounded-xl p-5 border transition-all duration-300 shadow-sm hover:shadow-sm  flex flex-col justify-between relative overflow-hidden ${
                      needsAttention ? 'border-amber-400/50' : 'border-slate-200'
                    }`}
                  >
                    {/* Top status accent bar */}
                    <div
                      className={`absolute top-0 left-0 right-0 h-1.5 ${
                        isLowAtt || record.academicStanding === 'PROBATION'
                          ? 'bg-rose-500'
                          : needsAttention
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                    />

                    <div>
                      {/* Student Header */}
                      <div className="flex items-start justify-between gap-3 mb-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar
                            src={stu.avatar}
                            name={stu.name}
                            role={stu.role}
                            id={stu.id}
                            className="w-12 h-12 rounded-lg border border-slate-200 shadow-xs shrink-0"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/professor/counselling/${stu.id}`}
                              className="text-sm font-semibold text-slate-900 hover:text-emerald-700 truncate block"
                            >
                              {stu.name}
                            </Link>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="font-mono text-[11px] font-semibold text-emerald-900 bg-emerald-500/15 px-2 py-0.2 rounded-md border border-emerald-400/30">
                                {stu.usn || stu.studentId}
                              </span>
                              <span className="text-[11px] text-slate-600 font-semibold truncate">
                                Yr {stu.year || 3} • Sem {stu.semester || 5}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 font-medium truncate mt-0.5">
                              {stu.department}
                            </p>
                          </div>
                        </div>

                        {needsAttention && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-amber-500/20 text-amber-950 border border-amber-400/40 shrink-0 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            Follow-Up
                          </span>
                        )}
                      </div>

                      {/* Attendance & CGPA Metrics Grid */}
                      <div className="grid grid-cols-2 gap-2.5 bg-white/35  rounded-lg p-3 border border-slate-200 mb-3.5">
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                            <span>Attendance</span>
                            <span
                              className={`font-semibold ${
                                isLowAtt ? 'text-rose-700' : isModAtt ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {record.attendancePercentage}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200/70 rounded-full mt-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isLowAtt ? 'bg-rose-500' : isModAtt ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, record.attendancePercentage)}%` }}
                            />
                          </div>
                        </div>

                        <div className="pl-2.5 border-l border-slate-200">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                            <span>CGPA</span>
                            <span className="font-semibold text-slate-900">{record.cgpa.toFixed(2)}</span>
                          </div>
                          <p className="text-[10px] font-semibold text-slate-600 mt-1">
                            {record.activeBacklogs > 0 ? (
                              <span className="text-rose-700 font-bold">{record.activeBacklogs} Active Backlog(s)</span>
                            ) : (
                              <span className="text-emerald-700 font-bold">0 Backlogs • {record.academicStanding}</span>
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Counselling Dates */}
                      <div className="space-y-1.5 text-xs mb-4">
                        <div className="flex items-center justify-between text-slate-600">
                          <span className="font-semibold">Last Counselling:</span>
                          <span className="font-bold text-slate-900">
                            {record.lastCounsellingDate || 'Not recorded'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-600">
                          <span className="font-semibold">Next Follow-Up:</span>
                          <span
                            className={`font-bold px-2 py-0.2 rounded-md ${
                              isOverdue
                                ? 'bg-rose-500/15 text-rose-800 border border-rose-400/30'
                                : 'text-emerald-900 bg-emerald-500/10'
                            }`}
                          >
                            {record.nextFollowUpDate || 'Unscheduled'}
                            {isOverdue ? ' (Overdue)' : ''}
                          </span>
                        </div>
                      </div>

                      {/* Badges for Open Concerns / Pending Action Items */}
                      {(record.openConcernsCount > 0 || record.pendingActionItemsCount > 0) && (
                        <div className="flex flex-wrap gap-1.5 mb-3.5">
                          {record.openConcernsCount > 0 && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-900 border border-rose-400/30">
                              {record.openConcernsCount} Open Concern(s)
                            </span>
                          )}
                          {record.pendingActionItemsCount > 0 && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-brand-500/15 text-brand-900 border border-brand-400/30">
                              {record.pendingActionItemsCount} Action Item(s)
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card Footer Buttons */}
                    <div className="pt-3 border-t border-white/25 flex items-center gap-2">
                      <Link
                        to={`/professor/counselling/${stu.id}`}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold text-center shadow-xs transition-all flex items-center justify-center gap-1"
                      >
                        <span>Counselling Profile</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openScheduleModal(record)}
                        className="py-2 px-3 rounded-xl bg-white/40 hover:bg-white/65 border border-slate-200 text-slate-800 text-xs font-bold transition-all"
                        title="Schedule Session"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 1 Column: Upcoming Sessions, Pending Action Items & Recently Updated */}
        <div className="space-y-6">
          {/* Upcoming & Requested Counselling Sessions */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-semibold text-slate-900">Upcoming Sessions</h3>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-900 border border-emerald-400/30">
                {upcomingSessions.length}
              </span>
            </div>

            {upcomingSessions.length === 0 ? (
              <p className="text-xs text-slate-600 font-medium py-4 text-center">
                No upcoming or requested sessions.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingSessions.slice(0, 5).map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3.5 rounded-lg bg-white/35  border border-slate-200 space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/professor/counselling/${sess.studentId}`}
                          className="text-xs font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          {sess.studentName}
                        </Link>
                        <p className="text-[10px] font-mono font-bold text-slate-600">{sess.studentUsn}</p>
                      </div>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                          sess.status === 'REQUESTED'
                            ? 'bg-amber-500/15 text-amber-900 border-amber-400/30'
                            : 'bg-brand-500/15 text-brand-900 border-brand-400/30'
                        }`}
                      >
                        {sess.status === 'REQUESTED' ? 'Student Requested' : 'Scheduled'}
                      </span>
                    </div>

                    <div className="text-[11px] font-bold text-emerald-900 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-400/20">
                      {sess.sessionType}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-700 font-semibold">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-emerald-600" />
                        {sess.date} • {sess.time}
                      </span>
                      <span>{sess.mode}</span>
                    </div>

                    {sess.agenda && (
                      <p className="text-[11px] text-slate-600 line-clamp-2 italic">"{sess.agenda}"</p>
                    )}

                    <div className="pt-1.5 flex items-center gap-2">
                      {sess.status === 'REQUESTED' && (
                        <button
                          type="button"
                          onClick={() => handleQuickApproveSession(sess.id)}
                          className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-semibold transition-all"
                        >
                          Approve Request
                        </button>
                      )}
                      <Link
                        to={`/professor/counselling/${sess.studentId}`}
                        className="flex-1 py-1.5 text-center bg-white/50 hover:bg-white text-slate-800 border border-slate-200 rounded-xl text-[11px] font-bold transition-all"
                      >
                        Open Record
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Follow-Up Action Items */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-brand-600" />
                <h3 className="text-base font-semibold text-slate-900">Pending Action Items</h3>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-500/15 text-brand-900 border border-brand-400/30">
                {pendingActionItems.length}
              </span>
            </div>

            {pendingActionItems.length === 0 ? (
              <p className="text-xs text-slate-600 font-medium py-4 text-center">All action items completed!</p>
            ) : (
              <div className="space-y-2.5">
                {pendingActionItems.slice(0, 4).map((item) => {
                  const isItemOverdue = item.dueDate < todayStr || item.status === 'OVERDUE';
                  return (
                    <Link
                      key={item.id}
                      to={`/professor/counselling/${item.studentId}`}
                      className="block p-3.5 rounded-lg bg-slate-50 hover:bg-white hover:border-slate-300  border border-slate-200 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-slate-900 truncate">{item.studentName}</span>
                        <span
                          className={`text-[10px] font-semibold uppercase px-2 py-0.2 rounded-full border ${
                            isItemOverdue
                              ? 'bg-rose-500/15 text-rose-900 border-rose-400/30'
                              : 'bg-amber-500/15 text-amber-900 border-amber-400/30'
                          }`}
                        >
                          {isItemOverdue ? 'OVERDUE' : item.status}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{item.title}</p>
                      <p className="text-[10px] text-slate-600 font-semibold mt-1">Due: {item.dueDate}</p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recently Updated Student Records */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="w-5 h-5 text-brand-600" />
              <h3 className="text-base font-semibold text-slate-900">Recently Updated Records</h3>
            </div>
            <div className="space-y-2.5">
              {recentlyUpdated.map((rec) => (
                <Link
                  key={rec.assignmentId}
                  to={`/professor/counselling/${rec.student.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-white border border-slate-200 transition-all"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{rec.student.name}</p>
                    <p className="text-[10px] text-slate-600 font-semibold">
                      {rec.student.usn} • CGPA {rec.cgpa} • Att {rec.attendancePercentage}%
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-500 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Schedule Counselling Session Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50  p-4">
          <div className="bg-white  border border-white/50 rounded-xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-500/15 px-2.5 py-0.5 rounded-full">
                  Session Scheduler
                </span>
                <h3 className="text-xl font-semibold text-slate-900 mt-1">Schedule Counselling Session</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-200/50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleSession} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Assigned Student
                </label>
                <select
                  required
                  value={sessionForm.studentId}
                  onChange={(e) => setSessionForm({ ...sessionForm, studentId: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm font-bold bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {assignedStudents.map((r) => (
                    <option key={r.student.id} value={r.student.id}>
                      {r.student.name} ({r.student.usn}) — Att: {r.attendancePercentage}%, CGPA: {r.cgpa}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={sessionForm.date}
                    onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm font-bold bg-white border border-slate-200 rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Time
                  </label>
                  <input
                    type="time"
                    required
                    value={sessionForm.time}
                    onChange={(e) => setSessionForm({ ...sessionForm, time: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm font-bold bg-white border border-slate-200 rounded-xl text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Session Type
                  </label>
                  <select
                    value={sessionForm.sessionType}
                    onChange={(e) => setSessionForm({ ...sessionForm, sessionType: e.target.value as CounsellingSessionType })}
                    className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl text-slate-900"
                  >
                    {SESSION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Mode
                  </label>
                  <select
                    value={sessionForm.mode}
                    onChange={(e) => setSessionForm({ ...sessionForm, mode: e.target.value as CounsellingSessionMode })}
                    className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl text-slate-900"
                  >
                    {SESSION_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Location / Meeting Link
                </label>
                <input
                  type="text"
                  value={sessionForm.locationOrLink}
                  onChange={(e) => setSessionForm({ ...sessionForm, locationOrLink: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-xl text-slate-900"
                  placeholder="e.g. Faculty Cabin 402 or Google Meet Link"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Meeting Agenda / Preparation Notes
                </label>
                <textarea
                  rows={3}
                  value={sessionForm.agenda}
                  onChange={(e) => setSessionForm({ ...sessionForm, agenda: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-medium bg-white border border-slate-200 rounded-xl text-slate-900"
                  placeholder="Outline the points to cover in this counselling session..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSession}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md disabled:opacity-50"
                >
                  {submittingSession ? 'Scheduling...' : 'Confirm & Notify Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
