import Campus from './pages/Campus';
import AccountAccess from './pages/AccountAccess';
import { PwaProvider } from './pwa/PwaProvider';
import { EmailVerification } from './pages/EmailVerification';
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { AppLayout } from './components/layout/AppLayout';

const Discover = lazy(() => import('./pages/Discover').then((module) => ({ default: module.Discover })));
const Profile = lazy(() => import('./pages/Profile').then((module) => ({ default: module.Profile })));
const Opportunities = lazy(() => import('./pages/Opportunities').then((module) => ({ default: module.Opportunities })));
const Requests = lazy(() => import('./pages/Requests').then((module) => ({ default: module.Requests })));
const Messages = lazy(() => import('./pages/Messages').then((module) => ({ default: module.Messages })));
const Events = lazy(() => import('./pages/Events').then((module) => ({ default: module.Events })));
const Notifications = lazy(() => import('./pages/Notifications').then((module) => ({ default: module.Notifications })));
const Announcements = lazy(() => import('./pages/Announcements'));
const AnnouncementManagement = lazy(() => import('./pages/AnnouncementManagement'));
const Admin = lazy(() => import('./pages/Admin').then((module) => ({ default: module.Admin })));
const Settings = lazy(() => import('./pages/Settings').then((module) => ({ default: module.Settings })));
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const DemoLogin = lazy(() => import('./pages/DemoLogin'));
const Register = lazy(() => import('./pages/Register').then((module) => ({ default: module.Register })));
const NotFound = lazy(() => import('./pages/NotFound').then((module) => ({ default: module.NotFound })));

// Portal-specific pages
const StudentLogin = lazy(() => import('./pages/student/StudentLogin'));
const StudentSignup = lazy(() => import('./pages/student/StudentSignup'));
const StudentOnboarding = lazy(() => import('./pages/student/StudentOnboarding'));
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const MyCounsellor = lazy(() => import('./pages/student/MyCounsellor'));

const ProfessorLogin = lazy(() => import('./pages/professor/ProfessorLogin'));
const ProfessorOnboarding = lazy(() => import('./pages/professor/ProfessorOnboarding'));
const ProfessorDashboard = lazy(() => import('./pages/professor/ProfessorDashboard'));
const MyCounsellingStudents = lazy(() => import('./pages/professor/MyCounsellingStudents'));
const StudentCounsellingProfile = lazy(() => import('./pages/professor/StudentCounsellingProfile'));

const InstitutionLogin = lazy(() => import('./pages/institution/InstitutionLogin'));
const InstitutionSetup = lazy(() => import('./pages/institution/InstitutionSetup'));
const InstitutionDashboard = lazy(() => import('./pages/institution/InstitutionDashboard'));
const AdminCounselling = lazy(() => import('./pages/institution/AdminCounselling'));

const ProvisionedAccountNotice: React.FC<{ role: 'Faculty' | 'Institution administrator' }> = ({ role }) => (
  <main className="min-h-screen bg-slate-50 px-4 flex items-center justify-center">
    <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-sm font-semibold text-emerald-700">Campus Connect</p>
      <h1 className="mt-3 text-2xl font-semibold text-slate-900">{role} accounts are set up by the college</h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">Contact your institution administrator to request access. Once your account is ready, sign in through your portal.</p>
      <Link className="mt-6 inline-flex rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white" to={role === 'Faculty' ? '/professor/login' : '/institution/login'}>Back to sign in</Link>
    </div>
  </main>
);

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
      <PwaProvider>
      <AuthProvider>
        <SocketProvider>
          <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-700">Loading Campus Connect…</div>}>
          <Routes>
            <Route path="/account-access" element={<AccountAccess />} />
            <Route path="/check-email" element={<EmailVerification />} />
            <Route path="/verify-email" element={<EmailVerification confirm />} />
            <Route path="/recover-account" element={<AccountAccess />} />
            <Route path="/institution/invite" element={<RoleProtectedRoute allowedRoles={['ADMIN', 'COLLEGE_ADMIN']}><AccountAccess invite /></RoleProtectedRoute>} />
            {/* Public & Hub Routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/demo-login" element={import.meta.env.DEV ? <DemoLogin /> : <Navigate to="/login" replace />} />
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
            <Route path="/professor/signup" element={<ProvisionedAccountNotice role="Faculty" />} />
            <Route path="/faculty/signup" element={<ProvisionedAccountNotice role="Faculty" />} />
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
            <Route path="/institution/signup" element={<ProvisionedAccountNotice role="Institution administrator" />} />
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
              <Route path="campus" element={<Campus />} />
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
          </Suspense>
        </SocketProvider>
      </AuthProvider>
      </PwaProvider>
    </BrowserRouter>
  );
}
