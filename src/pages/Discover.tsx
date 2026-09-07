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
          api.get<User[]>('/users'),
          api.get<MatchScoreResult[]>('/matches'),
          api.get<Project[]>('/opportunities'),
        ]);

        if (usersRes.success && usersRes.data) setUsers(usersRes.data);
        if (projectsRes.success && projectsRes.data) {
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
        if (department !== 'All Departments' && u.department !== department) return false;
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
        if (sortBy === 'projects') return (b.stats?.collaborationsCompleted || 0) - (a.stats?.collaborationsCompleted || 0);
        return a.name.localeCompare(b.name);
      });
  }, [users, user?.id, query, department, year, availability, selectedSkillFilter, sortBy, matches]);

  return (
    <div id="discover-page" className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB] uppercase tracking-wider mb-1">
          <Compass size={14} />
          <span>Interdisciplinary Student Directory</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
          Discover Students Across Departments
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl mt-1">
          Search verified university talent. Compare skillsets, review campus reputation, and send structured collaboration requests.
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm space-y-4">
        {/* Search input */}
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="discover-search-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchParams(e.target.value ? { search: e.target.value } : {});
            }}
            placeholder="Search by student name, technical skill (e.g. Figma, Python), or department..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-1 focus:ring-[#2563EB] focus:border-[#2563EB] text-[#1E293B]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchParams({});
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Dropdowns Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-1.5">
              Department
            </label>
            <select
              id="filter-department-select"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-1.5">
              Academic Year
            </label>
            <select
              id="filter-year-select"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-1.5">
              Availability
            </label>
            <select
              id="filter-availability-select"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
            >
              {AVAILABILITIES.map((a) => (
                <option key={a} value={a}>
                  {a.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-1.5">
              Sort By
            </label>
            <select
              id="filter-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
            >
              <option value="match">Highest Match Score</option>
              <option value="rating">Highest Campus Rating</option>
              <option value="projects">Most Collaborations</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Quick Skill Filter Pills */}
        <div className="pt-3 border-t border-[#F1F5F9] flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider shrink-0 mr-1">
            Skills:
          </span>
          <button
            type="button"
            onClick={() => setSelectedSkillFilter(null)}
            className={`text-xs px-2.5 py-1 rounded-md border shrink-0 transition-colors font-medium ${
              selectedSkillFilter === null
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            All Skills
          </button>
          {allSkills.map((sk) => (
            <button
              key={sk}
              type="button"
              onClick={() => setSelectedSkillFilter(sk === selectedSkillFilter ? null : sk)}
              className={`text-xs px-2.5 py-1 rounded-md border shrink-0 transition-colors font-medium ${
                selectedSkillFilter === sk
                  ? 'bg-[#EFF6FF] text-[#2563EB] border-blue-300'
                  : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              {sk}
            </button>
          ))}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-[#64748B] font-medium">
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
            className="text-[#2563EB] hover:underline font-semibold"
          >
            Reset all filters
          </button>
        )}
      </div>

      {/* Students Grid */}
      {filteredStudents.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-[#E2E8F0] space-y-3 shadow-sm">
          <Users size={36} className="mx-auto text-slate-300" />
          <h3 className="text-base font-bold text-[#0F172A]">No students matched your criteria</h3>
          <p className="text-xs text-[#64748B] max-w-sm mx-auto">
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
                className="p-5 rounded-xl bg-white border border-[#E2E8F0] hover:border-slate-300 shadow-sm transition-all flex flex-col justify-between"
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
                          className="w-12 h-12 rounded-lg"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Link
                            to={`/profile/${student.id}`}
                            className="font-bold text-[#0F172A] hover:text-[#2563EB] transition-colors text-sm sm:text-base"
                          >
                            {student.name}
                          </Link>
                          <TrustBadge size="sm" showLabel={false} />
                        </div>
                        <p className="text-xs text-[#64748B] font-medium">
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
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                        student.availability === 'AVAILABLE'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : student.availability === 'OPEN_FOR_PROJECTS'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {student.availability.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-slate-300">•</span>
                    <div className="flex items-center gap-1 text-xs text-[#64748B]">
                      <Star size={12} className="text-[#F59E0B] fill-[#F59E0B]" />
                      <span className="font-bold text-[#0F172A]">{student.stats?.rating || 4.9}</span>
                      <span>({student.stats?.reviewCount || 4})</span>
                    </div>
                  </div>

                  {/* Bio */}
                  <p className="text-xs text-[#475569] line-clamp-2 mt-2 leading-relaxed">
                    {student.bio}
                  </p>

                  {/* Skills tags */}
                  <div className="mt-3 flex flex-wrap gap-1">
                    {student.skills.slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="text-[11px] px-2 py-0.5 rounded bg-[#F1F5F9] text-[#475569] font-medium"
                      >
                        {s}
                      </span>
                    ))}
                    {student.skills.length > 4 && (
                      <span className="text-[11px] px-1 py-0.5 text-[#94A3B8] font-medium">
                        +{student.skills.length - 4}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card footer CTA */}
                <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <Link
                    to={`/profile/${student.id}`}
                    className="flex-1 py-1.5 text-center text-xs font-medium text-[#1E293B] border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-md transition-colors"
                  >
                    View Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCandidate(student);
                      setInterestModalOpen(true);
                    }}
                    className="flex-1 py-1.5 text-center text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md shadow-sm transition-all"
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
          onSuccess={() => {
            // refresh data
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
    </div>
  );
};
