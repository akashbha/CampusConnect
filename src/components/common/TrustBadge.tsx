import React from 'react';
import { ShieldCheck, Sparkles } from 'lucide-react';

export const TrustBadge: React.FC<{
  verified?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}> = ({ verified = true, size = 'md', showLabel = true }) => {
  if (!verified) return null;

  const sizeClasses = {
    sm: 'text-xs py-0.5 px-2',
    md: 'text-xs py-1 px-2.5',
    lg: 'text-sm py-1 px-3',
  };

  const iconSizes = {
    sm: 12,
    md: 14,
    lg: 16,
  };

  return (
    <span
      id="verified-student-badge"
      className={`inline-flex items-center gap-1.5 rounded-md font-medium bg-[#EFF6FF] text-[#2563EB] border border-blue-200/70 ${sizeClasses[size]} select-none`}
      title="Verified University Student: Enrolled with verified institutional email"
    >
      <ShieldCheck size={iconSizes[size]} className="text-[#2563EB] shrink-0" />
      {showLabel && <span>Verified Student</span>}
    </span>
  );
};

export const MatchBadge: React.FC<{
  score: number;
  reasons?: string[];
  onClick?: () => void;
}> = ({ score, reasons, onClick }) => {
  const getBadgeColor = (s: number) => {
    if (s >= 90) return 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]';
    if (s >= 75) return 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]';
    return 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]';
  };

  return (
    <button
      id={`match-badge-${score}`}
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${getBadgeColor(
        score
      )} cursor-pointer transition-all hover:bg-opacity-80 active:scale-95`}
      title={reasons && reasons.length > 0 ? reasons.join(' • ') : 'Calculated collaboration compatibility'}
    >
      <Sparkles size={13} className="shrink-0 text-[#F59E0B]" />
      <span>{score}% Match</span>
    </button>
  );
};
