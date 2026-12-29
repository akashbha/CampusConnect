import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  FolderGit2,
  GitPullRequest,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BarChart2,
  TrendingUp,
  Search,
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

export const Admin: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'USERS' | 'REPORTS' | 'ANALYTICS'>('USERS');
  const [actionSuccess, setActionSuccess] = useState('');

  const fetchAdminData = async () => {
    setLoading(true);
    const [statsRes, usersRes, reportsRes] = await Promise.all([
      api.get('/admin/stats'),
      api.get<User[]>('/admin/users'),
      api.get<Report[]>('/reports'),
    ]);

    if (statsRes.success && statsRes.data) setStats(statsRes.data);
    if (usersRes.success && usersRes.data) setUsers(usersRes.data);
    if (reportsRes.success && reportsRes.data) setReports(reportsRes.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  if (user?.role !== 'ADMIN' && user?.role !== 'COLLEGE_ADMIN') {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
        <AlertTriangle size={36} className="mx-auto text-amber-500 mb-2" />
        <h3 className="text-base font-bold text-slate-800">Administrator Access Required</h3>
        <p className="text-xs text-slate-500">
          Sign in with an institution or platform administrator account to access this console.
        </p>
      </div>
    );
  }

  const handleToggleVerify = async (userId: string, currentStatus: boolean) => {
    const res = await api.patch(`/admin/users/${userId}/verify`, { verified: !currentStatus });
    if (res.success) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, verified: !currentStatus } : u)));
      setActionSuccess(`Updated verification status for student.`);
      setTimeout(() => setActionSuccess(''), 3000);
    }
  };

  const handleToggleSuspend = async (userId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const res = await api.patch(`/admin/users/${userId}/status`, { status: newStatus });
    if (res.success) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: newStatus as any } : u)));
      setActionSuccess(`Updated account status to ${newStatus}.`);
      setTimeout(() => setActionSuccess(''), 3000);
    }
  };

  const handleResolveReport = async (reportId: string) => {
    const res = await api.patch(`/reports/${reportId}/resolve`, { adminNotes: 'Investigated and resolved by moderator.' });
    if (res.success) {
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status: 'RESOLVED' } : r)));
      setActionSuccess(`Report #${reportId} resolved.`);
      setTimeout(() => setActionSuccess(''), 3000);
    }
  };

  const handleResetData = async () => {
    if (window.confirm('Reset all demo data back to initial university seed state?')) {
      const res = await api.post('/admin/reset-data');
      if (res.success) {
        setActionSuccess('Database restored to fresh campus seed state.');
        fetchAdminData();
      }
    }
  };

  // Department analytics chart data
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
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.department.toLowerCase().includes(q);
  });

  return (
    <div id="admin-page" className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-700 uppercase tracking-wider mb-1">
            <ShieldCheck size={14} />
            <span>Campus Administration & Trust Oversight</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Institutional Control Portal
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Monitor student verification, interdisciplinary engagement, and community safety.
          </p>
        </div>

        {import.meta.env.DEV && <button
          type="button"
          onClick={handleResetData}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors shadow-sm self-start sm:self-auto"
          title="Restore seed accounts, projects, and conversations"
        >
          <RotateCcw size={14} />
          Reset Demo Data
        </button>}
      </div>

      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Total Users</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats?.totalUsers ?? users.length}</p>
          <span className="text-[10px] text-emerald-600 font-semibold">{stats?.totalStudents ?? users.filter((u) => u.role === 'STUDENT').length} students</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Verified Badges</span>
          <p className="text-2xl font-bold text-brand-700 mt-1">{stats?.verifiedUsers ?? users.filter((u) => u.verified).length}</p>
          <span className="text-[10px] text-slate-500">Verified accounts</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Campus Projects</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats?.totalProjects ?? 0}</p>
          <span className="text-[10px] text-slate-500">Across {stats?.departmentDistribution?.length ?? 0} departments</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Accepted Collabs</span>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{stats?.collaborationsCompleted ?? 0}</p>
          <span className="text-[10px] text-emerald-600 font-semibold">{stats?.crossDepartmentCollaborations ?? 0} cross-department</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm col-span-2 sm:col-span-1">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Safety Reports</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">{stats?.pendingReports || 0}</p>
          <span className="text-[10px] text-slate-500">Requires review</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 text-xs sm:text-sm font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('USERS')}
          className={`px-4 py-2.5 border-b-2 transition-colors ${
            activeTab === 'USERS'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Student Accounts ({users.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('REPORTS')}
          className={`px-4 py-2.5 border-b-2 transition-colors ${
            activeTab === 'REPORTS'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Safety Reports ({reports.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ANALYTICS')}
          className={`px-4 py-2.5 border-b-2 transition-colors ${
            activeTab === 'ANALYTICS'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Department Analytics
        </button>
      </div>

      {/* Tab: Users Management */}
      {activeTab === 'USERS' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name, email, department..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-brand-600 text-slate-700"
            />
          </div>

          <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">Student</th>
                    <th className="p-3.5">Department & Year</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Reputation</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3.5 flex items-center gap-2.5">
                        <UserAvatar
                          src={u.avatar}
                          name={u.name}
                          role={u.role}
                          id={u.id}
                          className="w-8 h-8 rounded-full"
                        />
                        <div>
                          <p className="font-bold text-slate-900 flex items-center gap-1.5">
                            {u.name}
                            <TrustBadge verified={u.verified} size="sm" showLabel={false} />
                          </p>
                          <p className="text-[10px] text-slate-400">{u.role}</p>
                        </div>
                      </td>

                      <td className="p-3.5 text-slate-600">
                        {u.department}{u.year ? ` • ${u.year}` : ''}
                      </td>

                      <td className="p-3.5 font-mono text-[11px] text-slate-600">{u.email}</td>

                      <td className="p-3.5 text-slate-900 font-semibold">
                        ★ {u.stats?.reviewCount ? u.stats.rating : '—'} ({u.stats?.collaborationCount || 0} colabs)
                      </td>

                      <td className="p-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>

                      <td className="p-3.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => handleToggleVerify(u.id, u.verified)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors shadow-sm ${
                            u.verified
                              ? 'bg-brand-50 text-brand-700 border-brand-200 hover:bg-brand-100'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {u.verified ? 'Revoke Badge' : 'Grant Verified'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleSuspend(u.id, u.status)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors shadow-sm ${
                            u.status === 'ACTIVE'
                              ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Reports Queue */}
      {activeTab === 'REPORTS' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">Reported Student</th>
                    <th className="p-3.5">Reporter</th>
                    <th className="p-3.5">Reason</th>
                    <th className="p-3.5">Details</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        No community incident reports filed.
                      </td>
                    </tr>
                  ) : (
                    reports.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="p-3.5 font-bold text-slate-900">{r.reportedUser?.name || r.reportedUserId || '—'}</td>
                        <td className="p-3.5 text-slate-600">{r.reporter?.name || r.reporterId}</td>
                        <td className="p-3.5 font-bold text-red-600">{r.reason}</td>
                        <td className="p-3.5 text-slate-600 max-w-xs truncate">{r.description}</td>
                        <td className="p-3.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                              r.status === 'PENDING'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          {r.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleResolveReport(r.id)}
                              className="px-3 py-1 rounded-md text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 shadow-sm"
                            >
                              Resolve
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
        </div>
      )}

      {/* Tab: Analytics */}
      {activeTab === 'ANALYTICS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart2 size={16} className="text-brand-700" />
              Student Distribution Across University Departments
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#64748b" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                  <Tooltip />
                  <Bar dataKey="students" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-600" />
              Interdisciplinary Cross-Pollination Health
            </h3>
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-700">Active Projects (Open / Recruiting / In Progress)</span>
                <span className="font-bold text-brand-700">{stats?.activeProjects ?? 0}</span>
              </div>
              <div className="p-3.5 rounded-lg bg-brand-50/70 border border-brand-100 flex items-center justify-between">
                <span className="text-slate-700">Cross-Department Collaborations</span>
                <span className="font-bold text-brand-900">{stats?.crossDepartmentCollaborations ?? 0}</span>
              </div>
              <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-100 flex items-center justify-between">
                <span className="text-slate-700">Total Campus Events</span>
                <span className="font-bold text-emerald-900">{stats?.totalEvents ?? 0}</span>
              </div>
              <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-100 flex items-center justify-between">
                <span className="text-slate-700">Average Collaboration Rating</span>
                <span className="font-bold text-amber-900">{stats?.averageReputation != null ? `${stats.averageReputation} / 5.0` : 'Unrated'}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
