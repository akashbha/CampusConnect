import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Star,
  ExternalLink,
  Github,
  Linkedin,
  Globe,
  FileText,
  Mail,
  Calendar,
  MessageSquare,
  Sparkles,
  Plus,
  Clock,
  CheckCircle2,
  FolderGit2,
  AlertCircle,
  Flag,
  Camera,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { User, Project, Review, CollaborationRequest, PortfolioItem } from '../shared/types';
import { TrustBadge } from '../components/common/TrustBadge';
import { UserAvatar } from '../components/common/UserAvatar';
import { ExpressInterestModal } from '../components/collaboration/ExpressInterestModal';
import { AddReviewModal } from '../components/profile/AddReviewModal';

export const Profile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user: currentUser, updateUser } = useAuth();
  const [photoStatus, setPhotoStatus] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);

  async function changePhoto(file: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setPhotoStatus('Choose a JPG, PNG or WebP image up to 5 MB.');
      return;
    }
    if (!currentUser || savingPhoto) return;
    setSavingPhoto(true);
    setPhotoStatus('Saving photo…');
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 384;
      const side = Math.min(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing unavailable');
      context.fillStyle = '#fffefa';
      context.fillRect(0, 0, 384, 384);
      context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 384, 384);
      bitmap.close();
      const avatar = canvas.toDataURL('image/jpeg', 0.88);
      const result = await api.patch<User>(`/users/${currentUser.id}`, { avatar });
      if (!result.success || !result.data) throw new Error('Could not save photo');
      updateUser(result.data);
      setProfileUser(previous => previous?.id === currentUser.id ? { ...previous, avatar } : previous);
      setPhotoStatus('Photo saved.');
    } catch {
      setPhotoStatus('Could not save this photo. Try another image.');
    } finally {
      setSavingPhoto(false);
    }
  }
  const { isUserOnline } = useSocket();
  const navigate = useNavigate();

  const profileId = id === 'me' || !id ? currentUser?.id : id;

  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<'NONE' | 'PENDING' | 'ACCEPTED' | 'SELF'>('NONE');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('UNPROFESSIONAL');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  const fetchProfile = async () => {
    if (!profileId) return;
    setLoading(true);
    try {
      const [userRes, reviewsRes, projectsRes, requestsRes, convsRes] = await Promise.all([
        api.get<User>(`/users/${profileId}`),
        api.get<Review[]>(`/reviews/${profileId}`),
        api.get<Project[]>('/opportunities'),
        api.get<CollaborationRequest[]>('/requests'),
        api.get<any[]>('/conversations'),
      ]);

      if (userRes.success && userRes.data) setProfileUser(userRes.data);
      if (reviewsRes.success && reviewsRes.data) setReviews(reviewsRes.data);
      if (projectsRes.success && projectsRes.data) {
        setProjects(projectsRes.data.filter((p) => p.creatorId === profileId || p.members.includes(profileId)));
      }

      // Determine connection state
      if (profileId === currentUser?.id) {
        setConnectionStatus('SELF');
      } else {
        const matchingRequest = (requestsRes.data || []).find(
          (r) =>
            (r.senderId === currentUser?.id && r.receiverId === profileId) ||
            (r.receiverId === currentUser?.id && r.senderId === profileId)
        );

        if (matchingRequest?.status === 'ACCEPTED') {
          setConnectionStatus('ACCEPTED');
          // Find matching conversation (participants is string[])
          const matchingConv = (convsRes.data || []).find((c) =>
            c.participants.some((p: any) => (typeof p === 'string' ? p === profileId : p?.id === profileId))
          );
          if (matchingConv) {
            setConversationId(matchingConv.id);
          }
        } else if (matchingRequest?.status === 'PENDING') {
          setConnectionStatus('PENDING');
        } else {
          setConnectionStatus('NONE');
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [profileId, currentUser?.id]);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400">
        Loading student profile...
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
        <h3 className="text-base font-bold text-slate-800">Student Profile Not Found</h3>
        <Link to="/discover" className="text-xs text-brand-600 font-semibold mt-2 inline-block">
          Return to directory
        </Link>
      </div>
    );
  }

  const isOnline = isUserOnline(profileUser.id);

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDetails.trim()) return;

    const res = await api.post('/reports', {
      reportedUserId: profileUser.id,
      reason: reportReason,
      description: reportDetails.trim(),
    });

    if (res.success) {
      setReportSuccess(true);
      setTimeout(() => {
        setReportModalOpen(false);
        setReportSuccess(false);
        setReportDetails('');
      }, 1500);
    }
  };

  return (
    <div id="student-profile-page" className="space-y-6 animate-in fade-in">
      {/* Top Profile Header Card */}
      <div className="p-6 rounded-xl bg-white border border-[#d5d9cc] shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-6">
            <div className="relative">
              <UserAvatar
                src={profileUser.avatar}
                name={profileUser.name}
                role={profileUser.role}
                id={profileUser.id}
                size="2xl"
                showBadge={isOnline}
                className="w-20 h-20 sm:w-24 sm:h-24"
              />
              {profileUser.id === currentUser?.id && (
                <label className="photo-editor" title="Change profile photo">
                  <Camera size={17} aria-hidden="true" />
                  <input type="file" className="sr-only" aria-label="Change profile photo"
                    accept="image/jpeg,image/png,image/webp" disabled={savingPhoto}
                    onChange={event => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) void changePhoto(file);
                    }} />
                </label>
              )}
            </div>

            <div className="space-y-1.5">
              {profileUser.id === currentUser?.id && <p role="status" className="text-sm">{photoStatus}</p>}
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-[#20372e] tracking-tight">
                  {profileUser.name}
                </h1>
                <TrustBadge verified={profileUser.verified} size="md" />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {profileUser.degreeLevel && (
                  <span className="bg-brand-100 text-brand-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {profileUser.degreeLevel} Program
                  </span>
                )}
                <p className="text-xs sm:text-sm font-medium text-[#66705f]">
                  {profileUser.program || profileUser.department} • Year {profileUser.year} {profileUser.semester ? `(Sem ${profileUser.semester})` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3 pt-1 text-xs text-[#66705f] flex-wrap">
                <span className="flex items-center gap-1 font-semibold text-[#20372e]">
                  <Star size={14} className="text-amber-400 fill-amber-400" />
                  {profileUser.stats?.rating || 5.0}
                  <span className="text-[#94A3B8] font-normal">
                    ({profileUser.stats?.reviewCount || reviews.length} reviews)
                  </span>
                </span>
                <span>•</span>
                <span>{profileUser.stats?.collaborationCount ?? 0} collaborations</span>
                <span>•</span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                    profileUser.availability === 'AVAILABLE'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-[#edf0e6] text-[#365c47]'
                  }`}
                >
                  {profileUser.availability.replace(/_/g, ' ')}
                </span>
              </div>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            {connectionStatus === 'SELF' ? (
              <Link
                to="/settings"
                className="px-4 py-2 text-xs font-medium text-[#314638] bg-[#f6f4ed] border border-[#d5d9cc] hover:bg-slate-100 rounded-md transition-colors shadow-sm"
              >
                Edit Profile
              </Link>
            ) : connectionStatus === 'ACCEPTED' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(true)}
                  className="px-3.5 py-2 text-xs font-medium text-[#314638] bg-[#f6f4ed] border border-[#d5d9cc] hover:bg-slate-100 rounded-md transition-colors shadow-sm"
                >
                  Rate Collaboration
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/messages${conversationId ? `?c=${conversationId}` : ''}`)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#365c47] hover:bg-[#20372e] rounded-md shadow-sm transition-colors"
                >
                  <MessageSquare size={14} />
                  Message in Team Room
                </button>
              </div>
            ) : connectionStatus === 'PENDING' ? (
              <button
                disabled
                className="px-4 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md cursor-default"
              >
                Collaboration Request Pending
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100"
                  title="Report student"
                >
                  <Flag size={15} />
                </button>
                <button
                  id="profile-express-interest-btn"
                  type="button"
                  onClick={() => setInterestModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#365c47] hover:bg-[#20372e] rounded-md shadow-sm transition-colors"
                >
                  <Sparkles size={15} />
                  Express Interest
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Trust Indicators Bar */}
        <div className="mt-6 pt-5 border-t border-[#F1F5F9] grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="flex items-center gap-2 text-xs text-[#66705f]">
            <CheckCircle2 size={15} className={`${profileUser.verified ? 'text-[#365c47]' : 'text-slate-300'} shrink-0`} />
            <span>{profileUser.verified ? 'Account Verified by Administration' : 'Verification Pending'}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#66705f]">
            <CheckCircle2 size={15} className={`${(profileUser.usn || profileUser.studentId || profileUser.facultyId) ? 'text-[#365c47]' : 'text-slate-300'} shrink-0`} />
            <span>{(profileUser.usn || profileUser.studentId || profileUser.facultyId) ? 'Campus ID On File' : 'No Campus ID Listed'}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#66705f]">
            <CheckCircle2 size={15} className="text-[#365c47] shrink-0" />
            <span>{profileUser.portfolioItems?.length || 0} Portfolio Items Verified</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#66705f]">
            <CheckCircle2 size={15} className={`${profileUser.status === 'ACTIVE' ? 'text-[#365c47]' : 'text-amber-500'} shrink-0`} />
            <span>{profileUser.status === 'ACTIVE' ? 'Account Status: Active' : `Account Status: ${profileUser.status}`}</span>
          </div>
        </div>
      </div>

      {/* Grid: Details & Portfolio */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: Bio, Skills, Interests, Social Links */}
        <div className="space-y-6">
          {/* About Card */}
          <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-[#66705f] uppercase tracking-wider">About</h3>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{profileUser.bio}</p>

            {/* Social and links */}
            <div className="pt-3 border-t border-[#F1F5F9] space-y-2 text-xs">
              {(() => {
                const toSafeHref = (raw?: string): string | null => {
                  if (!raw || !raw.trim()) return null;
                  const trimmed = raw.trim();
                  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
                  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
                  try {
                    const parsed = new URL(candidate);
                    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
                  } catch {
                    return null;
                  }
                };
                const gh = toSafeHref(profileUser.github);
                const li = toSafeHref(profileUser.linkedin);
                const pf = toSafeHref(profileUser.portfolio);
                return (
                  <>
                    {gh && (
                      <a
                        href={gh}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-[#475569] hover:text-[#20372e] transition-colors"
                      >
                        <Github size={14} />
                        <span>{profileUser.github}</span>
                        <ExternalLink size={11} className="text-slate-400" />
                      </a>
                    )}
                    {li && (
                      <a
                        href={li}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-[#475569] hover:text-[#365c47] transition-colors"
                      >
                        <Linkedin size={14} />
                        <span>{profileUser.linkedin}</span>
                        <ExternalLink size={11} className="text-slate-400" />
                      </a>
                    )}
                    {pf && (
                      <a
                        href={pf}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-[#475569] hover:text-[#365c47] transition-colors"
                      >
                        <Globe size={14} />
                        <span>{profileUser.portfolio}</span>
                        <ExternalLink size={11} className="text-slate-400" />
                      </a>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          {/* Skills Card */}
          <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-[#66705f] uppercase tracking-wider">
              Skills & Proficiencies
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {profileUser.skills.map((skill) => (
                <span
                  key={skill}
                  className="text-xs px-2.5 py-1 rounded bg-[#edf0e6] text-[#365c47] font-medium border border-brand-100"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Interests Card */}
          <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-3">
            <h3 className="text-xs font-semibold text-[#66705f] uppercase tracking-wider">
              Academic & Project Interests
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {profileUser.interests.map((interest) => (
                <span
                  key={interest}
                  className="text-xs px-2.5 py-1 rounded bg-[#F1F5F9] text-[#475569] font-medium"
                >
                  {interest}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Portfolio Items & Collaboration Reviews */}
        <div className="lg:col-span-2 space-y-6">
          {/* Portfolio Showcase */}
          <div className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#20372e]">Portfolio & Past Projects</h3>
                <p className="text-xs text-[#66705f]">Documented outcomes and artifacts</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {profileUser.portfolioItems?.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#d5d9cc] overflow-hidden bg-[#f6f4ed] hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-36 object-cover border-b border-[#d5d9cc]"
                    />
                  )}
                  <div className="p-4 space-y-2">
                    <h4 className="text-sm font-bold text-[#20372e]">{item.title}</h4>
                    <p className="text-xs text-[#475569] line-clamp-2">{item.description}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {item.technologies.map((t) => (
                        <span key={t} className="text-[10px] px-2 py-0.5 rounded bg-white border border-[#d5d9cc] text-[#66705f]">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  {item.projectUrl && /^https?:\/\//i.test(item.projectUrl.trim()) && (
                    <div className="px-4 pb-3 pt-1">
                      <a
                        href={item.projectUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#365c47] hover:underline"
                      >
                        <span>View Project Artifact</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Collaboration Reviews & Ratings */}
          <div id="reviews" className="p-5 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#20372e]">Peer Collaboration Reviews</h3>
                <p className="text-xs text-[#66705f]">Verified feedback from past team partners</p>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 rounded-md border border-amber-200">
                <Star size={15} className="fill-amber-400 text-amber-400" />
                <span className="text-sm font-bold text-[#20372e]">
                  {profileUser.stats?.rating || 5.0}
                </span>
                <span className="text-xs text-[#94A3B8]">/ 5.0</span>
              </div>
            </div>

            {reviews.length === 0 ? (
              <div className="p-8 text-center bg-[#f6f4ed] rounded-lg text-xs text-[#94A3B8]">
                No reviews yet for this student.
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-lg bg-[#f6f4ed] border border-[#d5d9cc] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          src={rev.reviewer?.avatar}
                          name={rev.reviewer?.name || 'Peer'}
                          role={rev.reviewer?.role}
                          id={rev.reviewerId}
                          className="w-8 h-8 rounded-full"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#20372e]">{rev.reviewer?.name || 'Peer Collaborator'}</p>
                          <p className="text-[11px] text-[#66705f]">
                            {rev.projectTitle || 'Cross-Department Collaboration'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-semibold text-[#20372e]">
                        <Star size={13} className="fill-amber-400 text-amber-400" />
                        <span>{rev.overall}</span>
                      </div>
                    </div>

                    <p className="text-xs text-[#475569] leading-relaxed">{rev.comment}</p>

                    {/* Breakdown pills */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#d5d9cc] text-[11px] text-[#66705f]">
                      <div>Communication: <span className="font-semibold text-[#20372e]">{rev.communication}.0</span></div>
                      <div>Technical: <span className="font-semibold text-[#20372e]">{rev.technicalSkills}.0</span></div>
                      <div>Reliability: <span className="font-semibold text-[#20372e]">{rev.reliability}.0</span></div>
                      <div>Teamwork: <span className="font-semibold text-[#20372e]">{rev.teamwork}.0</span></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <ExpressInterestModal
        isOpen={interestModalOpen}
        onClose={() => setInterestModalOpen(false)}
        targetUser={profileUser}
        projects={projects}
        onSuccess={() => {
          fetchProfile();
        }}
      />

      <AddReviewModal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        reviewee={profileUser}
        projects={projects}
        onSuccess={() => {
          fetchProfile();
        }}
      />

      {/* Report Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 ">
          <div className="relative w-full max-w-md bg-white rounded-xl p-6 space-y-4 shadow-xl border border-[#d5d9cc]">
            <h3 className="text-base font-bold text-[#20372e] flex items-center gap-2">
              <AlertCircle size={18} className="text-red-600" />
              Report Student to Campus Moderators
            </h3>
            {reportSuccess ? (
              <p className="text-xs text-emerald-600 font-semibold">Report submitted for administrative review.</p>
            ) : (
              <form onSubmit={handleReport} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">Reason</label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:border-[#365c47] text-[#314638]"
                  >
                    <option value="UNPROFESSIONAL">Unprofessional Conduct / Ghosting</option>
                    <option value="SPAM">Spam or Irrelevant Requests</option>
                    <option value="HARASSMENT">Inappropriate Communication</option>
                    <option value="MISREPRESENTATION">False Skill Claims or Fake Profile</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">Incident Details</label>
                  <textarea
                    rows={3}
                    required
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Provide specific context to help administrators investigate..."
                    className="w-full px-3 py-1.5 text-xs bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:border-[#365c47] text-[#314638] resize-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(false)}
                    className="px-3 py-1.5 text-xs text-[#66705f] hover:text-[#20372e]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
