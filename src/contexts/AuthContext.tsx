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
    email: 'akashbhagoji90163@gmail.com',
    role: 'STUDENT',
    department: 'Computer Science',
    year: '4',
    avatar: PRESET_ANIMATED_AVATARS['usr_akash'],
    usn: 'AIT-2024-MCA-089',
    studentId: 'AIT-2024-MCA-089',
  },
  {
    id: 'usr_priya',
    name: 'Priya Sharma',
    email: 'priya.sharma@apex.edu',
    role: 'STUDENT',
    department: 'Design',
    year: '3',
    avatar: PRESET_ANIMATED_AVATARS['usr_priya'],
    usn: 'AIT-2024-DES-014',
    studentId: 'AIT-2024-DES-014',
  },
  {
    id: 'usr_prof_rao',
    name: 'Dr. Rajeshwar Rao',
    email: 'rajeshwar.rao@apex.edu',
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
    email: 'sunita.raman@apex.edu',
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
    email: 'andhedharani@rvce.edu.in',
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
    email: 'principal@apex.edu',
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
  login: (email: string, password?: string, expectedRole?: UserRole) => Promise<{ success: boolean; error?: string; actualRole?: UserRole; suggestedRoute?: string }>;
  register: (data: any) => Promise<{ success: boolean; error?: string }>;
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
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>(DEFAULT_DEMO_ACCOUNTS);

  const fetchDemoAccounts = async () => {
    const res = await api.get<DemoAccount[]>('/auth/demo-accounts');
    if (res.success && res.data && res.data.length > 0) {
      setDemoAccounts(res.data);
    }
  };

  const refreshUser = async () => {
    if (!api.getAccessToken()) {
      setIsLoading(false);
      return;
    }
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
    fetchDemoAccounts();
    const token = api.getAccessToken();
    if (!token) {
      // Default auto-login to Akash Bhagoji (Student) for instant demo responsiveness
      api.post<AuthResponse>('/auth/login', {
        email: 'akashbhagoji90163@gmail.com',
        password: 'Student@123',
      }).then((res) => {
        if (res.success && res.data) {
          api.setTokens(res.data.tokens);
          setUser(res.data.user);
        }
        setIsLoading(false);
      }).catch(() => {
        setIsLoading(false);
      });
    } else {
      refreshUser();
    }
  }, []);

  const login = async (
    email: string,
    password = 'Student@123',
    expectedRole?: UserRole
  ): Promise<{ success: boolean; error?: string; actualRole?: UserRole; suggestedRoute?: string }> => {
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
      actualRole: (res.error as any)?.actualRole,
      suggestedRoute: (res.error as any)?.suggestedRoute,
    };
  };

  const register = async (data: any): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    const res = await api.post<AuthResponse>('/auth/register', data);
    setIsLoading(false);
    if (res.success && res.data) {
      api.setTokens(res.data.tokens);
      setUser(res.data.user);
      fetchDemoAccounts();
      return { success: true };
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
    let target = demoAccounts.find((d) => d.id === userId);
    if (!target) {
      target = DEFAULT_DEMO_ACCOUNTS.find((d) => d.id === userId);
    }
    if (!target) return false;

    // Pick role-appropriate password
    let pwd = 'Student@123';
    if (target.role === 'FACULTY' || (target as any).role === 'PROFESSOR') {
      pwd = 'Faculty@123';
    } else if (target.role === 'COLLEGE_ADMIN') {
      pwd = 'Principal@123';
    } else if (target.role === 'ADMIN') {
      pwd = 'Admin@123';
    }

    // Try primary password
    let res = await login(target.email, pwd, target.role);
    if (!res.success) {
      // Try universal demo password fallback
      res = await login(target.email, 'Student@123', target.role);
    }
    if (!res.success) {
      // Try without expectedRole constraint in case role names differ
      res = await login(target.email, pwd);
      if (!res.success) {
        res = await login(target.email, 'Student@123');
      }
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

