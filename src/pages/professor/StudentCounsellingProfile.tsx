import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  GraduationCap,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Lock,
  ShieldAlert,
  FileText,
  Plus,
  ClipboardList,
  MessageSquareWarning,
  Award,
  FolderGit2,
  Briefcase,
  Sparkles,
  Edit3,
  Save,
  X,
  ExternalLink,
  Check,
  UserCheck,
  History,
} from 'lucide-react';
import { api } from '../../api/client';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  User,
  StudentProgress,
  CounsellingSession,
  CounsellingConcern,
  CounsellingActionItem,
  CounsellingAssignment,
  CounsellingSessionType,
  CounsellingSessionMode,
  CounsellingSessionStatus,
  PortfolioItem,
  Project,
} from '../../shared/types';

const SESSION_TYPES: CounsellingSessionType[] = [
  'Academic Review',
  'Attendance Follow-up',
  'Career & Placement Guidance',
  'Research & Project Mentoring',
  'Personal / Well-being Support',
  'General Check-in',
];

const SESSION_MODES: CounsellingSessionMode[] = ['In-Person', 'Online / Video', 'Lab / Office Visit'];

export default function StudentCounsellingProfile() {
  const { studentId } = useParams<{ studentId: string }>();
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);

  const [assignment, setAssignment] = useState<CounsellingAssignment | null>(null);
  const [student, setStudent] = useState<User | null>(null);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [sessions, setSessions] = useState<CounsellingSession[]>([]);
  const [concerns, setConcerns] = useState<CounsellingConcern[]>([]);
  const [actionItems, setActionItems] = useState<CounsellingActionItem[]>([]);
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  const [activeTab, setActiveTab] = useState<
    'OVERVIEW' | 'SESSIONS' | 'ACTION_ITEMS' | 'CONCERNS' | 'CONFIDENTIAL'
  >('OVERVIEW');

  const [sessionFilter, setSessionFilter] = useState<'ALL' | 'PENDING' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Academic & Attendance Edit Modal
  const [showMetricsModal, setShowMetricsModal] = useState(false);
  const [metricsForm, setMetricsForm] = useState({
    cgpa: 8.5,
    attendancePercentage: 85,
    activeBacklogs: 0,
    academicStanding: 'GOOD' as 'EXCELLENT' | 'GOOD' | 'WARNING' | 'PROBATION',
    requiresFollowUp: false,
    followUpReason: '',
    nextFollowUpDate: '',
  });

  // Confidential Assessment Edit State
  const [confidentialText, setConfidentialText] = useState('');
  const [savingConfidential, setSavingConfidential] = useState(false);

  // Schedule / Edit Session Modal
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [editingSession, setEditingSession] = useState<CounsellingSession | null>(null);
  const [sessionForm, setSessionForm] = useState({
    date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    time: '14:30',
    sessionType: 'Academic Review' as CounsellingSessionType,
    mode: 'In-Person' as CounsellingSessionMode,
    locationOrLink: 'Faculty Cabin',
    status: 'PENDING' as CounsellingSessionStatus,
    agenda: '',
    summary: '',
    confidentialNotes: '',
    followUpRequirements: '',
    nextMeetingDate: '',
  });

  // New Action Item Modal
  const [showActionItemModal, setShowActionItemModal] = useState(false);
  const [actionItemForm, setActionItemForm] = useState({
    title: '',
    description: '',
    category: 'Academic' as CounsellingActionItem['category'],
    priority: 'MEDIUM' as CounsellingActionItem['priority'],
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
  });

  // Concern Response State
  const [respondingConcernId, setRespondingConcernId] = useState<string | null>(null);
  const [concernResponseText, setConcernResponseText] = useState('');
  const [concernStatusChoice, setConcernStatusChoice] = useState<'IN_PROGRESS' | 'RESOLVED'>('RESOLVED');

  const fetchProfileData = async () => {
    if (!studentId) return;
    setLoading(true);
    setAccessError(null);
    try {
      const res = await api.get<any>(`/counselling/faculty/students/${studentId}`);
      if (res.success && res.data) {
        setAssignment(res.data.assignment);
        setStudent(res.data.student);
        setProgress(res.data.progress);
        setSessions(res.data.sessions || []);
        setConcerns(res.data.concerns || []);
        setActionItems(res.data.actionItems || []);
        setPortfolioItems(res.data.portfolioItems || []);
        setProjects(res.data.projects || []);
        setConfidentialText(res.data.progress?.confidentialFacultyAssessment || '');
        if (res.data.progress) {
          setMetricsForm({
            cgpa: res.data.progress.cgpa ?? 8.5,
            attendancePercentage: res.data.progress.attendancePercentage ?? 85,
            activeBacklogs: res.data.progress.activeBacklogs ?? 0,
            academicStanding: res.data.progress.academicStanding || 'GOOD',
            requiresFollowUp: Boolean(res.data.progress.requiresFollowUp),
            followUpReason: res.data.progress.followUpReason || '',
            nextFollowUpDate: res.data.progress.nextFollowUpDate || '',
          });
        }
      } else {
        setAccessError(
          res.error?.message || 'Access denied: You can only view counselling profiles for students assigned to you.'
        );
      }
    } catch (err: any) {
      setAccessError('Failed to load student counselling record.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfileData();
  }, [studentId]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4500);
  };

  const handleSaveMetrics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return;
    try {
      const res = await api.put<StudentProgress>(`/counselling/faculty/students/${studentId}/progress`, {
        cgpa: Number(metricsForm.cgpa),
        attendancePercentage: Number(metricsForm.attendancePercentage),
        activeBacklogs: Number(metricsForm.activeBacklogs),
        academicStanding: metricsForm.academicStanding,
        requiresFollowUp: metricsForm.requiresFollowUp,
        followUpReason: metricsForm.followUpReason,
        nextFollowUpDate: metricsForm.nextFollowUpDate || undefined,
      });
      if (res.success && res.data) {
        setProgress(res.data);
        setShowMetricsModal(false);
        showToast('success', 'Student academic & attendance monitoring metrics updated.');
      }
    } catch (err) {
      showToast('error', 'Failed to update metrics.');
    }
  };

  const handleSaveConfidentialAssessment = async () => {
    if (!studentId) return;
    setSavingConfidential(true);
    try {
      const res = await api.put<StudentProgress>(`/counselling/faculty/students/${studentId}/progress`, {
        confidentialFacultyAssessment: confidentialText,
      });
      if (res.success && res.data) {
        setProgress(res.data);
        showToast('success', 'Confidential faculty assessment securely saved and audit-logged.');
      }
    } catch (e) {
      showToast('error', 'Failed to save confidential assessment.');
    } finally {
      setSavingConfidential(false);
    }
  };

  const openNewSessionModal = () => {
    setEditingSession(null);
    setSessionForm({
      date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
      time: '14:30',
      sessionType: 'Academic Review',
      mode: 'In-Person',
      locationOrLink: 'Faculty Cabin',
      status: 'PENDING',
      agenda: '',
      summary: '',
      confidentialNotes: '',
      followUpRequirements: '',
      nextMeetingDate: '',
    });
    setShowSessionModal(true);
  };

  const openEditSessionModal = (session: CounsellingSession) => {
    setEditingSession(session);
    setSessionForm({
      date: session.date,
      time: session.time,
      sessionType: session.sessionType,
      mode: session.mode,
      locationOrLink: session.locationOrLink || 'Faculty Cabin',
      status: session.status === 'REQUESTED' ? 'PENDING' : session.status,
      agenda: session.agenda || '',
      summary: session.summary || '',
      confidentialNotes: session.confidentialNotes || '',
      followUpRequirements: session.followUpRequirements || '',
      nextMeetingDate: session.nextMeetingDate || '',
    });
    setShowSessionModal(true);
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return;
    try {
      if (editingSession) {
        const res = await api.put<CounsellingSession>(`/counselling/sessions/${editingSession.id}`, sessionForm);
        if (res.success && res.data) {
          setShowSessionModal(false);
          showToast('success', 'Counselling session record updated.');
          await fetchProfileData();
        }
      } else {
        const res = await api.post<CounsellingSession>('/counselling/sessions', {
          ...sessionForm,
          studentId,
        });
        if (res.success && res.data) {
          setShowSessionModal(false);
          showToast('success', 'New counselling session scheduled and student notified.');
          await fetchProfileData();
        }
      }
    } catch (err) {
      showToast('error', 'Failed to save counselling session.');
    }
  };

  const handleCreateActionItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !actionItemForm.title) return;
    try {
      const res = await api.post<CounsellingActionItem>('/counselling/action-items', {
        ...actionItemForm,
        studentId,
      });
      if (res.success && res.data) {
        setActionItems([res.data, ...actionItems]);
        setShowActionItemModal(false);
        setActionItemForm({
          title: '',
          description: '',
          category: 'Academic',
          priority: 'MEDIUM',
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        });
        showToast('success', 'Follow-up action item assigned to student.');
      }
    } catch (err) {
      showToast('error', 'Failed to create action item.');
    }
  };

  const handleUpdateActionItemStatus = async (itemId: string, status: CounsellingActionItem['status']) => {
    try {
      const res = await api.put<CounsellingActionItem>(`/counselling/action-items/${itemId}`, { status });
      if (res.success && res.data) {
        setActionItems(actionItems.map((a) => (a.id === itemId ? res.data! : a)));
        showToast('success', `Action item marked as ${status}.`);
      }
    } catch (e) {
      showToast('error', 'Failed to update action item.');
    }
  };

  const handleRespondConcern = async (concernId: string) => {
    try {
      const res = await api.put<CounsellingConcern>(`/counselling/concerns/${concernId}`, {
        status: concernStatusChoice,
        professorResponse: concernResponseText,
      });
      if (res.success && res.data) {
        setConcerns(concerns.map((c) => (c.id === concernId ? res.data! : c)));
        setRespondingConcernId(null);
        setConcernResponseText('');
        showToast('success', 'Response sent to student and concern status updated.');
      }
    } catch (e) {
      showToast('error', 'Failed to update concern.');
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center bg-white/25 backdrop-blur-xl rounded-3xl border border-white/30 text-sm font-bold text-slate-600">
        Loading student counselling profile...
      </div>
    );
  }

  if (accessError || !student) {
    return (
      <div className="p-10 max-w-xl mx-auto text-center bg-rose-500/10 backdrop-blur-xl rounded-3xl border border-rose-400/30 space-y-4">
        <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
        <h2 className="text-xl font-black text-slate-900">Restricted Counselling Record</h2>
        <p className="text-xs sm:text-sm text-slate-700 font-medium">{accessError}</p>
        <Link
          to="/professor/counselling"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to My Counselling Students</span>
        </Link>
      </div>
    );
  }

  const filteredSessions = sessions.filter((s) => {
    if (sessionFilter === 'ALL') return true;
    if (sessionFilter === 'PENDING') return s.status === 'PENDING' || s.status === 'REQUESTED';
    return s.status === sessionFilter;
  });

  return (
    <div className="space-y-7 pb-12">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          to="/professor/counselling"
          className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700 hover:text-emerald-700 bg-white/30 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/35 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to My Counselling Students</span>
        </Link>

        <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
          <UserCheck className="w-4 h-4 text-emerald-600" />
          <span>Assigned since {new Date(assignment?.assignedAt || Date.now()).toLocaleDateString()}</span>
        </div>
      </div>

      {/* Toast Notice */}
      {notice && (
        <div
          className={`p-4 rounded-2xl border backdrop-blur-xl flex items-center justify-between text-xs sm:text-sm font-bold shadow-md ${
            notice.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-950'
              : 'bg-rose-500/15 border-rose-400/30 text-rose-950'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice.message}</span>
          </div>
          <button onClick={() => setNotice(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Student Profile Header Banner */}
      <div className="bg-gradient-to-r from-slate-900/90 via-emerald-950/90 to-teal-950/90 backdrop-blur-2xl border border-white/25 rounded-3xl p-6 sm:p-8 text-white shadow-[0_8px_32px_0_rgba(15,23,42,0.22)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <UserAvatar
              src={student.avatar}
              name={student.name}
              role={student.role}
              id={student.id}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-white/30 shadow-md shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                  USN: {student.usn || student.studentId}
                </span>
                <span
                  className={`text-[11px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                    progress?.academicStanding === 'EXCELLENT'
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40'
                      : progress?.academicStanding === 'WARNING' || progress?.academicStanding === 'PROBATION'
                      ? 'bg-amber-500/25 text-amber-200 border-amber-400/40'
                      : 'bg-blue-500/25 text-blue-200 border-blue-400/40'
                  }`}
                >
                  {progress?.academicStanding || 'GOOD'} STANDING
                </span>
                {progress?.requiresFollowUp && (
                  <span className="bg-rose-500/30 text-rose-200 border border-rose-400/40 text-[11px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Follow-Up Required
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{student.name}</h1>
              <p className="text-emerald-100/85 text-xs sm:text-sm font-medium mt-1">
                {student.program || student.department} • Year {student.year || 3}, Semester {student.semester || 5} •{' '}
                {student.email}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openNewSessionModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-extrabold shadow-md transition-all"
            >
              <Calendar className="w-4 h-4" />
              <span>Schedule Session</span>
            </button>
            <button
              type="button"
              onClick={() => setShowActionItemModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Action Item</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMetricsModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-all"
            >
              <Edit3 className="w-4 h-4" />
              <span>Update Metrics</span>
            </button>
          </div>
        </div>

        {/* Key Student Monitoring Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 pt-6 border-t border-white/15 text-xs">
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15">
            <span className="text-emerald-200/80 font-bold">Cumulative CGPA</span>
            <p className="text-xl font-black text-white mt-0.5">{progress?.cgpa?.toFixed(2) || '8.50'} / 10</p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15">
            <span className="text-emerald-200/80 font-bold">Attendance</span>
            <p
              className={`text-xl font-black mt-0.5 ${
                (progress?.attendancePercentage || 85) < 75 ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {progress?.attendancePercentage || 85}%
            </p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15">
            <span className="text-emerald-200/80 font-bold">Active Backlogs</span>
            <p className="text-xl font-black text-white mt-0.5">{progress?.activeBacklogs || 0}</p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15">
            <span className="text-emerald-200/80 font-bold">Last Counselling</span>
            <p className="text-sm font-black text-white mt-1">{progress?.lastCounsellingDate || 'None'}</p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15 col-span-2 sm:col-span-1">
            <span className="text-emerald-200/80 font-bold">Next Follow-Up</span>
            <p className="text-sm font-black text-amber-300 mt-1">{progress?.nextFollowUpDate || 'Unscheduled'}</p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex bg-white/25 backdrop-blur-xl p-1.5 rounded-2xl border border-white/35 space-x-2 overflow-x-auto shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('OVERVIEW')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap ${
            activeTab === 'OVERVIEW' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          Academic, Attendance & Career Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('SESSIONS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'SESSIONS' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Counselling History ({sessions.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ACTION_ITEMS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'ACTION_ITEMS' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Follow-Up Action Items ({actionItems.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('CONCERNS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'CONCERNS' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <MessageSquareWarning className="w-4 h-4" />
          <span>Student Concerns ({concerns.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('CONFIDENTIAL')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'CONFIDENTIAL' ? 'bg-slate-900 text-amber-300 shadow-sm' : 'text-slate-800 hover:bg-white/40'
          }`}
        >
          <Lock className="w-3.5 h-3.5 text-amber-600" />
          <span>Confidential Notes (Restricted)</span>
        </button>
      </div>

      {/* TAB 1: ACADEMIC, ATTENDANCE, SKILLS, PROJECTS & CAREER GOALS */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
          <div className="lg:col-span-2 space-y-7">
            {/* Academic Performance & Semester SGPA Progression */}
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-black text-slate-900">Academic Performance & Semester SGPAs</h3>
                  <p className="text-xs text-slate-600 font-medium">
                    Verified VTU semester grade progression and credit completion
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMetricsModal(true)}
                  className="text-xs font-extrabold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Update Academic Status
                </button>
              </div>

              {progress?.followUpReason && (
                <div className="mb-4 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-950 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="uppercase text-[10px] tracking-wider block font-black text-amber-800">
                      Active Follow-Up Alert
                    </span>
                    {progress.followUpReason}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(progress?.semesterSGPAs || []).map((sem) => (
                  <div
                    key={sem.semester}
                    className="p-3.5 rounded-2xl bg-white/40 border border-white/45 text-center shadow-2xs"
                  >
                    <span className="text-[11px] font-bold text-slate-600 uppercase">Semester {sem.semester}</span>
                    <p className="text-xl font-black text-slate-900 mt-1">{sem.sgpa.toFixed(2)}</p>
                    <p className="text-[10px] font-semibold text-slate-600 mt-0.5">
                      {sem.creditsEarned} Credits • {sem.backlogs > 0 ? `${sem.backlogs} Backlog` : 'Passed'}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Subject-Wise Attendance Breakdown */}
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-black text-slate-900">Subject-Wise Attendance Breakdown</h3>
                  <p className="text-xs text-slate-600 font-medium">
                    Minimum 75% required for VTU semester examination eligibility (85% recommended)
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-black border ${
                    (progress?.attendancePercentage || 85) < 75
                      ? 'bg-rose-500/15 text-rose-900 border-rose-400/30'
                      : 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
                  }`}
                >
                  Overall: {progress?.attendancePercentage || 85}%
                </span>
              </div>

              <div className="space-y-3">
                {(progress?.subjectAttendance || []).map((sub) => {
                  const isLow = sub.percentage < 75;
                  return (
                    <div
                      key={sub.courseCode}
                      className="p-3.5 rounded-2xl bg-white/35 border border-white/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-slate-900 bg-white/60 px-2 py-0.5 rounded-md border border-white/50">
                            {sub.courseCode}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-slate-900">{sub.courseName}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-semibold mt-1">
                          Attended {sub.attendedClasses} of {sub.totalClasses} classes
                        </p>
                      </div>

                      <div className="sm:w-48 flex items-center gap-3">
                        <div className="flex-1 h-2 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isLow ? 'bg-rose-500' : sub.percentage < 85 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, sub.percentage)}%` }}
                          />
                        </div>
                        <span
                          className={`text-xs font-black w-10 text-right ${
                            isLow ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {sub.percentage}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Projects & Academic Achievements */}
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-5">
              <div className="flex items-center gap-2">
                <FolderGit2 className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-black text-slate-900">Projects, Portfolio & Achievements</h3>
              </div>

              {/* Achievements */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-2.5">
                  Notable Academic & Co-Curricular Achievements
                </h4>
                <div className="space-y-2">
                  {(progress?.achievements || []).map((ach, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2.5 p-3 rounded-xl bg-white/35 border border-white/40 text-xs font-bold text-slate-900"
                    >
                      <Award className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>{ach}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Campus Connect Projects */}
              {projects.length > 0 && (
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-2.5">
                    Campus Connect Collaborative Projects ({projects.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {projects.map((proj) => (
                      <div key={proj.id} className="p-3.5 rounded-2xl bg-white/35 border border-white/40">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-slate-900 truncate">{proj.title}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-900">
                            {proj.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2 mt-1">{proj.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Career Goals, Skills & Interests */}
          <div className="space-y-7">
            {/* Career Goals */}
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-4">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Career Goals & Trajectory</h3>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block">
                  Primary Career Track
                </span>
                <p className="text-sm font-black text-slate-900 mt-0.5">
                  {progress?.careerGoals?.primaryTrack || 'Placement / Industry'}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>Career Readiness Progress</span>
                  <span className="font-black text-emerald-700">
                    {progress?.careerGoals?.preparationProgress || 70}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${progress?.careerGoals?.preparationProgress || 70}%` }}
                  />
                </div>
              </div>

              <div>
                <span className="text-xs font-black text-slate-700 block mb-1.5">Target Roles</span>
                <div className="flex flex-wrap gap-1.5">
                  {(progress?.careerGoals?.targetRoles || []).map((role) => (
                    <span
                      key={role}
                      className="px-2.5 py-1 rounded-lg bg-white/45 border border-white/50 text-xs font-bold text-slate-900"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-black text-slate-700 block mb-1.5">
                  Target Companies / Universities
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(progress?.careerGoals?.targetCompaniesOrUniversities || []).map((org) => (
                    <span
                      key={org}
                      className="px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-400/30 text-xs font-bold text-blue-950"
                    >
                      {org}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/25 text-xs">
                <div>
                  <span className="font-black text-slate-800 block">Short-Term Goal:</span>
                  <p className="text-slate-700 font-medium mt-0.5">
                    {progress?.careerGoals?.shortTermGoal || 'Not specified'}
                  </p>
                </div>
                <div>
                  <span className="font-black text-slate-800 block">Long-Term Goal:</span>
                  <p className="text-slate-700 font-medium mt-0.5">
                    {progress?.careerGoals?.longTermGoal || 'Not specified'}
                  </p>
                </div>
              </div>
            </div>

            {/* Verified Skills & Interests */}
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-4">
              <h3 className="text-base font-black text-slate-900">Skills & Research Interests</h3>
              <div>
                <span className="text-xs font-bold text-slate-600 block mb-2">Technical Skills</span>
                <div className="flex flex-wrap gap-1.5">
                  {student.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-xl bg-white/45 border border-white/50 text-xs font-bold text-slate-900"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {student.interests && student.interests.length > 0 && (
                <div>
                  <span className="text-xs font-bold text-slate-600 block mb-2">Domain Interests</span>
                  <div className="flex flex-wrap gap-1.5">
                    {student.interests.map((interest) => (
                      <span
                        key={interest}
                        className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-950"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COUNSELLING SESSION HISTORY */}
      {activeTab === 'SESSIONS' && (
        <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black text-slate-900">Chronological Counselling Session History</h3>
              <p className="text-xs text-slate-600 font-medium">
                Schedule sessions, record permitted meeting summaries, and set next follow-up dates
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {(['ALL', 'PENDING', 'COMPLETED', 'CANCELLED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSessionFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    sessionFilter === st
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/40 text-slate-700 hover:bg-white/60 border border-white/40'
                  }`}
                >
                  {st}
                </button>
              ))}
              <button
                type="button"
                onClick={openNewSessionModal}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
              >
                <Plus className="w-3.5 h-3.5" /> New Session
              </button>
            </div>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="p-8 text-center text-xs font-bold text-slate-600">
              No counselling sessions match this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSessions.map((sess) => (
                <div
                  key={sess.id}
                  className="p-5 rounded-2xl bg-white/40 border border-white/45 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-950 border border-emerald-400/30 text-xs font-black">
                        {sess.sessionType}
                      </span>
                      <span className="text-xs font-bold text-slate-700">
                        {sess.date} at {sess.time} • {sess.mode}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                          sess.status === 'COMPLETED'
                            ? 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
                            : sess.status === 'CANCELLED'
                            ? 'bg-rose-500/15 text-rose-900 border-rose-400/30'
                            : 'bg-amber-500/15 text-amber-900 border-amber-400/30'
                        }`}
                      >
                        {sess.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditSessionModal(sess)}
                        className="px-3 py-1 rounded-xl bg-white/60 hover:bg-white text-slate-800 border border-white/50 text-xs font-extrabold flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{sess.status === 'COMPLETED' ? 'Edit Summary / Notes' : 'Record Summary / Update'}</span>
                      </button>
                    </div>
                  </div>

                  {sess.agenda && (
                    <div className="text-xs text-slate-700">
                      <span className="font-black text-slate-900">Agenda: </span>
                      {sess.agenda}
                    </div>
                  )}

                  {sess.summary && (
                    <div className="p-3.5 rounded-xl bg-white/60 border border-white/50 text-xs space-y-1">
                      <span className="font-black text-emerald-900 block uppercase text-[10px] tracking-wider">
                        Permitted Meeting Summary (Shared with Student)
                      </span>
                      <p className="text-slate-800 font-medium leading-relaxed">{sess.summary}</p>
                    </div>
                  )}

                  {sess.confidentialNotes && (
                    <div className="p-3.5 rounded-xl bg-slate-900/90 text-amber-100 border border-amber-400/30 text-xs space-y-1">
                      <span className="font-black text-amber-300 flex items-center gap-1.5 uppercase text-[10px] tracking-wider">
                        <Lock className="w-3 h-3" /> Confidential Faculty Note (Strictly Hidden from Student)
                      </span>
                      <p className="font-medium leading-relaxed">{sess.confidentialNotes}</p>
                    </div>
                  )}

                  {(sess.followUpRequirements || sess.nextMeetingDate) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/30 text-xs">
                      {sess.followUpRequirements && (
                        <span className="text-slate-700 font-semibold">
                          <strong className="text-slate-900">Follow-up:</strong> {sess.followUpRequirements}
                        </span>
                      )}
                      {sess.nextMeetingDate && (
                        <span className="font-bold text-emerald-800 bg-emerald-500/10 px-2.5 py-0.5 rounded-lg">
                          Next Meeting: {sess.nextMeetingDate}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FOLLOW-UP ACTION ITEMS */}
      {activeTab === 'ACTION_ITEMS' && (
        <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900">Student Follow-Up Action Items</h3>
              <p className="text-xs text-slate-600 font-medium">
                Assign measurable goals, set deadlines, and track completion progress
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowActionItemModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs"
            >
              <Plus className="w-4 h-4" /> Add Action Item
            </button>
          </div>

          {actionItems.length === 0 ? (
            <p className="text-xs text-slate-600 font-medium py-8 text-center">
              No action items assigned yet.
            </p>
          ) : (
            <div className="space-y-3">
              {actionItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white/40 border border-white/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-slate-900">{item.title}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/60 text-slate-800 border border-white/40">
                        {item.category}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                          item.priority === 'HIGH'
                            ? 'bg-rose-500/15 text-rose-900'
                            : 'bg-blue-500/15 text-blue-900'
                        }`}
                      >
                        {item.priority} Priority
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 font-medium">{item.description}</p>
                    {item.studentProgressNote && (
                      <p className="text-xs text-emerald-900 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-400/20 mt-1.5">
                        <strong>Student Progress Update:</strong> {item.studentProgressNote}
                      </p>
                    )}
                    <p className="text-[11px] font-bold text-slate-500">Deadline: {item.dueDate}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={item.status}
                      onChange={(e) => handleUpdateActionItemStatus(item.id, e.target.value as any)}
                      className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-white/70 border border-white/50 text-slate-900"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="OVERDUE">OVERDUE</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: STUDENT-RAISED CONCERNS */}
      {activeTab === 'CONCERNS' && (
        <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-5">
          <div>
            <h3 className="text-lg font-black text-slate-900">Student-Raised Concerns & Assistance Requests</h3>
            <p className="text-xs text-slate-600 font-medium">
              Review academic, attendance, research, or personal support requests submitted by {student.name}
            </p>
          </div>

          {concerns.length === 0 ? (
            <p className="text-xs text-slate-600 font-medium py-8 text-center">
              No concerns raised by this student.
            </p>
          ) : (
            <div className="space-y-4">
              {concerns.map((conc) => (
                <div key={conc.id} className="p-5 rounded-2xl bg-white/40 border border-white/45 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-900 border border-purple-400/30">
                          {conc.category}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                            conc.priority === 'URGENT' || conc.priority === 'HIGH'
                              ? 'bg-rose-500/15 text-rose-900'
                              : 'bg-amber-500/15 text-amber-900'
                          }`}
                        >
                          {conc.priority} Priority
                        </span>
                        <span className="text-[11px] text-slate-500 font-semibold">
                          {new Date(conc.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="text-sm font-black text-slate-900 mt-1.5">{conc.subject}</h4>
                    </div>

                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${
                        conc.status === 'RESOLVED'
                          ? 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
                          : conc.status === 'IN_PROGRESS'
                          ? 'bg-blue-500/15 text-blue-900 border-blue-400/30'
                          : 'bg-amber-500/15 text-amber-900 border-amber-400/30'
                      }`}
                    >
                      {conc.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 font-medium leading-relaxed">{conc.description}</p>

                  {conc.professorResponse && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs">
                      <span className="font-black text-emerald-900 block mb-0.5">Your Official Counsellor Response:</span>
                      <p className="text-slate-800 font-medium">{conc.professorResponse}</p>
                    </div>
                  )}

                  {respondingConcernId === conc.id ? (
                    <div className="pt-2 space-y-3 border-t border-white/30">
                      <textarea
                        rows={3}
                        value={concernResponseText}
                        onChange={(e) => setConcernResponseText(e.target.value)}
                        placeholder="Write guidance or resolution notes for the student..."
                        className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900"
                      />
                      <div className="flex items-center justify-between">
                        <select
                          value={concernStatusChoice}
                          onChange={(e) => setConcernStatusChoice(e.target.value as any)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                        >
                          <option value="IN_PROGRESS">Mark In Progress</option>
                          <option value="RESOLVED">Mark Resolved</option>
                        </select>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setRespondingConcernId(null)}
                            className="px-3 py-1.5 text-xs font-bold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespondConcern(conc.id)}
                            className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold"
                          >
                            Save Response
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRespondingConcernId(conc.id);
                          setConcernResponseText(conc.professorResponse || '');
                          setConcernStatusChoice('RESOLVED');
                        }}
                        className="text-xs font-extrabold text-emerald-700 hover:underline"
                      >
                        {conc.professorResponse ? 'Update Counsellor Response' : 'Respond to Student Concern →'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CONFIDENTIAL COUNSELLING NOTES (STRICTLY RESTRICTED) */}
      {activeTab === 'CONFIDENTIAL' && (
        <div className="bg-slate-900/95 backdrop-blur-2xl rounded-3xl border border-amber-400/35 p-6 sm:p-8 text-white shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/15">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-500/20 px-2.5 py-0.5 rounded-full border border-amber-400/30 mb-1">
                  Restricted Faculty-Only Vault • Audit Logged
                </div>
                <h3 className="text-lg font-black text-white">
                  Confidential Counselling Notes & Sensitive Assessment
                </h3>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  Strictly separated from ordinary academic information. Never exposed to the student API or student portal.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-black uppercase tracking-wider text-amber-300">
              Overall Confidential Faculty Assessment for {student.name} ({student.usn})
            </label>
            <textarea
              rows={5}
              value={confidentialText}
              onChange={(e) => setConfidentialText(e.target.value)}
              placeholder="Record private mentoring observations, personal/health context, or scholarship/recommendation assessments..."
              className="w-full p-4 rounded-2xl bg-white/10 border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 font-medium leading-relaxed"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveConfidentialAssessment}
                disabled={savingConfidential}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all shadow-lg"
              >
                <Save className="w-4 h-4" />
                <span>{savingConfidential ? 'Encrypting & Saving...' : 'Save Confidential Assessment'}</span>
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-white/15 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
              Session-Level Confidential Notes
            </h4>
            {sessions.filter((s) => s.confidentialNotes).length === 0 ? (
              <p className="text-xs text-slate-400">No session-level confidential notes recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {sessions
                  .filter((s) => s.confidentialNotes)
                  .map((s) => (
                    <div key={s.id} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                      <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
                        <span>
                          {s.sessionType} ({s.date})
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditSessionModal(s)}
                          className="text-[11px] underline hover:text-white"
                        >
                          Edit Note
                        </button>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">{s.confidentialNotes}</p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: SCHEDULE OR UPDATE COUNSELLING SESSION */}
      {showSessionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white/95 backdrop-blur-2xl border border-white/50 rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-black text-slate-900">
                {editingSession ? 'Update Counselling Session & Summary' : `Schedule Session with ${student.name}`}
              </h3>
              <button type="button" onClick={() => setShowSessionModal(false)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSession} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={sessionForm.date}
                    onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Time</label>
                  <input
                    type="time"
                    required
                    value={sessionForm.time}
                    onChange={(e) => setSessionForm({ ...sessionForm, time: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Session Status</label>
                  <select
                    value={sessionForm.status}
                    onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="PENDING">PENDING / SCHEDULED</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Session Type</label>
                  <select
                    value={sessionForm.sessionType}
                    onChange={(e) => setSessionForm({ ...sessionForm, sessionType: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    {SESSION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Mode</label>
                  <select
                    value={sessionForm.mode}
                    onChange={(e) => setSessionForm({ ...sessionForm, mode: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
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
                <label className="block font-black text-slate-700 uppercase mb-1">Agenda</label>
                <input
                  type="text"
                  value={sessionForm.agenda}
                  onChange={(e) => setSessionForm({ ...sessionForm, agenda: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                  placeholder="Meeting agenda..."
                />
              </div>

              <div>
                <label className="block font-black text-emerald-800 uppercase mb-1">
                  Permitted Meeting Summary (Visible to Student)
                </label>
                <textarea
                  rows={3}
                  value={sessionForm.summary}
                  onChange={(e) => setSessionForm({ ...sessionForm, summary: e.target.value })}
                  className="w-full px-3 py-2 border border-emerald-200 bg-emerald-50/40 rounded-xl font-medium"
                  placeholder="Record constructive academic & career guidance summary shared with the student..."
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 font-black text-amber-900 uppercase mb-1">
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Confidential Faculty Notes (Restricted • Hidden from Student)</span>
                </label>
                <textarea
                  rows={2}
                  value={sessionForm.confidentialNotes}
                  onChange={(e) => setSessionForm({ ...sessionForm, confidentialNotes: e.target.value })}
                  className="w-full px-3 py-2 border border-amber-300 bg-amber-50/50 rounded-xl font-medium"
                  placeholder="Private faculty observations (never visible to the student)..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Follow-Up Requirements</label>
                  <input
                    type="text"
                    value={sessionForm.followUpRequirements}
                    onChange={(e) => setSessionForm({ ...sessionForm, followUpRequirements: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                    placeholder="Next steps required..."
                  />
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Next Follow-Up Date</label>
                  <input
                    type="date"
                    value={sessionForm.nextMeetingDate}
                    onChange={(e) => setSessionForm({ ...sessionForm, nextMeetingDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowSessionModal(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md"
                >
                  Save Session Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD FOLLOW-UP ACTION ITEM */}
      {showActionItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white/95 backdrop-blur-2xl border border-white/50 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900">Assign Follow-Up Action Item</h3>
              <button type="button" onClick={() => setShowActionItemModal(false)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateActionItem} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-black text-slate-700 uppercase mb-1">Action Item Title</label>
                <input
                  type="text"
                  required
                  value={actionItemForm.title}
                  onChange={(e) => setActionItemForm({ ...actionItemForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  placeholder="e.g. Complete DBMS Lab Assignment #3"
                />
              </div>
              <div>
                <label className="block font-black text-slate-700 uppercase mb-1">Description / Instructions</label>
                <textarea
                  rows={3}
                  value={actionItemForm.description}
                  onChange={(e) => setActionItemForm({ ...actionItemForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                  placeholder="Specific deliverable or milestone..."
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Category</label>
                  <select
                    value={actionItemForm.category}
                    onChange={(e) => setActionItemForm({ ...actionItemForm, category: e.target.value as any })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="Academic">Academic</option>
                    <option value="Attendance">Attendance</option>
                    <option value="Skill Building">Skill Building</option>
                    <option value="Project / Research">Project / Research</option>
                    <option value="Career / Resume">Career / Resume</option>
                    <option value="General">General</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Priority</label>
                  <select
                    value={actionItemForm.priority}
                    onChange={(e) => setActionItemForm({ ...actionItemForm, priority: e.target.value as any })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Deadline</label>
                  <input
                    type="date"
                    required
                    value={actionItemForm.dueDate}
                    onChange={(e) => setActionItemForm({ ...actionItemForm, dueDate: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowActionItemModal(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold text-white bg-emerald-600 hover:bg-emerald-700"
                >
                  Assign Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: UPDATE ACADEMIC & ATTENDANCE METRICS */}
      {showMetricsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white/95 backdrop-blur-2xl border border-white/50 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900">Update Academic & Monitoring Status</h3>
              <button type="button" onClick={() => setShowMetricsModal(false)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMetrics} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">CGPA</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={metricsForm.cgpa}
                    onChange={(e) => setMetricsForm({ ...metricsForm, cgpa: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Attendance %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={metricsForm.attendancePercentage}
                    onChange={(e) => setMetricsForm({ ...metricsForm, attendancePercentage: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Backlogs</label>
                  <input
                    type="number"
                    min="0"
                    max="12"
                    value={metricsForm.activeBacklogs}
                    onChange={(e) => setMetricsForm({ ...metricsForm, activeBacklogs: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Academic Standing</label>
                  <select
                    value={metricsForm.academicStanding}
                    onChange={(e) => setMetricsForm({ ...metricsForm, academicStanding: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="EXCELLENT">EXCELLENT</option>
                    <option value="GOOD">GOOD</option>
                    <option value="WARNING">WARNING</option>
                    <option value="PROBATION">PROBATION</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Next Follow-Up Date</label>
                  <input
                    type="date"
                    value={metricsForm.nextFollowUpDate}
                    onChange={(e) => setMetricsForm({ ...metricsForm, nextFollowUpDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  id="req-followup-chk"
                  type="checkbox"
                  checked={metricsForm.requiresFollowUp}
                  onChange={(e) => setMetricsForm({ ...metricsForm, requiresFollowUp: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600"
                />
                <label htmlFor="req-followup-chk" className="font-bold text-slate-800">
                  Flag student as Requiring Mandatory Follow-Up
                </label>
              </div>

              <div>
                <label className="block font-black text-slate-700 uppercase mb-1">Follow-Up Reason / Alert Note</label>
                <textarea
                  rows={2}
                  value={metricsForm.followUpReason}
                  onChange={(e) => setMetricsForm({ ...metricsForm, followUpReason: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                  placeholder="Reason for follow-up alert..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowMetricsModal(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold text-white bg-emerald-600 hover:bg-emerald-700"
                >
                  Save Metrics
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
