import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Users,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ArrowRightLeft,
  UserPlus,
  Search,
  BarChart3,
  ShieldCheck,
  History,
  Lock,
  Calendar,
  Clock,
  Settings,
  X,
  Check,
} from 'lucide-react';
import { api } from '../../api/client';
import { UserAvatar } from '../../components/common/UserAvatar';
import { CounsellingAuditLog, CounsellingAssignmentHistoryEntry } from '../../shared/types';

export default function AdminCounselling() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [professors, setProfessors] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<CounsellingAuditLog[]>([]);

  const [activeTab, setActiveTab] = useState<'ALLOCATION' | 'ANALYTICS' | 'HISTORY'>('ALLOCATION');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Allocation Filter & Bulk Selection State
  const [studentSearch, setStudentSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [allocationFilter, setAllocationFilter] = useState<'ALL' | 'UNASSIGNED' | 'ASSIGNED'>('ALL');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [targetProfessorId, setTargetProfessorId] = useState<string>('');
  const [assignReason, setAssignReason] = useState('');
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [autoDistributing, setAutoDistributing] = useState(false);

  // Max Capacity Config State
  const [maxPerProfInput, setMaxPerProfInput] = useState<number>(15);
  const [savingConfig, setSavingConfig] = useState(false);

  // Transfer Student Modal State
  const [transferStudent, setTransferStudent] = useState<any | null>(null);
  const [transferNewProfId, setTransferNewProfId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  const loadAdminCounsellingData = async () => {
    setLoading(true);
    try {
      const res = await api.get<any>('/counselling/admin/analytics');
      if (res.success && res.data) {
        setAnalytics(res.data.analytics);
        setStudents(res.data.students || []);
        setProfessors(res.data.professors || []);
        setAuditLogs(res.data.auditLogs || []);
        setMaxPerProfInput(res.data.analytics?.maxStudentsPerProfessor || 15);
        if (!targetProfessorId && res.data.professors?.length > 0) {
          setTargetProfessorId(res.data.professors[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load admin counselling data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminCounsellingData();
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 5000);
  };

  const departments = useMemo(() => {
    const s = new Set<string>();
    students.forEach((stu) => {
      if (stu.department) s.add(stu.department);
    });
    return ['ALL', ...Array.from(s)];
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (allocationFilter === 'UNASSIGNED' && s.assignedProfessorId) return false;
      if (allocationFilter === 'ASSIGNED' && !s.assignedProfessorId) return false;
      if (deptFilter !== 'ALL' && s.department !== deptFilter) return false;
      if (studentSearch.trim()) {
        const q = studentSearch.toLowerCase();
        const matchName = s.name?.toLowerCase().includes(q);
        const matchUsn = (s.usn || s.studentId || '').toLowerCase().includes(q);
        const matchDept = s.department?.toLowerCase().includes(q);
        const matchProf = (s.assignedProfessorName || '').toLowerCase().includes(q);
        if (!matchName && !matchUsn && !matchDept && !matchProf) return false;
      }
      return true;
    });
  }, [students, allocationFilter, deptFilter, studentSearch]);

  const toggleSelectStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredStudents.map((s) => s.id);
    const allSelected = filteredIds.every((id) => selectedStudentIds.includes(id));
    if (allSelected) {
      setSelectedStudentIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedStudentIds(Array.from(new Set([...selectedStudentIds, ...filteredIds])));
    }
  };

  const handleBulkOrIndividualAssign = async (customStudentIds?: string[], customProfId?: string) => {
    const idsToAssign = customStudentIds || selectedStudentIds;
    const profIdToUse = customProfId || targetProfessorId;
    if (idsToAssign.length === 0 || !profIdToUse) {
      showToast('error', 'Please select at least one student and a target professor.');
      return;
    }

    setSubmittingBulk(true);
    try {
      const res = await api.post<any>('/counselling/admin/assign', {
        studentIds: idsToAssign,
        professorId: profIdToUse,
        reason: assignReason || 'Assigned via College Admin Counselling Allocation',
      });

      if (res.success && res.data) {
        const assignedCount = res.data.assigned?.length || 0;
        const skippedCount = res.data.skipped?.length || 0;
        setSelectedStudentIds([]);
        setAssignReason('');
        showToast(
          assignedCount > 0 ? 'success' : 'error',
          `Assigned ${assignedCount} student(s). ${
            skippedCount > 0 ? `(${skippedCount} skipped: ${res.data.skipped[0]?.reason})` : ''
          }`
        );
        await loadAdminCounsellingData();
      } else {
        showToast('error', res.error?.message || 'Allocation failed.');
      }
    } catch (e) {
      showToast('error', 'Network error assigning students.');
    } finally {
      setSubmittingBulk(false);
    }
  };

  const handleAutoDistribute = async () => {
    setAutoDistributing(true);
    try {
      const res = await api.post<any>('/counselling/admin/auto-distribute', {});
      if (res.success && res.data) {
        showToast(
          'success',
          `Automatic Distribution Complete: Allocated ${res.data.assignedCount} unassigned student(s) across available professors (Max ${analytics?.maxStudentsPerProfessor || 15}/professor).`
        );
        await loadAdminCounsellingData();
      } else {
        showToast('error', res.error?.message || 'Automatic distribution failed.');
      }
    } catch (e) {
      showToast('error', 'Error running automatic distribution.');
    } finally {
      setAutoDistributing(false);
    }
  };

  const handleSaveMaxCapacity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await api.put<any>('/counselling/admin/config', {
        maxStudentsPerProfessor: maxPerProfInput,
      });
      if (res.success) {
        showToast('success', `Maximum student allocation per professor updated to ${maxPerProfInput}.`);
        await loadAdminCounsellingData();
      }
    } catch (e) {
      showToast('error', 'Failed to update configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferStudent || !transferNewProfId) return;
    setSubmittingTransfer(true);
    try {
      const res = await api.post<any>('/counselling/admin/transfer', {
        studentId: transferStudent.id,
        newProfessorId: transferNewProfId,
        reason: transferReason || 'Transferred by Institution Administrator',
      });
      if (res.success) {
        setTransferStudent(null);
        setTransferReason('');
        showToast('success', `Successfully transferred ${transferStudent.name} to new faculty counsellor.`);
        await loadAdminCounsellingData();
      } else {
        showToast('error', res.error?.message || 'Transfer could not be completed.');
      }
    } catch (e) {
      showToast('error', 'Error transferring student.');
    } finally {
      setSubmittingTransfer(false);
    }
  };

  if (loading && !analytics) {
    return (
      <div className="p-12 text-center bg-white  rounded-xl border border-slate-200 text-sm font-bold text-slate-600">
        Loading Institutional Counselling Allocation & Analytics...
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header Hero Banner */}
      <div className="bg-gradient-to-br from-brand-950 via-brand-900 to-slate-900 border border-brand-800/30 rounded-xl p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/20 border border-brand-400/30 text-brand-200 text-xs font-semibold uppercase tracking-wider mb-3">
              <Building2 className="w-3.5 h-3.5 text-brand-300" />
              <span>College Admin Portal • Counselling Governance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Faculty Counselling Allocation & Campus Analytics
            </h1>
            <p className="text-brand-100/85 text-xs sm:text-sm mt-1.5 max-w-2xl font-medium">
              Allocate ~{analytics?.maxStudentsPerProfessor || 15} students per professor individually, in bulk, or via automatic load-balanced distribution. Monitor campus-wide session completion and follow-up compliance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleAutoDistribute}
              disabled={autoDistributing || (analytics?.unassignedStudentsCount || 0) === 0}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-400 hover:to-brand-500 text-white text-xs sm:text-sm font-semibold shadow-lg transition-all disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>
                {autoDistributing
                  ? 'Distributing Students...'
                  : `Auto-Distribute Unassigned (${analytics?.unassignedStudentsCount || 0})`}
              </span>
            </button>
          </div>
        </div>

        {/* Key Institutional Counselling KPIs */}
        <div className="dashboard-metrics grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mt-6 pt-5 border-t border-white/15 text-xs">
          <div className="px-3 py-1">
            <span className="text-brand-200 font-medium block">Faculty</span>
            <p className="text-xl font-semibold text-white mt-0.5">
              {analytics?.totalProfessorsParticipating || 0}
              <span className="text-xs font-normal text-brand-200"> / {analytics?.totalFacultyCount ?? 0}</span>
            </p>
          </div>
          <div className="px-3 py-1">
            <span className="text-brand-200 font-medium block">Assigned</span>
            <p className="text-xl font-semibold text-white mt-0.5">{analytics?.assignedStudentsCount || 0}</p>
          </div>
          <div className="px-3 py-1">
            <span className="text-brand-200 font-medium block">Unassigned</span>
            <p className="text-xl font-semibold text-[#c8f084] mt-0.5">{analytics?.unassignedStudentsCount || 0}</p>
          </div>
          <div className="px-3 py-1">
            <span className="text-brand-200 font-medium block">Open Slots</span>
            <p className="text-xl font-semibold text-white mt-0.5">{analytics?.availableCapacity || 0}</p>
          </div>
          <div className="px-3 py-1">
            <span className="text-brand-200 font-medium block">Sessions</span>
            <p className="text-xl font-semibold text-white mt-0.5">
              {analytics?.completedSessionsCount || 0}
              <span className="text-xs font-normal text-brand-200"> / {analytics?.pendingSessionsCount || 0} pend.</span>
            </p>
          </div>
          <div className="px-3 py-1">
            <span className="text-brand-200 font-medium block">Overdue</span>
            <p className="text-xl font-semibold text-white mt-0.5">{analytics?.overdueFollowUpsCount || 0}</p>
          </div>
        </div>
      </div>

      {/* Notice Toast */}
      {notice && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs sm:text-sm font-semibold ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)} className="p-1 rounded hover:bg-black/5">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex bg-[#fffefa] p-1.5 rounded-xl border border-[#d5d9cc] gap-1.5 overflow-x-auto no-scrollbar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ALLOCATION'}
          onClick={() => setActiveTab('ALLOCATION')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'ALLOCATION' ? 'bg-brand-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Allocation & Transfers</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ANALYTICS'}
          onClick={() => setActiveTab('ANALYTICS')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'ANALYTICS' ? 'bg-brand-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Analytics</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'HISTORY'}
          onClick={() => setActiveTab('HISTORY')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'HISTORY' ? 'bg-brand-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Audit History</span>
        </button>
      </div>

      {/* TAB 1: STUDENT ALLOCATION & TRANSFER MANAGER */}
      {activeTab === 'ALLOCATION' && (
        <div className="space-y-7">
          {/* Professor Capacity Cards + Max Limit Config */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Faculty Counsellor Capacity & Cohort Load</h2>
                <p className="text-xs text-slate-600 font-medium">
                  Default maximum allocation is {analytics?.maxStudentsPerProfessor || 15} students per professor
                </p>
              </div>

              <form onSubmit={handleSaveMaxCapacity} className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-700">Max Students / Professor:</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={maxPerProfInput}
                  onChange={(e) => setMaxPerProfInput(Number(e.target.value))}
                  className="w-16 px-2.5 py-1.5 rounded-xl bg-white/65 border border-white/50 text-xs font-semibold text-slate-900 text-center"
                />
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Update Cap
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {professors.map((prof) => {
                const pct = Math.min(100, Math.round((prof.assignedCount / prof.maxCapacity) * 100));
                const isFull = prof.assignedCount >= prof.maxCapacity;
                return (
                  <div
                    key={prof.id}
                    className="p-4 rounded-lg bg-white/40 border border-slate-200 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        src={prof.avatar}
                        name={prof.name}
                        role={prof.role}
                        id={prof.id}
                        className="w-11 h-11 rounded-lg border border-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{prof.name}</p>
                        <p className="text-[11px] text-slate-600 font-semibold truncate">{prof.department}</p>
                        <p className="text-[10px] font-mono text-brand-800 font-bold">{prof.facultyId}</p>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-bold mb-1">
                        <span className="text-slate-700">
                          Assigned: <strong className="text-slate-900">{prof.assignedCount}</strong> / {prof.maxCapacity}
                        </span>
                        <span className={isFull ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                          {prof.availableSlots} {prof.availableSlots === 1 ? 'slot' : 'slots'} available
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isFull ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bulk & Individual Student Assignment Workspace */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/25">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Individual & Bulk Student Counselling Assignment
                </h3>
                <p className="text-xs text-slate-600 font-medium">
                  Select students below to assign them in bulk, or use the row actions to assign or transfer individual students
                </p>
              </div>

              {/* Bulk Assignment Action Bar */}
              <div className="flex flex-wrap items-center gap-2.5 bg-brand-500/10 border border-brand-400/30 p-3 rounded-lg">
                <span className="text-xs font-semibold text-brand-950 px-2">
                  {selectedStudentIds.length} Selected
                </span>
                <select
                  value={targetProfessorId}
                  onChange={(e) => setTargetProfessorId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                >
                  {professors.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.assignedCount}/{p.maxCapacity} assigned)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={selectedStudentIds.length === 0 || submittingBulk}
                  onClick={() => handleBulkOrIndividualAssign()}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  {submittingBulk ? 'Assigning...' : `Assign Selected (${selectedStudentIds.length})`}
                </button>
              </div>
            </div>

            {/* Filters Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search student by name, USN, department, or assigned professor..."
                  className="w-full pl-10 pr-4 py-2 text-xs bg-white/50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                />
              </div>

              <div className="sm:col-span-4">
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold bg-white/50 border border-slate-200 rounded-xl text-slate-800"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d === 'ALL' ? 'All Departments' : d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3 flex gap-1.5">
                {(['ALL', 'UNASSIGNED', 'ASSIGNED'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setAllocationFilter(mode)}
                    className={`flex-1 py-2 rounded-xl text-[11px] font-semibold transition-all ${
                      allocationFilter === mode
                        ? 'bg-slate-900 text-white'
                        : 'bg-white/40 text-slate-700 hover:bg-white/60 border border-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Students Allocation Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white/30">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-white/40 text-slate-700 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={
                          filteredStudents.length > 0 &&
                          filteredStudents.every((s) => selectedStudentIds.includes(s.id))
                        }
                        onChange={toggleSelectAllFiltered}
                        className="w-4 h-4 rounded border-slate-300 text-brand-600"
                      />
                    </th>
                    <th className="py-3 px-4">Student & USN</th>
                    <th className="py-3 px-4">Department & Sem</th>
                    <th className="py-3 px-4">CGPA & Attendance</th>
                    <th className="py-3 px-4">Assigned Faculty Counsellor</th>
                    <th className="py-3 px-4 text-right">Allocation Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/25">
                  {filteredStudents.map((stu) => {
                    const isSelected = selectedStudentIds.includes(stu.id);
                    return (
                      <tr
                        key={stu.id}
                        className={`hover:bg-white/45 transition-colors ${isSelected ? 'bg-brand-500/10' : ''}`}
                      >
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectStudent(stu.id)}
                            className="w-4 h-4 rounded border-slate-300 text-brand-600"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              src={stu.avatar}
                              name={stu.name}
                              role={stu.role}
                              id={stu.id}
                              className="w-8 h-8 rounded-xl"
                            />
                            <div>
                              <p className="font-semibold text-slate-900">{stu.name}</p>
                              <span className="font-mono text-[10px] font-bold text-brand-800">
                                {stu.usn || stu.studentId}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-800">{stu.department}</p>
                          <p className="text-[10px] text-slate-500 font-semibold">
                            Year {stu.year || 3} • Sem {stu.semester || 5}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900">{stu.cgpa != null ? `${stu.cgpa.toFixed(2)} CGPA` : '—'}</span>
                          <span className="mx-1.5 text-slate-400">•</span>
                          <span
                            className={`font-bold ${
                              stu.attendancePercentage != null && stu.attendancePercentage < 75 ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {stu.attendancePercentage != null ? `${stu.attendancePercentage}% Att` : '—'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {stu.assignedProfessorName ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-950 border border-emerald-400/30 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              {stu.assignedProfessorName}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-950 border border-amber-400/40 font-semibold">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {stu.assignedProfessorId ? (
                            <button
                              type="button"
                              onClick={() => {
                                setTransferStudent(stu);
                                const otherProf = professors.find((p) => p.id !== stu.assignedProfessorId);
                                setTransferNewProfId(otherProf?.id || professors[0]?.id || '');
                                setTransferReason('');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/60 hover:bg-white text-slate-800 border border-white/50 font-semibold text-[11px] shadow-2xs"
                            >
                              <ArrowRightLeft className="w-3 h-3 text-brand-600" />
                              <span>Transfer</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleBulkOrIndividualAssign([stu.id], targetProfessorId)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-[11px] shadow-2xs"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>Assign to Selected Prof</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COUNSELLING ANALYTICS & DEPARTMENT BREAKDOWN */}
      {activeTab === 'ANALYTICS' && (
        <div className="space-y-7">
          {/* Privacy Governance Banner */}
          <div className="p-4 rounded-lg bg-slate-900/90 text-white border border-white/20 flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <span className="font-semibold text-amber-300 uppercase tracking-wider block text-[10px]">
                  Confidentiality & Role-Based Access Governance
                </span>
                <p className="text-slate-200 font-medium">
                  Aggregate counselling metrics are visible to College Administration. Individual confidential counselling notes remain strictly restricted to the assigned faculty counsellor.
                </p>
              </div>
            </div>
          </div>

          {/* Professor-wise Session & Follow-up Performance */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">
              Faculty Counsellor Cohort & Session Analytics
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white/35">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-white/40 text-slate-700 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Professor</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Assigned Students</th>
                    <th className="py-3 px-4">Available Slots</th>
                    <th className="py-3 px-4">Completed Sessions</th>
                    <th className="py-3 px-4">Pending Sessions</th>
                    <th className="py-3 px-4">Students Needing Follow-Up</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/25">
                  {(analytics?.professorBreakdown || []).map((pb: any) => (
                    <tr key={pb.professorId} className="hover:bg-white/45">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{pb.professorName}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700">{pb.department}</td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-brand-900 bg-brand-500/15 px-2.5 py-0.5 rounded-full">
                          {pb.assignedCount} / {pb.maxCapacity}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-emerald-700">{pb.availableSlots}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{pb.completedSessions}</td>
                      <td className="py-3.5 px-4 font-bold text-amber-700">{pb.pendingSessions}</td>
                      <td className="py-3.5 px-4">
                        {pb.followUpNeededCount > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-900 font-semibold">
                            {pb.followUpNeededCount} Flagged
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-bold">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Department-Wise Allocation Statistics */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Department-Wise Counselling Allocation Statistics</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(analytics?.departmentStats || []).map((ds: any) => {
                const cov =
                  ds.totalStudents > 0 ? Math.round((ds.assignedStudents / ds.totalStudents) * 100) : 100;
                return (
                  <div
                    key={ds.department}
                    className="p-4 rounded-lg bg-white/40 border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">{ds.department}</span>
                      <span className="text-xs font-semibold text-brand-800 bg-brand-500/15 px-2 py-0.5 rounded-lg">
                        {cov}% Allocated
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-white/40 p-2.5 rounded-xl">
                      <div>
                        <span className="text-slate-500 font-bold block">Total</span>
                        <span className="font-semibold text-slate-900">{ds.totalStudents}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-bold block">Assigned</span>
                        <span className="font-semibold text-emerald-700">{ds.assignedStudents}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-bold block">Unassigned</span>
                        <span className="font-semibold text-amber-700">{ds.unassignedStudents}</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 font-semibold">
                      Completed Counselling Sessions: <strong className="text-slate-900">{ds.completedSessions}</strong>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ASSIGNMENT HISTORY & SECURITY AUDIT TRAIL */}
      {activeTab === 'HISTORY' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
          {/* Assignment & Transfer History */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-brand-600" />
              <span>Student Assignment & Transfer History</span>
            </h3>
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {(analytics?.recentAssignmentHistory || []).map((h: CounsellingAssignmentHistoryEntry) => (
                <div key={h.id} className="p-3.5 rounded-lg bg-white/40 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{h.studentName || h.studentId}</span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-brand-500/15 text-brand-900">
                      {h.action}
                    </span>
                  </div>
                  <p className="text-slate-700 font-semibold">
                    {h.previousProfessorName
                      ? `Transferred from ${h.previousProfessorName} → ${h.newProfessorName}`
                      : `Assigned to ${h.newProfessorName}`}
                  </p>
                  {h.reason && <p className="text-[11px] text-slate-600 italic">"{h.reason}"</p>}
                  <p className="text-[10px] text-slate-500">
                    By {h.assignedByName} • {new Date(h.timestamp).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Sensitive Record Access & Modification Audit Trail */}
          <div className="bg-white  rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>Sensitive Record Security Audit Trail</span>
            </h3>
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3.5 rounded-lg bg-white/40 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-slate-900 bg-white/70 px-2 py-0.5 rounded-md">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-800 font-semibold">{log.details}</p>
                  <p className="text-[10px] text-slate-600">
                    Actor: <strong>{log.actorName}</strong> ({log.actorRole})
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TRANSFER STUDENT MODAL */}
      {transferStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60  p-4">
          <div className="bg-white  border border-white/50 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-semibold text-slate-900">Transfer Student Between Professors</h3>
              <button type="button" onClick={() => setTransferStudent(null)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmTransfer} className="space-y-4 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-100 border border-slate-200 space-y-1">
                <p className="font-semibold text-slate-900">
                  {transferStudent.name} ({transferStudent.usn})
                </p>
                <p className="text-slate-600">
                  Current Counsellor: <strong>{transferStudent.assignedProfessorName}</strong>
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase mb-1.5">
                  New Faculty Counsellor
                </label>
                <select
                  required
                  value={transferNewProfId}
                  onChange={(e) => setTransferNewProfId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl font-bold text-slate-900"
                >
                  {professors
                    .filter((p) => p.id !== transferStudent.assignedProfessorId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.department}) — {p.assignedCount}/{p.maxCapacity} assigned
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 uppercase mb-1.5">
                  Reason for Transfer (Recorded in Assignment History)
                </label>
                <textarea
                  rows={3}
                  required
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-medium"
                  placeholder="e.g. Departmental realignment or research domain match..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setTransferStudent(null)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTransfer}
                  className="px-5 py-2 rounded-xl font-semibold text-white bg-brand-600 hover:bg-brand-700"
                >
                  {submittingTransfer ? 'Transferring...' : 'Confirm Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
