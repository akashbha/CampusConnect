import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  BarChart2,
  TrendingUp,
  Search,
  RefreshCw,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { User, Report } from '../shared/types';
import { TrustBadge } from '../components/common/TrustBadge';
import { UserAvatar } from '../components/common/UserAvatar';
import { Modal } from '../components/common/Modal';

interface ConfirmActionState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  run: () => Promise<void>;
}

export const Admin: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'USERS' | 'REPORTS' | 'ANALYTICS'>('USERS');
  const [actionSuccess, setActionSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const showSuccess = (msg: string) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(''), 3500);
  };

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes, reportsRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get<User[]>('/admin/users'),
        api.get<Report[]>('/reports'),
      ]);

      const failed = [statsRes, usersRes, reportsRes].find((r) => !r.success);
      if (failed) {
        setError(failed.error?.message || 'Some administration data could not be loaded.');
      }

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (usersRes.success && usersRes.data) setUsers(usersRes.data);
      if (reportsRes.success && reportsRes.data) setReports(reportsRes.data);
    } catch {
      setError('Unable to reach the server. Check your connection and retry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  if (user?.role !== 'ADMIN' && user?.role !== 'COLLEGE_ADMIN') {
    return (
      <div className="p-8 sm:p-12 text-center bg-[#fffefa] rounded-xl border border-[#d5d9cc] max-w-lg mx-auto my-8 space-y-2">
        <AlertTriangle size={34} className="mx-auto text-amber-600" />
        <h3 className="text-base font-semibold text-slate-900">Administrator Access Required</h3>
        <p className="text-sm text-slate-600">
          This control portal is restricted to institution and platform administrator accounts.
        </p>
      </div>
    );
  }

  const executeConfirmed = async () => {
    if (!confirmAction) return;
    setBusyAction(true);
    setError('');
    try {
      await confirmAction.run();
      setConfirmAction(null);
    } catch {
      setError('The requested action failed. Please try again.');
    } finally {
      setBusyAction(false);
    }
  };

  const requestToggleVerify = (target: User) => {
    const nextVerified = !target.verified;
    if (!nextVerified) {
      setConfirmAction({
        title: `Revoke trust badge for ${target.name}?`,
        description:
          'Their campus verification badge will be removed across discovery and profiles. They can still sign in to their account.',
        confirmLabel: 'Revoke Badge',
        tone: 'danger',
        run: async () => {
          const res = await api.patch(`/admin/users/${target.id}/verify`, { verified: false });
          if (!res.success) {
            setError(res.error?.message || 'Could not update verification status.');
            return;
          }
          setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, verified: false } : u)));
          showSuccess(`Revoked trust badge for ${target.name}.`);
        },
      });
      return;
    }

    void (async () => {
      setError('');
      const res = await api.patch(`/admin/users/${target.id}/verify`, { verified: true });
      if (!res.success) {
        setError(res.error?.message || 'Could not grant verification badge.');
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, verified: true } : u)));
      showSuccess(`Granted verified badge to ${target.name}.`);
    })();
  };

  const requestToggleSuspend = (target: User) => {
    const suspending = target.status === 'ACTIVE';
    setConfirmAction({
      title: suspending ? `Suspend ${target.name}?` : `Reactivate ${target.name}?`,
      description: suspending
        ? 'Suspending immediately blocks sign-in and invalidates all active sessions and real-time connections until an administrator reactivates this account.'
        : 'This account will be restored to ACTIVE status and allowed to sign in again.',
      confirmLabel: suspending ? 'Suspend Account' : 'Reactivate Account',
      tone: suspending ? 'danger' : 'primary',
      run: async () => {
        const newStatus = suspending ? 'SUSPENDED' : 'ACTIVE';
        const res = await api.patch(`/admin/users/${target.id}/status`, { status: newStatus });
        if (!res.success) {
          setError(res.error?.message || 'Could not update account status.');
          return;
        }
        setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, status: newStatus as any } : u)));
        showSuccess(`Updated ${target.name} to ${newStatus}.`);
      },
    });
  };

  const handleResolveReport = async (reportId: string) => {
    setError('');
    const res = await api.patch(`/reports/${reportId}/resolve`, {
      adminNotes: 'Investigated and resolved by moderator.',
    });
    if (!res.success) {
      setError(res.error?.message || 'Could not resolve report.');
      return;
    }
    setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status: 'RESOLVED' } : r)));
    showSuccess(`Report resolved.`);
  };

  const requestResetData = () => {
    setConfirmAction({
      title: 'Reset demo database?',
      description:
        'All locally created demo users, projects, requests, and messages will be erased and replaced with the initial RVCE seed dataset. This cannot be undone.',
      confirmLabel: 'Reset Demo Data',
      tone: 'danger',
      run: async () => {
        const res = await api.post('/admin/reset-data');
        if (!res.success) {
          setError(res.error?.message || 'Could not reset demo data.');
          return;
        }
        showSuccess('Database restored to fresh campus seed state.');
        await fetchAdminData();
      },
    });
  };

  const deptData = Array.isArray(stats?.departmentDistribution)
    ? stats.departmentDistribution
    : Array.isArray(stats?.deptDistribution)
    ? stats.deptDistribution.map((entry: { department: string; count: number }) => ({
        name: entry.department,
        students: entry.count,
      }))
    : [];

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.department.toLowerCase().includes(q)
    );
  });

  const pendingReportsCount = reports.filter((r) => r.status === 'PENDING').length;

  return (
    <div id="admin-page" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-700 uppercase tracking-wider mb-1">
            <ShieldCheck size={14} />
            <span>Campus Administration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
            Institutional Control Portal
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage verification badges, account access, incident reports, and department analytics.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchAdminData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-[#fffefa] hover:bg-slate-100 border border-[#d5d9cc] rounded-xl transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          {import.meta.env.DEV && (
            <button
              type="button"
              onClick={requestResetData}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors"
              title="Restore seed accounts, projects, and conversations"
            >
              <RotateCcw size={14} />
              Reset Demo Data
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-medium flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-rose-700 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={fetchAdminData} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {actionSuccess && (
        <div role="status" className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* KPI Cards — calm evergreen/ivory hierarchy */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl bg-[#fffefa] border border-[#d5d9cc]">
          <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">Total Users</span>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{loading ? '—' : stats?.totalUsers ?? users.length}</p>
          <span className="text-xs text-slate-600">{stats?.totalStudents ?? users.filter((u) => u.role === 'STUDENT').length} students</span>
        </div>

        <div className="p-4 rounded-xl bg-[#fffefa] border border-[#d5d9cc]">
          <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">Verified Badges</span>
          <p className="text-2xl font-semibold text-brand-900 mt-1">{loading ? '—' : stats?.verifiedUsers ?? users.filter((u) => u.verified).length}</p>
          <span className="text-xs text-slate-600">Trusted accounts</span>
        </div>

        <div className="p-4 rounded-xl bg-[#fffefa] border border-[#d5d9cc]">
          <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">Campus Projects</span>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{loading ? '—' : stats?.totalProjects ?? 0}</p>
          <span className="text-xs text-slate-600">{stats?.activeProjects ?? 0} active now</span>
        </div>

        <div className="p-4 rounded-xl bg-[#fffefa] border border-[#d5d9cc]">
          <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">Accepted Collabs</span>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{loading ? '—' : stats?.collaborationsCompleted ?? 0}</p>
          <span className="text-xs text-slate-600">{stats?.crossDepartmentCollaborations ?? 0} cross-dept</span>
        </div>

        <div className="p-4 rounded-xl bg-[#fffefa] border border-[#d5d9cc] col-span-2 lg:col-span-1">
          <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">Pending Reports</span>
          <p className={`text-2xl font-semibold mt-1 ${pendingReportsCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {loading ? '—' : pendingReportsCount}
          </p>
          <span className="text-xs text-slate-600">{reports.length} total filed</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#d5d9cc] gap-2 overflow-x-auto no-scrollbar text-xs sm:text-sm font-semibold" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'USERS'}
          onClick={() => setActiveTab('USERS')}
          className={`px-4 py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'USERS'
              ? 'border-brand-900 text-brand-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          User Accounts ({users.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'REPORTS'}
          onClick={() => setActiveTab('REPORTS')}
          className={`px-4 py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'REPORTS'
              ? 'border-brand-900 text-brand-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Safety Reports ({pendingReportsCount} pending)
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ANALYTICS'}
          onClick={() => setActiveTab('ANALYTICS')}
          className={`px-4 py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'ANALYTICS'
              ? 'border-brand-900 text-brand-900'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Department Analytics
        </button>
      </div>

      {/* Tab: Users Management */}
      {activeTab === 'USERS' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative w-full sm:flex-1 sm:max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by name, email, department..."
                className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-[#fffefa] border border-[#d5d9cc] rounded-xl focus:outline-none focus:border-brand-600 text-slate-900"
              />
            </div>
            <span className="text-xs text-slate-600 md:hidden">Scroll table sideways to view actions</span>
          </div>

          <div className="rounded-xl bg-[#fffefa] border border-[#d5d9cc] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="bg-slate-50 border-b border-[#d5d9cc] text-slate-700 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">User</th>
                    <th className="p-3.5">Department</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Reputation</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-600">Loading user directory…</td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-600">No accounts matched your filter.</td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3.5">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              src={u.avatar}
                              name={u.name}
                              role={u.role}
                              id={u.id}
                              className="w-8 h-8 rounded-full shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 flex items-center gap-1.5 whitespace-nowrap">
                                {u.name}
                                <TrustBadge verified={u.verified} size="sm" showLabel={false} />
                              </p>
                              <p className="text-[11px] text-slate-600">{u.role.replace(/_/g, ' ')}</p>
                            </div>
                          </div>
                        </td>

                        <td className="p-3.5 text-slate-700 whitespace-nowrap">
                          {u.department}{u.year ? ` • Year ${u.year}` : ''}
                        </td>

                        <td className="p-3.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">{u.email}</td>

                        <td className="p-3.5 text-slate-900 font-semibold whitespace-nowrap">
                          {u.stats?.reviewCount ? `${u.stats.rating} ★` : 'Unrated'} ({u.stats?.collaborationCount || 0})
                        </td>

                        <td className="p-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                              u.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : u.status === 'PENDING_VERIFICATION'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-rose-50 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {u.status.replace(/_/g, ' ')}
                          </span>
                        </td>

                        <td className="p-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => requestToggleVerify(u)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                u.verified
                                  ? 'bg-brand-50 text-brand-900 border-brand-200 hover:bg-brand-100'
                                  : 'bg-[#fffefa] text-slate-700 border-[#d5d9cc] hover:bg-slate-100'
                              }`}
                            >
                              {u.verified ? 'Revoke Badge' : 'Verify'}
                            </button>

                            <button
                              type="button"
                              onClick={() => requestToggleSuspend(u)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                                u.status === 'ACTIVE'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Reports Queue */}
      {activeTab === 'REPORTS' && (
        <div className="rounded-xl bg-[#fffefa] border border-[#d5d9cc] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-slate-50 border-b border-[#d5d9cc] text-slate-700 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Reported User</th>
                  <th className="p-3.5">Reporter</th>
                  <th className="p-3.5">Reason</th>
                  <th className="p-3.5">Details</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-600">
                      No community incident reports filed.
                    </td>
                  </tr>
                ) : (
                  reports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/80">
                      <td className="p-3.5 font-semibold text-slate-900 whitespace-nowrap">{r.reportedUser?.name || r.reportedUserId || '—'}</td>
                      <td className="p-3.5 text-slate-700 whitespace-nowrap">{r.reporter?.name || r.reporterId}</td>
                      <td className="p-3.5 font-semibold text-rose-700 whitespace-nowrap">{r.reason}</td>
                      <td className="p-3.5 text-slate-700 max-w-xs">{r.description}</td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                            r.status === 'PENDING'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        {r.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleResolveReport(r.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-brand-900 hover:bg-brand-800 transition-colors"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Analytics */}
      {activeTab === 'ANALYTICS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-[#fffefa] border border-[#d5d9cc] space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <BarChart2 size={16} className="text-brand-700" />
              Student Distribution Across Departments
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#42533e' }} stroke="#bec6b7" />
                  <YAxis tick={{ fontSize: 11, fill: '#42533e' }} stroke="#bec6b7" />
                  <Tooltip />
                  <Bar dataKey="students" fill="#365c47" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#fffefa] border border-[#d5d9cc] space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <TrendingUp size={16} className="text-brand-700" />
              Interdisciplinary Collaboration Health
            </h3>
            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-[#d5d9cc] flex items-center justify-between gap-2">
                <span className="text-slate-700">Active Projects (Open / Recruiting / In Progress)</span>
                <span className="font-semibold text-slate-900 shrink-0">{stats?.activeProjects ?? 0}</span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-[#d5d9cc] flex items-center justify-between gap-2">
                <span className="text-slate-700">Cross-Department Collaborations</span>
                <span className="font-semibold text-slate-900 shrink-0">{stats?.crossDepartmentCollaborations ?? 0}</span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-[#d5d9cc] flex items-center justify-between gap-2">
                <span className="text-slate-700">Total Campus Events</span>
                <span className="font-semibold text-slate-900 shrink-0">{stats?.totalEvents ?? 0}</span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-[#d5d9cc] flex items-center justify-between gap-2">
                <span className="text-slate-700">Average Collaboration Rating</span>
                <span className="font-semibold text-slate-900 shrink-0">
                  {stats?.averageReputation != null ? `${stats.averageReputation} / 5.0` : 'Unrated'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Destructive Actions */}
      <Modal
        isOpen={Boolean(confirmAction)}
        onClose={() => !busyAction && setConfirmAction(null)}
        labelledBy="admin-confirm-title"
        className="w-full max-w-md rounded-2xl bg-[#fffefa] border border-[#d5d9cc] p-6 shadow-xl space-y-4"
      >
        <div className="space-y-2">
          <h2 id="admin-confirm-title" className="text-lg font-semibold text-slate-900">
            {confirmAction?.title}
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">{confirmAction?.description}</p>
        </div>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={busyAction}
            onClick={() => setConfirmAction(null)}
            className="px-4 py-2 rounded-xl border border-[#d5d9cc] text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={executeConfirmed}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white transition-colors ${
              confirmAction?.tone === 'danger'
                ? 'bg-rose-700 hover:bg-rose-800'
                : 'bg-brand-900 hover:bg-brand-800'
            }`}
          >
            {busyAction ? 'Processing…' : confirmAction?.confirmLabel}
          </button>
        </div>
      </Modal>
    </div>
  );
};
