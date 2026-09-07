import React from 'react';
import { Compass, UserPlus, Clock, CheckCircle2, Archive } from 'lucide-react';
import { OpportunityStatus } from '../../shared/types';

interface OpportunityStatusBadgeProps {
  status: OpportunityStatus | string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  className?: string;
}

export const getStatusConfig = (status: OpportunityStatus | string) => {
  const norm = status?.toUpperCase();

  switch (norm) {
    case 'PLANNING':
      return {
        label: 'Planning',
        color: 'text-[#7C3AED] bg-[#F5F3FF] border-[#DDD6FE]',
        dotColor: 'bg-[#7C3AED]',
        barColor: 'bg-[#7C3AED]',
        Icon: Compass,
        description: 'Ideation & architecture scope',
      };
    case 'RECRUITING':
    case 'OPEN':
      return {
        label: 'Recruiting',
        color: 'text-[#2563EB] bg-[#EFF6FF] border-[#BFDBFE]',
        dotColor: 'bg-[#2563EB]',
        barColor: 'bg-[#2563EB]',
        Icon: UserPlus,
        description: 'Actively reviewing applicant inquiries',
      };
    case 'IN_PROGRESS':
      return {
        label: 'In-Progress',
        color: 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]',
        dotColor: 'bg-[#D97706]',
        barColor: 'bg-[#D97706]',
        Icon: Clock,
        description: 'Active sprint execution',
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        color: 'text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]',
        dotColor: 'bg-[#059669]',
        barColor: 'bg-[#059669]',
        Icon: CheckCircle2,
        description: 'Finalized showcase & deployed output',
      };
    case 'CLOSED':
      return {
        label: 'Closed',
        color: 'text-[#64748B] bg-[#F8FAFC] border-[#E2E8F0]',
        dotColor: 'bg-[#64748B]',
        barColor: 'bg-[#64748B]',
        Icon: Archive,
        description: 'Archived opportunity cycle',
      };
    default:
      return {
        label: status || 'Recruiting',
        color: 'text-[#2563EB] bg-[#EFF6FF] border-[#BFDBFE]',
        dotColor: 'bg-[#2563EB]',
        barColor: 'bg-[#2563EB]',
        Icon: UserPlus,
        description: 'Active opportunity listing',
      };
  }
};

export const OpportunityStatusBadge: React.FC<OpportunityStatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
  className = '',
}) => {
  const config = getStatusConfig(status);
  const Icon = config.Icon;

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-0.5 gap-1.5',
    lg: 'text-xs sm:text-sm px-3 py-1 gap-2 font-semibold',
  }[size];

  const iconSizes = {
    sm: 10,
    md: 12,
    lg: 14,
  }[size];

  return (
    <span
      id={`opportunity-status-tag-${status.toLowerCase()}`}
      className={`inline-flex items-center font-semibold rounded-md border whitespace-nowrap tracking-tight ${config.color} ${sizeClasses} ${className}`}
      title={config.description}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dotColor} shrink-0`} />
      {showIcon && <Icon size={iconSizes} className="shrink-0" />}
      <span>{config.label}</span>
    </span>
  );
};

export default OpportunityStatusBadge;
