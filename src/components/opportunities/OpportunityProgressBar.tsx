import React from 'react';
import { OpportunityStatus } from '../../shared/types';
import { getStatusConfig } from './OpportunityStatusBadge';

interface OpportunityProgressBarProps {
  progress?: number;
  status?: OpportunityStatus | string;
  milestone?: string;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  compact?: boolean;
  className?: string;
}

export const OpportunityProgressBar: React.FC<OpportunityProgressBarProps> = ({
  progress,
  status = 'IN_PROGRESS',
  milestone,
  size = 'md',
  showLabel = true,
  compact = false,
  className = '',
}) => {
  const effectiveSize = compact ? 'sm' : size;
  const effectiveShowLabel = compact ? false : showLabel;
  const config = getStatusConfig(status);

  // Compute fallback progress if none provided
  const computedProgress = React.useMemo(() => {
    if (typeof progress === 'number' && !isNaN(progress)) {
      return Math.min(100, Math.max(0, Math.round(progress)));
    }
    const norm = status?.toUpperCase();
    if (norm === 'COMPLETED') return 100;
    if (norm === 'IN_PROGRESS') return 60;
    if (norm === 'PLANNING') return 20;
    return 35; // Default for RECRUITING / OPEN
  }, [progress, status]);

  const heightClasses = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-2.5',
  }[effectiveSize];

  return (
    <div id="opportunity-progress-indicator" className={`space-y-1.5 ${className}`}>
      {effectiveShowLabel && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#64748B] flex items-center gap-1.5">
            <span>Opportunity Progress</span>
            {milestone && (
              <span className="hidden sm:inline-block font-normal text-[#94A3B8] truncate max-w-[200px]" title={milestone}>
                • {milestone}
              </span>
            )}
          </span>
          <span className="font-bold text-[#0F172A] tabular-nums">
            {computedProgress}%
          </span>
        </div>
      )}

      {/* Progress Track */}
      <div
        className={`w-full bg-[#F1F5F9] rounded-full overflow-hidden border border-[#E2E8F0] ${heightClasses}`}
        role="progressbar"
        aria-valuenow={computedProgress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`${heightClasses} rounded-full transition-all duration-300 ease-out ${config.barColor}`}
          style={{ width: `${computedProgress}%` }}
        />
      </div>

      {milestone && !showLabel && (
        <p className="text-[11px] text-[#64748B] truncate" title={milestone}>
          <span className="font-medium text-[#475569]">Milestone:</span> {milestone}
        </p>
      )}
    </div>
  );
};

export default OpportunityProgressBar;
