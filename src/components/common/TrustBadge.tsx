import React from 'react';
import { ShieldCheck, Sparkles } from 'lucide-react';

export const TrustBadge: React.FC<{
  verified?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}> = ({ verified = true, size = 'md', showLabel = true }) => {
  if (!verified) return null;

  const sizeClasses = {
    sm: 'text-xs py-0.5 px-2 rounded-lg',
    md: 'text-xs py-1 px-2.5 rounded-xl',
    lg: 'text-sm py-1.5 px-3.5 rounded-xl',
  };

  const iconSizes = {
    sm: 12,
    md: 14,
    lg: 16,
  };

  return (
    <span
      id="verified-student-badge"
      className={`inline-flex items-center gap-1.5 font-extrabold bg-blue-500/15 text-blue-900 border border-blue-400/30 backdrop-blur-md shadow-2xs ${sizeClasses[size]} select-none`}
      title="Verified University Student: Enrolled with verified institutional email"
    >
      <ShieldCheck size={iconSizes[size]} className="text-blue-600 shrink-0" />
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
    if (s >= 90) return 'bg-emerald-500/15 text-emerald-900 border-emerald-400/30';
    if (s >= 75) return 'bg-blue-500/15 text-blue-900 border-blue-400/30';
    return 'bg-amber-500/15 text-amber-900 border-amber-400/30';
  };

  return (
    <button
      id={`match-badge-${score}`}
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black border backdrop-blur-md shadow-2xs ${getBadgeColor(
        score
      )} cursor-pointer transition-all hover:bg-white/40 active:scale-95`}
      title={reasons && reasons.length > 0 ? reasons.join(' • ') : 'Calculated collaboration compatibility'}
    >
      <Sparkles size={13} className="shrink-0 text-amber-500" />
      <span>{score}% Match</span>
    </button>
  );
};
