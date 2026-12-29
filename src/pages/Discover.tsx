import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  Filter,
  Sparkles,
  Star,
  CheckCircle2,
  Users,
  Compass,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { User, MatchScoreResult, Project } from '../shared/types';
import { TrustBadge, MatchBadge } from '../components/common/TrustBadge';
import { UserAvatar } from '../components/common/UserAvatar';
import { ExpressInterestModal } from '../components/collaboration/ExpressInterestModal';
import { MatchScoreDetailsModal } from '../components/discovery/MatchScoreDetailsModal';

import { RVCE_DEPARTMENTS } from '../shared/constants';

const DEPARTMENTS = ['All Departments', ...RVCE_DEPARTMENTS];

const YEARS = ['All Years', '1', '2', '3', '4'];
const AVAILABILITIES = ['All Statuses', 'AVAILABLE', 'OPEN_FOR_PROJECTS', 'BUSY'];

export const Discover: React.FC = () => {
  const { user } = useAuth();
  const { isUserOnline } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();

  const [users, setUsers] = useState<User[]>([]);
  const [matches, setMatches] = useState<Record<string, MatchScoreResult>>({});
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [query, setQuery] = useState(searchParams.get('search') || '');
  const [department, setDepartment] = useState('All Departments');
  const [year, setYear] = useState('All Years');
  const [availability, setAvailability] = useState('All Statuses');
  const [sortBy, setSortBy] = useState<'match' | 'rating' | 'projects' | 'name'>('match');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState<string | null>(null);

  // Modals
  const [selectedCandidate, setSelectedCandidate] = useState<User | null>(null);
  const [selectedMatchResult, setSelectedMatchResult] = useState<MatchScoreResult | null>(null);
  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [matchDetailsOpen, setMatchDetailsOpen] = useState(false);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q) setQuery(q);
  }, [searchParams]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [usersRes, matchesRes, projectsRes] = await Promise.all([
          api.get<User[]>('/users?limit=100'),
          api.get<MatchScoreResult[]>('/matches'),
          api.get<Project[]>('/opportunities?limit=100'),
        ]);

        if (usersRes.success && usersRes.data) setUsers(usersRes.data);
        if (matchesRes.success && matchesRes.data) {
          const map: Record<string, MatchScoreResult> = {};
          matchesRes.data.forEach((m) => {
            map[m.user.id] = m;
          });
          setMatches(map);
        }
        if (projectsRes.success && projectsRes.data) setProjects(projectsRes.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [user?.id]);

  // Aggregate all unique skills across students
  const allSkills = useMemo(() => {
    const s = new Set<string>();
    users.forEach((u) => u.skills.forEach((skill) => s.add(skill)));
    return Array.from(s).slice(0, 15);
  }, [users]);

  // Filter and sort candidates
  const filteredStudents = useMemo(() => {
    return users
      .filter((u) => u.id !== user?.id && u.role !== 'ADMIN')
      .filter((u) => {
        if (query.trim()) {
          const q = query.toLowerCase();
          const matchesName = u.name.toLowerCase().includes(q);
          const matchesDept = u.department.toLowerCase().includes(q);
          const matchesSkills = u.skills.some((s) => s.toLowerCase().includes(q));
          const matchesInterests = u.interests.some((i) => i.toLowerCase().includes(q));
          const matchesBio = u.bio.toLowerCase().includes(q);
          if (!matchesName && !matchesDept && !matchesSkills && !matchesInterests && !matchesBio) {
            return false;
          }
        }
        if (department !== 'All Departments') {
          const deptFilter = department.toLowerCase();
          const userDept = (u.department || '').toLowerCase();
          if (userDept !== deptFilter && !userDept.includes(deptFilter) && !deptFilter.includes(userDept)) {
            return false;
          }
        }
        if (year !== 'All Years' && u.year?.toString() !== year) return false;
        if (availability !== 'All Statuses' && u.availability !== availability) return false;
        if (selectedSkillFilter && !u.skills.includes(selectedSkillFilter)) return false;
        return true;
      })
      .sort((a, b) => {
        const scoreA = matches[a.id]?.score || 50;
        const scoreB = matches[b.id]?.score || 50;

        if (sortBy === 'match') return scoreB - scoreA;
        if (sortBy === 'rating') return (b.stats?.rating || 0) - (a.stats?.rating || 0);
        if (sortBy === 'projects') {
          return (
            ((b.stats?.completedProjects || 0) + (b.stats?.collaborationCount || 0)) -
            ((a.stats?.completedProjects || 0) + (a.stats?.collaborationCount || 0))
          );
        }
        return a.name.localeCompare(b.name);
      });
  }, [users, user?.id, query, department, year, availability, selectedSkillFilter, sortBy, matches]);

  return (
    <div id="discover-page" className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-brand-700 uppercase tracking-wider mb-1">
          <Compass size={14} />
          <span>Interdisciplinary Student Directory</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          Discover Students Across Departments
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl mt-1">
          Search verified university talent. Compare skillsets, review campus reputation, and send structured collaboration requests.
        </p>
      </div>

      {/* Frosted Glass Filter and Search Bar */}
      <div className="p-6 rounded-xl bg-white/25 hover:bg-white/30  border border-white/30 shadow-sm space-y-4 transition-all">
        {/* Search input */}
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            id="discover-search-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchParams(e.target.value ? { search: e.target.value } : {});
            }}
            placeholder="Search by student name, technical skill (e.g. Figma, Python), or department..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white/40 focus:bg-white/70  border border-white/35 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500/50 text-slate-900 placeholder:text-slate-500 font-semibold shadow-inner transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchParams({});
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Dropdowns Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Department
            </label>
            <select
              id="filter-department-select"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-xs font-bold bg-white/40 focus:bg-white/70  border border-white/35 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40 text-slate-800"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Academic Year
            </label>
            <select
              id="filter-year-select"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full px-3 py-2 text-xs font-bold bg-white/40 focus:bg-white/70  border border-white/35 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40 text-slate-800"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Availability
            </label>
            <select
              id="filter-availability-select"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3 py-2 text-xs font-bold bg-white/40 focus:bg-white/70  border border-white/35 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40 text-slate-800"
            >
              {AVAILABILITIES.map((a) => (
                <option key={a} value={a}>
                  {a.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Sort By
            </label>
            <select
              id="filter-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3 py-2 text-xs font-bold bg-white/40 focus:bg-white/70  border border-white/35 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/40 text-slate-800"
            >
              <option value="match">Highest Match Score</option>
              <option value="rating">Highest Campus Rating</option>
              <option value="projects">Most Collaborations</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Quick Skill Filter Pills */}
        <div className="pt-3 border-t border-slate-200/70 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider shrink-0 mr-1">
            Skills:
          </span>
          <button
            type="button"
            onClick={() => setSelectedSkillFilter(null)}
            className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 ${
              selectedSkillFilter === null
                ? 'bg-brand-600 text-white shadow-xs'
                : 'bg-white/30 text-slate-700 hover:bg-white/50 border border-white/35'
            }`}
          >
            All Skills
          </button>
          {allSkills.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSelectedSkillFilter(selectedSkillFilter === s ? null : s)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                selectedSkillFilter === s
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'bg-white/30 text-slate-700 hover:bg-white/50 border border-white/35'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-slate-600 font-bold px-1">
        <span>Showing {filteredStudents.length} verified student profiles</span>
        {(query || department !== 'All Departments' || year !== 'All Years' || availability !== 'All Statuses' || selectedSkillFilter) && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDepartment('All Departments');
              setYear('All Years');
              setAvailability('All Statuses');
              setSelectedSkillFilter(null);
              setSearchParams({});
            }}
            className="text-brand-700 hover:text-brand-800 hover:underline font-semibold"
          >
            Reset all filters
          </button>
        )}
      </div>

      {/* Students Frosted Glass Grid */}
      {filteredStudents.length === 0 ? (
        <div className="p-12 text-center bg-white/25  rounded-xl border border-white/30 space-y-3 shadow-sm">
          <Users size={36} className="mx-auto text-slate-400" />
          <h3 className="text-base font-semibold text-slate-900">No students matched your criteria</h3>
          <p className="text-xs text-slate-600 font-medium max-w-sm mx-auto">
            Try loosening your department or skill filters to find other collaborators across campus.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStudents.map((student) => {
            const matchInfo = matches[student.id];
            const isOnline = isUserOnline(student.id);

            return (
              <div
                key={student.id}
                className="p-6 rounded-xl bg-white/25 hover:bg-white/35  border border-white/30 hover:border-white/50 shadow-sm hover:shadow-sm transition-all duration-300  flex flex-col justify-between"
              >
                <div>
                  {/* Top card header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <UserAvatar
                          src={student.avatar}
                          name={student.name}
                          role={student.role}
                          id={student.id}
                          showBadge={isOnline}
                          className="w-12 h-12 rounded-lg border border-white/40 shadow-xs"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Link
                            to={`/profile/${student.id}`}
                            className="font-semibold text-slate-900 hover:text-brand-700 transition-colors text-sm sm:text-base leading-tight"
                          >
                            {student.name}
                          </Link>
                          <TrustBadge verified={student.verified} size="sm" showLabel={false} />
                        </div>
                        <p className="text-xs text-slate-600 font-semibold mt-0.5">
                          {student.department} • {student.year}
                        </p>
                      </div>
                    </div>

                    {matchInfo && (
                      <MatchBadge
                        score={matchInfo.score}
                        reasons={matchInfo.reasons}
                        onClick={() => {
                          setSelectedCandidate(student);
                          setSelectedMatchResult(matchInfo);
                          setMatchDetailsOpen(true);
                        }}
                      />
                    )}
                  </div>

                  {/* Availability Badge */}
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border  ${
                        student.availability === 'AVAILABLE'
                          ? 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30'
                          : student.availability === 'OPEN_FOR_PROJECTS'
                          ? 'bg-brand-500/15 text-brand-900 border-brand-400/30'
                          : 'bg-white/40 text-slate-700 border-white/30'
                      }`}
                    >
                      {student.availability.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <div className="flex items-center gap-1 text-xs text-slate-700 font-bold">
                      <Star size={12} className="text-amber-500 fill-amber-500" />
                      <span className="font-semibold text-slate-900">
                        {student.stats?.reviewCount ? student.stats.rating : 'New'}
                      </span>
                      <span className="text-slate-500 font-medium">
                        ({student.stats?.reviewCount || 0})
                      </span>
                    </div>
                  </div>

                  {/* Bio */}
                  <p className="text-xs text-slate-700 font-medium line-clamp-2 mt-2.5 leading-relaxed">
                    {student.bio}
                  </p>

                  {/* Skills tags */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {student.skills.slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="text-[11px] px-2.5 py-0.5 rounded-lg bg-white/40  text-slate-800 font-bold border border-white/35 shadow-2xs"
                      >
                        {s}
                      </span>
                    ))}
                    {student.skills.length > 4 && (
                      <span className="text-[11px] px-1.5 py-0.5 text-slate-500 font-bold">
                        +{student.skills.length - 4}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card footer CTA */}
                <div className="mt-5 pt-3.5 border-t border-white/20 flex items-center justify-between gap-2.5">
                  <Link
                    to={`/profile/${student.id}`}
                    className="flex-1 py-2 text-center text-xs font-bold text-slate-800 bg-white/30 hover:bg-white/50  border border-white/35 rounded-xl transition-all shadow-xs"
                  >
                    View Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCandidate(student);
                      setInterestModalOpen(true);
                    }}
                    className="flex-1 py-2 text-center text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-sm transition-all "
                  >
                    Express Interest
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
          onSuccess={() => {}}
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
    </div>
  );
};
