import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Sparkles, CheckCircle2, ArrowRight, ArrowLeft, GraduationCap, Building2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';

export default function ProfessorOnboarding() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  const [qualifications, setQualifications] = useState(
    'Ph.D. in Computer Science & Automation, IISc Bangalore'
  );
  const [googleScholar, setGoogleScholar] = useState('https://scholar.google.com/citations?user=rvce_faculty');
  const [orcid, setOrcid] = useState('0000-0002-1825-0097');
  const [officeHours, setOfficeHours] = useState('Mon & Wed, 2:00 PM - 5:00 PM (Lab 302)');

  const [initialProject, setInitialProject] = useState({
    title: 'Autonomous Multi-Agent Drone Telemetry for Campus Surveying',
    departmentTarget: 'Interdisciplinary (CSE, ECE, Mechanical)',
    requiredSkills: 'PyTorch, ROS, Embedded C, CAD',
    stipend: 'Available (Institute Funded)',
    academicCredits: '4 Credits',
  });

  const handleFinish = async () => {
    setLoading(true);
    try {
      if (user?.id) {
        await api.patch(`/users/${user.id}`, {
          qualifications: [qualifications],
          googleScholar,
          orcid,
          officeHours,
        });

        // Also create initial research opportunity if requested
        await api.post('/projects', {
          title: initialProject.title,
          description: `Research initiative guided by ${user.name} (${user.designation || 'Faculty'}). Seeking committed students for autonomous robotics telemetry and hardware-software integration.`,
          department: user.department || 'Computer Science and Engineering (CSE)',
          requiredSkills: initialProject.requiredSkills.split(',').map((s) => s.trim()),
          status: 'Recruiting',
          category: 'Research',
          progressPercentage: 15,
          currentMilestone: 'Student Recruitment & Literature Review',
          creatorRole: 'FACULTY',
        });

        updateUser({
          qualifications: [qualifications],
          googleScholar,
          orcid,
          officeHours,
        });
      }
    } catch {
      // continue
    } finally {
      setLoading(false);
      navigate('/professor/dashboard', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className="max-w-2xl mx-auto w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-md mb-3">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">
            Welcome, {user?.name || 'Professor'}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Complete your faculty mentor setup to broadcast research projects to RVCE students.
          </p>

          <div className="flex items-center justify-center gap-2 mt-6">
            {[1, 2].map((s) => (
              <div
                key={s}
                className={`h-2 rounded-full transition-all duration-300 ${
                  s === step ? 'w-10 bg-emerald-600' : s < step ? 'w-6 bg-emerald-400' : 'w-6 bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Stepper Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xl shadow-slate-200/50 p-6 sm:p-8">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Step 1: Academic Credentials & Office Hours</h2>
                <p className="text-xs text-slate-500">
                  Allow students to review your research lab qualifications and schedule in-person discussions.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Highest Qualification & Alma Mater
                  </label>
                  <input
                    type="text"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="e.g. Ph.D. in Mechanical Systems, IISc Bangalore"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Google Scholar URL
                    </label>
                    <input
                      type="url"
                      value={googleScholar}
                      onChange={(e) => setGoogleScholar(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      placeholder="https://scholar.google.com/..."
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      ORCID Identifier
                    </label>
                    <input
                      type="text"
                      value={orcid}
                      onChange={(e) => setOrcid(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                      placeholder="0000-0002-1825-0097"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Lab & Office Consultation Hours
                  </label>
                  <input
                    type="text"
                    value={officeHours}
                    onChange={(e) => setOfficeHours(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="e.g. Tue & Thu, 2:00 PM - 5:00 PM (Lab 402)"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl flex items-center gap-2 transition-all shadow-sm"
                >
                  <span>Next: Initial Project Opportunity</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Step 2: Create First Research Opportunity</h2>
                <p className="text-xs text-slate-500">
                  Publish a research or capstone topic to immediately recruit high-caliber student collaborators.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Project / Research Title
                  </label>
                  <input
                    type="text"
                    value={initialProject.title}
                    onChange={(e) => setInitialProject({ ...initialProject, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Required Student Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={initialProject.requiredSkills}
                    onChange={(e) => setInitialProject({ ...initialProject, requiredSkills: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="e.g. PyTorch, SolidWorks, Embedded C, Computer Vision"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Academic Credits Offered
                    </label>
                    <input
                      type="text"
                      value={initialProject.academicCredits}
                      onChange={(e) => setInitialProject({ ...initialProject, academicCredits: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Stipend / Funding
                    </label>
                    <input
                      type="text"
                      value={initialProject.stipend}
                      onChange={(e) => setInitialProject({ ...initialProject, stipend: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 text-slate-600 hover:text-slate-900 text-sm font-semibold flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={loading}
                  className="px-7 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl flex items-center gap-2 transition-all shadow-md shadow-emerald-500/20 disabled:opacity-60"
                >
                  {loading ? (
                    <span>Launching Faculty Portal...</span>
                  ) : (
                    <>
                      <span>Complete & Open Dashboard</span>
                      <CheckCircle2 className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
