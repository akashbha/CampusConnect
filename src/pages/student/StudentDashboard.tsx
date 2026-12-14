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
      {/* Frosted Glass Student Welcome Hero */}
      <div className="bg-gradient-to-r from-blue-900/85 via-blue-800/80 to-indigo-900/85 backdrop-blur-2xl border border-white/25 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-[0_8px_32px_0_rgba(15,23,42,0.25)]">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial-gradient from-blue-400/15 to-transparent pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <UserAvatar
              src={user?.avatar}
              name={user?.name}
              role={user?.role}
              id={user?.id}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shrink-0 border border-white/30 shadow-md"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="bg-white/20 backdrop-blur-md text-white border border-white/25 text-[11px] font-extrabold px-3 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                  Student Portal • RVCE
                </span>
                {user?.usn && (
                  <span className="bg-white/15 backdrop-blur-md text-white font-mono text-xs px-3 py-0.5 rounded-full border border-white/20 flex items-center gap-1 shadow-xs">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    USN: {user.usn}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-xs">
                Welcome back, {user?.name}!
              </h1>
              <p className="text-blue-100/95 text-xs sm:text-sm mt-1 max-w-xl flex items-center gap-1.5 flex-wrap font-medium">
                {user?.degreeLevel && (
                  <span className="bg-white/25 backdrop-blur-xs px-2 py-0.5 rounded-lg text-white font-extrabold text-[11px] border border-white/20">
                    {user.degreeLevel}
                  </span>
                )}
                <span>{user?.program || user?.department}</span>
                <span>•</span>
                <span>Year {user?.year || 3}, Semester {user?.semester || 6}</span>
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/student/counsellor"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white text-xs sm:text-sm font-extrabold rounded-xl transition-all shadow-[0_4px_16px_rgba(16,185,129,0.4)] hover:-translate-y-0.5"
            >
              <GraduationCap className="w-4 h-4" />
              <span>My Counsellor</span>
            </Link>
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-500 hover:bg-blue-400 text-white text-xs sm:text-sm font-extrabold rounded-xl transition-all shadow-[0_4px_16px_rgba(59,130,246,0.4)] hover:-translate-y-0.5"
            >
              <Search className="w-4 h-4" />
              <span>Discover Teammates</span>
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/20 hover:bg-white/35 text-white border border-white/30 backdrop-blur-md text-xs sm:text-sm font-bold rounded-xl transition-all shadow-xs hover:-translate-y-0.5"
            >
              <FolderGit2 className="w-4 h-4" />
              <span>Project Board</span>
            </Link>
          </div>
        </div>

        {/* Quick Stats Frosted Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15 text-xs">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15 shadow-xs">
            <p className="text-blue-200/90 font-bold">Availability</p>
            <p className="text-emerald-300 font-extrabold mt-0.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              {user?.availability === 'AVAILABLE' ? 'Active / Seeking' : 'Open for Projects'}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15 shadow-xs">
            <p className="text-blue-200/90 font-bold">Collaborations</p>
            <p className="text-white font-black mt-0.5 text-base">{user?.stats?.collaborationCount || 7}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15 shadow-xs">
            <p className="text-blue-200/90 font-bold">Peer Trust Rating</p>
            <p className="text-amber-300 font-black mt-0.5 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{user?.stats?.rating || 4.9} / 5.0</span>
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15 shadow-xs">
            <p className="text-blue-200/90 font-bold">Pending Requests</p>
            <p className="text-white font-black mt-0.5 text-base">{requests.filter((r) => r.status === 'PENDING').length}</p>
          </div>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Smart Match & Active Projects */}
        <div className="lg:col-span-2 space-y-8">
          {/* Smart Match: Cross-Department Students */}
          <div className="bg-white/25 hover:bg-white/30 backdrop-blur-xl rounded-3xl border border-white/30 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] transition-all">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-blue-500/15 text-blue-700 border border-blue-400/30 backdrop-blur-md flex items-center justify-center shadow-xs">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900">Cross-Department Smart Matches</h2>
                  <p className="text-xs text-slate-600 font-medium">Students with complementary skills from other departments</p>
                </div>
              </div>
              <Link to="/discover" className="text-xs font-black text-blue-700 hover:text-blue-800 flex items-center gap-1">
                <span>View all</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {smartMatches.map((peer) => (
                <div
                  key={peer.id}
                  className="p-4 rounded-2xl border border-white/35 hover:border-white/55 bg-white/35 hover:bg-white/55 backdrop-blur-md transition-all flex flex-col justify-between shadow-xs hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start gap-3 mb-3">
                      <UserAvatar
                        src={peer.avatar}
                        name={peer.name}
                        role={peer.role}
                        id={peer.id}
                        className="w-11 h-11 rounded-2xl shrink-0 border border-white/40 shadow-xs"
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/profile/${peer.id}`}
                          className="text-sm font-black text-slate-900 hover:text-blue-700 truncate block"
                        >
                          {peer.name}
                        </Link>
                        <p className="text-xs text-slate-600 font-medium truncate flex items-center gap-1">
                          {peer.degreeLevel && (
                            <span className="bg-white/40 text-slate-800 px-1.5 py-0.2 rounded font-extrabold text-[9px] border border-white/40">
                              {peer.degreeLevel}
                            </span>
                          )}
                          <span>{peer.program || peer.department}</span>
                        </p>
                        <p className="text-[11px] font-mono font-bold text-blue-800 mt-0.5">
                          {peer.usn || `Year ${peer.year}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {peer.skills.slice(0, 3).map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-0.5 bg-white/45 backdrop-blur-xs text-slate-800 rounded-lg text-[10px] font-bold border border-white/40 shadow-2xs"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-white/20 text-xs">
                    <span className="text-[11px] font-black text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      94% Match
                    </span>
                    <Link
                      to={`/profile/${peer.id}`}
                      className="text-xs font-black text-blue-700 hover:text-blue-800 flex items-center gap-1"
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
          <div className="bg-white/25 hover:bg-white/30 backdrop-blur-xl rounded-3xl border border-white/30 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] transition-all">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-indigo-500/15 text-indigo-700 border border-indigo-400/30 backdrop-blur-md flex items-center justify-center shadow-xs">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900">Projects Seeking Teammates</h2>
                  <p className="text-xs text-slate-600 font-medium">Hackathon, startup & academic builds in progress</p>
                </div>
              </div>
              <Link to="/projects" className="text-xs font-black text-blue-700 hover:text-blue-800 flex items-center gap-1">
                <span>All projects</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {activeProjects.map((project) => (
                <div
                  key={project.id}
                  className="p-4 rounded-2xl border border-white/35 bg-white/30 hover:bg-white/45 backdrop-blur-md transition-all space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-slate-900">{project.title}</h3>
                    <OpportunityStatusBadge status={project.status || 'Recruiting'} size="sm" />
                  </div>

                  <p className="text-xs text-slate-700 font-medium line-clamp-2 leading-relaxed">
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

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-white/20">
                    <div className="flex items-center gap-2 text-slate-600 font-medium">
                      <span>Needed:</span>
                      <div className="flex flex-wrap gap-1">
                        {(project.requiredSkills || project.skills || []).slice(0, 2).map((s) => (
                          <span key={s} className="px-2 py-0.5 rounded-lg bg-white/40 text-slate-800 text-[10px] font-bold border border-white/40">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-blue-700 hover:text-blue-800 font-black text-xs flex items-center gap-1"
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
          <div className="bg-gradient-to-br from-[#0F214D] via-[#1E3A8A] to-indigo-950 backdrop-blur-2xl rounded-3xl p-6 text-white shadow-[0_8px_32px_0_rgba(15,23,42,0.2)] border border-white/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-amber-300" />
                <h3 className="text-sm font-black text-white">Official Announcements</h3>
              </div>
              <Link
                to="/announcements"
                className="text-[11px] font-extrabold text-blue-200 hover:text-white hover:underline"
              >
                View All →
              </Link>
            </div>
            {announcements.length === 0 ? (
              <p className="text-xs text-blue-100/80 py-2">No active official notices right now.</p>
            ) : (
              <div className="space-y-2.5">
                {announcements.map((ann) => (
                  <Link
                    key={ann.id}
                    to={`/announcements?id=${ann.id}`}
                    className="block p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 hover:bg-white/20 transition-all text-xs shadow-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      {!ann.isRead && (
                        <span className="px-1.5 py-0.5 rounded-full bg-blue-400 text-slate-950 text-[9px] font-black uppercase">
                          New
                        </span>
                      )}
                      {(ann.isPinned || ann.pinned) && (
                        <span className="text-[10px] font-extrabold text-amber-300 flex items-center gap-0.5">
                          <Pin className="w-2.5 h-2.5 fill-amber-300" /> Pinned
                        </span>
                      )}
                      <span className="text-[10px] uppercase font-bold text-blue-200">{ann.category}</span>
                      {ann.requiresAcknowledgement && !ann.isAcknowledged && (
                        <span className="text-[9px] font-black bg-amber-400/25 text-amber-200 border border-amber-300/40 px-1.5 py-0.5 rounded-full uppercase">
                          Ack Required
                        </span>
                      )}
                    </div>
                    <p className="font-extrabold text-white text-xs">{ann.title}</p>
                    <p className="text-blue-100/85 text-[11px] mt-1 line-clamp-2 leading-relaxed">
                      {ann.description || ann.content}
                    </p>
                    <p className="text-[10px] text-blue-200/80 font-semibold mt-1.5">
                      {ann.publisherDesignation || ann.authorName} • R.V. College of Engineering
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Frosted Collaboration Requests */}
          <div className="bg-white/25 hover:bg-white/30 backdrop-blur-xl rounded-3xl border border-white/30 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GitPullRequest className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-black text-slate-900">Collaboration Inbox</h3>
              </div>
              <Link to="/requests" className="text-xs font-bold text-blue-700 hover:underline">
                View all
              </Link>
            </div>

            {requests.length === 0 ? (
              <p className="text-xs text-slate-600 font-medium py-4 text-center">No pending collaboration requests.</p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-2xl bg-white/30 backdrop-blur-md border border-white/35 space-y-2.5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-slate-900">{req.projectName || 'Project Collaboration'}</p>
                        <p className="text-[11px] text-slate-600 font-medium">Role: {req.roleRequested || 'Teammate'}</p>
                      </div>
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          req.status === 'ACCEPTED'
                            ? 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
                            : req.status === 'PENDING'
                            ? 'bg-amber-500/15 text-amber-900 border-amber-400/30'
                            : 'bg-white/40 text-slate-700 border-white/30'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {req.status === 'PENDING' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleAcceptRequest(req.id)}
                          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold transition-all shadow-[0_2px_8px_rgba(37,99,235,0.3)] hover:-translate-y-0.5"
                        >
                          Accept
                        </button>
                        <Link
                          to={`/requests`}
                          className="py-1.5 px-3 bg-white/40 border border-white/40 text-slate-800 hover:bg-white/60 rounded-xl text-xs font-bold transition-all shadow-xs"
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
          <div className="bg-white/25 hover:bg-white/30 backdrop-blur-xl rounded-3xl border border-white/30 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.1)] transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Campus Hackathons</h3>
              </div>
              <Link to="/events" className="text-xs font-bold text-blue-700 hover:underline">
                Calendar
              </Link>
            </div>

            <div className="space-y-3">
              {events.map((ev) => (
                <div key={ev.id} className="p-3.5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 backdrop-blur-md shadow-xs">
                  <p className="text-xs font-black text-slate-900">{ev.title}</p>
                  <p className="text-[11px] text-slate-600 font-semibold mt-0.5 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    <span>{new Date(ev.startDate).toLocaleDateString()}</span>
                  </p>
                  <Link
                    to={`/events/${ev.id}`}
                    className="mt-2 inline-block text-[11px] font-black text-emerald-800 hover:underline"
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
