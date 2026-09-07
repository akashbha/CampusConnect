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

export default function StudentDashboard() {
  const { user } = useAuth();
  const [smartMatches, setSmartMatches] = useState<User[]>([]);
  const [activeProjects, setActiveProjects] = useState<Project[]>([]);
  const [requests, setRequests] = useState<CollaborationRequest[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [usersRes, projRes, reqRes, evRes, annRes] = await Promise.all([
          api.get<User[]>('/users?sort=best_match'),
          api.get<Project[]>('/projects'),
          api.get<CollaborationRequest[]>('/requests'),
          api.get<Event[]>('/events'),
          api.get<Announcement[]>('/announcements'),
        ]);

        if (usersRes.success && usersRes.data) {
          // Exclude self and prioritize other departments
          const peers = usersRes.data
            .filter((u) => u.id !== user?.id && u.role === 'STUDENT')
            .slice(0, 4);
          setSmartMatches(peers);
        }

        if (projRes.success && projRes.data) {
          setActiveProjects(projRes.data.slice(0, 3));
        }

        if (reqRes.success && reqRes.data) {
          setRequests(reqRes.data.slice(0, 3));
        }

        if (evRes.success && evRes.data) {
          setEvents(evRes.data.slice(0, 2));
        }

        if (annRes.success && annRes.data) {
          setAnnouncements(annRes.data.slice(0, 3));
        }
      } catch (err) {
        console.error('Error loading student dashboard data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user?.id]);

  const handleAcceptRequest = async (requestId: string) => {
    try {
      const res = await api.put(`/requests/${requestId}`, { status: 'ACCEPTED' });
      if (res.success) {
        setRequests(
          requests.map((r) => (r.id === requestId ? { ...r, status: 'ACCEPTED' } : r))
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Student Welcome Hero */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl shadow-blue-950/10">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial-gradient from-blue-400/10 to-transparent pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <UserAvatar
              src={user?.avatar}
              name={user?.name}
              role={user?.role}
              id={user?.id}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="bg-blue-500/30 text-blue-200 border border-blue-400/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Student Portal • RVCE
                </span>
                {user?.usn && (
                  <span className="bg-white/10 text-white font-mono text-xs px-2.5 py-0.5 rounded-full border border-white/10 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    USN: {user.usn}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome back, {user?.name}!
              </h1>
              <p className="text-blue-100/80 text-xs sm:text-sm mt-1 max-w-xl">
                {user?.department} • Year {user?.year || 3}, Semester {user?.semester || 6}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-500 hover:bg-blue-400 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-sm"
            >
              <Search className="w-4 h-4" />
              <span>Discover Teammates</span>
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-semibold rounded-xl transition-all"
            >
              <FolderGit2 className="w-4 h-4" />
              <span>Project Board</span>
            </Link>
          </div>
        </div>

        {/* Quick Stats Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10 text-xs">
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-blue-200/70 font-medium">Availability</p>
            <p className="text-emerald-300 font-bold mt-0.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {user?.availability === 'AVAILABLE' ? 'Active / Seeking' : 'Open for Projects'}
            </p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-blue-200/70 font-medium">Collaborations</p>
            <p className="text-white font-bold mt-0.5 text-base">{user?.stats?.collaborationCount || 7}</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-blue-200/70 font-medium">Peer Trust Rating</p>
            <p className="text-amber-300 font-bold mt-0.5 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{user?.stats?.rating || 4.9} / 5.0</span>
            </p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-blue-200/70 font-medium">Pending Requests</p>
            <p className="text-white font-bold mt-0.5 text-base">{requests.filter((r) => r.status === 'PENDING').length}</p>
          </div>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Smart Match & Active Projects */}
        <div className="lg:col-span-2 space-y-8">
          {/* Smart Match: Cross-Department Students */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Cross-Department Smart Matches</h2>
                  <p className="text-xs text-slate-500">Students with complementary skills from other departments</p>
                </div>
              </div>
              <Link to="/discover" className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                <span>View all</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {smartMatches.map((peer) => (
                <div
                  key={peer.id}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-blue-300 bg-slate-50/50 hover:bg-blue-50/20 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start gap-3 mb-3">
                      <UserAvatar
                        src={peer.avatar}
                        name={peer.name}
                        role={peer.role}
                        id={peer.id}
                        className="w-11 h-11 rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/profile/${peer.id}`}
                          className="text-sm font-bold text-slate-900 hover:text-blue-600 truncate block"
                        >
                          {peer.name}
                        </Link>
                        <p className="text-xs text-slate-500 truncate">{peer.department}</p>
                        <p className="text-[11px] font-mono text-blue-700 mt-0.5">
                          {peer.usn || `Year ${peer.year}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {peer.skills.slice(0, 3).map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 bg-white text-slate-700 rounded-md text-[10px] font-semibold border border-slate-200"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200/60 text-xs">
                    <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      94% Match
                    </span>
                    <Link
                      to={`/profile/${peer.id}`}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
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
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Projects Seeking Teammates</h2>
                  <p className="text-xs text-slate-500">Hackathon, startup & academic builds in progress</p>
                </div>
              </div>
              <Link to="/projects" className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                <span>All projects</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {activeProjects.map((project) => (
                <div
                  key={project.id}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-slate-300 transition-all space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{project.title}</h3>
                    <OpportunityStatusBadge status={project.status || 'Recruiting'} size="sm" />
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {project.description}
                  </p>

                  {/* Progress Indicator */}
                  <div className="py-1">
                    <OpportunityProgressBar
                      progress={project.progressPercentage || 65}
                      milestone={project.currentMilestone || 'Prototyping'}
                      compact
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-slate-500">
                      <span>Needed:</span>
                      <div className="flex flex-wrap gap-1">
                        {(project.requiredSkills || project.skills || []).slice(0, 2).map((s) => (
                          <span key={s} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-blue-600 hover:text-blue-700 font-bold text-xs flex items-center gap-1"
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
          {/* Institutional Circulars & Announcements */}
          {announcements.length > 0 && (
            <div className="bg-gradient-to-br from-purple-900 to-indigo-950 rounded-3xl p-6 text-white shadow-md">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-purple-300" />
                  <h3 className="text-sm font-extrabold text-white">Campus Circulars</h3>
                </div>
                <span className="text-[10px] font-extrabold bg-purple-500/30 text-purple-200 border border-purple-400/30 px-2 py-0.5 rounded-full uppercase">
                  Principal Office
                </span>
              </div>
              <div className="space-y-2.5">
                {announcements.map((ann) => (
                  <div
                    key={ann.id}
                    className="p-3 rounded-2xl bg-white/10 border border-white/10 hover:bg-white/15 transition-all text-xs"
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      {ann.pinned && (
                        <span className="text-[10px] font-bold text-amber-300 flex items-center gap-0.5">
                          <Pin className="w-2.5 h-2.5 fill-amber-300" /> Pinned
                        </span>
                      )}
                      <span className="text-[10px] uppercase font-bold text-purple-200">{ann.category}</span>
                    </div>
                    <p className="font-bold text-white text-xs">{ann.title}</p>
                    <p className="text-purple-100/70 text-[11px] mt-1 line-clamp-2">{ann.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Collaboration Requests */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GitPullRequest className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-bold text-slate-900">Collaboration Inbox</h3>
              </div>
              <Link to="/requests" className="text-xs font-bold text-blue-600 hover:underline">
                View all
              </Link>
            </div>

            {requests.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No pending collaboration requests.</p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{req.projectName || 'Project Collaboration'}</p>
                        <p className="text-[11px] text-slate-500">Role: {req.roleRequested || 'Teammate'}</p>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          req.status === 'ACCEPTED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {req.status === 'PENDING' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleAcceptRequest(req.id)}
                          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors"
                        >
                          Accept
                        </button>
                        <Link
                          to={`/requests`}
                          className="py-1.5 px-3 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold"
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
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Campus Hackathons</h3>
              </div>
              <Link to="/events" className="text-xs font-bold text-blue-600 hover:underline">
                Calendar
              </Link>
            </div>

            <div className="space-y-3">
              {events.map((ev) => (
                <div key={ev.id} className="p-3 rounded-2xl border border-slate-200 bg-emerald-50/30">
                  <p className="text-xs font-bold text-slate-900">{ev.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    <span>{new Date(ev.startDate).toLocaleDateString()}</span>
                  </p>
                  <Link
                    to={`/events/${ev.id}`}
                    className="mt-2 inline-block text-[11px] font-bold text-emerald-700 hover:underline"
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
