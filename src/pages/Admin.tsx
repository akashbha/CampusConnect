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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { User, Report } from '../shared/types';
import { TrustBadge } from '../components/common/TrustBadge';
import { UserAvatar } from '../components/common/UserAvatar';

const COLORS = ['#365c47', '#7C3AED', '#EC4899', '#F59E0B', '#10B981', '#06B6D4'];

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
      api.get<User[]>('/users'),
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

  if (user?.role !== 'ADMIN') {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
        <AlertTriangle size={36} className="mx-auto text-amber-500 mb-2" />
        <h3 className="text-base font-bold text-slate-800">Administrator Access Required</h3>
        <p className="text-xs text-slate-500">
          Switch to the Admin persona using the Demo Switcher in the top navigation bar.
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
  const deptData = stats?.deptDistribution
    ? Object.entries(stats.deptDistribution).map(([name, count]) => ({
        name,
        students: count,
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
          <div className="flex items-center gap-2 text-xs font-semibold text-[#365c47] uppercase tracking-wider mb-1">
            <ShieldCheck size={14} />
            <span>Campus Administration & Trust Oversight</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#20372e] tracking-tight">
            Institutional Control Portal
          </h1>
          <p className="text-xs sm:text-sm text-[#66705f] mt-1">
            Monitor student verification, interdisciplinary engagement, and community safety.
          </p>
        </div>

        {import.meta.env.DEV && <button
          type="button"
          onClick={handleResetData}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-[#314638] bg-[#f6f4ed] hover:bg-slate-100 border border-[#d5d9cc] rounded-md transition-colors shadow-sm self-start sm:self-auto"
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
        <div className="p-4 rounded-xl bg-white border border-[#d5d9cc] shadow-sm">
          <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">Total Students</span>
          <p className="text-2xl font-bold text-[#20372e] mt-1">{stats?.totalUsers || users.length}</p>
          <span className="text-[10px] text-emerald-600 font-semibold">100% University Enrolled</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#d5d9cc] shadow-sm">
          <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">Verified Badges</span>
          <p className="text-2xl font-bold text-[#365c47] mt-1">{stats?.verifiedUsers || users.filter((u) => u.verified).length}</p>
          <span className="text-[10px] text-[#66705f]">Institutional email confirmed</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#d5d9cc] shadow-sm">
          <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">Campus Projects</span>
          <p className="text-2xl font-bold text-[#20372e] mt-1">{stats?.totalProjects || 6}</p>
          <span className="text-[10px] text-[#66705f]">Across 6 departments</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#d5d9cc] shadow-sm">
          <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">Completed Collabs</span>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{stats?.collaborationsCompleted || 8}</p>
          <span className="text-[10px] text-emerald-600 font-semibold">Cross-department</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#d5d9cc] shadow-sm col-span-2 sm:col-span-1">
          <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">Safety Reports</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">{stats?.pendingReports || 0}</p>
          <span className="text-[10px] text-[#66705f]">Requires review</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#d5d9cc] text-xs sm:text-sm font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('USERS')}
          className={`px-4 py-2.5 border-b-2 transition-colors ${
            activeTab === 'USERS'
              ? 'border-[#365c47] text-[#365c47]'
              : 'border-transparent text-[#66705f] hover:text-[#20372e]'
          }`}
        >
          Student Accounts ({users.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('REPORTS')}
          className={`px-4 py-2.5 border-b-2 transition-colors ${
            activeTab === 'REPORTS'
              ? 'border-[#365c47] text-[#365c47]'
              : 'border-transparent text-[#66705f] hover:text-[#20372e]'
          }`}
        >
          Safety Reports ({reports.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ANALYTICS')}
          className={`px-4 py-2.5 border-b-2 transition-colors ${
            activeTab === 'ANALYTICS'
              ? 'border-[#365c47] text-[#365c47]'
              : 'border-transparent text-[#66705f] hover:text-[#20372e]'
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
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-white border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
            />
          </div>

          <div className="rounded-xl bg-white border border-[#d5d9cc] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f6f4ed] border-b border-[#d5d9cc] text-[#66705f] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">Student</th>
                    <th className="p-3.5">Department & Year</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Reputation</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[#f6f4ed] transition-colors">
                      <td className="p-3.5 flex items-center gap-2.5">
                        <UserAvatar
                          src={u.avatar}
                          name={u.name}
                          role={u.role}
                          id={u.id}
                          className="w-8 h-8 rounded-full"
                        />
                        <div>
                          <p className="font-bold text-[#20372e] flex items-center gap-1.5">
                            {u.name}
                            {u.verified && <TrustBadge size="sm" showLabel={false} />}
                          </p>
                          <p className="text-[10px] text-[#94A3B8]">{u.role}</p>
                        </div>
                      </td>

                      <td className="p-3.5 text-[#475569]">
                        {u.department} • {u.year}
                      </td>

                      <td className="p-3.5 font-mono text-[11px] text-[#475569]">{u.email}</td>

                      <td className="p-3.5 text-[#20372e] font-semibold">
                        ★ {u.stats?.rating || 5.0} ({u.stats?.collaborationsCompleted || 0} colabs)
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
                              ? 'bg-[#edf0e6] text-[#365c47] border-brand-200 hover:bg-brand-100'
                              : 'bg-[#f6f4ed] text-[#475569] border-[#d5d9cc] hover:bg-slate-100'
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
          <div className="rounded-xl bg-white border border-[#d5d9cc] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f6f4ed] border-b border-[#d5d9cc] text-[#66705f] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">Reported Student</th>
                    <th className="p-3.5">Reporter</th>
                    <th className="p-3.5">Reason</th>
                    <th className="p-3.5">Details</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {reports.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-[#94A3B8]">
                        No community incident reports filed.
                      </td>
                    </tr>
                  ) : (
                    reports.map((r) => (
                      <tr key={r.id} className="hover:bg-[#f6f4ed]">
                        <td className="p-3.5 font-bold text-[#20372e]">{r.reportedUserName}</td>
                        <td className="p-3.5 text-[#475569]">{r.reporterName}</td>
                        <td className="p-3.5 font-bold text-red-600">{r.reason}</td>
                        <td className="p-3.5 text-[#475569] max-w-xs truncate">{r.details}</td>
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
                              className="px-3 py-1 rounded-md text-xs font-medium text-white bg-[#365c47] hover:bg-[#20372e] shadow-sm"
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
          <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-[#20372e] flex items-center gap-2">
              <BarChart2 size={16} className="text-[#365c47]" />
              Student Distribution Across University Departments
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#66705f" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#66705f" />
                  <Tooltip />
                  <Bar dataKey="students" fill="#365c47" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-[#20372e] flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-600" />
              Interdisciplinary Cross-Pollination Health
            </h3>
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-lg bg-[#edf0e6] border border-brand-100 flex items-center justify-between">
                <span className="text-[#314638]">Computer Science × Design Synergies</span>
                <span className="font-bold text-[#365c47]">4 Active Projects</span>
              </div>
              <div className="p-3.5 rounded-lg bg-brand-50/70 border border-brand-100 flex items-center justify-between">
                <span className="text-[#314638]">Engineering × Business (MBA) Co-Founder Pairs</span>
                <span className="font-bold text-brand-900">2 Active Projects</span>
              </div>
              <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-100 flex items-center justify-between">
                <span className="text-[#314638]">Hardware & Mechanical Prototyping Teams</span>
                <span className="font-bold text-emerald-900">2 Active Projects</span>
              </div>
              <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-100 flex items-center justify-between">
                <span className="text-[#314638]">Average Student Trust Rating</span>
                <span className="font-bold text-amber-900">4.92 / 5.0 Stars</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
