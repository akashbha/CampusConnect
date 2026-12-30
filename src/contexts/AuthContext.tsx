import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, AuthResponse, UserRole } from '../shared/types';
import { api } from '../api/client';
import { PRESET_ANIMATED_AVATARS } from '../utils/avatar';

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  department: string;
  year: string;
  semester?: number;
  role: UserRole;
  avatar: string;
  designation?: string;
  facultyId?: string;
  studentId?: string;
  usn?: string;
}

const DEFAULT_DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'usr_akash',
    name: 'Akash Bhagoji',
    email: 'demo.student@rvce.edu.in',
    role: 'STUDENT',
    department: 'Computer Science',
    year: '4',
    avatar: PRESET_ANIMATED_AVATARS['usr_akash'],
    usn: '1RV24MC089',
    studentId: '1RV24MC089',
  },
  {
    id: 'usr_priya',
    name: 'Priya Sharma',
    email: 'priya.sharma@rvce.edu.in',
    role: 'STUDENT',
    department: 'Design',
    year: '3',
    avatar: PRESET_ANIMATED_AVATARS['usr_priya'],
    usn: '1RV24DS014',
    studentId: '1RV24DS014',
  },
  {
    id: 'usr_prof_rao',
    name: 'Dr. Rajeshwar Rao',
    email: 'rajeshwar.rao@rvce.edu.in',
    role: 'FACULTY',
    department: 'Computer Science',
    year: '4',
    avatar: PRESET_ANIMATED_AVATARS['usr_prof_rao'],
    facultyId: 'FAC-CSE-042',
    designation: 'Faculty & Head of AI Research',
  },
  {
    id: 'usr_prof_raman',
    name: 'Dr. Sunita Raman',
    email: 'sunita.raman@rvce.edu.in',
    role: 'FACULTY',
    department: 'Design',
    year: '4',
    avatar: PRESET_ANIMATED_AVATARS['usr_prof_raman'],
    facultyId: 'FAC-DES-018',
    designation: 'Associate Faculty of Design & HCI',
  },
  {
    id: 'usr_prof_dharani',
    name: 'Dr. Andhe Dharani',
    email: 'hod.mca@rvce.edu.in',
    role: 'FACULTY',
    department: 'Master of Computer Applications (MCA)',
    year: '4',
    avatar: PRESET_ANIMATED_AVATARS['usr_prof_dharani'],
    facultyId: 'FAC-RV-MCA-001',
    designation: 'Professor & Director, MCA',
  },
  {
    id: 'usr_principal',
    name: 'Dr. H. V. Venkatesh',
    email: 'principal@rvce.edu.in',
    role: 'COLLEGE_ADMIN',
    department: 'Academic Administration',
    year: '4',
    avatar: PRESET_ANIMATED_AVATARS['usr_principal'],
    facultyId: 'PRIN-ADM-001',
    designation: 'Principal & College Head',
  },
  {
    id: 'usr_admin',
    name: 'Campus Connect Administration',
    email: 'admin@campusconnect.edu',
    role: 'ADMIN',
    department: 'Administration',
    year: '4',
    avatar: PRESET_ANIMATED_AVATARS['usr_admin'],
    studentId: 'STAFF-ADM-001',
    designation: 'Super Administrator',
  }
];

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password?: string, expectedRole?: UserRole) => Promise<{ success: boolean; error?: string; code?: string; email?: string; actualRole?: UserRole; suggestedRoute?: string }>;
  register: (data: any) => Promise<{ success: boolean; error?: string; verificationSent?: boolean }>;
  logout: () => Promise<void>;
  switchDemoAccount: (userId: string) => Promise<boolean>;
  updateUser: (updates: Partial<User>) => void;
  demoAccounts: DemoAccount[];
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>(import.meta.env.DEV ? DEFAULT_DEMO_ACCOUNTS : []);

  const fetchDemoAccounts = async () => {
    if (!import.meta.env.DEV) return;
    const res = await api.get<DemoAccount[]>('/auth/demo-accounts');
    if (res.success && res.data && res.data.length > 0) {
      setDemoAccounts(res.data);
    }
  };

  const refreshUser = async () => {
    try {
      const res = await api.get<User>('/auth/me');
      if (res.success && res.data) {
        setUser(res.data);
      } else {
        api.clearTokens();
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (import.meta.env.DEV) fetchDemoAccounts();
    refreshUser();
  }, []);

  const login = async (
    email: string,
    password = '',
    expectedRole?: UserRole
  ): Promise<{ success: boolean; error?: string; code?: string; email?: string; actualRole?: UserRole; suggestedRoute?: string }> => {
    setIsLoading(true);
    const res = await api.post<AuthResponse>('/auth/login', { email, password, expectedRole });
    setIsLoading(false);
    if (res.success && res.data) {
      api.setTokens(res.data.tokens);
      setUser(res.data.user);
      return { success: true };
    }
    return {
      success: false,
      error: res.error?.message || 'Login failed',
      code: res.error?.code,
      email: res.error?.email,
      actualRole: (res.error as any)?.actualRole,
      suggestedRoute: (res.error as any)?.suggestedRoute,
    };
  };

  const register = async (data: any): Promise<{ success: boolean; error?: string; verificationSent?: boolean }> => {
    setIsLoading(true);
    const res = await api.post<{ requiresEmailVerification: boolean; verificationSent: boolean }>('/auth/register', data);
    setIsLoading(false);
    if (res.success && res.data?.requiresEmailVerification) {
      return { success: true, verificationSent: res.data.verificationSent };
    }
    return { success: false, error: res.error?.message || 'Registration failed' };
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    api.clearTokens();
    setUser(null);
  };

  const switchDemoAccount = async (userId: string): Promise<boolean> => {
    if (!import.meta.env.DEV) return false;
    let target = demoAccounts.find((d) => d.id === userId);
    if (!target) {
      target = DEFAULT_DEMO_ACCOUNTS.find((d) => d.id === userId);
    }
    if (!target) return false;

    // Pick role-appropriate password (dev-only sandbox)
    let pwd = 'Student@123';
    if (target.role === 'FACULTY' || (target as any).role === 'PROFESSOR') {
      pwd = 'Faculty@123';
    } else if (target.role === 'COLLEGE_ADMIN') {
      pwd = 'Principal@123';
    } else if (target.role === 'ADMIN') {
      pwd = 'Admin@123';
    }

    let res = await login(target.email, pwd, target.role);
    if (!res.success) {
      res = await login(target.email, pwd);
    }
    return res.success;
  };

  const updateUser = (updates: Partial<User>) => {
    if (user) {
      setUser({ ...user, ...updates });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        logout,
        switchDemoAccount,
        updateUser,
        demoAccounts,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

