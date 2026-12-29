import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export const NotFound: React.FC = () => {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="w-16 h-16 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
        <Compass size={32} />
      </div>
      <h2 className="text-xl font-bold text-slate-900">Page Not Found</h2>
      <p className="text-xs text-slate-500 max-w-sm">
        The campus link you followed might have moved or is unavailable.
      </p>
      <Link
        to="/dashboard"
        className="px-5 py-2 text-xs font-bold text-white bg-brand-600 rounded-xl hover:bg-brand-700 shadow-xs"
      >
        Return to Dashboard
      </Link>
    </div>
  );
};
