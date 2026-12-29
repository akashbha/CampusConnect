import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  FolderGit2,
  Plus,
  Search,
  Users,
  Calendar,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  Tag,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { Project, User } from '../shared/types';
import { TrustBadge } from '../components/common/TrustBadge';
import { CreateOpportunityModal } from '../components/opportunities/CreateOpportunityModal';
import { ExpressInterestModal } from '../components/collaboration/ExpressInterestModal';
import { OpportunityStatusBadge } from '../components/opportunities/OpportunityStatusBadge';
import { OpportunityProgressBar } from '../components/opportunities/OpportunityProgressBar';
import { OpportunityLifecycleStepper } from '../components/opportunities/OpportunityLifecycleStepper';

const CATEGORIES = [
  'All Categories',
  'Mobile & AR',
  'Robotics & Hardware',
  'AI & Environmental',
  'BioTech & Health',
  'FinTech & Web3',
  'Automotive & IoT',
  'Design & Creative',
];

export const Opportunities: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Categories');
  const [status, setStatus] = useState('ALL');

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [expressTargetUser, setExpressTargetUser] = useState<User | null>(null);
  const [expressModalOpen, setExpressModalOpen] = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    const res = await api.get<Project[]>('/opportunities');
    if (res.success && res.data) {
      setProjects(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  // If URL has /opportunities/:id, open that project modal or highlight
  useEffect(() => {
    if (id && projects.length > 0) {
      const found = projects.find((p) => p.id === id);
      if (found) setSelectedProject(found);
    }
  }, [id, projects]);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesTitle = p.title.toLowerCase().includes(q);
        const matchesDesc = p.description.toLowerCase().includes(q);
        const matchesSkills = p.requiredSkills.some((s) => s.toLowerCase().includes(q));
        const matchesDept = p.department.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesSkills && !matchesDept) return false;
      }
      if (category !== 'All Categories' && p.category !== category) return false;
      if (status !== 'ALL') {
        if (status === 'RECRUITING') {
          if (p.status !== 'RECRUITING' && p.status !== 'OPEN') return false;
        } else if (p.status !== status) {
          return false;
        }
      }
      return true;
    });
  }, [projects, search, category, status]);

  const handleUpdateProjectStatus = async (projectId: string, newStatus: Project['status']) => {
    const defaultProg = newStatus === 'COMPLETED' ? 100 : newStatus === 'IN_PROGRESS' ? 65 : newStatus === 'PLANNING' ? 20 : 40;
    const res = await api.patch<Project>(`/opportunities/${projectId}`, {
      status: newStatus,
      ...(selectedProject?.progress === undefined || newStatus === 'COMPLETED' ? { progress: defaultProg } : {}),
    });
    if (res.success && res.data) {
      setSelectedProject(res.data);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? res.data! : p)));
    }
  };

  const handleUpdateProjectProgress = async (projectId: string, newProgress: number) => {
    const clamped = Math.min(100, Math.max(0, newProgress));
    const res = await api.patch<Project>(`/opportunities/${projectId}`, {
      progress: clamped,
      status: clamped === 100 ? 'COMPLETED' : selectedProject?.status,
    });
    if (res.success && res.data) {
      setSelectedProject(res.data);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? res.data! : p)));
    }
  };

  // Skill alignment indicator for current user
  const calculateSkillFit = (proj: Project) => {
    if (!user) return 50;
    const userSkills = new Set(user.skills.map((s) => s.toLowerCase()));
    let matches = 0;
    proj.requiredSkills.forEach((req) => {
      if (userSkills.has(req.toLowerCase())) matches++;
    });
    if (proj.requiredSkills.length === 0) return 50;
    return Math.round((matches / proj.requiredSkills.length) * 100);
  };

  return (
    <div id="projects-page" className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#365c47] uppercase tracking-wider mb-1">
            <FolderGit2 size={14} />
            <span>Interdisciplinary Project Board</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#20372e] tracking-tight">
            Campus Projects & Collaborations
          </h1>
          <p className="text-xs sm:text-sm text-[#66705f] mt-1">
            Join cross-department teams building hardware, apps, sustainable ventures, and research prototypes.
          </p>
        </div>

        <button
          id="post-new-project-btn"
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#365c47] hover:bg-[#20372e] rounded-md shadow-sm transition-colors self-start sm:self-auto"
        >
          <Plus size={16} />
          Post a Project
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, skills (e.g. Figma, Python)..."
              className="w-full pl-9 pr-4 py-1.5 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
            />
          </div>

          <div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-1.5 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              id="project-status-filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-1.5 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
            >
              <option value="ALL">All Project Statuses</option>
              <option value="PLANNING">Planning (Ideation & Scope)</option>
              <option value="RECRUITING">Recruiting (Open for Members)</option>
              <option value="IN_PROGRESS">In-Progress (Active Execution)</option>
              <option value="COMPLETED">Completed (Final Showcase)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-[#d5d9cc] space-y-3 shadow-sm">
          <FolderGit2 size={36} className="mx-auto text-slate-300" />
          <h3 className="text-base font-bold text-[#20372e]">No projects found</h3>
          <p className="text-xs text-[#66705f]">Be the first to post a new collaboration initiative!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((proj) => {
            const fit = calculateSkillFit(proj);

            return (
              <div
                key={proj.id}
                id={`project-card-${proj.id}`}
                className="p-5 rounded-xl bg-white border border-[#d5d9cc] hover:border-slate-300 shadow-sm transition-all flex flex-col justify-between group"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#edf0e6] text-[#365c47] uppercase tracking-wider">
                      {proj.category}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {fit >= 50 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Sparkles size={10} />
                          {fit}% Fit
                        </span>
                      )}
                      <OpportunityStatusBadge status={proj.status} size="sm" />
                    </div>
                  </div>

                  <div>
                    <h3
                      onClick={() => setSelectedProject(proj)}
                      className="text-base font-bold text-[#20372e] hover:text-[#365c47] cursor-pointer transition-colors leading-snug"
                    >
                      {proj.title}
                    </h3>
                    <p className="text-xs text-[#66705f] mt-0.5">
                      Initiated by <span className="font-semibold text-[#314638]">{proj.creator?.name || 'Student Creator'}</span> ({proj.department})
                    </p>
                  </div>

                  <p className="text-xs text-[#475569] line-clamp-3 leading-relaxed">
                    {proj.description}
                  </p>

                  {/* Required skills */}
                  <div>
                    <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block mb-1">
                      Seeking Capabilities:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {proj.requiredSkills.map((sk) => (
                        <span
                          key={sk}
                          className="text-[10px] px-2 py-0.5 rounded bg-[#F1F5F9] text-[#475569] font-medium"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Progress Indicator */}
                  <div className="pt-2 border-t border-[#F1F5F9]">
                    <OpportunityProgressBar
                      progress={proj.progress}
                      status={proj.status}
                      milestone={proj.currentMilestone}
                      size="sm"
                      showLabel={true}
                    />
                  </div>

                  {/* Team & Deadline info */}
                  <div className="flex items-center justify-between text-xs text-[#66705f] pt-2 border-t border-[#F1F5F9]">
                    <span className="flex items-center gap-1">
                      <Users size={13} />
                      <span>
                        {proj.members.length} / {proj.teamSize} members
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock size={13} />
                      <span>{new Date(proj.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedProject(proj)}
                    className="flex-1 py-1.5 text-center text-xs font-medium text-[#314638] border border-[#d5d9cc] hover:bg-[#f6f4ed] rounded-md transition-colors"
                  >
                    View Details
                  </button>
                  {proj.creatorId !== user?.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        // fetch creator user object
                        const res = await api.get<User>(`/users/${proj.creatorId}`);
                        if (res.success && res.data) {
                          setExpressTargetUser(res.data);
                          setExpressModalOpen(true);
                        }
                      }}
                      className="flex-1 py-1.5 text-center text-xs font-medium text-white bg-[#365c47] hover:bg-[#20372e] rounded-md shadow-sm transition-all"
                    >
                      Join / Collab
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Project Details Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60  animate-in fade-in">
          <div className="relative w-full max-w-2xl bg-white rounded-xl p-6 sm:p-8 space-y-5 shadow-sm border border-[#d5d9cc] max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold px-2.5 py-1 rounded bg-[#edf0e6] text-[#365c47] uppercase tracking-wider">
                    {selectedProject.category}
                  </span>
                  <OpportunityStatusBadge status={selectedProject.status} size="md" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#20372e] mt-1 leading-snug">
                  {selectedProject.title}
                </h2>
                <p className="text-xs text-[#66705f]">
                  Department: <span className="font-semibold text-[#314638]">{selectedProject.department}</span> • Initiated by <span className="font-semibold text-[#314638]">{selectedProject.creator?.name || 'Student Creator'}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            {/* Lifecycle & Progress Section */}
            <div className="p-4 rounded-xl bg-[#f6f4ed] border border-[#d5d9cc] space-y-3.5">
              <OpportunityLifecycleStepper
                currentStatus={selectedProject.status}
                isEditable={selectedProject.creatorId === user?.id || user?.role === 'ADMIN'}
                onStatusChange={(newStatus) => {
                  handleUpdateProjectStatus(selectedProject.id, newStatus);
                }}
              />

              <div className="pt-2 border-t border-[#d5d9cc]">
                <OpportunityProgressBar
                  progress={selectedProject.progress}
                  status={selectedProject.status}
                  milestone={selectedProject.currentMilestone}
                  size="md"
                  showLabel={true}
                />
              </div>

              {(selectedProject.creatorId === user?.id || user?.role === 'ADMIN') && (
                <div className="pt-2 border-t border-[#d5d9cc] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#20372e]">
                      Creator Controls: Update Progress
                    </span>
                    <span className="font-bold text-[#365c47] tabular-nums">
                      {selectedProject.progress ?? 40}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={selectedProject.progress ?? 40}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSelectedProject({ ...selectedProject, progress: val });
                    }}
                    onMouseUp={(e) => {
                      handleUpdateProjectProgress(selectedProject.id, Number((e.target as HTMLInputElement).value));
                    }}
                    onTouchEnd={(e) => {
                      handleUpdateProjectProgress(selectedProject.id, Number((e.target as HTMLInputElement).value));
                    }}
                    onKeyUp={(e) => {
                      handleUpdateProjectProgress(selectedProject.id, Number((e.target as HTMLInputElement).value));
                    }}
                    className="w-full accent-[#365c47] cursor-pointer"
                  />
                  <p className="text-[11px] text-[#66705f]">
                    Drag slider to update live milestone completion percentage.
                  </p>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Project Vision & Scope
              </h4>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {selectedProject.description}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Required Technical & Academic Skills
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedProject.requiredSkills.map((sk) => (
                  <span
                    key={sk}
                    className="text-xs px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-semibold border border-brand-100"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>

            {/* Team Members */}
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                Active Team ({selectedProject.members.length}/{selectedProject.teamSize})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(selectedProject.memberUsers || []).map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 flex items-center justify-between"
                  >
                    <div>
                      <Link
                        to={`/profile/${m.id}`}
                        className="text-xs font-bold text-slate-900 hover:text-brand-600"
                      >
                        {m.name}
                      </Link>
                      <p className="text-[10px] text-slate-500">{m.department} • {m.year}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium">Team Member</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <Link
                to={`/profile/${selectedProject.creatorId}`}
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
              >
                View project creator profile <ArrowRight size={12} />
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Close
                </button>
                {selectedProject.creatorId !== user?.id && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.get<User>(`/users/${selectedProject.creatorId}`);
                      if (res.success && res.data) {
                        setExpressTargetUser(res.data);
                        setExpressModalOpen(true);
                      }
                    }}
                    className="px-5 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-xs"
                  >
                    Express Interest in Project
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Project Modal */}
      <CreateOpportunityModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={(newProj) => {
          const normalized: Project = {
            id: newProj.id,
            title: newProj.title || 'Untitled Project',
            description: newProj.description || '',
            creatorId: newProj.creatorId || newProj.createdBy || '',
            creator: newProj.creator,
            department: newProj.department || newProj.departmentId || '',
            category: newProj.category || 'Interdisciplinary',
            requiredSkills: newProj.requiredSkills || [],
            teamSize: newProj.teamSize ?? 4,
            members: newProj.members || newProj.currentMembers || [],
            memberUsers: newProj.memberUsers,
            deadline: newProj.deadline || new Date().toISOString(),
            status: newProj.status || 'RECRUITING',
            progress: newProj.progress,
            currentMilestone: newProj.currentMilestone,
            tags: newProj.tags || [],
            createdAt: newProj.createdAt || new Date().toISOString(),
            updatedAt: newProj.updatedAt || new Date().toISOString(),
          };
          setProjects([normalized, ...projects]);
        }}
      />

      {/* Express Interest Modal */}
      {expressTargetUser && (
        <ExpressInterestModal
          isOpen={expressModalOpen}
          onClose={() => {
            setExpressModalOpen(false);
            setExpressTargetUser(null);
          }}
          targetUser={expressTargetUser}
          projects={projects}
          preselectedProjectId={selectedProject?.id}
          onSuccess={() => {
            fetchProjects();
          }}
        />
      )}
    </div>
  );
};
