import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GitPullRequest,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  Star,
  Users,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { CollaborationRequest } from '../shared/types';
import { TrustBadge } from '../components/common/TrustBadge';
import { UserAvatar } from '../components/common/UserAvatar';

export const Requests: React.FC = () => {
  const { user } = useAuth();
  const { onNewRequest } = useSocket();
  const navigate = useNavigate();

  const [requests, setRequests] = useState<CollaborationRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'RECEIVED' | 'SENT'>('RECEIVED');
  const [loading, setLoading] = useState(true);
  const [actionSuccessMessage, setActionSuccessMessage] = useState('');

  const fetchRequests = async () => {
    setLoading(true);
    const res = await api.get<CollaborationRequest[]>('/requests');
    if (res.success && res.data) {
      setRequests(res.data);
    }
    setLoading(false);
  };

  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetchRequests();

    // Listen to real-time collaboration requests
    const unsubscribe = onNewRequest(() => {
      fetchRequests();
    });
    return () => {
      unsubscribe();
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, [user?.id]);

  const handleAccept = async (requestId: string) => {
    const res = await api.post(`/requests/${requestId}/accept`);
    if (res.success && res.data) {
      setActionSuccessMessage('Collaboration accepted! Team conversation room has been unlocked.');
      fetchRequests();
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = setTimeout(() => {
        setActionSuccessMessage('');
        navigate('/messages');
      }, 1800);
    }
  };

  const handleReject = async (requestId: string) => {
    const res = await api.post(`/requests/${requestId}/reject`);
    if (res.success) {
      fetchRequests();
    }
  };

  const receivedRequests = requests.filter((r) => r.receiverId === user?.id);
  const sentRequests = requests.filter((r) => r.senderId === user?.id);

  const pendingReceivedCount = receivedRequests.filter((r) => r.status === 'PENDING').length;

  return (
    <div id="requests-page" className="space-y-6 animate-in fade-in">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-[#365c47] uppercase tracking-wider mb-1">
          <GitPullRequest size={14} />
          <span>Structured Collaboration Hub</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#20372e] tracking-tight">
          Collaboration Requests
        </h1>
        <p className="text-xs sm:text-sm text-[#66705f] mt-1">
          Manage inbound and outbound interdisciplinary team proposals with transparent expectations.
        </p>
      </div>

      {actionSuccessMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>{actionSuccessMessage}</span>
          </div>
          <Link to="/messages" className="underline font-bold">
            Go to Team Chat →
          </Link>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[#d5d9cc] overflow-x-auto no-scrollbar whitespace-nowrap">
        <button
          type="button"
          onClick={() => setActiveTab('RECEIVED')}
          className={`flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'RECEIVED'
              ? 'border-[#365c47] text-[#365c47]'
              : 'border-transparent text-[#66705f] hover:text-[#20372e]'
          }`}
        >
          <span>Received Requests</span>
          {pendingReceivedCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#edf0e6] text-[#365c47] border border-brand-200">
              {pendingReceivedCount} pending
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('SENT')}
          className={`flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'SENT'
              ? 'border-[#365c47] text-[#365c47]'
              : 'border-transparent text-[#66705f] hover:text-[#20372e]'
          }`}
        >
          <span>Sent Proposals</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F1F5F9] text-[#66705f]">
            {sentRequests.length}
          </span>
        </button>
      </div>

      {/* Content */}
      {activeTab === 'RECEIVED' ? (
        <div className="space-y-4">
          {receivedRequests.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-[#d5d9cc] space-y-2 shadow-sm">
              <Clock size={36} className="mx-auto text-slate-300" />
              <h3 className="text-base font-bold text-[#20372e]">No received requests yet</h3>
              <p className="text-xs text-[#66705f]">
                Keep your portfolio up to date so students from other departments can discover your work.
              </p>
            </div>
          ) : (
            receivedRequests.map((req) => (
              <div
                key={req.id}
                className="p-6 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-4"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      src={req.sender?.avatar}
                      name={req.sender?.name || 'Student'}
                      role={req.sender?.role}
                      id={req.senderId}
                      className="w-11 h-11 rounded-lg"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/profile/${req.senderId}`}
                          className="font-bold text-[#20372e] hover:text-[#365c47] text-sm sm:text-base transition-colors"
                        >
                          {req.sender?.name || 'Student Collaborator'}
                        </Link>
                        <TrustBadge verified={req.sender?.verified} size="sm" showLabel={false} />
                      </div>
                      <p className="text-xs text-[#66705f]">
                        {req.sender?.department || 'University Student'} • Received {new Date(req.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold self-start sm:self-auto ${
                      req.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : req.status === 'ACCEPTED'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {req.status === 'PENDING' ? 'Action Required' : req.status}
                  </span>
                </div>

                {/* Structured Request details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-md bg-[#f6f4ed] border border-[#d5d9cc] space-y-1">
                    <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">
                      Proposed Role / Purpose
                    </span>
                    <p className="font-bold text-[#20372e]">{req.purpose}</p>
                    <p className="text-[#66705f] text-[11px]">
                      Required skill focus:{' '}
                      <span className="font-semibold text-[#365c47]">{req.requiredSkill}</span>
                    </p>
                  </div>

                  <div className="p-3.5 rounded-md bg-[#f6f4ed] border border-[#d5d9cc] space-y-1">
                    <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">
                      Availability & Commitment
                    </span>
                    <p className="font-bold text-[#20372e]">{req.availability}</p>
                    {req.project?.title && (
                      <p className="text-[#66705f] text-[11px]">
                        Linked to project:{' '}
                        <span className="font-semibold text-[#314638]">{req.project.title}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block mb-1">
                      Why They Want to Collaborate
                    </span>
                    <p className="text-[#334155] leading-relaxed bg-[#f6f4ed] p-3 rounded-md border border-[#d5d9cc]">
                      {req.reason}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block mb-1">
                      Expected Contribution & Deliverables
                    </span>
                    <p className="text-[#334155] leading-relaxed bg-[#f6f4ed] p-3 rounded-md border border-[#d5d9cc]">
                      {req.expectedContribution}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
                  <Link
                    to={`/profile/${req.senderId}`}
                    className="text-xs font-medium text-[#365c47] hover:underline"
                  >
                    View {(req.sender?.name || 'Student').split(' ')[0]}'s Profile →
                  </Link>

                  {req.status === 'PENDING' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReject(req.id)}
                        className="px-3.5 py-1.5 text-xs font-medium text-[#66705f] hover:text-[#20372e] border border-[#d5d9cc] hover:bg-[#f6f4ed] rounded-md transition-colors"
                      >
                        Decline
                      </button>
                      <button
                        id={`accept-request-${req.id}`}
                        type="button"
                        onClick={() => handleAccept(req.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#365c47] hover:bg-[#20372e] rounded-md shadow-sm transition-all"
                      >
                        <CheckCircle2 size={14} />
                        Accept Collaboration
                      </button>
                    </div>
                  ) : req.status === 'ACCEPTED' ? (
                    <Link
                      to="/messages"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#365c47] bg-[#edf0e6] hover:bg-brand-100 border border-brand-200 rounded-md transition-colors"
                    >
                      <MessageSquare size={14} />
                      Open Team Conversation
                    </Link>
                  ) : (
                    <span className="text-xs text-[#94A3B8] font-medium">Request Declined</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        /* SENT PROPOSALS */
        <div className="space-y-4">
          {sentRequests.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-[#d5d9cc] space-y-2 shadow-sm">
              <Clock size={36} className="mx-auto text-slate-300" />
              <h3 className="text-base font-bold text-[#20372e]">No sent proposals</h3>
              <p className="text-xs text-[#66705f]">
                Explore student profiles in the directory to find your next project partner.
              </p>
              <Link
                to="/discover"
                className="inline-block mt-3 px-4 py-2 text-xs font-medium text-white bg-[#365c47] hover:bg-[#20372e] rounded-md shadow-sm"
              >
                Find Collaborators
              </Link>
            </div>
          ) : (
            sentRequests.map((req) => (
              <div
                key={req.id}
                className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#20372e]">
                      Proposal to <span className="text-[#365c47]">{req.receiver?.name || 'Student'}</span>
                    </p>
                    <p className="text-xs text-[#66705f]">
                      Role: {req.purpose} • Sent {new Date(req.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold ${
                      req.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : req.status === 'ACCEPTED'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                <p className="text-xs text-[#334155] leading-relaxed bg-[#f6f4ed] p-3 rounded-md border border-[#d5d9cc]">
                  {req.reason}
                </p>

                <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
                  <Link
                    to={`/profile/${req.receiverId}`}
                    className="text-[#365c47] hover:underline font-medium"
                  >
                    View recipient profile
                  </Link>

                  {req.status === 'ACCEPTED' && (
                    <Link
                      to="/messages"
                      className="inline-flex items-center gap-1.5 font-medium text-[#365c47] hover:underline"
                    >
                      <MessageSquare size={13} />
                      Chat with {(req.receiver?.name || 'Student').split(' ')[0]}
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
