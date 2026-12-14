import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { AppLayout } from './components/layout/AppLayout';

import { Dashboard } from './pages/Dashboard';
import { Discover } from './pages/Discover';
import { Profile } from './pages/Profile';
import { Opportunities } from './pages/Opportunities';
import { Requests } from './pages/Requests';
import { Messages } from './pages/Messages';
import { Events } from './pages/Events';
import { Notifications } from './pages/Notifications';
import Announcements from './pages/Announcements';
import AnnouncementManagement from './pages/AnnouncementManagement';
import { Admin } from './pages/Admin';
import { Settings } from './pages/Settings';
import Landing from './pages/Landing';
import Login from './pages/Login';
import DemoLogin from './pages/DemoLogin';
import { Register } from './pages/Register';
import { NotFound } from './pages/NotFound';

// Portal-specific pages
import StudentLogin from './pages/student/StudentLogin';
import StudentSignup from './pages/student/StudentSignup';
import StudentOnboarding from './pages/student/StudentOnboarding';
import StudentDashboard from './pages/student/StudentDashboard';
import MyCounsellor from './pages/student/MyCounsellor';

import ProfessorLogin from './pages/professor/ProfessorLogin';
import ProfessorSignup from './pages/professor/ProfessorSignup';
import ProfessorOnboarding from './pages/professor/ProfessorOnboarding';
import ProfessorDashboard from './pages/professor/ProfessorDashboard';
import MyCounsellingStudents from './pages/professor/MyCounsellingStudents';
import StudentCounsellingProfile from './pages/professor/StudentCounsellingProfile';

import InstitutionLogin from './pages/institution/InstitutionLogin';
import InstitutionSignup from './pages/institution/InstitutionSignup';
import InstitutionSetup from './pages/institution/InstitutionSetup';
import InstitutionDashboard from './pages/institution/InstitutionDashboard';
import AdminCounselling from './pages/institution/AdminCounselling';

// Role-based Router Dispatcher
const RoleBasedDashboard: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  if (user.role === 'FACULTY' || user.role === 'PROFESSOR') {
    return <ProfessorDashboard />;
  }
  if (user.role === 'COLLEGE_ADMIN' || user.role === 'ADMIN') {
    return <InstitutionDashboard />;
  }
  return <StudentDashboard />;
};

// Generic Protected Route
const ProtectedRoute: React.FC<{ children: React.ReactNode; requireAdmin?: boolean }> = ({
  children,
  requireAdmin,
}) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-xs font-medium">
        Connecting to university network...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user.role !== 'ADMIN' && user.role !== 'COLLEGE_ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

// Role-Specific Guard Route
const RoleProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRoles: string[];
}> = ({ children, allowedRoles }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-xs font-medium">
        Validating role permissions...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const role = user.role;
  const isMatch =
    allowedRoles.includes(role) ||
    (allowedRoles.includes('FACULTY') && role === 'PROFESSOR') ||
    (allowedRoles.includes('PROFESSOR') && role === 'FACULTY') ||
    (allowedRoles.includes('COLLEGE_ADMIN') && role === 'ADMIN') ||
    (allowedRoles.includes('ADMIN') && role === 'COLLEGE_ADMIN');

  if (!isMatch) {
    if (role === 'FACULTY' || role === 'PROFESSOR') {
      return <Navigate to="/professor/dashboard" replace />;
    }
    if (role === 'COLLEGE_ADMIN' || role === 'ADMIN') {
      return <Navigate to="/institution/dashboard" replace />;
    }
    return <Navigate to="/student/dashboard" replace />;
  }

  return <>{children}</>;
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <Routes>
            {/* Public & Hub Routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/demo-login" element={<DemoLogin />} />
            <Route path="/register" element={<Register />} />

            {/* STUDENT PORTAL ROUTES */}
            <Route path="/student/login" element={<StudentLogin />} />
            <Route path="/student/signup" element={<StudentSignup />} />
            <Route
              path="/student/onboarding"
              element={
                <RoleProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentOnboarding />
                </RoleProtectedRoute>
              }
            />

            {/* PROFESSOR / FACULTY PORTAL ROUTES */}
            <Route path="/professor/login" element={<ProfessorLogin />} />
            <Route path="/faculty/login" element={<ProfessorLogin />} />
            <Route path="/professor/signup" element={<ProfessorSignup />} />
            <Route path="/faculty/signup" element={<ProfessorSignup />} />
            <Route
              path="/professor/onboarding"
              element={
                <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                  <ProfessorOnboarding />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="/faculty/onboarding"
              element={
                <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                  <ProfessorOnboarding />
                </RoleProtectedRoute>
              }
            />

            {/* INSTITUTION / COLLEGE ADMIN PORTAL ROUTES */}
            <Route path="/institution/login" element={<InstitutionLogin />} />
            <Route path="/institution/signup" element={<InstitutionSignup />} />
            <Route
              path="/institution/setup"
              element={
                <RoleProtectedRoute allowedRoles={['COLLEGE_ADMIN', 'ADMIN']}>
                  <InstitutionSetup />
                </RoleProtectedRoute>
              }
            />

            {/* Protected App Routes with Layout */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              {/* Universal dashboard routes dispatch according to role */}
              <Route path="dashboard" element={<RoleBasedDashboard />} />
              <Route
                path="student/dashboard"
                element={
                  <RoleProtectedRoute allowedRoles={['STUDENT']}>
                    <StudentDashboard />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="student/counsellor"
                element={
                  <RoleProtectedRoute allowedRoles={['STUDENT']}>
                    <MyCounsellor />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="professor/dashboard"
                element={
                  <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                    <ProfessorDashboard />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="faculty/dashboard"
                element={
                  <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                    <ProfessorDashboard />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="professor/counselling"
                element={
                  <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                    <MyCounsellingStudents />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="faculty/counselling"
                element={
                  <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                    <MyCounsellingStudents />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="professor/counselling/:studentId"
                element={
                  <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                    <StudentCounsellingProfile />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="faculty/counselling/:studentId"
                element={
                  <RoleProtectedRoute allowedRoles={['FACULTY', 'PROFESSOR']}>
                    <StudentCounsellingProfile />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="institution/dashboard"
                element={
                  <RoleProtectedRoute allowedRoles={['COLLEGE_ADMIN', 'ADMIN']}>
                    <InstitutionDashboard />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="institution/counselling"
                element={
                  <RoleProtectedRoute allowedRoles={['COLLEGE_ADMIN', 'ADMIN']}>
                    <AdminCounselling />
                  </RoleProtectedRoute>
                }
              />

              {/* Shared Campus Modules */}
              <Route path="discover" element={<Discover />} />
              <Route path="profile/:id" element={<Profile />} />
              <Route path="projects" element={<Opportunities />} />
              <Route path="projects/:id" element={<Opportunities />} />
              <Route path="opportunities" element={<Navigate to="/projects" replace />} />
              <Route path="requests" element={<Requests />} />
              <Route path="messages" element={<Messages />} />
              <Route path="events" element={<Events />} />
              <Route path="events/:id" element={<Events />} />
              <Route path="announcements" element={<Announcements />} />
              <Route path="announcements/manage" element={<AnnouncementManagement />} />
              <Route path="announcements/:id" element={<Announcements />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<Settings />} />

              <Route
                path="admin/*"
                element={
                  <ProtectedRoute requireAdmin>
                    <Admin />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
