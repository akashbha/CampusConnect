import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';
import { RVCE_DEPARTMENTS } from '../../utils/rvce';

export default function InstitutionSetup() {
  const navigate = useNavigate();
  const [allowCrossDeptCredit, setAllowCrossDeptCredit] = useState(true);
  const [requireUsnVerification, setRequireUsnVerification] = useState(true);

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className="max-w-2xl mx-auto w-full">
        <div className="text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-600 text-white shadow-md mb-3">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            Institutional Governance Setup
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Configure cross-department collaboration rules for R.V. College of Engineering
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Department Roster ({RVCE_DEPARTMENTS.length} Engineering Branches)</h2>
            <p className="text-xs text-slate-500 mb-3">All official undergraduate engineering departments enabled for cross-collaboration.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {RVCE_DEPARTMENTS.map((d) => (
                <div key={d.id} className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 font-medium truncate">
                  {d.code} • {d.name.split(' ')[0]}
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={requireUsnVerification}
                onChange={(e) => setRequireUsnVerification(e.target.value === 'true' || e.target.checked)}
                className="mt-1 w-4 h-4 text-purple-600 rounded"
              />
              <div>
                <p className="text-xs font-bold text-slate-800">Enforce VTU USN Validation on Student Registration</p>
                <p className="text-[11px] text-slate-500">Requires matching 1RV[YY][BRANCH][NNN] pattern with official college rosters.</p>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={allowCrossDeptCredit}
                onChange={(e) => setAllowCrossDeptCredit(e.target.value === 'true' || e.target.checked)}
                className="mt-1 w-4 h-4 text-purple-600 rounded"
              />
              <div>
                <p className="text-xs font-bold text-slate-800">Enable Cross-Department Academic Credits</p>
                <p className="text-[11px] text-slate-500">Allow faculty from CSE to award interdisciplinary credits to Mechanical or ECE students.</p>
              </div>
            </label>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              onClick={() => navigate('/institution/dashboard', { replace: true })}
              className="px-7 py-3 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold rounded-xl flex items-center gap-2 shadow-md shadow-purple-500/20"
            >
              <span>Confirm & Launch Administration Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
