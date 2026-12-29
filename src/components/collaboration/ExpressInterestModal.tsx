import React, { useState } from 'react';
import { X, Send, Sparkles, Clock, Target, Award, CheckCircle2 } from 'lucide-react';
import { User, Project } from '../../shared/types';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { TrustBadge } from '../common/TrustBadge';
import { UserAvatar } from '../common/UserAvatar';
import { Modal } from '../common/Modal';

interface ExpressInterestModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: User;
  projects?: Project[];
  preselectedProjectId?: string;
  onSuccess?: () => void;
}

export const ExpressInterestModal: React.FC<ExpressInterestModalProps> = ({
  isOpen,
  onClose,
  targetUser,
  projects = [],
  preselectedProjectId,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [projectId, setProjectId] = useState<string>(preselectedProjectId || '');
  const [purpose, setPurpose] = useState('');
  const [requiredSkill, setRequiredSkill] = useState(targetUser.skills[0] || '');
  const [reason, setReason] = useState('');
  const [expectedContribution, setExpectedContribution] = useState('');
  const [availability, setAvailability] = useState('5-8 hours / week, flexible weekends');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purpose.trim() || !reason.trim() || !expectedContribution.trim()) {
      setError('Please provide the collaboration purpose, reason, and expected contribution.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    const res = await api.post('/requests', {
      receiverId: targetUser.id,
      projectId: projectId || undefined,
      purpose: purpose.trim(),
      requiredSkill: requiredSkill.trim(),
      reason: reason.trim(),
      expectedContribution: expectedContribution.trim(),
      availability: availability.trim(),
    });

    setIsSubmitting(false);

    if (res.success) {
      setSubmittedSuccess(true);
      setTimeout(() => {
        onSuccess?.();
        onClose();
        setSubmittedSuccess(false);
      }, 1500);
    } else {
      setError(res.error?.message || 'Failed to submit collaboration request.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={`Send collaboration request to ${targetUser.name}`}
      backdropClassName="bg-slate-900/50"
      className="relative w-full max-w-xl bg-white rounded-xl shadow-xl border border-[#d5d9cc] overflow-hidden"
    >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#d5d9cc] bg-white">
          <div className="flex items-center gap-3">
            <UserAvatar
              src={targetUser.avatar}
              name={targetUser.name}
              role={targetUser.role}
              id={targetUser.id}
              className="w-10 h-10 rounded-full"
            />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#20372e]">{targetUser.name}</h3>
                <TrustBadge verified={targetUser.verified} size="sm" showLabel={false} />
              </div>
              <p className="text-xs text-[#66705f]">
                {targetUser.department} • Year {targetUser.year} {targetUser.semester ? `(Sem ${targetUser.semester})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close collaboration request dialog"
            className="p-1.5 text-[#66705f] hover:text-[#20372e] rounded-md hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {submittedSuccess ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200">
              <CheckCircle2 size={28} />
            </div>
            <h4 className="text-base font-bold text-[#20372e]">Collaboration Request Sent!</h4>
            <p className="text-xs text-[#66705f] max-w-sm mx-auto">
              {targetUser.name} will be notified in real time. Once they accept, your team conversation will unlock immediately.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
            {error && (
              <div className="p-3 text-xs font-medium text-red-700 bg-red-50 rounded-md border border-red-200">
                {error}
              </div>
            )}

            <div className="p-3 rounded-lg bg-[#edf0e6] border border-brand-100 text-xs text-[#314638] flex items-start gap-2.5">
              <Sparkles size={15} className="text-[#365c47] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[#20372e]">Trust Before Contact:</span> Detailed requests with clear expectations are 3.8× more likely to be accepted by students from other departments.
              </div>
            </div>

            {/* Select existing project or general collaboration */}
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Target Project (Optional)
              </label>
              <select
                id="interest-project-select"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
              >
                <option value="">General Interdisciplinary Collaboration</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.department})
                  </option>
                ))}
              </select>
            </div>

            {/* Purpose / Role */}
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Purpose / Proposed Role <span className="text-red-500">*</span>
              </label>
              <input
                id="interest-purpose-input"
                type="text"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g. Lead UI/UX Designer for Campus Navigation App"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
              />
            </div>

            {/* Required Skill Focus */}
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Primary Skill Required From {targetUser.name.split(' ')[0]}
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {targetUser.skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => setRequiredSkill(skill)}
                    className={`text-xs px-2.5 py-1 rounded-md border font-medium transition-colors ${
                      requiredSkill === skill
                        ? 'bg-[#365c47] text-white border-[#365c47]'
                        : 'bg-[#f6f4ed] text-[#475569] border-[#d5d9cc] hover:bg-slate-100'
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>
              <input
                id="interest-skill-input"
                type="text"
                value={requiredSkill}
                onChange={(e) => setRequiredSkill(e.target.value)}
                placeholder="Or specify custom technical capability"
                className="w-full px-3 py-1.5 text-xs bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
              />
            </div>

            {/* Why do you want to collaborate? */}
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Why do you want to collaborate? <span className="text-red-500">*</span>
              </label>
              <textarea
                id="interest-reason-textarea"
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reference their specific projects, skills, or portfolio items that caught your attention..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638] resize-none"
              />
            </div>

            {/* Expected Contribution */}
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Expected Contribution & Deliverables <span className="text-red-500">*</span>
              </label>
              <textarea
                id="interest-contribution-textarea"
                rows={2}
                required
                value={expectedContribution}
                onChange={(e) => setExpectedContribution(e.target.value)}
                placeholder="e.g. Conduct user interviews, deliver Figma components, participate in weekly sprint reviews..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638] resize-none"
              />
            </div>

            {/* Time Commitment & Availability */}
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Availability & Time Commitment
              </label>
              <input
                id="interest-availability-input"
                type="text"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                placeholder="e.g. 5-8 hours per week, Thursday afternoons and weekends"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
              />
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-medium text-[#475569] hover:bg-slate-100 rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                id="send-collab-request-btn"
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#365c47] hover:bg-[#20372e] disabled:opacity-50 rounded-md shadow-sm transition-colors"
              >
                <Send size={14} />
                {isSubmitting ? 'Sending Request...' : 'Send Collaboration Request'}
              </button>
            </div>
          </form>
        )}
    </Modal>
  );
};
