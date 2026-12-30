import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  GraduationCap, 
  Mail, 
  Lock, 
  User, 
  Building, 
  Hash, 
  ArrowRight, 
  AlertCircle, 
  CheckCircle2, 
  ShieldCheck,
  BookOpen,
  Layers,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { 
  RVCE_DEPARTMENTS, 
  RVCE_UG_PROGRAMS,
  RVCE_PG_PROGRAMS,
  DegreeLevel,
  getProgramsByDegreeLevel,
  getYearsForDegreeLevel,
  getSemestersForDegreeLevel,
  validateUSN, 
  validateRVCEEmail 
} from '../../utils/rvce';

export default function StudentSignup() {
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>('UG');
  const availablePrograms = getProgramsByDegreeLevel(degreeLevel);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    usn: '',
    program: availablePrograms[0].name,
    department: availablePrograms[0].departmentName,
    year: '3',
    semester: '5',
    password: '',
    confirmPassword: '',
    skills: 'React, TypeScript, Python',
  });

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  // Handle switching between UG and PG
  const handleDegreeLevelChange = (level: DegreeLevel) => {
    setDegreeLevel(level);
    const newPrograms = getProgramsByDegreeLevel(level);
    const defaultProgram = newPrograms[0];
    const defaultYear = level === 'PG' ? '1' : '3';
    const defaultSemester = level === 'PG' ? '1' : '5';

    setFormData((prev) => ({
      ...prev,
      program: defaultProgram.name,
      department: defaultProgram.departmentName,
      year: defaultYear,
      semester: defaultSemester,
    }));
  };

  // Handle selecting a program
  const handleProgramChange = (programName: string) => {
    const selectedProg = availablePrograms.find((p) => p.name === programName);
    setFormData((prev) => ({
      ...prev,
      program: programName,
      department: selectedProg ? selectedProg.departmentName : prev.department,
    }));
  };

  // Real-time validations
  const emailValidation = validateRVCEEmail(formData.email);
  const usnValidation = validateUSN(formData.usn, formData.department, degreeLevel, formData.program);

  const yearsList = getYearsForDegreeLevel(degreeLevel);
  const semestersList = getSemestersForDegreeLevel(degreeLevel, formData.program);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation checks
    if (!formData.name.trim()) {
      setError('Full name is required');
      return;
    }

    if (!emailValidation.isValid) {
      setError(emailValidation.message || 'Institutional email must end with @rvce.edu.in');
      return;
    }

    if (!usnValidation.isValid) {
      setError(usnValidation.message || 'Invalid VTU USN format.');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    const skillsArray = formData.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await register({
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      usn: formData.usn.trim().toUpperCase(),
      studentId: formData.usn.trim().toUpperCase(),
      degreeLevel,
      program: formData.program,
      department: formData.department,
      year: Number(formData.year),
      semester: Number(formData.semester),
      password: formData.password,
      role: 'STUDENT',
      skills: skillsArray,
      institutionId: 'inst_rvce',
    });

    setLoading(false);

    if (res.success) {
      navigate('/check-email', { replace: true, state: { email: formData.email.trim().toLowerCase(), sent: res.verificationSent } });
    } else {
      setError(res.error || 'Registration failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center mb-6 flex flex-col items-center">
        <Link to="/login" className="inline-flex items-center justify-center mb-4 group" title="Return to Login">
          <div className="p-3 bg-white rounded-lg border border-slate-200/80 shadow-md group-hover:border-brand-400 group-hover:shadow-lg transition-all">
            <img
              src="/rvce-logo.png"
              alt="R.V. College of Engineering Logo"
              className="w-14 h-14 object-contain"
            />
          </div>
        </Link>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-brand-100 text-brand-800 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
          <GraduationCap className="w-3.5 h-3.5 text-brand-600" />
          R.V. College of Engineering • Student Portal
        </div>
        <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          Create Student Account
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Join verified peers across departments for interdisciplinary projects
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white py-8 px-6 sm:px-8 shadow-xl shadow-slate-200/50 rounded-xl border border-slate-100">
          {error && (
            <div className="mb-5 bg-red-50 text-red-700 p-3.5 rounded-lg text-xs font-semibold border border-red-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Degree Level Selector (UG vs PG) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Academic Degree Level
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100/80 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => handleDegreeLevelChange('UG')}
                  className={`flex flex-col items-center justify-center py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${
                    degreeLevel === 'UG'
                      ? 'bg-white text-brand-600 shadow-sm border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <GraduationCap size={15} />
                    <span>Undergraduate (UG)</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-normal mt-0.5">B.E. 4-Year Programs</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDegreeLevelChange('PG')}
                  className={`flex flex-col items-center justify-center py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${
                    degreeLevel === 'PG'
                      ? 'bg-white text-brand-600 shadow-sm border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <BookOpen size={15} />
                    <span>Postgraduate (PG)</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-normal mt-0.5">M.Tech / MCA Programs</span>
                </button>
              </div>
            </div>

            {/* Degree Program Dropdown */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {degreeLevel === 'UG' ? 'Select UG Degree Program' : 'Select PG Degree Program'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <select
                  value={formData.program}
                  onChange={(e) => handleProgramChange(e.target.value)}
                  className="block w-full pl-10 pr-8 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white text-slate-800"
                >
                  {availablePrograms.map((prog) => (
                    <option key={prog.id} value={prog.name}>
                      {prog.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Department: <span className="font-semibold text-slate-700">{formData.department}</span>
              </p>
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Full Name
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
                  className="block w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none transition-all"
                  placeholder="e.g. Akash Bhagoji"
                />
              </div>
            </div>

            {/* RVCE Email */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  RVCE Institutional Email
                </label>
                <span className="text-[11px] font-semibold text-brand-600">Must end in @rvce.edu.in</span>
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
                  className={`block w-full pl-10 pr-10 py-2.5 border rounded-xl text-sm placeholder-slate-400 focus:ring-2 focus:outline-none transition-all ${
                    formData.email && !emailValidation.isValid
                      ? 'border-red-300 focus:ring-red-500'
                      : formData.email && emailValidation.isValid
                      ? 'border-emerald-300 focus:ring-emerald-500'
                      : 'border-slate-200 focus:ring-brand-500'
                  }`}
                  placeholder="yourname.branch@rvce.edu.in"
                />
                {formData.email && (
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    {emailValidation.isValid ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-500" />
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* VTU USN */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  VTU University Seat Number (USN)
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  {degreeLevel === 'UG' ? 'Pattern: 1RV21CS089' : 'Pattern: 1RV23SCS01 / 1RV23MCA021'}
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Hash className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  required
                  value={formData.usn}
                  onChange={(e) => setFormData({ ...formData, usn: e.target.value.toUpperCase() })}
                  className={`block w-full pl-10 pr-10 py-2.5 border rounded-xl text-sm font-mono placeholder-slate-400 uppercase focus:ring-2 focus:outline-none transition-all ${
                    formData.usn && !usnValidation.isValid
                      ? 'border-red-300 focus:ring-red-500'
                      : formData.usn && usnValidation.isValid
                      ? 'border-emerald-300 focus:ring-emerald-500'
                      : 'border-slate-200 focus:ring-brand-500'
                  }`}
                  placeholder={degreeLevel === 'UG' ? '1RV21CS089' : '1RV23SCS01'}
                />
                {formData.usn && (
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    {usnValidation.isValid ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-500" />
                    )}
                  </div>
                )}
              </div>
              {formData.usn && !usnValidation.isValid && (
                <p className="mt-1 text-[11px] text-red-600">{usnValidation.message}</p>
              )}
            </div>

            {/* Academic Year & Semester Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Academic Year
                </label>
                <select
                  value={formData.year}
                  onChange={(e) => {
                    const y = e.target.value;
                    const defaultSem = String(Number(y) * 2 - 1);
                    setFormData({ ...formData, year: y, semester: defaultSem });
                  }}
                  className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white text-slate-800"
                >
                  {yearsList.map((yr) => (
                    <option key={yr.year} value={yr.year}>
                      {yr.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Semester (VTU)
                </label>
                <select
                  value={formData.semester}
                  onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                  className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white text-slate-800"
                >
                  {semestersList.map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Key Skills */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Primary Skills (comma-separated)
              </label>
              <input
                type="text"
                value={formData.skills}
                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none transition-all"
                placeholder="e.g. React, Computer Vision, CAD, Embedded Systems"
              />
            </div>

            {/* Passwords */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="block w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    placeholder="Min 8 characters"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="password"
                    required
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    className="block w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    placeholder="Repeat password"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-3 py-3 px-4 rounded-xl text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 transition-all shadow-md shadow-brand-500/20 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Registering {degreeLevel} Student...</span>
                </>
              ) : (
                <>
                  <span>Create {degreeLevel} Student Profile</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-600">
              Already registered?{' '}
              <Link to="/student/login" className="font-bold text-brand-600 hover:underline">
                Sign in to Student Portal
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
