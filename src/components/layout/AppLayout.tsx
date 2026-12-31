import React, { useCallback, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import Sidebar from './Sidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { InAppPushToast } from '../notifications/InAppPushToast';
import { useAuth } from '../../contexts/AuthContext';

export const AppLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  return (
    <div data-role={user?.role} className="campus-app relative flex h-[100dvh] overflow-hidden font-sans text-slate-800 bg-slate-50 selection:bg-brand-500/20">
      {/* Real-time In-App Push Toasts */}
      <InAppPushToast />

      {/* Frosted Glass Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6 lg:p-8">
          <div key={pathname} className="campus-page max-w-7xl mx-auto pb-24 md:pb-12">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav onOpenMenu={() => setSidebarOpen(true)} />
      </div>
    </div>
  );
};
