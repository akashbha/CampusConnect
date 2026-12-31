import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Building2, 
  Users, 
  GraduationCap, 
  BookOpen, 
  FolderGit2, 
  BarChart3, 
  ShieldCheck, 
  CheckCircle2, 
  Search, 
  ChevronRight, 
  Filter, 
  Download, 
  AlertCircle,
  Activity,
  Layers,
  Award,
  Megaphone,
  Plus,
  Pin,
  Trash2,
  Mail,
  ExternalLink,
  Sparkles,
  Check,
  X,
  Bell,
  Clock,
  Send
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';
import { User, Project, DepartmentInfo, Announcement, AnnouncementCategory, TargetRole } from '../../shared/types';
import { RVCE_DEPARTMENTS } from '../../utils/rvce';
import { UserAvatar } from '../../components/common/UserAvatar';
import { Modal } from '../../components/common/Modal';

export default function InstitutionDashboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const [students, setStudents] = useState<User[]>([]);
  const [faculty, setFaculty] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [departments, setDepartments] = useState<DepartmentInfo[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const validTabs = ['ANALYTICS', 'HODS', 'ANNOUNCEMENTS', 'STUDENTS', 'FACULTY', 'PROJECTS'] as const;
  type InstTab = typeof validTabs[number];
  const paramTab = searchParams.get('tab')?.toUpperCase() as InstTab | undefined;
  const [activeTab, setActiveTabState] = useState<InstTab>(
    paramTab && validTabs.includes(paramTab) ? paramTab : 'ANALYTICS'
  );
  const setActiveTab = (tab: InstTab) => {
    setActiveTabState(tab);
    setSearchParams(tab === 'ANALYTICS' ? {} : { tab });
  };
  useEffect(() => {
    if (paramTab && validTabs.includes(paramTab) && paramTab !== activeTab) {
      setActiveTabState(paramTab);
    }
  }, [paramTab]);
  
  // Student filter state
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [selectedStudentDept, setSelectedStudentDept] = useState<string>('ALL');

  // HOD filter state
  const [hodSearchQuery, setHodSearchQuery] = useState('');
  const [selectedHodDept, setSelectedHodDept] = useState<string>('ALL');

  // Announcement filter and creation state
  const [announcementCategoryFilter, setAnnouncementCategoryFilter] = useState<string>('ALL');
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [deleteAnnTarget, setDeleteAnnTarget] = useState<Announcement | null>(null);
  const [deletingAnn, setDeletingAnn] = useState(false);
  const [problem, setProblem] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [usersRes, projRes, deptRes, annRes] = await Promise.all([
        api.get<User[]>('/users?limit=100'),
        api.get<Project[]>('/projects'),
        api.get<DepartmentInfo[]>('/departments'),
        api.get<Announcement[]>('/announcements'),
      ]);
      const failed = [usersRes, projRes, deptRes, annRes].find((response) => !response.success);
      setProblem(failed ? 'Some dashboard data could not be loaded.' : '');


      if (usersRes.success && usersRes.data) {
        setStudents(usersRes.data.filter((u) => u.role === 'STUDENT'));
        setFaculty(usersRes.data.filter((u) => u.role === 'FACULTY' || u.role === 'PROFESSOR'));
      }

      if (projRes.success && projRes.data) {
        setProjects(projRes.data);
      }

      if (deptRes.success && deptRes.data) {
        setDepartments(deptRes.data);
      }

      if (annRes.success && annRes.data) {
        setAnnouncements(annRes.data);
      }
    } catch (e) {
      setProblem('Your dashboard could not load. Check your connection and reload.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleVerifyStudent = async (student: User) => {
    const verified = !student.verified;
    const result = await api.patch('/institution/verify-user/' + student.id, {
      verified,
      verificationStatus: verified ? 'VERIFIED' : 'PENDING',
    });
    if (!result.success) {
      setProblem(result.error?.message || 'Verification could not be updated.');
      return;
    }
    setProblem('');
    setStudents((current) => current.map((item) => item.id === student.id ? { ...item, verified } : item));
  };

  const handleTogglePin = async (id: string, currentPinned: boolean) => {
    try {
      const res = await api.patch<Announcement>(`/announcements/${id}/pin`, { pinned: !currentPinned });
      if (!res.success) {
        setProblem(res.error?.message || 'The action could not be completed. Please try again.');
        return;
      }
      setProblem('');
      if (res.success && res.data) {
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === id ? { ...a, pinned: !currentPinned, isPinned: !currentPinned } : a))
        );
        setActionNotice({
          type: 'success',
          message: !currentPinned ? 'Announcement pinned to top!' : 'Announcement unpinned.',
        });
        setTimeout(() => setActionNotice(null), 3000);
      }
    } catch (e) {
      setProblem('The request could not be completed. Check your connection and try again.');
    }
  };

  const handleDeleteAnnouncement = (id: string) => {
    const target = announcements.find((a) => a.id === id) || null;
    setDeleteAnnTarget(target);
  };

  const confirmDeleteAnnouncement = async () => {
    if (!deleteAnnTarget) return;
    setDeletingAnn(true);
    try {
      const res = await api.delete(`/announcements/${deleteAnnTarget.id}`);
      if (!res.success) {
        if (res.error?.code === 'PREFER_CANCEL_OR_ARCHIVE') {
          setActionNotice({
            type: 'error',
            message: 'Published notices cannot be hard-deleted. Cancel or archive them in Announcement Management to keep the audit trail.',
          });
          setDeleteAnnTarget(null);
          return;
        }
        setProblem(res.error?.message || 'The action could not be completed. Please try again.');
        setDeleteAnnTarget(null);
        return;
      }
      setProblem('');
      setAnnouncements((prev) => prev.filter((a) => a.id !== deleteAnnTarget.id));
      setActionNotice({ type: 'success', message: 'Announcement removed.' });
      setDeleteAnnTarget(null);
      setTimeout(() => setActionNotice(null), 3000);
    } catch {
      setProblem('The request could not be completed. Check your connection and try again.');
      setDeleteAnnTarget(null);
    } finally {
      setDeletingAnn(false);
    }
  };

  const normalizeDeptMatch = (value: string) =>
    value
      .toLowerCase()
      .replace(/engineering|and|&|department|of|master|applications/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const matchesDepartment = (studentDept: string, filterDept: string): boolean => {
    if (filterDept === 'ALL') return true;
    const sLow = studentDept.toLowerCase();
    const fLow = filterDept.toLowerCase();
    if (sLow === fLow) return true;
    const deptMeta = departments.find((d) => d.name === filterDept || d.code === filterDept);
    const code = deptMeta?.code?.toLowerCase();
    if (code && (sLow === code || sLow.includes(`(${code})`) || sLow.split(/\W+/).includes(code))) {
      return true;
    }
    const sNorm = normalizeDeptMatch(studentDept);
    const fNorm = normalizeDeptMatch(filterDept);
    return Boolean(sNorm && fNorm && (sNorm.includes(fNorm) || fNorm.includes(sNorm)));
  };

  // Filtered Students
  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
      (s.usn && s.usn.toLowerCase().includes(studentSearchQuery.toLowerCase())) ||
      s.department.toLowerCase().includes(studentSearchQuery.toLowerCase());
    const matchesDept = matchesDepartment(s.department, selectedStudentDept);
    return matchesSearch && matchesDept;
  });

  // Filtered HODs / Departments
  const filteredDepartments = departments.filter((d) => {
    const query = hodSearchQuery.toLowerCase();
    const matchesSearch =
      d.name.toLowerCase().includes(query) ||
      d.code.toLowerCase().includes(query) ||
      d.headName.toLowerCase().includes(query) ||
      d.headEmail.toLowerCase().includes(query) ||
      d.topSkills.some((s) => s.toLowerCase().includes(query));
    const matchesDept = selectedHodDept === 'ALL' || d.code === selectedHodDept || d.name === selectedHodDept;
    return matchesSearch && matchesDept;
  });

  // Filtered Announcements
  const filteredAnnouncements = announcements.filter((a) => {
    if (announcementCategoryFilter === 'ALL') return true;
    return a.category === announcementCategoryFilter;
  });

  // Aggregate stats
  const totalEnrolledAcrossDepts = departments.reduce((acc, d) => acc + (d.studentCount || 0), 0);
  const totalFacultyAcrossDepts = departments.reduce((acc, d) => acc + (d.facultyCount || 0), 0);
  const avgSynergyIndex = Math.round(
    departments.reduce((acc, d) => acc + (d.collaborationIndex ?? 0), 0) / Math.max(1, departments.length)
  );

  return (
    <div className="campus-dashboard space-y-8 pb-12">
      {problem && <div role="alert" className="flex flex-wrap items-center gap-3 border border-amber-300 bg-amber-50 p-3 text-sm text-slate-900">
        {problem}
        <button type="button" className="underline" onClick={() => window.location.reload()}>Reload dashboard</button>
      </div>}
      {/* Toast Notice */}
      {actionNotice && (
        <div
          className={`p-4 rounded-lg border flex items-center justify-between text-sm shadow-md transition-all ${
            actionNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-3">
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <p className="font-medium">{actionNotice.message}</p>
          </div>
          <button
            onClick={() => setActionNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Principal & College Head Hero */}
      <div className="dashboard-hero rounded-xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl shadow-brand-950/10">
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-brand-800/80 border-2 border-white/20 flex items-center justify-center text-white shadow-lg shrink-0">
              <Building2 className="w-9 h-9 text-brand-200" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="bg-brand-500/30 text-brand-200 border border-brand-400/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  College Administration • RVCE
                </span>
                <span className="bg-white/10 text-white text-xs px-2.5 py-0.5 rounded-full border border-white/10 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  RVCE · Autonomous College (VTU)
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                {user?.name || 'Office of Principal & Academic Deans'}
              </h1>
              <p className="text-brand-100/80 text-xs sm:text-sm mt-1 max-w-xl">
                R.V. College of Engineering — Inter-Department Collaboration & Institutional Governance
              </p>
            </div>
          </div>

          <div className="dashboard-actions flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/institution/counselling"
              className="inline-flex items-center gap-2 px-4 py-2.5 dashboard-primary text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              <Users className="w-4 h-4" />
              <span>Counselling</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setActiveTab('ANNOUNCEMENTS');
                navigate('/announcements/manage?create=1');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              <Megaphone className="w-4 h-4" />
              <span>New Notice</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('HODS')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              <Award className="w-4 h-4" />
              <span>HODs ({departments.length})</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-transparent hover:bg-white/10 text-white border border-white/20 text-xs sm:text-sm font-medium rounded-xl transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Institution Stats Row */}
        <div className="dashboard-metrics grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10 text-xs">
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-brand-200/70 font-medium">Departments & HODs</p>
            <p className="text-amber-300 font-bold mt-0.5 text-base flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>{departments.length} Academic Branches</span>
            </p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-brand-200/70 font-medium">Platform Accounts</p>
            <p className="text-white font-bold mt-0.5 text-base">{students.length} Students</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-brand-200/70 font-medium">Faculty Strength</p>
            <p className="text-brand-300 font-bold mt-0.5 text-base">{faculty.length} Active / {totalFacultyAcrossDepts} Dept</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-brand-200/70 font-medium">Cross-Dept Synergy Index</p>
            <p className="text-emerald-300 font-bold mt-0.5 text-base flex items-center gap-1">
              <Activity className="w-3.5 h-3.5" />
              <span>{avgSynergyIndex}% Synergy</span>
            </p>
          </div>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex border-b border-[#d5d9cc] gap-1.5 pb-1 overflow-x-auto no-scrollbar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ANALYTICS'}
          onClick={() => setActiveTab('ANALYTICS')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            activeTab === 'ANALYTICS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Analytics</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'HODS'}
          onClick={() => setActiveTab('HODS')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            activeTab === 'HODS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>HODs ({departments.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ANNOUNCEMENTS'}
          onClick={() => setActiveTab('ANNOUNCEMENTS')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            activeTab === 'ANNOUNCEMENTS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Notices ({announcements.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'STUDENTS'}
          onClick={() => setActiveTab('STUDENTS')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            activeTab === 'STUDENTS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Students ({students.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'FACULTY'}
          onClick={() => setActiveTab('FACULTY')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            activeTab === 'FACULTY'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Faculty ({faculty.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'PROJECTS'}
          onClick={() => setActiveTab('PROJECTS')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            activeTab === 'PROJECTS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <FolderGit2 className="w-4 h-4" />
          <span>Projects ({projects.length})</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ANALYTICS                                                          */}
      {/* ========================================================================= */}
      {activeTab === 'ANALYTICS' && (() => {
        const studentDeptCounts = students.reduce<Record<string, number>>((acc, s) => {
          acc[s.department] = (acc[s.department] || 0) + 1;
          return acc;
        }, {});
        const topDepts = Object.entries(studentDeptCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6);
        const maxDeptCount = Math.max(1, ...topDepts.map(([, c]) => c));

        const statusCounts = projects.reduce<Record<string, number>>((acc, p) => {
          const st = (p.status || 'UNKNOWN').toUpperCase();
          acc[st] = (acc[st] || 0) + 1;
          return acc;
        }, {});

        const verifiedCount = students.filter((s) => s.verified).length;
        const pinnedCount = announcements.filter((a) => a.isPinned ?? a.pinned).length;

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Active Platform Accounts by Department</h3>
                    <p className="text-xs text-slate-500">Live counts computed directly from registered student accounts</p>
                  </div>
                  <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-lg border border-brand-200">
                    {students.length} Verified/Registered
                  </span>
                </div>

                {topDepts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">No student accounts registered yet.</p>
                ) : (
                  <div className="space-y-3.5 pt-2">
                    {topDepts.map(([deptName, count]) => {
                      const pct = Math.round((count / maxDeptCount) * 100);
                      const deptProjects = projects.filter((p) => matchesDepartment(p.department || '', deptName)).length;
                      return (
                        <div key={deptName} className="space-y-1.5">
                          <div className="flex justify-between text-xs gap-2">
                            <span className="font-semibold text-slate-800 truncate">{deptName}</span>
                            <span className="font-bold text-slate-600 shrink-0">
                              {count} student{count === 1 ? '' : 's'} • {deptProjects} project{deptProjects === 1 ? '' : 's'}
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                            <div className="h-full bg-brand-600 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Live Campus Health Snapshot</h3>
                  <p className="text-xs text-slate-500">Computed from active database records</p>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Verified Student Accounts</span>
                    <span className="font-bold text-emerald-700">{verifiedCount} / {students.length}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Recruiting / Open Projects</span>
                    <span className="font-bold text-brand-700">{(statusCounts.RECRUITING || 0) + (statusCounts.OPEN || 0)}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <span className="font-semibold text-slate-700">In-Progress / Completed</span>
                    <span className="font-bold text-slate-900">{statusCounts.IN_PROGRESS || 0} / {statusCounts.COMPLETED || 0}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Active Circulars (Pinned)</span>
                    <span className="font-bold text-amber-700">{announcements.length} ({pinnedCount} pinned)</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setActiveTab('HODS')}
                    className="w-full py-2 bg-brand-50 hover:bg-brand-100 text-brand-800 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                  >
                    <span>Review Department Heads Roster</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* TAB 2: DEPARTMENT HODS (EXPLICIT USER REQUEST)                             */}
      {/* ========================================================================= */}
      {activeTab === 'HODS' && (
        <div className="space-y-6">
          {/* Header & Controls */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
                    <Award className="w-5 h-5" />
                  </span>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Academic Department Heads (HOD) Council
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Official roster of all Heads of Departments governing undergraduate, postgraduate, and research programs across RVCE
                </p>
              </div>

              {/* Search and Filters */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={hodSearchQuery}
                    onChange={(e) => setHodSearchQuery(e.target.value)}
                    placeholder="Search HOD name, dept, skills..."
                    className="pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none w-64 bg-slate-50/50"
                  />
                </div>

                <select
                  value={selectedHodDept}
                  onChange={(e) => setSelectedHodDept(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white font-medium"
                >
                  <option value="ALL">All Departments ({departments.length})</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.code}>
                      {d.code} - {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 font-medium">Department Heads</span>
                <p className="text-slate-900 font-semibold text-base mt-0.5">{departments.length} Appointed HODs</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 font-medium">Students Represented</span>
                <p className="text-brand-700 font-semibold text-base mt-0.5">{totalEnrolledAcrossDepts.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 font-medium">Faculty Members</span>
                <p className="text-brand-700 font-semibold text-base mt-0.5">{totalFacultyAcrossDepts}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 font-medium">Avg Inter-Dept Synergy</span>
                <p className="text-emerald-700 font-semibold text-base mt-0.5">{avgSynergyIndex}%</p>
              </div>
            </div>
          </div>

          {/* HOD Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDepartments.map((dept) => (
              <div
                key={dept.id}
                className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Department badge & Code */}
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <span className="px-2.5 py-1 rounded-xl bg-brand-50 text-brand-700 font-semibold text-xs border border-brand-100 tracking-wider">
                      {dept.code}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200/60 flex items-center gap-1">
                      <Activity className="w-3 h-3 text-emerald-600" />
                      {dept.collaborationIndex}% Synergy
                    </span>
                  </div>

                  {/* Department Name */}
                  <h3 className="font-semibold text-slate-900 text-sm leading-snug group-hover:text-brand-900 transition-colors">
                    {dept.name}
                  </h3>

                  {/* HOD Profile Row */}
                  <div className="flex items-start gap-3 mt-4 pt-3.5 border-t border-slate-100">
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-brand-700 to-brand-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                      {dept.headName
                        .split(' ')
                        .filter((p) => p.length > 2)
                        .slice(0, 2)
                        .map((p) => p[0])
                        .join('')}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">
                        Head of Department
                      </span>
                      <p className="font-semibold text-slate-900 text-sm truncate">
                        {dept.headName}
                      </p>
                      <a
                        href={`mailto:${dept.headEmail}`}
                        className="text-xs text-brand-700 hover:text-brand-900 flex items-center gap-1 mt-0.5 truncate font-medium"
                      >
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{dept.headEmail}</span>
                      </a>
                    </div>
                  </div>

                  {/* Department Stats */}
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-center">
                    <div className="p-2 rounded-xl bg-slate-50">
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Students</span>
                      <span className="font-semibold text-slate-800 text-xs">{dept.studentCount}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50">
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Faculty</span>
                      <span className="font-semibold text-slate-800 text-xs">{dept.facultyCount}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50">
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Projects</span>
                      <span className="font-semibold text-brand-700 text-xs">{dept.activeProjects}</span>
                    </div>
                  </div>

                  {/* Specializations / Skills */}
                  {dept.topSkills && dept.topSkills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {dept.topSkills.slice(0, 3).map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <a
                    href={`mailto:${dept.headEmail}?subject=Institutional Collaboration - ${encodeURIComponent(dept.name)}`}
                    className="px-3 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Contact HOD</span>
                  </a>
                  <button
                    onClick={() => {
                      setSelectedStudentDept(dept.name);
                      setActiveTab('STUDENTS');
                    }}
                    className="text-xs font-bold text-slate-600 hover:text-brand-700 flex items-center gap-1"
                  >
                    <span>Inspect Dept</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filteredDepartments.length === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
              <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="font-bold text-slate-800">No Department Heads found matching your search</p>
              <p className="text-xs text-slate-500 mt-1">Try resetting the search query or department filter</p>
              <button
                onClick={() => {
                  setHodSearchQuery('');
                  setSelectedHodDept('ALL');
                }}
                className="mt-4 px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-bold"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: ANNOUNCEMENTS & CIRCULARS (EXPLICIT USER REQUEST)                  */}
      {/* ========================================================================= */}
      {activeTab === 'ANNOUNCEMENTS' && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-2 rounded-xl bg-brand-50 text-brand-600">
                    <Megaphone className="w-5 h-5" />
                  </span>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Campus Circulars & Official Announcements
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Issue college-wide circulars, academic notices, interdisciplinary grant guidelines, and event notifications
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate('/announcements/manage?create=1')}
                  className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-sm flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Publish New Circular</span>
                </button>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-500 mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" /> Filter by:
              </span>
              {[
                { id: 'ALL', label: 'All Notices' },
                { id: 'CIRCULAR', label: 'Official Circulars' },
                { id: 'ACADEMIC', label: 'Academic' },
                { id: 'RESEARCH', label: 'Research & Grants' },
                { id: 'EVENT', label: 'Events & Hackathons' },
                { id: 'GENERAL', label: 'General Notices' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setAnnouncementCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    announcementCategoryFilter === cat.id
                      ? 'bg-brand-100 text-brand-800 border border-brand-200'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/60'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Announcements Feed */}
          <div className="space-y-4">
            {filteredAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className={`bg-white rounded-xl p-6 shadow-sm transition-all border ${
                  ann.isPinned ?? ann.pinned
                    ? 'border-amber-300 ring-1 ring-amber-200/60 bg-gradient-to-br from-amber-50 to-white'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      {(ann.isPinned ?? ann.pinned) && (
                        <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 shadow-xs">
                          <Pin className="w-3 h-3 fill-amber-700 text-amber-700" />
                          Pinned Notice
                        </span>
                      )}
                      <span className="bg-brand-50 text-brand-700 border border-brand-200 text-[10px] font-bold px-2 py-0.5 rounded-lg uppercase tracking-wider">
                        {ann.category}
                      </span>
                      <span className="bg-slate-100 text-slate-700 text-[10px] font-semibold px-2 py-0.5 rounded-lg">
                        Audience: {ann.targetRole || 'ALL'}
                      </span>
                      {ann.department && (
                        <span className="bg-brand-50 text-brand-700 border border-brand-200 text-[10px] font-semibold px-2 py-0.5 rounded-lg">
                          Dept: {ann.department}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(ann.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold text-slate-900">{ann.title}</h3>

                    <p className="text-slate-700 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                      {ann.content}
                    </p>
                  </div>

                  {/* Administrative Action Controls */}
                  <div className="flex items-center gap-2 shrink-0">
                  {(() => {
                    const isPinned = Boolean(ann.isPinned ?? ann.pinned);
                    return (
                    <button
                      onClick={() => handleTogglePin(ann.id, isPinned)}
                      title={isPinned ? 'Unpin this announcement' : 'Pin to top of feed'}
                      className={`p-2 rounded-xl border text-xs font-bold transition-all ${
                        isPinned
                          ? 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <Pin className={`w-4 h-4 ${isPinned ? 'fill-amber-700' : ''}`} />
                    </button>
                    );
                  })()}
                    <button
                      onClick={() => handleDeleteAnnouncement(ann.id)}
                      title="Delete announcement"
                      className="p-2 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition-all text-xs font-bold"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Author Info Footer */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-brand-700 text-white font-bold text-[10px] flex items-center justify-center">
                      {(ann.authorName || 'P')[0]}
                    </div>
                    <span className="font-semibold text-slate-800">{ann.authorName}</span>
                    <span>•</span>
                    <span className="text-slate-500">{ann.authorRole || 'COLLEGE_ADMIN'}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">Institutional Governance Notice</span>
                </div>
              </div>
            ))}

            {filteredAnnouncements.length === 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                <Megaphone className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="font-bold text-slate-800">No announcements in this category</p>
                <p className="text-xs text-slate-500 mt-1">Publish a circular to communicate with students and faculty</p>
                <button
                  onClick={() => navigate('/announcements/manage?create=1')}
                  className="mt-4 px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-bold"
                >
                  Publish Announcement
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: STUDENTS & USN VERIFICATION                                        */}
      {/* ========================================================================= */}
      {activeTab === 'STUDENTS' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Student Directory & VTU USN Audit</h2>
              <p className="text-xs text-slate-500">Verify student institutional identity and validate department allocation</p>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearchQuery}
                  onChange={(e) => setStudentSearchQuery(e.target.value)}
                  placeholder="Search by name, USN, branch..."
                  className="pl-9 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none w-56"
                />
              </div>

              <select
                value={selectedStudentDept}
                onChange={(e) => setSelectedStudentDept(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white"
              >
                <option value="ALL">All Departments ({RVCE_DEPARTMENTS.length})</option>
                {RVCE_DEPARTMENTS.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.code} - {d.name.split(' ')[0]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">VTU USN</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Year / Sem</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4 text-right">Administrative Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((stud) => {
                  const isVerified = Boolean(stud.verified);
                  return (
                    <tr key={stud.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            src={stud.avatar}
                            name={stud.name}
                            role={stud.role}
                            id={stud.id}
                            className="w-8 h-8 rounded-xl shrink-0"
                          />
                          <div>
                            <p className="font-bold text-slate-900">{stud.name}</p>
                            <p className="text-[11px] text-slate-500">{stud.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">
                        {stud.usn || stud.studentId || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">
                        {stud.department}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        Year {stud.year ?? '—'}, Sem {stud.semester ?? '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {stud.availability || 'AVAILABLE'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => toggleVerifyStudent(stud)}
                          className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition-all inline-flex items-center gap-1.5 ${
                            isVerified
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {isVerified ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>USN Verified</span>
                            </>
                          ) : (
                            <span>Verify USN</span>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: FACULTY MENTORS                                                    */}
      {/* ========================================================================= */}
      {activeTab === 'FACULTY' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Faculty Mentors Roster</h2>
              <p className="text-xs text-slate-500">Supervisors sponsoring student research & capstone credits</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faculty.map((f) => (
              <div key={f.id} className="p-4 rounded-lg border border-slate-200 flex items-start gap-3.5">
                <UserAvatar
                  src={f.avatar}
                  name={f.name}
                  role={f.role || 'FACULTY'}
                  id={f.id}
                  className="w-12 h-12 rounded-lg shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">{f.name}</p>
                  <p className="text-xs text-slate-500">{f.designation || 'Professor'} • {f.department}</p>
                  <p className="text-[11px] font-mono text-brand-700 mt-1">
                    {f.facultyId || '—'} • {f.email}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: CAMPUS PROJECTS                                                    */}
      {/* ========================================================================= */}
      {activeTab === 'PROJECTS' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Institutional Projects & Capstones</h2>
            <p className="text-xs text-slate-500">Audit of all student-faculty collaborative initiatives across RVCE</p>
          </div>

          <div className="space-y-3">
            {projects.map((p) => (
              <div key={p.id} className="p-4 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{p.title}</h4>
                  <p className="text-xs text-slate-500">{p.department} • Status: {p.status || 'Active'}</p>
                </div>
                <Link
                  to={`/projects/${p.id}`}
                  className="px-3 py-1.5 text-xs font-bold text-brand-700 hover:underline"
                >
                  Inspect Project →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(deleteAnnTarget)}
        onClose={() => !deletingAnn && setDeleteAnnTarget(null)}
        labelledBy="delete-ann-title"
        className="w-full max-w-md rounded-2xl bg-[#fffefa] border border-[#d5d9cc] p-6 shadow-xl space-y-4"
      >
        <div className="space-y-2">
          <h2 id="delete-ann-title" className="text-lg font-semibold text-slate-900">
            Remove announcement?
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            &ldquo;{deleteAnnTarget?.title}&rdquo; will be removed. Published circulars with an audit trail may require cancelling or archiving in Announcement Management instead.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={deletingAnn}
            onClick={() => setDeleteAnnTarget(null)}
            className="px-4 py-2 rounded-xl border border-[#d5d9cc] text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deletingAnn}
            onClick={confirmDeleteAnnouncement}
            className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-xs sm:text-sm font-semibold text-white"
          >
            {deletingAnn ? 'Removing…' : 'Remove'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
