import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  UserPlus,
  GraduationCap,
  Briefcase,
  Landmark,
  BookOpen,
  Layers,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  DegreeLevel,
  getProgramsByDegreeLevel,
  getYearsForDegreeLevel,
  getSemestersForDegreeLevel,
} from '../utils/rvce';

export const Register: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>('UG');
  const availablePrograms = getProgramsByDegreeLevel(degreeLevel);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [program, setProgram] = useState(availablePrograms[0].name);
  const [department, setDepartment] = useState(availablePrograms[0].departmentName);
  const [year, setYear] = useState('3');
  const [semester, setSemester] = useState('5');
  const [studentId, setStudentId] = useState('');
  const [skills, setSkills] = useState('React, TypeScript, Python');
  const [interests, setInterests] = useState('AI Agents, Cross-disciplinary Innovation');
  const [bio, setBio] = useState('Passionate student looking to collaborate across departments.');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDegreeLevelChange = (lvl: DegreeLevel) => {
    setDegreeLevel(lvl);
    const progs = getProgramsByDegreeLevel(lvl);
    const firstProg = progs[0];
    setProgram(firstProg.name);
    setDepartment(firstProg.departmentName);
    setYear(lvl === 'PG' ? '1' : '3');
    setSemester(lvl === 'PG' ? '1' : '5');
  };

  const handleProgramChange = (progName: string) => {
    setProgram(progName);
    const selected = availablePrograms.find((p) => p.name === progName);
    if (selected) {
      setDepartment(selected.departmentName);
    }
  };

  const yearsList = getYearsForDegreeLevel(degreeLevel);
  const semestersList = getSemestersForDegreeLevel(degreeLevel, program);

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
      degreeLevel,
      program,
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
      navigate('/check-email', { replace: true, state: { email: email.trim().toLowerCase(), sent: res.verificationSent } });
    } else {
      setError(res.error || 'Failed to complete registration.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2 flex flex-col items-center">
          <Link to="/login" className="inline-flex items-center justify-center mb-1 group" title="Return to Login">
            <div className="p-3 bg-white rounded-lg border border-slate-200/80 shadow-md group-hover:border-brand-400 group-hover:shadow-lg transition-all">
              <img
                src="/rvce-logo.png"
                alt="R.V. College of Engineering Logo"
                className="w-14 h-14 object-contain"
              />
            </div>
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Create University Account</h1>
          <p className="text-xs text-slate-500 font-medium">
            Join the verified interdisciplinary campus network at R.V College of Engineering
          </p>
        </div>

        {/* Portal-Specific Registration Pathways */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2.5">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Select Your Academic Role
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Link
              to="/student/signup"
              className="p-3 rounded-lg bg-brand-50/70 border border-brand-200 hover:border-brand-400 text-center transition-all group"
            >
              <div className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center mx-auto mb-1 shadow-xs">
                <GraduationCap size={16} />
              </div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-brand-700">Student</p>
              <p className="text-[10px] text-slate-500">Projects & SOPs</p>
            </Link>

            <Link
              to="/faculty/signup"
              className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 hover:border-emerald-500 text-center transition-all group"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center mx-auto mb-1 shadow-xs">
                <Briefcase size={16} />
              </div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700">Faculty</p>
              <p className="text-[10px] text-slate-500">Account access</p>
            </Link>

            <Link
              to="/institution/signup"
              className="p-3 rounded-lg bg-brand-50/70 border border-brand-200 hover:border-brand-500 text-center transition-all group"
            >
              <div className="w-8 h-8 rounded-xl bg-brand-700 text-white flex items-center justify-center mx-auto mb-1 shadow-xs">
                <Landmark size={16} />
              </div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-brand-700">College Head</p>
              <p className="text-[10px] text-slate-500">Account access</p>
            </Link>
          </div>
        </div>

        {/* Form Container */}
        <div className="p-6 sm:p-8 rounded-xl bg-white border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">Student Quick Registration</h2>

          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 rounded-xl border border-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Degree Level Selector (UG vs PG) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Degree Level
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleDegreeLevelChange('UG')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg font-bold text-xs transition-all ${
                    degreeLevel === 'UG'
                      ? 'bg-white text-brand-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <GraduationCap size={14} />
                  <span>Undergraduate (UG)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDegreeLevelChange('PG')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg font-bold text-xs transition-all ${
                    degreeLevel === 'PG'
                      ? 'bg-white text-brand-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookOpen size={14} />
                  <span>Postgraduate (PG)</span>
                </button>
              </div>
            </div>

            {/* Degree Program */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {degreeLevel === 'UG' ? 'UG Program (B.E.)' : 'PG Program (M.Tech / MCA)'}
              </label>
              <select
                value={program}
                onChange={(e) => handleProgramChange(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-600/30"
              >
                {availablePrograms.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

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
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 text-slate-800"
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
                placeholder="student@rvce.edu.in"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                USN (Seat Number)
              </label>
              <input
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value.toUpperCase())}
                placeholder={degreeLevel === 'UG' ? '1RV21CS089' : '1RV23SCS01'}
                className="w-full px-3.5 py-2 text-sm font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 text-slate-800"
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
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600/30 text-slate-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Year
                </label>
                <select
                  value={year}
                  onChange={(e) => {
                    const y = e.target.value;
                    setYear(y);
                    setSemester(String(Number(y) * 2 - 1));
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                >
                  {yearsList.map((y) => (
                    <option key={y.year} value={y.year}>
                      {y.label}
                    </option>
                  ))}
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
                  {semestersList.map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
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
              className="w-full py-2.5 text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loading ? 'Creating...' : 'Create Student Profile'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="pt-2 text-center text-xs text-slate-500">
            Already verified?{' '}
            <Link to="/login" className="font-bold text-brand-600 hover:text-brand-700">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
