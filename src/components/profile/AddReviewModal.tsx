import React, { useState } from 'react';
import { X, Star, CheckCircle2 } from 'lucide-react';
import { User, Project } from '../../shared/types';
import { api } from '../../api/client';
import { Modal } from '../common/Modal';

interface AddReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reviewee: User;
  projects?: Project[];
  onSuccess?: () => void;
}

export const AddReviewModal: React.FC<AddReviewModalProps> = ({
  isOpen,
  onClose,
  reviewee,
  projects = [],
  onSuccess,
}) => {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [projectTitle, setProjectTitle] = useState(projects[0]?.title || '');
  const [communication, setCommunication] = useState(5);
  const [technicalSkills, setTechnicalSkills] = useState(5);
  const [reliability, setReliability] = useState(5);
  const [teamwork, setTeamwork] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  if (!isOpen) return null;

  const overall = Number(((communication + technicalSkills + reliability + teamwork) / 4).toFixed(1));

  const handleRatingChange = (category: string, value: number) => {
    if (category === 'communication') setCommunication(value);
    if (category === 'technicalSkills') setTechnicalSkills(value);
    if (category === 'reliability') setReliability(value);
    if (category === 'teamwork') setTeamwork(value);
  };

  const renderStars = (category: string, currentVal: number) => {
    return (
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => handleRatingChange(category, star)}
            className="p-1 text-slate-300 hover:text-amber-400 focus:outline-none transition-colors"
          >
            <Star
              size={20}
              className={
                star <= currentVal
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300'
              }
            />
          </button>
        ))}
        <span className="ml-2 text-xs font-bold text-slate-700">{currentVal}.0</span>
      </div>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      setError('Please provide feedback describing your collaboration experience.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    const res = await api.post('/reviews', {
      revieweeId: reviewee.id,
      projectId: projectId || undefined,
      projectTitle: projectTitle || 'Interdisciplinary Collaboration',
      communication,
      technicalSkills,
      reliability,
      teamwork,
      comment: comment.trim(),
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
      setError(res.error?.message || 'Failed to submit review.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={`Rate and review ${reviewee.name}`}
      backdropClassName="bg-slate-900/60"
      className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
    >
        <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h3 className="text-base font-bold text-slate-900">Rate & Review Collaboration</h3>
            <p className="text-xs text-slate-500">Provide authentic feedback for {reviewee.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review dialog"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        {submittedSuccess ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 size={32} />
            </div>
            <h4 className="text-lg font-bold text-slate-900">Review Submitted!</h4>
            <p className="text-sm text-slate-500">
              Thank you for strengthening campus trust. The student's reputation profile has been updated.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {error && (
              <div className="p-3 text-xs font-medium text-red-700 bg-red-50 rounded-xl border border-red-200">
                {error}
              </div>
            )}

            {/* Overall Score Summary Header */}
            <div className="p-4 rounded-lg bg-brand-50/60 border border-brand-200/60 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-brand-900 uppercase tracking-wider">Overall Collaboration Score</span>
                <p className="text-xs text-slate-600">Calculated composite across 4 competencies</p>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-white rounded-xl shadow-xs border border-brand-200">
                <Star size={18} className="fill-amber-400 text-amber-400" />
                <span className="text-lg font-semibold text-slate-900">{overall}</span>
                <span className="text-xs text-slate-400">/ 5.0</span>
              </div>
            </div>

            {/* Rating categories */}
            <div className="space-y-3.5 bg-slate-50/70 p-4 rounded-lg border border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">Communication</p>
                  <p className="text-[11px] text-slate-500">Clarity, responsiveness, feedback sharing</p>
                </div>
                {renderStars('communication', communication)}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                <div>
                  <p className="text-xs font-bold text-slate-800">Technical Skills</p>
                  <p className="text-[11px] text-slate-500">Execution capability, engineering craftsmanship</p>
                </div>
                {renderStars('technicalSkills', technicalSkills)}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                <div>
                  <p className="text-xs font-bold text-slate-800">Reliability</p>
                  <p className="text-[11px] text-slate-500">Meeting deadlines, accountability</p>
                </div>
                {renderStars('reliability', reliability)}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                <div>
                  <p className="text-xs font-bold text-slate-800">Teamwork</p>
                  <p className="text-[11px] text-slate-500">Cross-department empathy, flexibility</p>
                </div>
                {renderStars('teamwork', teamwork)}
              </div>
            </div>

            {/* Project Context */}
            {projects.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Associated Project
                </label>
                <select
                  value={projectId}
                  onChange={(e) => {
                    setProjectId(e.target.value);
                    const selected = projects.find((p) => p.id === e.target.value);
                    if (selected) setProjectTitle(selected.title);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 text-slate-800"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Qualitative Comment */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Written Feedback & Recommendation <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={`Describe how ${reviewee.name} contributed to the team, their technical strengths, and what future collaborators can expect...`}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 text-slate-800 resize-none"
              />
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                id="submit-review-btn"
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50 rounded-xl shadow-xs transition-all"
              >
                {isSubmitting ? 'Posting Review...' : 'Publish Official Review'}
              </button>
            </div>
          </form>
        )}
    </Modal>
  );
};
