import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Compass,
  FolderGit2,
  GitPullRequest,
  Calendar,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Star,
  Users,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Briefcase,
  Bell,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { api } from '../api/client';
import {
  User,
  Project,
  Event,
  CollaborationRequest,
  MatchScoreResult,
  ResearchOpportunity,
  Announcement,
} from '../shared/types';
import { TrustBadge, MatchBadge } from '../components/common/TrustBadge';
import { UserAvatar } from '../components/common/UserAvatar';
import { ExpressInterestModal } from '../components/collaboration/ExpressInterestModal';
import { CreateOpportunityModal } from '../components/opportunities/CreateOpportunityModal';
import { MatchScoreDetailsModal } from '../components/discovery/MatchScoreDetailsModal';
import { OpportunityStatusBadge } from '../components/opportunities/OpportunityStatusBadge';
import { OpportunityProgressBar } from '../components/opportunities/OpportunityProgressBar';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { isUserOnline } = useSocket();
  const navigate = useNavigate();

  const [matches, setMatches] = useState<MatchScoreResult[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [requests, setRequests] = useState<CollaborationRequest[]>([]);
  const [researchOpps, setResearchOpps] = useState<ResearchOpportunity[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [selectedCandidate, setSelectedCandidate] = useState<User | null>(null);
  const [selectedMatchResult, setSelectedMatchResult] = useState<MatchScoreResult | null>(null);
  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [matchDetailsOpen, setMatchDetailsOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [matchesRes, projectsRes, eventsRes, requestsRes, oppRes, annRes] = await Promise.all([
        api.get<MatchScoreResult[]>('/matches'),
        api.get<Project[]>('/opportunities'),
        api.get<Event[]>('/events'),
        api.get<CollaborationRequest[]>('/requests'),
        api.get<ResearchOpportunity[]>('/research/opportunities'),
        api.get<Announcement[]>('/announcements'),
      ]);

      if (matchesRes.success && matchesRes.data) setMatches(matchesRes.data.slice(0, 4));
      if (projectsRes.success && projectsRes.data) setProjects(projectsRes.data.slice(0, 3));
      if (eventsRes.success && eventsRes.data) setEvents(eventsRes.data.slice(0, 3));
      if (requestsRes.success && requestsRes.data) setRequests(requestsRes.data);
      if (oppRes.success && oppRes.data) setResearchOpps(oppRes.data.slice(0, 2));
      if (annRes.success && annRes.data) setAnnouncements(annRes.data.slice(0, 2));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user?.id]);

  const pendingRequests = requests.filter((r) => r.receiverId === user?.id && r.status === 'PENDING');
  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div id="student-dashboard-page" className="space-y-6 animate-in fade-in duration-300">
      {/* Executive Welcome Card */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] p-6 md:p-8 text-[#0F172A] shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#2563EB] border border-blue-200/60 text-xs font-semibold">
            <ShieldCheck size={14} />
            <span>R.V College of Engineering Student Collaboration Network</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            {greeting}, {user?.name.split(' ')[0] || 'Student'}
          </h1>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Ready to collaborate across departments? Connect with students in design, engineering, and business through verified university trust.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
          <button
            id="dashboard-find-collaborators-btn"
            type="button"
            onClick={() => navigate('/discover')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#E2E8F0] text-[#1E293B] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            <Compass size={16} className="text-[#2563EB]" />
            Find Collaborators
          </button>
          <button
            id="dashboard-post-project-btn"
            type="button"
            onClick={() => setCreateProjectOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#2563EB] text-white rounded-md shadow-sm hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <Plus size={16} />
            Post a Project
          </button>
          <button
            id="dashboard-view-requests-btn"
            type="button"
            onClick={() => navigate('/requests')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#E2E8F0] text-[#64748B] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            <GitPullRequest size={16} />
            Requests {pendingRequests.length > 0 && `(${pendingRequests.length})`}
          </button>
        </div>
      </div>

      {/* Research Fellowship Highlight Banner for Students */}
      {researchOpps.length > 0 && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-xs shrink-0">
              <Briefcase size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-200 text-emerald-800">
                  New Research Openings
                </span>
                
              </div>
              <p className="text-xs font-bold text-slate-800 mt-0.5">
                {researchOpps[0]?.title} • Supervised by {researchOpps[0]?.facultyName}
              </p>
            </div>
          </div>

          <Link
            to="/research-fellowships"
            className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors shadow-xs"
          >
            Explore Fellowships <ArrowRight size={13} />
          </Link>
        </div>
      )}

      {/* Overview Metric Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Profile Completion */}
        <div className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Profile Trust</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] font-bold border border-blue-200/60">
                Verified
              </span>
            </div>
            <div className="text-2xl font-bold text-[#0F172A]">100%</div>
            <div className="mt-2 text-xs text-[#10B981] font-medium">
              Institutional USN linked: {user?.studentId || user?.usn || '1AP22CS045'}
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Verified campus peer status
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
            <Link to={`/profile/${user?.id}`} className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1">
              View student profile <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        {/* Collaboration Requests Widget */}
        <div className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Collab Requests</span>
              <GitPullRequest size={16} className="text-[#64748B]" />
            </div>
            <div className="text-2xl font-bold text-[#0F172A]">{pendingRequests.length}</div>
            <div className="mt-2 text-xs text-[#F59E0B] font-medium">
              {pendingRequests.length} pending review
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              {requests.filter((r) => r.status === 'ACCEPTED').length} active partnerships
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
            <Link to="/requests" className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1">
              Review incoming requests <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        {/* Open Projects */}
        <div className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Active Projects</span>
              <FolderGit2 size={16} className="text-[#64748B]" />
            </div>
            <div className="text-2xl font-bold text-[#0F172A]">{projects.length}</div>
            <div className="mt-2 text-xs text-[#64748B] font-medium">
              Open across campus
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Seeking cross-department peers
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
            <Link to="/opportunities" className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1">
              Browse project board <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        {/* Campus Reputation */}
        <div className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Campus Rating</span>
              <Star size={15} className="text-[#F59E0B] fill-[#F59E0B]" />
            </div>
            <div className="text-2xl font-bold text-[#0F172A]">{user?.stats?.rating || 5.0} <span className="text-xs font-normal text-[#64748B]">/ 5.0</span></div>
            <div className="mt-2 text-xs text-[#10B981] font-medium">
              Excellent track record
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Based on {user?.stats?.reviewCount || 6} peer evaluations
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
            <Link to={`/profile/${user?.id}#reviews`} className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1">
              Read peer reviews <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Section: Recommended Interdisciplinary Collaborators */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] tracking-tight flex items-center gap-2">
              <Sparkles className="text-[#2563EB]" size={18} />
              Recommended Cross-Department Collaborators
            </h2>
            <p className="text-xs text-[#64748B]">
              Ranked via weighted skill complementarity, shared interests, and academic synergy
            </p>
          </div>
          <Link to="/discover" className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1">
            Explore directory <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((item) => {
            const candidate = item.user;
            const isOnline = isUserOnline(candidate.id);
            return (
              <div
                key={candidate.id}
                className="p-5 rounded-xl bg-white border border-[#E2E8F0] hover:border-slate-300 shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <UserAvatar
                          src={candidate.avatar}
                          name={candidate.name}
                          role={candidate.role}
                          id={candidate.id}
                          showBadge={isOnline}
                          className="w-12 h-12 rounded-full"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-[#0F172A] hover:text-[#2563EB]">
                            <Link to={`/profile/${candidate.id}`}>{candidate.name}</Link>
                          </h3>
                          <TrustBadge verified={candidate.verified} />
                        </div>
                        <p className="text-xs text-[#64748B]">
                          {candidate.department} • {candidate.year}
                        </p>
                        <div className="flex items-center gap-1 text-[11px] text-[#F59E0B] mt-0.5">
                          <Star size={12} className="fill-[#F59E0B]" />
                          <span className="font-semibold text-[#0F172A]">{candidate.stats?.rating || 5.0}</span>
                          <span className="text-[#94A3B8]">({candidate.stats?.reviewCount || 0} reviews)</span>
                        </div>
                      </div>
                    </div>

                    <MatchBadge
                      score={item.score}
                      onClick={() => {
                        setSelectedCandidate(candidate);
                        setSelectedMatchResult(item);
                        setMatchDetailsOpen(true);
                      }}
                    />
                  </div>

                  <p className="mt-3 text-xs text-[#475569] line-clamp-2 leading-relaxed">
                    {candidate.bio}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {candidate.skills.slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 text-[11px] font-medium rounded bg-[#F1F5F9] text-[#475569]"
                      >
                        {s}
                      </span>
                    ))}
                    {candidate.skills.length > 4 && (
                      <span className="px-1.5 py-0.5 text-[10px] text-[#94A3B8]">
                        +{candidate.skills.length - 4} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                      candidate.availability === 'AVAILABLE' ? 'text-[#10B981]' : 'text-[#64748B]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        candidate.availability === 'AVAILABLE' ? 'bg-[#10B981]' : 'bg-[#94A3B8]'
                      }`}
                    />
                    {candidate.availability === 'AVAILABLE' ? 'Open to Collab' : 'Busy with Projects'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCandidate(candidate);
                      setInterestModalOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Express Interest <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Grid: Active Projects & Upcoming Campus Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Active Interdisciplinary Projects */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0F172A] tracking-tight flex items-center gap-2">
                <FolderGit2 className="text-[#2563EB]" size={18} />
                Active Campus Projects Seeking Teammates
              </h2>
              <p className="text-xs text-[#64748B]">Cross-department initiatives recruiting specific skills</p>
            </div>
            <Link to="/opportunities" className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1">
              View all
            </Link>
          </div>

          <div className="space-y-3">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm hover:border-slate-300 transition-all flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                          {proj.category}
                        </span>
                        <OpportunityStatusBadge status={proj.status} />
                      </div>
                      <h3 className="text-sm font-bold text-[#0F172A] mt-1.5 hover:text-[#2563EB]">
                        <Link to={`/opportunities/${proj.id}`}>{proj.title}</Link>
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Created by <span className="font-semibold text-slate-800">{proj.ownerName}</span> ({proj.ownerDepartment})
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-medium text-[#64748B]">
                        {proj.members.length}/{proj.openSpots + proj.members.length} members
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#475569] mt-2 line-clamp-2 leading-relaxed">
                    {proj.description}
                  </p>

                  <div className="mt-3">
                    <OpportunityProgressBar status={proj.status} />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between">
                  <div className="flex flex-wrap gap-1.5">
                    {proj.requiredSkills.slice(0, 3).map((sk) => (
                      <span
                        key={sk}
                        className="px-2 py-0.5 text-[10px] font-semibold rounded bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>

                  <Link
                    to={`/opportunities/${proj.id}`}
                    className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                  >
                    View details <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Col: Events & Announcements */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A] tracking-tight flex items-center gap-2">
              <Calendar className="text-[#2563EB]" size={18} />
              Campus Hackathons & Mixers
            </h2>
            <Link to="/events" className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1">
              View all
            </Link>
          </div>

          <div className="space-y-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="p-4 rounded-xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700">
                    {ev.category}
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">
                    {new Date(ev.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-[#0F172A] line-clamp-2 hover:text-[#2563EB]">
                  <Link to={`/events/${ev.id}`}>{ev.title}</Link>
                </h4>
                <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                  <Clock size={12} />
                  <span>{ev.location.split(',')[0]}</span>
                </p>
                <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between">
                  <span className="text-[11px] text-[#64748B]">{ev.participantsCount} attending</span>
                  <Link
                    to={`/events/${ev.id}`}
                    className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                  >
                    Details <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modals */}
      {selectedCandidate && (
        <ExpressInterestModal
          isOpen={interestModalOpen}
          onClose={() => {
            setInterestModalOpen(false);
            setSelectedCandidate(null);
          }}
          targetUser={selectedCandidate}
          projects={projects}
          onSuccess={() => {
            fetchDashboardData();
          }}
        />
      )}

      {selectedCandidate && selectedMatchResult && (
        <MatchScoreDetailsModal
          isOpen={matchDetailsOpen}
          onClose={() => {
            setMatchDetailsOpen(false);
            setSelectedCandidate(null);
            setSelectedMatchResult(null);
          }}
          candidateUser={selectedCandidate}
          matchResult={selectedMatchResult}
          onExpressInterest={() => {
            setInterestModalOpen(true);
          }}
        />
      )}

      <CreateOpportunityModal
        isOpen={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        onSuccess={() => {
          fetchDashboardData();
        }}
      />
    </div>
  );
};
