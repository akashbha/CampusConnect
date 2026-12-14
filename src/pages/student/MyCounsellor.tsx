import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  BookOpen,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  ClipboardList,
  MessageSquareWarning,
  Briefcase,
  Award,
  Plus,
  Mail,
  MapPin,
  Sparkles,
  X,
  Save,
  ShieldCheck,
  Edit3,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  User,
  CounsellingAssignment,
  StudentProgress,
  CounsellingSession,
  CounsellingConcern,
  CounsellingActionItem,
  CounsellingSessionType,
  CounsellingSessionMode,
  ConcernCategory,
  ConcernPriority,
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

export default function MyCounsellor() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [assignment, setAssignment] = useState<CounsellingAssignment | null>(null);
  const [counsellor, setCounsellor] = useState<User | null>(null);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [sessions, setSessions] = useState<CounsellingSession[]>([]);
  const [concerns, setConcerns] = useState<CounsellingConcern[]>([]);
  const [actionItems, setActionItems] = useState<CounsellingActionItem[]>([]);

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'APPOINTMENTS' | 'ACTION_ITEMS' | 'CONCERNS' | 'GOALS'>('OVERVIEW');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Request Appointment Modal
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [appointmentForm, setAppointmentForm] = useState({
    date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    time: '15:00',
    sessionType: 'Academic Review' as CounsellingSessionType,
    mode: 'In-Person' as CounsellingSessionMode,
    agenda: '',
  });
  const [submittingAppt, setSubmittingAppt] = useState(false);

  // Submit Concern Modal
  const [showConcernModal, setShowConcernModal] = useState(false);
  const [concernForm, setConcernForm] = useState({
    category: 'ACADEMIC' as ConcernCategory,
    priority: 'MEDIUM' as ConcernPriority,
    subject: '',
    description: '',
  });
  const [submittingConcern, setSubmittingConcern] = useState(false);

  // Action Item Progress Edit
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [actionProgressNote, setActionProgressNote] = useState('');
  const [actionStatusChoice, setActionStatusChoice] = useState<'PENDING' | 'IN_PROGRESS' | 'COMPLETED'>('IN_PROGRESS');

  // Personal Career Goals Edit Form
  const [goalsForm, setGoalsForm] = useState({
    primaryTrack: 'Placement / Industry' as StudentProgress['careerGoals']['primaryTrack'],
    targetRoles: '',
    targetCompaniesOrUniversities: '',
    shortTermGoal: '',
    longTermGoal: '',
    preparationProgress: 75,
  });
  const [savingGoals, setSavingGoals] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get<any>('/counselling/student/me');
      if (res.success && res.data) {
        setAssignment(res.data.assignment);
        setCounsellor(res.data.counsellor);
        setProgress(res.data.progress);
        setSessions(res.data.sessions || []);
        setConcerns(res.data.concerns || []);
        setActionItems(res.data.actionItems || []);

        if (res.data.progress?.careerGoals) {
          const cg = res.data.progress.careerGoals;
          setGoalsForm({
            primaryTrack: cg.primaryTrack || 'Placement / Industry',
            targetRoles: (cg.targetRoles || []).join(', '),
            targetCompaniesOrUniversities: (cg.targetCompaniesOrUniversities || []).join(', '),
            shortTermGoal: cg.shortTermGoal || '',
            longTermGoal: cg.longTermGoal || '',
            preparationProgress: cg.preparationProgress ?? 75,
          });
        }
      }
    } catch (err) {
      console.error('Failed to load student counselling data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4500);
  };

  const handleRequestAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appointmentForm.date || !appointmentForm.time) return;
    setSubmittingAppt(true);
    try {
      const res = await api.post<CounsellingSession>('/counselling/sessions', appointmentForm);
      if (res.success && res.data) {
        setSessions([res.data, ...sessions]);
        setShowRequestModal(false);
        setAppointmentForm({
          date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
          time: '15:00',
          sessionType: 'Academic Review',
          mode: 'In-Person',
          agenda: '',
        });
        showToast('success', 'Counselling appointment request sent to your assigned professor!');
      } else {
        showToast('error', res.error?.message || 'Failed to request appointment.');
      }
    } catch (e) {
      showToast('error', 'Network error requesting appointment.');
    } finally {
      setSubmittingAppt(false);
    }
  };

  const handleCancelAppointment = async (sessionId: string) => {
    try {
      const res = await api.put<CounsellingSession>(`/counselling/sessions/${sessionId}`, {
        status: 'CANCELLED',
      });
      if (res.success && res.data) {
        setSessions(sessions.map((s) => (s.id === sessionId ? res.data! : s)));
        showToast('success', 'Appointment cancelled.');
      }
    } catch (e) {
      showToast('error', 'Could not cancel appointment.');
    }
  };

  const handleSubmitConcern = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concernForm.subject.trim() || !concernForm.description.trim()) return;
    setSubmittingConcern(true);
    try {
      const res = await api.post<CounsellingConcern>('/counselling/student/concerns', concernForm);
      if (res.success && res.data) {
        setConcerns([res.data, ...concerns]);
        setShowConcernModal(false);
        setConcernForm({
          category: 'ACADEMIC',
          priority: 'MEDIUM',
          subject: '',
          description: '',
        });
        showToast('success', 'Your concern has been submitted to your faculty counsellor.');
      } else {
        showToast('error', res.error?.message || 'Failed to submit concern.');
      }
    } catch (e) {
      showToast('error', 'Network error submitting concern.');
    } finally {
      setSubmittingConcern(false);
    }
  };

  const handleSaveActionItemUpdate = async (itemId: string) => {
    try {
      const res = await api.put<CounsellingActionItem>(`/counselling/action-items/${itemId}`, {
        status: actionStatusChoice,
        studentProgressNote: actionProgressNote,
      });
      if (res.success && res.data) {
        setActionItems(actionItems.map((a) => (a.id === itemId ? res.data! : a)));
        setEditingActionId(null);
        showToast('success', 'Action item progress updated!');
      }
    } catch (e) {
      showToast('error', 'Failed to update action item.');
    }
  };

  const handleSaveCareerGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoals(true);
    try {
      const res = await api.put<StudentProgress>('/counselling/student/goals', {
        careerGoals: {
          primaryTrack: goalsForm.primaryTrack,
          targetRoles: goalsForm.targetRoles
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          targetCompaniesOrUniversities: goalsForm.targetCompaniesOrUniversities
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          shortTermGoal: goalsForm.shortTermGoal.trim(),
          longTermGoal: goalsForm.longTermGoal.trim(),
          preparationProgress: Number(goalsForm.preparationProgress),
        },
      });
      if (res.success && res.data) {
        setProgress(res.data);
        showToast('success', 'Personal career goals & readiness progress saved!');
      }
    } catch (e) {
      showToast('error', 'Failed to save career goals.');
    } finally {
      setSavingGoals(false);
    }
  };

  const upcomingAppointments = sessions.filter((s) => s.status === 'PENDING' || s.status === 'REQUESTED');
  const pastAppointments = sessions.filter((s) => s.status === 'COMPLETED' || s.status === 'CANCELLED');

  if (loading) {
    return (
      <div className="p-12 text-center bg-white/25 backdrop-blur-xl rounded-3xl border border-white/30 text-sm font-bold text-slate-600">
        Loading your Faculty Counsellor portal...
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Assigned Counsellor Hero Card */}
      <div className="bg-gradient-to-r from-blue-950/90 via-indigo-900/85 to-slate-900/90 backdrop-blur-2xl border border-white/25 rounded-3xl p-6 sm:p-8 text-white shadow-[0_8px_32px_0_rgba(15,23,42,0.22)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-extrabold uppercase tracking-wider mb-3">
              <GraduationCap className="w-3.5 h-3.5 text-blue-300" />
              <span>Student Academic Mentoring & Guidance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">My Faculty Counsellor</h1>
            <p className="text-blue-100/85 text-xs sm:text-sm mt-1 max-w-2xl font-medium">
              Connect with your assigned faculty mentor for academic reviews, attendance guidance, research mentorship, and career planning.
            </p>
          </div>

          {counsellor && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowRequestModal(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs sm:text-sm font-extrabold shadow-md transition-all hover:-translate-y-0.5"
              >
                <Calendar className="w-4 h-4" />
                <span>Request Appointment</span>
              </button>
              <button
                type="button"
                onClick={() => setShowConcernModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-bold transition-all"
              >
                <MessageSquareWarning className="w-4 h-4" />
                <span>Submit Concern</span>
              </button>
            </div>
          )}
        </div>

        {/* Assigned Professor Info Box */}
        {counsellor ? (
          <div className="mt-6 pt-6 border-t border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <UserAvatar
                src={counsellor.avatar}
                name={counsellor.name}
                role={counsellor.role}
                id={counsellor.id}
                className="w-16 h-16 rounded-2xl border border-white/30 shadow-md shrink-0"
              />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-black text-white">{counsellor.name}</h2>
                  {counsellor.facultyId && (
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-200 border border-emerald-400/30">
                      {counsellor.facultyId}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-blue-200 font-semibold mt-0.5">
                  {counsellor.designation || 'Faculty Counsellor'} • {counsellor.department}
                </p>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-blue-100/90">
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-blue-300" />
                    {counsellor.email}
                  </span>
                  {counsellor.officeHours && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-300" />
                      Office Hours: {counsellor.officeHours}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs shrink-0">
              <div className="bg-white/10 rounded-2xl p-3 border border-white/15 text-center">
                <span className="text-blue-200/80 font-bold block">My CGPA</span>
                <span className="text-lg font-black text-white">{progress?.cgpa?.toFixed(2) || user?.gpa || '8.80'}</span>
              </div>
              <div className="bg-white/10 rounded-2xl p-3 border border-white/15 text-center">
                <span className="text-blue-200/80 font-bold block">Attendance</span>
                <span className="text-lg font-black text-emerald-300">{progress?.attendancePercentage || 88}%</span>
              </div>
              <div className="bg-white/10 rounded-2xl p-3 border border-white/15 text-center">
                <span className="text-blue-200/80 font-bold block">Next Follow-Up</span>
                <span className="text-xs font-black text-amber-300 block mt-1">
                  {progress?.nextFollowUpDate || 'Flexible'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 pt-6 border-t border-white/15 text-sm text-amber-200 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-300 shrink-0" />
            <span>
              Your faculty counsellor allocation is currently being finalized by the College Administration Office.
            </span>
          </div>
        )}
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

      {/* Navigation Tabs */}
      <div className="flex bg-white/25 backdrop-blur-xl p-1.5 rounded-2xl border border-white/35 space-x-2 overflow-x-auto shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('OVERVIEW')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap ${
            activeTab === 'OVERVIEW' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          Dashboard Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('APPOINTMENTS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'APPOINTMENTS' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Appointments ({sessions.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ACTION_ITEMS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'ACTION_ITEMS' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Action Items ({actionItems.filter((a) => a.status !== 'COMPLETED').length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('CONCERNS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'CONCERNS' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <MessageSquareWarning className="w-4 h-4" />
          <span>My Concerns ({concerns.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('GOALS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'GOALS' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Personal Career Goals & Progress</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
          <div className="lg:col-span-2 space-y-6">
            {/* Upcoming Appointments */}
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-blue-600" />
                  <span>Upcoming Counselling Appointments</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRequestModal(true)}
                  className="text-xs font-extrabold text-blue-700 hover:underline"
                >
                  + Request Appointment
                </button>
              </div>

              {upcomingAppointments.length === 0 ? (
                <p className="text-xs text-slate-600 font-medium py-4 text-center">
                  No upcoming appointments scheduled. Click "Request Appointment" to book a slot with {counsellor?.name}.
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingAppointments.map((sess) => (
                    <div
                      key={sess.id}
                      className="p-4 rounded-2xl bg-white/40 border border-white/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-blue-500/15 text-blue-950 text-xs font-black">
                            {sess.sessionType}
                          </span>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-900 border border-amber-400/30">
                            {sess.status === 'REQUESTED' ? 'Awaiting Faculty Confirmation' : 'Confirmed'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-800 mt-1.5">
                          {sess.date} at {sess.time} • {sess.mode} ({sess.locationOrLink})
                        </p>
                        {sess.agenda && <p className="text-xs text-slate-600 mt-1">Agenda: {sess.agenda}</p>}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCancelAppointment(sess.id)}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 text-xs font-bold shrink-0"
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Permitted Action Items */}
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-purple-600" />
                  <span>My Follow-Up Action Items</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('ACTION_ITEMS')}
                  className="text-xs font-extrabold text-blue-700 hover:underline"
                >
                  Manage All →
                </button>
              </div>

              {actionItems.length === 0 ? (
                <p className="text-xs text-slate-600 font-medium py-4 text-center">
                  No follow-up action items assigned.
                </p>
              ) : (
                <div className="space-y-3">
                  {actionItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-white/40 border border-white/45 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-900">{item.title}</span>
                        <span
                          className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                            item.status === 'COMPLETED'
                              ? 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
                              : 'bg-amber-500/15 text-amber-900 border-amber-400/30'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{item.description}</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold pt-1">
                        <span>Due: {item.dueDate}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('ACTION_ITEMS');
                            setEditingActionId(item.id);
                            setActionProgressNote(item.studentProgressNote || '');
                            setActionStatusChoice(item.status === 'OVERDUE' ? 'IN_PROGRESS' : item.status);
                          }}
                          className="text-blue-700 font-extrabold hover:underline"
                        >
                          Update Progress →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Attendance & Career Readiness Summary */}
          <div className="space-y-6">
            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-4">
              <h3 className="text-base font-black text-slate-900">Academic & Attendance Snapshot</h3>
              <div className="space-y-2.5">
                {(progress?.subjectAttendance || []).map((sub) => (
                  <div key={sub.courseCode} className="p-3 rounded-2xl bg-white/35 border border-white/40 text-xs">
                    <div className="flex items-center justify-between font-bold text-slate-900">
                      <span>
                        {sub.courseCode} • {sub.courseName}
                      </span>
                      <span className={sub.percentage < 75 ? 'text-rose-700 font-black' : 'text-emerald-700 font-black'}>
                        {sub.percentage}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200/80 rounded-full mt-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${sub.percentage < 75 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.min(100, sub.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900">My Career Goal Track</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('GOALS')}
                  className="text-xs font-extrabold text-blue-700 hover:underline"
                >
                  Edit
                </button>
              </div>
              <p className="text-xs font-extrabold text-blue-900 bg-blue-500/15 px-3 py-1.5 rounded-xl border border-blue-400/30">
                {progress?.careerGoals?.primaryTrack || 'Placement / Industry'}
              </p>
              <p className="text-xs text-slate-700 font-medium">
                <strong>Short-Term:</strong> {progress?.careerGoals?.shortTermGoal || 'Not set'}
              </p>
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>Readiness Progress</span>
                  <span>{progress?.careerGoals?.preparationProgress || 75}%</span>
                </div>
                <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${progress?.careerGoals?.preparationProgress || 75}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: APPOINTMENTS & PERMITTED SUMMARIES */}
      {activeTab === 'APPOINTMENTS' && (
        <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900">My Counselling Sessions & Permitted Summaries</h3>
              <p className="text-xs text-slate-600 font-medium">
                Chronological history of your counselling sessions and guidance notes
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRequestModal(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
            >
              + Request Appointment
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className="text-xs text-slate-600 py-8 text-center">No counselling sessions recorded yet.</p>
          ) : (
            <div className="space-y-4">
              {sessions.map((sess) => (
                <div key={sess.id} className="p-5 rounded-2xl bg-white/40 border border-white/45 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-xl bg-blue-500/15 text-blue-950 text-xs font-black">
                        {sess.sessionType}
                      </span>
                      <span className="text-xs font-bold text-slate-700">
                        {sess.date} • {sess.time} ({sess.mode})
                      </span>
                    </div>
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
                  </div>

                  {sess.agenda && (
                    <p className="text-xs text-slate-700">
                      <strong className="text-slate-900">Agenda:</strong> {sess.agenda}
                    </p>
                  )}

                  {sess.summary && (
                    <div className="p-3.5 rounded-xl bg-white/65 border border-white/50 text-xs space-y-1">
                      <span className="font-black text-blue-900 uppercase text-[10px] tracking-wider block">
                        Counsellor Meeting Summary
                      </span>
                      <p className="text-slate-800 font-medium leading-relaxed">{sess.summary}</p>
                    </div>
                  )}

                  {sess.followUpRequirements && (
                    <p className="text-xs text-emerald-950 font-semibold">
                      <strong>Follow-Up Action Required:</strong> {sess.followUpRequirements}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ACTION ITEMS */}
      {activeTab === 'ACTION_ITEMS' && (
        <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-4">
          <h3 className="text-lg font-black text-slate-900">Permitted Action Items & Deliverables</h3>
          {actionItems.length === 0 ? (
            <p className="text-xs text-slate-600 py-8 text-center">No action items assigned yet.</p>
          ) : (
            <div className="space-y-4">
              {actionItems.map((item) => (
                <div key={item.id} className="p-5 rounded-2xl bg-white/40 border border-white/45 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-black text-slate-900">{item.title}</span>
                      <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                    </div>
                    <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-900 border border-blue-400/30">
                      {item.status}
                    </span>
                  </div>

                  {item.professorFeedback && (
                    <p className="text-xs text-emerald-900 bg-emerald-500/10 p-3 rounded-xl border border-emerald-400/25">
                      <strong>Professor Feedback:</strong> {item.professorFeedback}
                    </p>
                  )}

                  {editingActionId === item.id ? (
                    <div className="pt-2 border-t border-white/30 space-y-3">
                      <textarea
                        rows={2}
                        value={actionProgressNote}
                        onChange={(e) => setActionProgressNote(e.target.value)}
                        placeholder="Describe your progress or link your completed work..."
                        className="w-full p-3 rounded-xl bg-white border border-slate-200 text-xs font-medium"
                      />
                      <div className="flex items-center justify-between">
                        <select
                          value={actionStatusChoice}
                          onChange={(e) => setActionStatusChoice(e.target.value as any)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingActionId(null)}
                            className="px-3 py-1.5 text-xs font-bold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveActionItemUpdate(item.id)}
                            className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-extrabold"
                          >
                            Save Update
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500 font-bold">Deadline: {item.dueDate}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingActionId(item.id);
                          setActionProgressNote(item.studentProgressNote || '');
                          setActionStatusChoice(item.status === 'OVERDUE' ? 'IN_PROGRESS' : item.status);
                        }}
                        className="font-extrabold text-blue-700 hover:underline"
                      >
                        Update My Progress →
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: STUDENT CONCERNS */}
      {activeTab === 'CONCERNS' && (
        <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900">My Submitted Concerns & Requests for Assistance</h3>
              <p className="text-xs text-slate-600 font-medium">
                Submit academic, attendance, research, or personal support requests directly to your counsellor
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowConcernModal(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
            >
              + Submit New Concern
            </button>
          </div>

          {concerns.length === 0 ? (
            <p className="text-xs text-slate-600 py-8 text-center">You have not submitted any concerns yet.</p>
          ) : (
            <div className="space-y-4">
              {concerns.map((conc) => (
                <div key={conc.id} className="p-5 rounded-2xl bg-white/40 border border-white/45 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-900">{conc.subject}</span>
                    <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-900 border border-blue-400/30">
                      {conc.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{conc.description}</p>
                  {conc.professorResponse && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs">
                      <span className="font-black text-emerald-900 block mb-0.5">
                        Counsellor Response ({conc.professorName}):
                      </span>
                      <p className="text-slate-800 font-medium">{conc.professorResponse}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: PERSONAL CAREER GOALS */}
      {activeTab === 'GOALS' && (
        <div className="bg-white/25 backdrop-blur-xl rounded-3xl border border-white/35 p-6 sm:p-8 shadow-[0_8px_32px_0_rgba(0,0,0,0.08)] max-w-2xl">
          <h3 className="text-lg font-black text-slate-900 mb-1">Track Personal Career Goals & Readiness</h3>
          <p className="text-xs text-slate-600 font-medium mb-6">
            Keep your career roadmap updated so your faculty counsellor can guide you with relevant referrals, research credits, and mock interviews.
          </p>

          <form onSubmit={handleSaveCareerGoals} className="space-y-4 text-xs">
            <div>
              <label className="block font-black text-slate-700 uppercase mb-1.5">Primary Career Track</label>
              <select
                value={goalsForm.primaryTrack}
                onChange={(e) => setGoalsForm({ ...goalsForm, primaryTrack: e.target.value as any })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/60 border border-white/50 font-bold text-slate-900"
              >
                <option value="Placement / Industry">Placement / Industry</option>
                <option value="Higher Studies (MS / M.Tech)">Higher Studies (MS / M.Tech)</option>
                <option value="Entrepreneurship / Startup">Entrepreneurship / Startup</option>
                <option value="Research / Ph.D.">Research / Ph.D.</option>
              </select>
            </div>

            <div>
              <label className="block font-black text-slate-700 uppercase mb-1.5">
                Target Roles (comma-separated)
              </label>
              <input
                type="text"
                value={goalsForm.targetRoles}
                onChange={(e) => setGoalsForm({ ...goalsForm, targetRoles: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/60 border border-white/50 font-semibold text-slate-900"
                placeholder="e.g. Full Stack Engineer, AI Systems Architect"
              />
            </div>

            <div>
              <label className="block font-black text-slate-700 uppercase mb-1.5">
                Target Companies or Universities (comma-separated)
              </label>
              <input
                type="text"
                value={goalsForm.targetCompaniesOrUniversities}
                onChange={(e) => setGoalsForm({ ...goalsForm, targetCompaniesOrUniversities: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/60 border border-white/50 font-semibold text-slate-900"
                placeholder="e.g. Google, Atlassian, CMU, IISc"
              />
            </div>

            <div>
              <label className="block font-black text-slate-700 uppercase mb-1.5">Short-Term Academic Goal</label>
              <textarea
                rows={2}
                value={goalsForm.shortTermGoal}
                onChange={(e) => setGoalsForm({ ...goalsForm, shortTermGoal: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-white/60 border border-white/50 font-medium text-slate-900"
              />
            </div>

            <div>
              <label className="block font-black text-slate-700 uppercase mb-1.5">Long-Term Career Goal</label>
              <textarea
                rows={2}
                value={goalsForm.longTermGoal}
                onChange={(e) => setGoalsForm({ ...goalsForm, longTermGoal: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-white/60 border border-white/50 font-medium text-slate-900"
              />
            </div>

            <div>
              <label className="block font-black text-slate-700 uppercase mb-1.5">
                Self-Assessed Preparation Progress ({goalsForm.preparationProgress}%)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={goalsForm.preparationProgress}
                onChange={(e) => setGoalsForm({ ...goalsForm, preparationProgress: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={savingGoals}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold shadow-md"
            >
              {savingGoals ? 'Saving...' : 'Save Career Goals'}
            </button>
          </form>
        </div>
      )}

      {/* MODAL 1: REQUEST COUNSELLING APPOINTMENT */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white/95 backdrop-blur-2xl border border-white/50 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900">Request Counselling Appointment</h3>
              <button type="button" onClick={() => setShowRequestModal(false)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRequestAppointment} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Preferred Date</label>
                  <input
                    type="date"
                    required
                    value={appointmentForm.date}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Preferred Time</label>
                  <input
                    type="time"
                    required
                    value={appointmentForm.time}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, time: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Session Type</label>
                  <select
                    value={appointmentForm.sessionType}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, sessionType: e.target.value as any })}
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
                    value={appointmentForm.mode}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, mode: e.target.value as any })}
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
                <label className="block font-black text-slate-700 uppercase mb-1">Agenda / Reason for Meeting</label>
                <textarea
                  rows={3}
                  required
                  value={appointmentForm.agenda}
                  onChange={(e) => setAppointmentForm({ ...appointmentForm, agenda: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                  placeholder="Describe what you would like to discuss with your counsellor..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAppt}
                  className="px-5 py-2 rounded-xl font-extrabold text-white bg-blue-600 hover:bg-blue-700"
                >
                  {submittingAppt ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: SUBMIT CONCERN */}
      {showConcernModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white/95 backdrop-blur-2xl border border-white/50 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900">Submit Concern or Request Assistance</h3>
              <button type="button" onClick={() => setShowConcernModal(false)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitConcern} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Category</label>
                  <select
                    value={concernForm.category}
                    onChange={(e) => setConcernForm({ ...concernForm, category: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="ACADEMIC">Academic</option>
                    <option value="ATTENDANCE">Attendance / Medical</option>
                    <option value="CAREER">Career / Placement</option>
                    <option value="PROJECT_RESEARCH">Project / Research</option>
                    <option value="PERSONAL_WELLBEING">Personal Well-being</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black text-slate-700 uppercase mb-1">Priority</label>
                  <select
                    value={concernForm.priority}
                    onChange={(e) => setConcernForm({ ...concernForm, priority: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-black text-slate-700 uppercase mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={concernForm.subject}
                  onChange={(e) => setConcernForm({ ...concernForm, subject: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  placeholder="Brief title of your concern..."
                />
              </div>

              <div>
                <label className="block font-black text-slate-700 uppercase mb-1">Detailed Description</label>
                <textarea
                  rows={4}
                  required
                  value={concernForm.description}
                  onChange={(e) => setConcernForm({ ...concernForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                  placeholder="Provide details so your faculty counsellor can assist you..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowConcernModal(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingConcern}
                  className="px-5 py-2 rounded-xl font-extrabold text-white bg-blue-600 hover:bg-blue-700"
                >
                  {submittingConcern ? 'Submitting...' : 'Submit Concern'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
