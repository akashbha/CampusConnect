import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  UserPlus,
  GraduationCap,
  Briefcase,
  Landmark,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { RVCE_DEPARTMENTS } from '../shared/constants';

export const Register: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Student@123');
  const [department, setDepartment] = useState(RVCE_DEPARTMENTS[0]);
  const [year, setYear] = useState('3');
  const [semester, setSemester] = useState('5');
  const [studentId, setStudentId] = useState('');
  const [skills, setSkills] = useState('React, TypeScript, Python');
  const [interests, setInterests] = useState('AI Agents, Cross-disciplinary Innovation');
  const [bio, setBio] = useState('Passionate student looking to collaborate across departments.');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) {
      setError('Please provide a valid institutional student email.');
      return;
    }

    setLoading(true);
    setError('');

    const res = await register({
      role: 'STUDENT',
      name,
      email,
      password,
      department,
      year: Number(year),
      semester: Number(semester),
      usn: studentId,
      studentId: studentId,
      skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
      interests: interests.split(',').map((i) => i.trim()).filter(Boolean),
      bio,
    });

    setLoading(false);

    if (res.success) {
      navigate('/student/onboarding');
    } else {
      setError(res.error || 'Failed to complete registration.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2 flex flex-col items-center">
          <Link to="/login" className="inline-flex items-center justify-center mb-1 group" title="Return to Login">
            <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-md group-hover:border-blue-400 group-hover:shadow-lg transition-all">
              <img
                src="/rvce-logo.png"
                alt="R.V. College of Engineering Logo"
                className="w-14 h-14 object-contain"
              />
            </div>
          </Link>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Create University Account</h1>
          <p className="text-xs text-slate-500 font-medium">
            Join the verified interdisciplinary campus network at R.V College of Engineering
          </p>
        </div>

        {/* Portal-Specific Registration Pathways */}
        <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2.5">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Select Your Academic Role
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Link
              to="/student/signup"
              className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 hover:border-blue-400 text-center transition-all group"
            >
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto mb-1 shadow-xs">
                <GraduationCap size={16} />
              </div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-blue-700">Student</p>
              <p className="text-[10px] text-slate-500">Projects & SOPs</p>
            </Link>

            <Link
              to="/faculty/signup"
              className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 hover:border-emerald-500 text-center transition-all group"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center mx-auto mb-1 shadow-xs">
                <Briefcase size={16} />
              </div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700">Faculty</p>
              <p className="text-[10px] text-slate-500">Research & Labs</p>
            </Link>

            <Link
              to="/institution/signup"
              className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200 hover:border-purple-500 text-center transition-all group"
            >
              <div className="w-8 h-8 rounded-xl bg-purple-700 text-white flex items-center justify-center mx-auto mb-1 shadow-xs">
                <Landmark size={16} />
              </div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-purple-700">College Head</p>
              <p className="text-[10px] text-slate-500">Governance</p>
            </Link>
          </div>
        </div>

        {/* Form Container */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">Student Quick Registration</h2>

          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 rounded-xl border border-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Akash Bhagoji"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/30 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                University Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@apex.edu"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/30 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/30 text-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                >
                  {RVCE_DEPARTMENTS.map(dep => <option key={dep} value={dep}>{dep}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Year
                </label>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                >
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Semester
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                >
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                  <option value="5">5</option>
                  <option value="6">6</option>
                  <option value="7">7</option>
                  <option value="8">8</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Core Skills (Comma separated)
              </label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="React, Python, CAD..."
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loading ? 'Creating...' : 'Create Student Profile'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="pt-2 text-center text-xs text-slate-500">
            Already verified?{' '}
            <Link to="/login" className="font-bold text-blue-600 hover:text-blue-700">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
