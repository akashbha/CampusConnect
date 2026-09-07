import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Building2, 
  Mail, 
  Lock, 
  User, 
  Building, 
  ArrowRight, 
  AlertCircle, 
  ShieldCheck 
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { validateRVCEEmail } from '../../utils/rvce';

export default function InstitutionSignup() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    officeTitle: 'Vice Principal & Dean Academic',
    institutionName: 'R.V. College of Engineering (RVCE)',
    password: '',
    confirmPassword: '',
  });

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const emailValidation = validateRVCEEmail(formData.email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim()) {
      setError('Full name is required');
      return;
    }

    if (!emailValidation.isValid) {
      setError(emailValidation.message || 'Must be an @rvce.edu.in institutional email');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    const res = await register({
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      designation: formData.officeTitle,
      department: 'College Administration',
      institutionName: formData.institutionName,
      password: formData.password,
      role: 'COLLEGE_ADMIN',
      institutionId: 'inst_rvce',
    });

    setLoading(false);

    if (res.success) {
      navigate('/institution/setup', { replace: true });
    } else {
      setError(res.error || 'Institution registration failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center mb-6 flex flex-col items-center">
        <Link to="/login" className="inline-flex items-center justify-center mb-4 group" title="Return to Login">
          <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-md group-hover:border-purple-400 group-hover:shadow-lg transition-all">
            <img
              src="/rvce-logo.png"
              alt="R.V. College of Engineering Logo"
              className="w-14 h-14 object-contain"
            />
          </div>
        </Link>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
          <Building2 className="w-3.5 h-3.5 text-purple-600" />
          R.V. College of Engineering • Institution Portal
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Setup Institutional Seat
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Governance, department collaboration tracking, and campus innovation supervision
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white py-8 px-6 sm:px-8 shadow-xl shadow-slate-200/50 rounded-3xl border border-slate-100">
          {error && (
            <div className="mb-5 bg-red-50 text-red-700 p-3.5 rounded-2xl text-xs font-semibold border border-red-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Principal / Administrator Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <User className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="block w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  placeholder="e.g. Dr. K. S. Geetha"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Administrator Email
                </label>
                <span className="text-[11px] font-semibold text-purple-600">@rvce.edu.in</span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="block w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  placeholder="principal.admin@rvce.edu.in"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Office / Designation
                </label>
                <input
                  type="text"
                  value={formData.officeTitle}
                  onChange={(e) => setFormData({ ...formData, officeTitle: e.target.value })}
                  className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Institution
                </label>
                <input
                  type="text"
                  disabled
                  value={formData.institutionName}
                  className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-slate-50 text-slate-600 cursor-not-allowed font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  placeholder="Min 6 characters"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  placeholder="Repeat password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-3 py-3 px-4 rounded-xl text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 transition-all shadow-md shadow-purple-500/20 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Registering Office Seat...</span>
                </>
              ) : (
                <>
                  <span>Create Institutional Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-600">
              Already configured?{' '}
              <Link to="/institution/login" className="font-bold text-purple-600 hover:underline">
                Sign in to Institution Portal
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
