/**
 * Animated Face Avatar Utilities
 * Generates and provides lively animated cartoon/vector face avatars for all students, faculty, and admins.
 */

export interface AvatarOptions {
  seed?: string;
  role?: string;
  department?: string;
  style?: 'avataaars' | 'adventurer' | 'lorelei' | 'bottts';
}

// Preset animated avatar URLs tailored for each demo persona
export const PRESET_ANIMATED_AVATARS: Record<string, string> = {
  // Students
  usr_akash:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=AkashBhagoji&backgroundColor=b6e3f4',
  'akashbhagoji90163@gmail.com':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=AkashBhagoji&backgroundColor=b6e3f4',

  usr_priya:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=PriyaSharma&backgroundColor=ffd5dc',
  'priya.sharma@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=PriyaSharma&backgroundColor=ffd5dc',

  usr_rahul:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=RahulVerma&backgroundColor=c0aede',
  'rahul.verma@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=RahulVerma&backgroundColor=c0aede',

  usr_ananya:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=AnanyaIyer&backgroundColor=ffdfbf',
  'ananya.iyer@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=AnanyaIyer&backgroundColor=ffdfbf',

  usr_vivek:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=VivekPatel&backgroundColor=d1d4f9',
  'vivek.patel@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=VivekPatel&backgroundColor=d1d4f9',

  usr_sneha:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=SnehaKulkarni&backgroundColor=ffd5dc',
  'sneha.kulkarni@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=SnehaKulkarni&backgroundColor=ffd5dc',

  usr_arjun:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=ArjunDeshmukh&backgroundColor=b6e3f4',
  'arjun.deshmukh@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=ArjunDeshmukh&backgroundColor=b6e3f4',

  usr_meera:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=MeeraNambiar&backgroundColor=c0aede',
  'meera.nambiar@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=MeeraNambiar&backgroundColor=c0aede',

  // Administration
  usr_admin:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=CampusAdmin&backgroundColor=b6e3f4',
  'admin@campusconnect.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=CampusAdmin&backgroundColor=b6e3f4',

  // Faculty / Professors
  usr_prof_rao:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
  'rajeshwar.rao@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
  'rajeshwar.rao@rvce.edu.in':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',

  usr_prof_raman:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrSunitaRaman&backgroundColor=ffdfbf',
  'sunita.raman@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrSunitaRaman&backgroundColor=ffdfbf',
  'sunita.raman@rvce.edu.in':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrSunitaRaman&backgroundColor=ffdfbf',

  usr_prof_dharani:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrAndheDharani&backgroundColor=b6e3f4',
  'andhedharani@rvce.edu.in':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrAndheDharani&backgroundColor=b6e3f4',
  'andhe.dharani@rvce.edu.in':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrAndheDharani&backgroundColor=b6e3f4',

  // Institution Head / Principal
  usr_principal:
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede',
  'principal@apex.edu':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede',
  'principal@rvce.edu.in':
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede',
};

/**
 * Returns an animated face avatar URL for any user.
 * Replaces traditional static Unsplash photographs with expressive animated cartoon avatars.
 */
