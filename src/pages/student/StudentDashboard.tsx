import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  GraduationCap, 
  Users, 
  FolderGit2, 
  GitPullRequest, 
  MessageSquare, 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  Star, 
  Search, 
  ChevronRight, 
  ShieldCheck, 
  Plus,
  Compass,
  Megaphone,
  Pin
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';
import { User, Project, CollaborationRequest, Event, Announcement } from '../../shared/types';
import OpportunityStatusBadge from '../../components/opportunities/OpportunityStatusBadge';
import OpportunityProgressBar from '../../components/opportunities/OpportunityProgressBar';
import { UserAvatar } from '../../components/common/UserAvatar';
import { StoriesTray, type CampusStory } from '../../components/campus/StoriesTray';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [smartMatches, setSmartMatches] = useState<(User & { matchScore?: number })[]>([]);
  const [activeProjects, setActiveProjects] = useState<Project[]>([]);
  const [requests, setRequests] = useState<CollaborationRequest[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [stories, setStories] = useState<CampusStory[]>([]);
  const [campusPeople, setCampusPeople] = useState<{ id: string; name: string }[]>([]);
  const [problem, setProblem] = useState('');
  const [loading, setLoading] = useState(true);

  const loadStories = async () => {
    const [campusRes, peopleRes] = await Promise.all([
      api.get<CampusStory[]>('/campus'),
      api.get<{ id: string; name: string }[]>('/campus/people'),
    ]);
    if (campusRes.success && campusRes.data) {
      setStories(campusRes.data.filter((p) => p.kind === 'Story'));
    }
    if (peopleRes.success && peopleRes.data) {
      setCampusPeople(peopleRes.data);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [usersRes, projRes, reqRes, evRes, annRes] = await Promise.all([
          api.get<(User & { matchScore?: number })[]>('/users?sort=best_match&role=STUDENT&limit=100'),
          api.get<Project[]>('/projects'),
          api.get<CollaborationRequest[]>('/requests'),
          api.get<Event[]>('/events'),
          api.get<Announcement[]>('/announcements'),
          loadStories(),
        ]);
      const failed = [usersRes, projRes, reqRes, evRes, annRes].find((response) => !response.success);
      setProblem(failed ? 'Some dashboard data could not be loaded.' : '');


        if (usersRes.success && usersRes.data) {
          const peers = usersRes.data
            .filter((u) => u.id !== user?.id && u.role === 'STUDENT')
            .slice(0, 4);
          setSmartMatches(peers);
        }

        if (projRes.success && projRes.data) {
          setActiveProjects(projRes.data.slice(0, 3));
        }

        if (reqRes.success && reqRes.data) {
          setRequests(reqRes.data.filter((request) => request.receiverId === user?.id));
        }

        if (evRes.success && evRes.data) {
          setEvents(evRes.data.slice(0, 2));
        }

        if (annRes.success && annRes.data) {
          setAnnouncements(annRes.data.slice(0, 3));
        }
      } catch (err) {
        setProblem('Your dashboard could not load. Check your connection and reload.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user?.id]);

  const handlePublishStory = async (payload: {
    title: string;
    body: string;
    mention: string;
    media: string;
  }) => {
    const res = await api.post('/campus', {
      kind: 'Story',
      title: payload.title,
      body: payload.body,
      mention: payload.mention || undefined,
      media: payload.media,
    });
    if (!res.success) {
      setProblem(res.error?.message || 'Could not publish story.');
      return false;
    }
    setProblem('');
    await loadStories();
    return true;
  };

  const handleStoryAction = async (id: string, action: string, value = '') => {
    const res = await api.post(`/campus/${id}`, { action, value });
    if (!res.success) {
      setProblem(res.error?.message || 'Could not update story.');
      return false;
    }
    setProblem('');
    await loadStories();
    return true;
  };

  const handleAcceptRequest = async (requestId: string) => {
    try {
      const res = await api.put(`/requests/${requestId}`, { status: 'ACCEPTED' });
      if (!res.success) {
        setProblem(res.error?.message || 'The action could not be completed. Please try again.');
        return;
      }
      setProblem('');
      if (res.success) {
        setRequests(
          requests.map((r) => (r.id === requestId ? { ...r, status: 'ACCEPTED' } : r))
        );
      }
    } catch (e) {
      setProblem('The request could not be completed. Check your connection and try again.');
    }
  };

  return (
    <div className="campus-dashboard space-y-8 pb-12">
      {problem && <div role="alert" className="flex flex-wrap items-center gap-3 border border-amber-300 bg-amber-50 p-3 text-sm text-slate-900">
        {problem}
        <button type="button" className="underline" onClick={() => window.location.reload()}>Reload dashboard</button>
      </div>}
      {/* Frosted Glass Student Welcome Hero */}
      <div className="dashboard-hero border border-white/25 rounded-xl p-6 sm:p-8 text-white relative overflow-hidden shadow-sm">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-brand-400/15 to-transparent pointer-events-none" />
        
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <UserAvatar
              src={user?.avatar}
              name={user?.name}
              role={user?.role}
              id={user?.id}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg shrink-0 border border-slate-200 shadow-md"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="bg-white/20  text-white border border-white/25 text-[11px] font-semibold px-3 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                  Your campus workspace
                </span>
                {user?.usn && (
                  <span className="bg-white/15  text-white font-mono text-xs px-3 py-0.5 rounded-full border border-white/20 flex items-center gap-1 shadow-xs">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    USN: {user.usn}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white drop-shadow-xs">
                Hello, {user?.name?.split(' ')[0]}.
              </h1>
              <p className="text-brand-100/95 text-xs sm:text-sm mt-1 max-w-xl flex items-center gap-1.5 flex-wrap font-medium">
                {user?.degreeLevel && (
                  <span className="bg-white/20 px-2 py-0.5 rounded-lg text-white font-semibold text-[11px] border border-white/25">
                    {user.degreeLevel}
                  </span>
                )}
                <span>{user?.program || user?.department}</span>
                <span>•</span>
                <span>Year {user?.year ?? '—'}, Semester {user?.semester ?? '—'}</span>
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="dashboard-actions flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/student/counsellor"
              className="inline-flex items-center gap-2 px-4 py-2.5 dashboard-primary text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-sm "
            >
              <GraduationCap className="w-4 h-4" />
              <span>My Counsellor</span>
            </Link>
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-400 text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-sm "
            >
              <Search className="w-4 h-4" />
              <span>Discover Teammates</span>
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/20 hover:bg-white/35 text-white border border-slate-200  text-xs sm:text-sm font-bold rounded-xl transition-all shadow-xs "
            >
              <FolderGit2 className="w-4 h-4" />
              <span>Project Board</span>
            </Link>
          </div>
        </div>

        {/* Quick Stats Frosted Banner */}
        <div className="dashboard-metrics grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15 text-xs">
          <div className="bg-white/10  rounded-lg p-3.5 border border-white/15 shadow-xs">
            <p className="text-brand-200/90 font-bold">Availability</p>
            <p className="text-emerald-300 font-semibold mt-0.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-sm" />
              {user?.availability === 'AVAILABLE'
                ? 'Active / Seeking'
                : user?.availability === 'BUSY'
                ? 'Busy / Limited'
                : user?.availability === 'UNAVAILABLE'
                ? 'Not Seeking'
                : 'Open for Projects'}
            </p>
          </div>
          <div className="bg-white/10  rounded-lg p-3.5 border border-white/15 shadow-xs">
            <p className="text-brand-200/90 font-bold">Collaborations</p>
            <p className="text-white font-semibold mt-0.5 text-base">{user?.stats?.collaborationCount ?? 0}</p>
          </div>
          <div className="bg-white/10  rounded-lg p-3.5 border border-white/15 shadow-xs">
            <p className="text-brand-200/90 font-bold">Peer Trust Rating</p>
            <p className="text-amber-300 font-semibold mt-0.5 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{user?.stats?.reviewCount ? `${user.stats.rating} / 5.0` : 'Unrated'}</span>
            </p>
          </div>
          <div className="bg-white/10  rounded-lg p-3.5 border border-white/15 shadow-xs">
            <p className="text-brand-200/90 font-bold">Pending Requests</p>
            <p className="text-white font-semibold mt-0.5 text-base">{requests.filter((r) => r.status === 'PENDING').length}</p>
          </div>
        </div>
      </div>

      {/* Instagram-style Campus Stories directly on Student Home */}
      <div className="space-y-2">
        <StoriesTray
          stories={stories}
          currentUser={user}
          people={campusPeople}
          onPublishStory={handlePublishStory}
          onReact={(id, emoji) => handleStoryAction(id, 'react', emoji)}
          onShare={(id) => handleStoryAction(id, 'share')}
          onDelete={(id) => handleStoryAction(id, 'delete')}
        />
        <div className="flex justify-end px-1">
          <Link
            to="/campus"
            className="text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline flex items-center gap-1"
          >
            <span>Open Campus Life feed</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Smart Match & Active Projects */}
        <div className="lg:col-span-2 space-y-8">
          {/* Smart Match: Cross-Department Students */}
          <div className="bg-white hover:border-slate-300  rounded-xl border border-slate-200 p-6 shadow-sm transition-all">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-brand-500/15 text-brand-700 border border-brand-400/30  flex items-center justify-center shadow-xs">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Cross-Department Smart Matches</h2>
                  <p className="text-xs text-slate-600 font-medium">Students with complementary skills from other departments</p>
                </div>
              </div>
              <Link to="/discover" className="text-xs font-semibold text-brand-700 hover:text-brand-800 flex items-center gap-1">
                <span>View all</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {smartMatches.map((peer) => (
                <div
                  key={peer.id}
                  className="p-4 rounded-lg border border-slate-200 hover:border-white/55 bg-slate-50 hover:bg-white hover:border-slate-300  transition-all flex flex-col justify-between shadow-xs "
                >
                  <div>
                    <div className="flex items-start gap-3 mb-3">
                      <UserAvatar
                        src={peer.avatar}
                        name={peer.name}
                        role={peer.role}
                        id={peer.id}
                        className="w-11 h-11 rounded-lg shrink-0 border border-slate-200 shadow-xs"
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/profile/${peer.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-brand-700 truncate block"
                        >
                          {peer.name}
                        </Link>
                        <p className="text-xs text-slate-600 font-medium truncate flex items-center gap-1">
                          {peer.degreeLevel && (
                            <span className="bg-white/40 text-slate-800 px-1.5 py-0.2 rounded font-semibold text-[9px] border border-slate-200">
                              {peer.degreeLevel}
                            </span>
                          )}
                          <span>{peer.program || peer.department}</span>
                        </p>
                        <p className="text-[11px] font-mono font-bold text-brand-800 mt-0.5">
                          {peer.usn || `Year ${peer.year}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {peer.skills.slice(0, 3).map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-0.5 bg-white/45  text-slate-800 rounded-lg text-[10px] font-bold border border-slate-200 shadow-2xs"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-white/20 text-xs">
                    <span className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {peer.matchScore == null ? 'Suggested peer' : peer.matchScore + '% Match'}
                    </span>
                    <Link
                      to={`/profile/${peer.id}`}
                      className="text-xs font-semibold text-brand-700 hover:text-brand-800 flex items-center gap-1"
                    >
                      <span>Connect</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Projects with Status Tags and Progress */}
          <div className="bg-white hover:border-slate-300  rounded-xl border border-slate-200 p-6 shadow-sm transition-all">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-brand-500/15 text-brand-700 border border-brand-400/30  flex items-center justify-center shadow-xs">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Projects Seeking Teammates</h2>
                  <p className="text-xs text-slate-600 font-medium">Hackathon, startup & academic builds in progress</p>
                </div>
              </div>
              <Link to="/projects" className="text-xs font-semibold text-brand-700 hover:text-brand-800 flex items-center gap-1">
                <span>All projects</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {activeProjects.map((project) => (
                <div
                  key={project.id}
                  className="p-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300  transition-all space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{project.title}</h3>
                    <OpportunityStatusBadge status={project.status || 'Recruiting'} size="sm" />
                  </div>

                  <p className="text-xs text-slate-700 font-medium line-clamp-2 leading-relaxed">
                    {project.description}
                  </p>

                  {/* Progress Indicator */}
                  <div className="py-1">
                    <OpportunityProgressBar
                      progress={project.progress ?? 0}
                      milestone={project.currentMilestone || 'Prototyping'}
                      compact
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-white/20">
                    <div className="flex items-center gap-2 text-slate-600 font-medium">
                      <span>Needed:</span>
                      <div className="flex flex-wrap gap-1">
                        {(project.requiredSkills || []).slice(0, 2).map((s) => (
                          <span key={s} className="px-2 py-0.5 rounded-lg bg-white/40 text-slate-800 text-[10px] font-bold border border-slate-200">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-brand-700 hover:text-brand-800 font-semibold text-xs flex items-center gap-1"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 1 Col: Collaboration Requests & Campus Events & Announcements */}
        <div className="space-y-8">
          {/* Institutional Circulars & Official Announcements */}
          <div className="bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950  rounded-xl p-6 text-white shadow-sm border border-white/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-amber-300" />
                <h3 className="text-sm font-semibold text-white">Official Announcements</h3>
              </div>
              <Link
                to="/announcements"
                className="text-[11px] font-semibold text-brand-200 hover:text-white hover:underline"
              >
                View All →
              </Link>
            </div>
            {announcements.length === 0 ? (
              <p className="text-xs text-brand-100/80 py-2">No active official notices right now.</p>
            ) : (
              <div className="space-y-2.5">
                {announcements.map((ann) => (
                  <Link
                    key={ann.id}
                    to={`/announcements?id=${ann.id}`}
                    className="block p-3.5 rounded-lg bg-white/10  border border-white/15 hover:bg-white/20 transition-all text-xs shadow-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      {!ann.isRead && (
                        <span className="px-1.5 py-0.5 rounded-full bg-brand-400 text-slate-950 text-[9px] font-semibold uppercase">
                          New
                        </span>
                      )}
                      {(ann.isPinned || ann.pinned) && (
                        <span className="text-[10px] font-semibold text-amber-300 flex items-center gap-0.5">
                          <Pin className="w-2.5 h-2.5 fill-amber-300" /> Pinned
                        </span>
                      )}
                      <span className="text-[10px] uppercase font-bold text-brand-200">{ann.category}</span>
                      {ann.requiresAcknowledgement && !ann.isAcknowledged && (
                        <span className="text-[9px] font-semibold bg-amber-400/25 text-amber-200 border border-amber-300/40 px-1.5 py-0.5 rounded-full uppercase">
                          Ack Required
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-white text-xs">{ann.title}</p>
                    <p className="text-brand-100/85 text-[11px] mt-1 line-clamp-2 leading-relaxed">
                      {ann.description || ann.content}
                    </p>
                    <p className="text-[10px] text-brand-200/80 font-semibold mt-1.5">
                      {ann.publisherDesignation || ann.authorName} • {ann.institutionId ? 'Official Circular' : 'Campus Notice'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Frosted Collaboration Requests */}
          <div className="bg-white hover:border-slate-300  rounded-xl border border-slate-200 p-6 shadow-sm transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GitPullRequest className="w-5 h-5 text-brand-600" />
                <h3 className="text-base font-semibold text-slate-900">Collaboration Inbox</h3>
              </div>
              <Link to="/requests" className="text-xs font-bold text-brand-700 hover:underline">
                View all
              </Link>
            </div>

            {requests.length === 0 ? (
              <p className="text-xs text-slate-600 font-medium py-4 text-center">No pending collaboration requests.</p>
            ) : (
              <div className="space-y-3">
                {requests.slice(0, 3).map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-lg bg-white/30  border border-slate-200 space-y-2.5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{req.project?.title || req.purpose || 'Project Collaboration'}</p>
                        <p className="text-[11px] text-slate-600 font-medium">Role: {req.requiredSkill || 'Teammate'}</p>
                      </div>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                          req.status === 'ACCEPTED'
                            ? 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
                            : req.status === 'PENDING'
                            ? 'bg-amber-500/15 text-amber-900 border-amber-400/30'
                            : 'bg-white/40 text-slate-700 border-slate-200'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {req.status === 'PENDING' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleAcceptRequest(req.id)}
                          className="flex-1 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-semibold transition-all shadow-sm "
                        >
                          Accept
                        </button>
                        <Link
                          to={`/requests`}
                          className="py-1.5 px-3 bg-white/40 border border-slate-200 text-slate-800 hover:bg-white/60 rounded-xl text-xs font-bold transition-all shadow-xs"
                        >
                          Review
                        </Link>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Campus Events & Hackathons */}
          <div className="bg-white hover:border-slate-300  rounded-xl border border-slate-200 p-6 shadow-sm transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-semibold text-slate-900">Campus Hackathons</h3>
              </div>
              <Link to="/events" className="text-xs font-bold text-brand-700 hover:underline">
                Calendar
              </Link>
            </div>

            <div className="space-y-3">
              {events.map((ev) => (
                <div key={ev.id} className="p-3.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10  shadow-xs">
                  <p className="text-xs font-semibold text-slate-900">{ev.title}</p>
                  <p className="text-[11px] text-slate-600 font-semibold mt-0.5 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    <span>{new Date(ev.date).toLocaleDateString()}</span>
                  </p>
                  <Link
                    to={`/events/${ev.id}`}
                    className="mt-2 inline-block text-[11px] font-semibold text-emerald-800 hover:underline"
                  >
                    View Details & Find Team →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
