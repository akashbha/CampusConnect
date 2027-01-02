import React, { useState } from 'react';

export interface UserAvatarProps {
  src?: string;
  name?: string;
  role?: string;
  id?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  showBadge?: boolean;
  animated?: boolean;
  onClick?: () => void;
}

const SIZE_MAP = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
  '2xl': 'w-20 h-20',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name = 'User',
  role = 'STUDENT',
  className = '',
  size = 'md',
  showBadge = false,
  animated = true,
  onClick,
}) => {
  const [hasError, setHasError] = useState(false);

  React.useEffect(() => {
    setHasError(false);
  }, [src]);

  const hasCustomSize = className.includes('w-') || className.includes('h-');
  const sizeClasses = hasCustomSize ? '' : (SIZE_MAP[size] || SIZE_MAP.md);
  const roundedClass = className.includes('rounded-full') ? 'rounded-full' : 'rounded-lg';

  const roleRing =
    role === 'FACULTY' || role === 'PROFESSOR'
      ? 'ring-2 ring-emerald-400/40'
      : role === 'COLLEGE_ADMIN' || role === 'ADMIN'
      ? 'ring-2 ring-brand-400/40'
      : 'ring-2 ring-brand-400/40';

  return (
    <div
      onClick={onClick}
      className={`relative inline-block shrink-0 select-none group ${sizeClasses} ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {src && /^(data:image\/(png|jpeg|webp|gif);base64,|blob:|\/uploads\/)/i.test(src) && !hasError ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          onError={() => setHasError(true)}
          className={`w-full h-full ${roundedClass} object-cover bg-slate-100 shadow-sm transition-all duration-300 ${roleRing} ${
            animated
              ? 'group-hover:scale-105 group-hover:shadow-md'
              : ''
          }`}
        />
      ) : (
        <span className="campus-initials" role="img" aria-label={name}>
          {name.trim().split(/\s+/).filter(part => !/^dr\.?$/i.test(part)).slice(0, 2).map(part => part[0]).join('').toUpperCase()}
        </span>
      )}

      {showBadge && (
        <span
          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full ring-1 ring-emerald-200"
          title="Active online"
        />
      )}
    </div>
  );
};
