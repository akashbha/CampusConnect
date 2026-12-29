import React from 'react';
import { X, Sparkles, CheckCircle2, ChevronRight, Layers, Award } from 'lucide-react';
import { User, MatchScoreResult } from '../../shared/types';
import { TrustBadge } from '../common/TrustBadge';
import { UserAvatar } from '../common/UserAvatar';
import { Modal } from '../common/Modal';

interface MatchScoreDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateUser: User;
  matchResult?: MatchScoreResult;
  onExpressInterest?: () => void;
}

export const MatchScoreDetailsModal: React.FC<MatchScoreDetailsModalProps> = ({
  isOpen,
  onClose,
  candidateUser,
  matchResult,
  onExpressInterest,
}) => {
  if (!isOpen) return null;

  const score = matchResult?.score || 85;
  const breakdown = matchResult?.breakdown || {
    skillCompatibility: 30,
    projectAlignment: 22,
    sharedInterests: 12,
    availability: 9,
    crossDepartmentDiversity: 9,
    reputation: 5,
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={`Match details for ${candidateUser.name}`}
      backdropClassName="bg-slate-900/60"
      className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
    >
        <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <UserAvatar
              src={candidateUser.avatar}
              name={candidateUser.name}
              role={candidateUser.role}
              id={candidateUser.id}
              className="w-12 h-12 rounded-lg"
            />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">{candidateUser.name}</h3>
                <TrustBadge verified={candidateUser.verified} size="sm" showLabel={false} />
              </div>
              <p className="text-xs text-slate-500 font-medium">
                {candidateUser.department} • {candidateUser.year}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match details"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Main Compatibility Score Banner */}
          <div className="p-5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 text-white flex items-center justify-between shadow-sm">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-brand-50 text-xs font-semibold mb-1">
                <Sparkles size={13} className="text-amber-300" />
                Interdisciplinary Synergy Engine
              </div>
              <h4 className="text-2xl font-semibold">{score}% Match</h4>
              <p className="text-xs text-brand-100 mt-0.5">High cross-department collaboration potential</p>
            </div>
            <div className="w-16 h-16 rounded-lg bg-white/10 flex items-center justify-center border border-white/20">
              <Award size={32} className="text-amber-300" />
            </div>
          </div>

          {/* Explainable Reasons */}
          <div>
            <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5">
              Why We Recommend Connecting
            </h5>
            <div className="space-y-2">
              {matchResult?.reasons?.map((reason, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-700"
                >
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span className="font-medium">{reason}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Weighted Scoring Breakdown */}
          <div>
            <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5">
              Weighted Scoring Matrix
            </h5>
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Skill Compatibility (35% weight)</span>
                  <span className="font-bold">{breakdown.skillCompatibility}/35 pts</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-brand-600 rounded-full"
                    style={{ width: `${(breakdown.skillCompatibility / 35) * 100}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Project Requirements Alignment (25% weight)</span>
                  <span className="font-bold">{breakdown.projectAlignment}/25 pts</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-brand-600 rounded-full"
                    style={{ width: `${(breakdown.projectAlignment / 25) * 100}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Cross-Department Diversity (10% weight)</span>
                  <span className="font-bold">{breakdown.crossDepartmentDiversity}/10 pts</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-brand-600 rounded-full"
                    style={{ width: `${(breakdown.crossDepartmentDiversity / 10) * 100}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Shared Academic & Project Interests (15% weight)</span>
                  <span className="font-bold">{breakdown.sharedInterests}/15 pts</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{ width: `${(breakdown.sharedInterests / 15) * 100}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-medium text-slate-700 mb-1">
                  <span>Availability & Responsiveness (10% weight)</span>
                  <span className="font-bold">{breakdown.availability}/10 pts</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{ width: `${(breakdown.availability / 10) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Action CTA */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onExpressInterest?.();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-xs"
            >
              <span>Express Interest</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
    </Modal>
  );
};
