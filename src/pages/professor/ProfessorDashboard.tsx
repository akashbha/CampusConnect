import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  BookOpen, 
  Users, 
  FolderGit2, 
  GitPullRequest, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Search, 
  FileText, 
  Sparkles, 
  ChevronRight, 
  ExternalLink,
  Filter,
  Check,
  Award,
  Megaphone,
  Pin
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';
import { Project, User, CollaborationRequest, Announcement } from '../../shared/types';
import OpportunityStatusBadge from '../../components/opportunities/OpportunityStatusBadge';
import OpportunityProgressBar from '../../components/opportunities/OpportunityProgressBar';
import { UserAvatar } from '../../components/common/UserAvatar';

export default function ProfessorDashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [applications, setApplications] = useState<CollaborationRequest[]>([]);
  const [candidateStudents, setCandidateStudents] = useState<User[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [problem, setProblem] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'APPLICATIONS' | 'PROJECTS' | 'DISCOVER' | 'CIRCULARS'>('APPLICATIONS');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // New Project Form State
  const [newProject, setNewProject] = useState({
    title: '',
    description: '',
    requiredSkills: '',
    category: 'Research',
    status: 'RECRUITING',
    progressPercentage: 10,
    currentMilestone: 'Initial Formulation',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [projRes, reqRes, userRes, annRes] = await Promise.all([
        api.get<Project[]>('/projects'),
        api.get<CollaborationRequest[]>('/requests'),
        api.get<User[]>('/users?role=STUDENT'),
        api.get<Announcement[]>('/announcements'),
      ]);
      const failed = [projRes, reqRes, userRes, annRes].find((response) => !response.success);
      setProblem(failed ? 'Some dashboard data could not be loaded.' : '');


      if (projRes.success && projRes.data) {
        setProjects(projRes.data.filter((project) => project.creatorId === user?.id));
      }
      if (reqRes.success && reqRes.data) {
        setApplications(reqRes.data.filter((request) => request.receiverId === user?.id));
      }
      if (userRes.success && userRes.data) {
        setCandidateStudents(userRes.data.filter((candidate) => candidate.role === 'STUDENT').slice(0, 6));
      }
      if (annRes.success && annRes.data) {
        setAnnouncements(annRes.data);
      }
    } catch (e) {
      setProblem('The request could not be completed. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user?.id]);

  const handleApplicationAction = async (requestId: string, status: 'ACCEPTED' | 'REJECTED') => {
    try {
      const res = await api.put(`/requests/${requestId}`, { status });
      if (!res.success) {
        setProblem(res.error?.message || 'The action could not be completed. Please try again.');
        return;
      }
      setProblem('');
      if (res.success) {
        setApplications(
          applications.map((a) => (a.id === requestId ? { ...a, status } : a))
        );
        setActionNotice(`Student application marked as ${status}.`);
        setTimeout(() => setActionNotice(null), 3000);
      }
    } catch (err: any) {
      setProblem('The request could not be completed. Check your connection and try again.');
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<Project>('/projects', {
        title: newProject.title,
        description: newProject.description,
        department: user?.department || 'Computer Science and Engineering (CSE)',
        requiredSkills: newProject.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        status: newProject.status,
        category: newProject.category,
        progressPercentage: Number(newProject.progressPercentage),
        currentMilestone: newProject.currentMilestone,
        creatorRole: 'FACULTY',
      });
      if (!res.success) {
        setProblem(res.error?.message || 'The action could not be completed. Please try again.');
        return;
      }
      setProblem('');

      if (res.success && res.data) {
        setProjects([res.data, ...projects]);
        setShowCreateModal(false);
        setActionNotice('Research opportunity successfully published!');
        setTimeout(() => setActionNotice(null), 3000);
        setNewProject({
          title: '',
          description: '',
          requiredSkills: '',
          category: 'Research',
          status: 'RECRUITING',
          progressPercentage: 10,
          currentMilestone: 'Initial Formulation',
        });
      }
    } catch (err: any) {
      setProblem('The request could not be completed. Check your connection and try again.');
    }
  };

  const pendingApps = applications.filter((a) => a.status === 'PENDING');

  return (
    <div className="campus-dashboard space-y-8 pb-12">
      {problem && !showCreateModal && <div role="alert" className="flex flex-wrap items-center gap-3 border border-amber-300 bg-amber-50 p-3 text-sm text-slate-900">
        {problem}
        <button type="button" className="underline" onClick={() => window.location.reload()}>Reload dashboard</button>
      </div>}
      {/* Faculty Hero Banner */}
      <div className="dashboard-hero rounded-xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl shadow-emerald-950/10">
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <UserAvatar
              src={user?.avatar}
              name={user?.name}
              role={user?.role}
              id={user?.id}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Faculty Mentor Portal • RVCE
                </span>
                {user?.facultyId && (
                  <span className="bg-white/10 text-white font-mono text-xs px-2.5 py-0.5 rounded-full border border-white/10">
                    ID: {user.facultyId}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                {user?.name}
              </h1>
              <p className="text-emerald-100/80 text-xs sm:text-sm mt-1 max-w-xl">
                {user?.designation || 'Professor'} • {user?.department}
              </p>
            </div>
          </div>

          <div className="dashboard-actions flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/professor/counselling"
              className="inline-flex items-center gap-2 px-4 py-2.5 dashboard-primary text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-md"
            >
              <Users className="w-4 h-4" />
              <span>My Counselling Students</span>
            </Link>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Post Research Opportunity</span>
            </button>
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-semibold rounded-xl transition-all"
            >
              <Search className="w-4 h-4" />
              <span>Find Students</span>
            </Link>
          </div>
        </div>

        {/* Quick Metric Stats */}
        <div className="dashboard-metrics grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15 text-xs">
          <div className="rounded-xl p-3">
            <p className="text-brand-200 font-medium">Supervised</p>
            <p className="text-white font-semibold mt-0.5 text-lg">{projects.length}</p>
          </div>
          <div className="rounded-xl p-3">
            <p className="text-brand-200 font-medium">Pending Apps</p>
            <p className="text-[#c8f084] font-semibold mt-0.5 text-lg">{pendingApps.length}</p>
          </div>
          <div className="rounded-xl p-3">
            <p className="text-brand-200 font-medium">Collaborators</p>
            <p className="text-white font-semibold mt-0.5 text-lg">
              {new Set(applications.filter((a) => a.status === 'ACCEPTED').map((a) => a.senderId)).size}
            </p>
          </div>
          <div className="rounded-xl p-3">
            <p className="text-brand-200 font-medium">Active Projects</p>
            <p className="text-white font-semibold mt-0.5 text-lg flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#c8f084]" />
              <span>{projects.filter((p) => p.status !== 'COMPLETED' && p.status !== 'CLOSED').length}</span>
            </p>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Tabs Switcher — horizontally scrollable on narrow screens without wrapping mid-word */}
      <div className="flex border-b border-[#d5d9cc] gap-1.5 pb-1 overflow-x-auto no-scrollbar" role="tablist" aria-label="Faculty workspace sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'APPLICATIONS'}
          onClick={() => setActiveTab('APPLICATIONS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'APPLICATIONS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <GitPullRequest className="w-4 h-4 shrink-0" />
          <span>Applications ({pendingApps.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'PROJECTS'}
          onClick={() => setActiveTab('PROJECTS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'PROJECTS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <FolderGit2 className="w-4 h-4 shrink-0" />
          <span>Opportunities ({projects.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'DISCOVER'}
          onClick={() => setActiveTab('DISCOVER')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'DISCOVER'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>Discover Students</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'CIRCULARS'}
          onClick={() => setActiveTab('CIRCULARS')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'CIRCULARS'
              ? 'bg-brand-900 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Megaphone className="w-4 h-4 shrink-0" />
          <span>Circulars ({announcements.length})</span>
        </button>
      </div>

      {/* Tab 1: Student Applications */}
      {activeTab === 'APPLICATIONS' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Student Applications to Supervised Projects</h2>
              <p className="text-xs text-slate-500">Review student portfolio, USN, and department before accepting into your lab</p>
            </div>
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200">
              {pendingApps.length} Action Needed
            </span>
          </div>

          {applications.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No student applications submitted yet.</p>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="p-4 rounded-lg border border-slate-200 hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-slate-900">{app.project?.title || 'Research Project'}</span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {app.requiredSkill || 'Research Collaborator'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mb-2 leading-relaxed">
                      &ldquo;{app.reason || 'No message provided.'}&rdquo;
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span>Applicant: <strong className="text-slate-700">{app.sender?.name || app.senderId}</strong></span>
                      <span>•</span>
                      <span>Received: {new Date(app.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {app.status === 'PENDING' ? (
                      <>
                        <button
                          onClick={() => handleApplicationAction(app.id, 'ACCEPTED')}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve & Accept</span>
                        </button>
                        <button
                          onClick={() => handleApplicationAction(app.id, 'REJECTED')}
                          className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 rounded-xl text-xs font-semibold transition-colors"
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <span
                        className={`text-xs font-bold uppercase px-3 py-1 rounded-full ${
                          app.status === 'ACCEPTED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {app.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Research Opportunities */}
      {activeTab === 'PROJECTS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Lab & Capstone Opportunities</h2>
              <p className="text-xs text-slate-500">Active project openings with milestone and progress tracking</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{proj.title}</h3>
                    <OpportunityStatusBadge status={proj.status || 'Recruiting'} size="sm" />
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-3">
                    {proj.description}
                  </p>
                  <OpportunityProgressBar
                    progress={proj.progress ?? 0}
                    milestone={proj.currentMilestone || 'Under Supervision'}
                    compact
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
                  <span className="truncate max-w-[200px]">
                    Skills: {(proj.requiredSkills || []).slice(0, 2).join(', ')}
                  </span>
                  <Link
                    to={`/projects/${proj.id}`}
                    className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                  >
                    <span>Manage</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Discover Students */}
      {activeTab === 'DISCOVER' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Skill-Based Student Discovery</h2>
              <p className="text-xs text-slate-500">Search verified students from all RVCE engineering departments</p>
            </div>
            <Link to="/discover" className="text-xs font-bold text-emerald-700 hover:underline">
              Advanced Filter →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {candidateStudents.map((stud) => (
              <div
                key={stud.id}
                className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3 mb-2.5">
                    <UserAvatar
                      src={stud.avatar}
                      name={stud.name}
                      role={stud.role}
                      id={stud.id}
                      className="w-10 h-10 rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{stud.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{stud.department}</p>
                      <p className="text-[10px] font-mono text-emerald-700">{stud.usn || `Year ${stud.year}`}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 mb-3">
                    {stud.skills.slice(0, 3).map((s) => (
                      <span key={s} className="px-1.5 py-0.5 bg-white text-slate-700 rounded text-[10px] border border-slate-200">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-500">
                    {stud.availability === 'AVAILABLE'
                      ? 'Available'
                      : stud.availability === 'BUSY'
                      ? 'Busy'
                      : stud.availability === 'UNAVAILABLE'
                      ? 'Unavailable'
                      : 'Open'}
                  </span>
                  <Link
                    to={`/profile/${stud.id}`}
                    className="text-emerald-700 font-bold text-xs hover:underline"
                  >
                    View Profile →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: College Circulars & Administrative Directives */}
      {activeTab === 'CIRCULARS' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Institutional Circulars & Grant Directives</h2>
              <p className="text-xs text-slate-500">Official communications from Office of Principal & Academic Deans</p>
            </div>
            <span className="text-xs font-semibold bg-brand-50 text-brand-700 px-3 py-1 rounded-full border border-brand-200">
              RVCE · Autonomous College (VTU)
            </span>
          </div>

          <div className="space-y-4">
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className={`p-5 rounded-lg border transition-all ${
                  ann.isPinned ?? ann.pinned
                    ? 'border-amber-300 bg-amber-50/20 shadow-xs'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {(ann.isPinned ?? ann.pinned) && (
                    <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase flex items-center gap-1">
                      <Pin className="w-3 h-3 fill-amber-700" /> Pinned
                    </span>
                  )}
                  <span className="bg-brand-100 text-brand-800 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase">
                    {ann.category}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(ann.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">{ann.title}</h3>
                <p className="text-slate-700 text-xs sm:text-sm mt-1.5 leading-relaxed whitespace-pre-line">
                  {ann.content}
                </p>
                <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Issued by: {ann.authorName} ({ann.authorRole})</span>
                  <span>Target: {ann.targetRole || 'ALL'}</span>
                </div>
              </div>
            ))}

            {announcements.length === 0 && (
              <p className="text-xs text-slate-500 py-8 text-center">No active college circulars at this time.</p>
            )}
          </div>
        </div>
      )}

      {/* Modal: Create Research Opportunity */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 ">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 sm:p-8 relative">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Post Research / Capstone Project</h3>
                  <p className="text-xs text-slate-500">Recruit top RVCE students across engineering disciplines</p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4">
              {problem && <p role="alert" className="text-sm text-red-800">{problem}</p>}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Project Title
                </label>
                <input
                  type="text"
                  required
                  value={newProject.title}
                  onChange={(e) => setNewProject({ ...newProject, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  placeholder="e.g. Cognitive AI for Environmental Telemetry"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Project Description & Deliverables
                </label>
                <textarea
                  rows={3}
                  required
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  className="w-full p-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  placeholder="Scope, expected student commitment, lab resources provided..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Required Student Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={newProject.requiredSkills}
                  onChange={(e) => setNewProject({ ...newProject, requiredSkills: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  placeholder="e.g. PyTorch, Embedded Systems, ROS, MATLAB"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Project Status
                  </label>
                  <select
                    value={newProject.status}
                    onChange={(e) => setNewProject({ ...newProject, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                  >
                    <option value="PLANNING">Planning</option>
                    <option value="RECRUITING">Recruiting</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Current Milestone
                  </label>
                  <input
                    type="text"
                    value={newProject.currentMilestone}
                    onChange={(e) => setNewProject({ ...newProject, currentMilestone: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="e.g. Literature Survey"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-bold text-slate-700 uppercase tracking-wider">Initial Progress:</span>
                  <span className="font-bold text-emerald-700">{newProject.progressPercentage}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={newProject.progressPercentage}
                  onChange={(e) => setNewProject({ ...newProject, progressPercentage: Number(e.target.value) })}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 text-slate-600 hover:text-slate-800 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
                >
                  Publish Opportunity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
