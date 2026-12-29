import React from 'react';
import { Check, Compass, Users, Clock, CheckCircle2 } from 'lucide-react';
import { OpportunityStatus } from '../../shared/types';

interface OpportunityLifecycleStepperProps {
  currentStatus: OpportunityStatus | string;
  onStatusChange?: (newStatus: OpportunityStatus) => void;
  isEditable?: boolean;
}

const STAGES: {
  status: OpportunityStatus;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  {
    status: 'PLANNING',
    label: 'Planning',
    sublabel: 'Scope & Architecture',
    icon: Compass,
  },
  {
    status: 'RECRUITING',
    label: 'Recruiting',
    sublabel: 'Forming Cross-Dept Team',
    icon: Users,
  },
  {
    status: 'IN_PROGRESS',
    label: 'In-Progress',
    sublabel: 'Active Sprint Execution',
    icon: Clock,
  },
  {
    status: 'COMPLETED',
    label: 'Completed',
    sublabel: 'Showcase & Handoff',
    icon: CheckCircle2,
  },
];

export const OpportunityLifecycleStepper: React.FC<OpportunityLifecycleStepperProps> = ({
  currentStatus,
  onStatusChange,
  isEditable = false,
}) => {
  const normStatus = (currentStatus === 'OPEN' ? 'RECRUITING' : currentStatus)?.toUpperCase();

  const currentIndex = STAGES.findIndex((s) => s.status === normStatus);
  const activeIndex = currentIndex >= 0 ? currentIndex : 1; // default to Recruiting

  return (
    <div id="opportunity-lifecycle-stepper" className="space-y-2">
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="font-semibold text-[#475569] uppercase tracking-wider">
          Opportunity Lifecycle Phase
        </span>
        {isEditable && (
          <span className="text-[11px] text-[#365c47] font-medium">
            (Click any phase to update status)
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {STAGES.map((stage, idx) => {
          const isCompleted = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const isPending = idx > activeIndex;
          const Icon = stage.icon;

          return (
            <button
              key={stage.status}
              type="button"
              disabled={!isEditable}
              onClick={() => {
                if (isEditable && onStatusChange) {
                  onStatusChange(stage.status);
                }
              }}
              className={`p-2.5 rounded-lg border text-left transition-all relative ${
                isCurrent
                  ? 'bg-[#edf0e6] border-[#365c47] ring-1 ring-[#365c47]/30'
                  : isCompleted
                  ? 'bg-white border-[#CBD5E1] hover:border-slate-400'
                  : 'bg-[#f6f4ed] border-[#d5d9cc] opacity-75'
              } ${isEditable ? 'cursor-pointer hover:shadow-xs' : 'cursor-default'}`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    isCurrent
                      ? 'bg-[#365c47] text-white'
                      : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {isCompleted ? <Check size={13} /> : idx + 1}
                </div>

                <Icon
                  size={14}
                  className={
                    isCurrent
                      ? 'text-[#365c47]'
                      : isCompleted
                      ? 'text-emerald-600'
                      : 'text-slate-400'
                  }
                />
              </div>

              <div className="font-bold text-xs text-[#20372e]">{stage.label}</div>
              <div className="text-[10px] text-[#66705f] truncate">{stage.sublabel}</div>

              {isCurrent && (
                <span className="inline-block mt-1 text-[9px] font-bold px-1.5 py-0.2 rounded bg-brand-100 text-brand-800 uppercase tracking-wider">
                  Current Phase
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
