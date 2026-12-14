import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import Sidebar from './Sidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { InAppPushToast } from '../notifications/InAppPushToast';

export const AppLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="relative flex h-[100dvh] overflow-hidden font-sans text-slate-800 bg-slate-900/5 selection:bg-blue-500/20">
      {/* Ambient Aurora Gradient Orbs for Frosted Glass Depth */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-blue-500/20 blur-[100px] animate-pulse" />
        <div className="absolute top-1/3 -right-40 w-[30rem] h-[30rem] rounded-full bg-indigo-500/20 blur-[120px]" />
        <div className="absolute -bottom-40 left-1/3 w-[32rem] h-[32rem] rounded-full bg-emerald-500/15 blur-[110px]" />
        <div className="absolute top-2/3 right-1/4 w-80 h-80 rounded-full bg-purple-500/15 blur-[90px]" />
      </div>

      {/* Real-time In-App Push Toasts */}
      <InAppPushToast />

      {/* Frosted Glass Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Navbar onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto pb-24 md:pb-12">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav onOpenMenu={() => setSidebarOpen(true)} />
      </div>
    </div>
  );
};