export function getAnimatedFaceAvatar(
  identifier?: string,
  role?: string,
  name?: string
): string {
  // Check preset dictionary first
  if (identifier && PRESET_ANIMATED_AVATARS[identifier]) {
    return PRESET_ANIMATED_AVATARS[identifier];
  }

  // If current avatar is already an animated avatar (Dicebear or svg)
  if (identifier && identifier.includes('dicebear.com') && identifier.includes('/svg')) {
    return identifier;
  }

  // If identifier is an unsplash photo or generic URL, synthesize a custom animated face avatar
  const seedName = encodeURIComponent(
    (name || identifier || 'Scholar')
      .replace(/https?:\/\/[^/]+/g, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 20) || 'Scholar'
  );

  const cleanRole = (role || '').toUpperCase();
  const bgColors = ['b6e3f4', 'ffd5dc', 'c0aede', 'ffdfbf', 'd1d4f9'];
  const colorIndex = Math.abs(
    (seedName || '').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  ) % bgColors.length;
  const chosenBg = bgColors[colorIndex];

  if (cleanRole === 'FACULTY' || cleanRole === 'PROFESSOR') {
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${seedName}&backgroundColor=d1d4f9`;
  }

  if (cleanRole === 'COLLEGE_ADMIN' || cleanRole === 'ADMIN') {
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${seedName}&backgroundColor=c0aede`;
  }

  // Student animated avatar
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${seedName}&backgroundColor=${chosenBg}`;
}

/**
 * Inline Animated SVG Face Data URI
 * Guaranteed to display instantly even with zero network connectivity.
 * Features animated blinking eyes and smiling face expression.
 */
export function getInlineAnimatedFaceSvg(seed: string = 'User', role: string = 'STUDENT'): string {
  const safeSeed = String(seed || 'User').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'User';
  const isFaculty = role === 'FACULTY' || role === 'PROFESSOR';
  const isAdmin = role === 'COLLEGE_ADMIN' || role === 'ADMIN';

  const bgGradientStart = isFaculty ? '#8B5CF6' : isAdmin ? '#7C3AED' : '#3B82F6';
  const bgGradientEnd = isFaculty ? '#10B981' : isAdmin ? '#6366F1' : '#06B6D4';

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="100%" height="100%">
  <defs>
    <linearGradient id="avatarGrad_${safeSeed}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgGradientStart}"/>
      <stop offset="100%" stop-color="${bgGradientEnd}"/>
    </linearGradient>
    <style>
      @keyframes blink {
        0%, 92%, 100% { transform: scaleY(1); }
        96% { transform: scaleY(0.1); }
      }
      @keyframes floatHead {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-2px); }
      }
      .anim-head {
        animation: floatHead 3.5s ease-in-out infinite;
        transform-origin: center;
      }
      .anim-eyes {
        animation: blink 4s infinite;
        transform-origin: 60px 52px;
      }
    </style>
  </defs>
  <!-- Background circle -->
  <rect width="120" height="120" rx="60" fill="url(#avatarGrad_${safeSeed})" />
  
  <g class="anim-head">
    <!-- Animated Face Body / Head -->
    <ellipse cx="60" cy="56" rx="32" ry="34" fill="#FFE0BD" />
    
    <!-- Hair / Hat -->
    <path d="M28 50 C28 26, 92 26, 92 50 C86 36, 68 34, 60 35 C50 36, 34 38, 28 50 Z" fill="#2D3748" />

    <!-- Animated Blinking Eyes -->
    <g class="anim-eyes">
      <circle cx="48" cy="52" r="3.5" fill="#1A202C" />
      <circle cx="72" cy="52" r="3.5" fill="#1A202C" />
      <circle cx="49.5" cy="50.5" r="1" fill="#FFFFFF" />
      <circle cx="73.5" cy="50.5" r="1" fill="#FFFFFF" />
    </g>

    <!-- Eyebrows -->
    <path d="M43 45 Q48 43 53 45" stroke="#1A202C" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <path d="M67 45 Q72 43 77 45" stroke="#1A202C" stroke-width="1.8" stroke-linecap="round" fill="none"/>

    <!-- Blush cheeks -->
    <ellipse cx="42" cy="60" rx="4" ry="2" fill="#FF8A8A" opacity="0.5" />
    <ellipse cx="78" cy="60" rx="4" ry="2" fill="#FF8A8A" opacity="0.5" />

    <!-- Smiling Mouth -->
    <path d="M52 64 Q60 72 68 64" stroke="#C53030" stroke-width="2.5" stroke-linecap="round" fill="none" />

    <!-- Collar / Torso -->
    <path d="M36 94 C36 80, 84 80, 84 94 L84 120 L36 120 Z" fill="#FFFFFF" opacity="0.9" />
  </g>
</svg>
`.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
