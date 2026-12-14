import React, { useEffect, useState } from 'react';
import {
  X,
  BarChart3,
  Users,
  Eye,
  CheckCircle2,
  Clock,
  History,
  AlertCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { Announcement, AnnouncementAuditLog } from '../../shared/types';
import { formatISTDateTime } from '../../utils/announcements';

interface AnnouncementAnalyticsData {
  announcementId: string;
  title: string;
  status: string;
  requiresAcknowledgement: boolean;
  totalTargeted: number;
  readCount: number;
  acknowledgedCount: number;
  unacknowledgedCount: number;
  readPercentage: number;
  acknowledgementPercentage: number;
  departmentBreakdown: {
    department: string;
    targeted: number;
    read: number;
    acknowledged: number;
  }[];
  auditLogs: AnnouncementAuditLog[];
}

interface AnnouncementAnalyticsModalProps {
  announcement: Announcement;
  onClose: () => void;
}

export const AnnouncementAnalyticsModal: React.FC<AnnouncementAnalyticsModalProps> = ({
  announcement,
  onClose,
}) => {
  const [data, setData] = useState<AnnouncementAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      const res = await api.get<AnnouncementAnalyticsData>(
        `/announcements/${announcement.id}/analytics`
      );
      if (!mounted) return;
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error?.message || 'Unable to load announcement analytics.');
      }
      setLoading(false);
    };
    load();
    return () => {
      mounted = false;
    };
  }, [announcement.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Announcement Analytics"
    >
      <div className="bg-white/95 backdrop-blur-2xl rounded-t-3xl sm:rounded-3xl border border-white/50 shadow-2xl max-w-3xl w-full max-h-[94dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-indigo-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-200 flex items-center gap-1.5">
              <BarChart3 size={13} /> Read &amp; Acknowledgement Analytics
            </p>
            <h2 className="text-base sm:text-lg font-black truncate mt-0.5">{announcement.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white shrink-0"
            aria-label="Close analytics"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-12 text-center text-xs font-bold text-slate-500">
              Loading institutional reach and acknowledgement analytics...
            </div>
          ) : error || !data ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{error || 'Analytics unavailable.'}</span>
            </div>
          ) : (
            <>
              {/* Key KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Users size={13} className="text-blue-600" />
                    Targeted
                  </div>
                  <p className="text-2xl font-black text-slate-900 mt-1">{data.totalTargeted}</p>
                </div>

                <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/70">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-700">
                    <Eye size={13} />
                    Viewed ({data.readPercentage}%)
                  </div>
                  <p className="text-2xl font-black text-blue-950 mt-1">{data.readCount}</p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 size={13} />
                    Acknowledged ({data.acknowledgementPercentage}%)
                  </div>
                  <p className="text-2xl font-black text-emerald-950 mt-1">
                    {data.acknowledgedCount}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
                    <Clock size={13} />
                    Pending Ack
                  </div>
                  <p className="text-2xl font-black text-amber-950 mt-1">
                    {data.unacknowledgedCount}
                  </p>
                </div>
              </div>

              {/* Visual Progress Bars */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-3">
                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                    <span>Read Coverage</span>
                    <span>
                      {data.readCount} / {data.totalTargeted} ({data.readPercentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${data.readPercentage}%` }}
                    />
                  </div>
                </div>

                {data.requiresAcknowledgement && (
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>Mandatory Acknowledgement Completion</span>
                      <span>
                        {data.acknowledgedCount} / {data.totalTargeted} (
                        {data.acknowledgementPercentage}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${data.acknowledgementPercentage}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Department Breakdown */}
              {data.departmentBreakdown.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Aggregated Department Reach
                  </h3>
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="px-4 py-2.5">Department</th>
                          <th className="px-4 py-2.5 text-right">Targeted</th>
                          <th className="px-4 py-2.5 text-right">Viewed</th>
                          <th className="px-4 py-2.5 text-right">Acknowledged</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {data.departmentBreakdown.map((row) => (
                          <tr key={row.department}>
                            <td className="px-4 py-2.5 font-semibold text-slate-800">
                              {row.department}
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold text-slate-700">
                              {row.targeted}
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold text-blue-700">
                              {row.read}
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                              {row.acknowledged}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Audit Trail */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <History size={13} className="text-indigo-600" />
                  Official Audit Trail
                </h3>
                {data.auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">No audit entries recorded for this notice yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                      >
                        <div>
                          <span className="font-extrabold text-slate-900">{log.action}</span>
                          <span className="text-slate-600"> by {log.actorName || log.actorId}</span>
                          {log.reason && (
                            <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                              Reason: {log.reason}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 shrink-0">
                          {formatISTDateTime(log.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold"
          >
            Close Analytics
          </button>
        </div>
      </div>
    </div>
  );
};
