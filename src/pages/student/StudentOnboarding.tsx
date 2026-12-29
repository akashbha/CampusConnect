import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  GraduationCap, 
  Sparkles, 
  Github, 
  Linkedin, 
  Globe, 
  FileText, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft 
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';

export default function StudentOnboarding() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  const [skills, setSkills] = useState<string[]>(
    user?.skills && user.skills.length > 0 ? user.skills : ['React', 'Python', 'TypeScript']
  );
  const [newSkill, setNewSkill] = useState('');

  const [interests, setInterests] = useState<string[]>(
    user?.interests && user.interests.length > 0
      ? user.interests
      : ['Interdisciplinary Hackathons', 'Robotics & Hardware', 'AI Startups']
  );
  const [newInterest, setNewInterest] = useState('');

  const [links, setLinks] = useState({
    github: user?.github || '',
    linkedin: user?.linkedin || '',
    portfolio: user?.portfolio || '',
    resume: user?.resume || '',
    bio:
      user?.bio ||
      'Student builder passionate about turning cross-disciplinary ideas into working prototypes.',
    availability: user?.availability || 'AVAILABLE',
  });

  const handleAddSkill = () => {
    if (newSkill.trim() && !skills.includes(newSkill.trim())) {
      setSkills([...skills, newSkill.trim()]);
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (item: string) => {
    setSkills(skills.filter((s) => s !== item));
  };

  const handleAddInterest = () => {
    if (newInterest.trim() && !interests.includes(newInterest.trim())) {
      setInterests([...interests, newInterest.trim()]);
      setNewInterest('');
    }
  };

  const handleRemoveInterest = (item: string) => {
    setInterests(interests.filter((i) => i !== item));
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      if (user?.id) {
        await api.patch(`/users/${user.id}`, {
          skills,
          interests,
          github: links.github,
          linkedin: links.linkedin,
          portfolio: links.portfolio,
          resume: links.resume,
          bio: links.bio,
          availability: links.availability,
        });

        updateUser({
          skills,
          interests,
          github: links.github,
          linkedin: links.linkedin,
          portfolio: links.portfolio,
          resume: links.resume,
          bio: links.bio,
          availability: links.availability as any,
        });
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
      navigate('/student/dashboard', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className="max-w-2xl mx-auto w-full">
        {/* Progress Header */}
        <div className="text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-brand-600 text-white shadow-md mb-3">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">
            Welcome, {user?.name || 'Student'}!
          </h1>
          <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 bg-brand-50 text-brand-800 rounded-full text-xs font-semibold border border-brand-200">
            <span className="font-bold text-brand-900">{user?.degreeLevel || 'UG'}</span>
            <span>•</span>
            <span>{user?.program || user?.department || 'Engineering'}</span>
            <span>•</span>
            <span>Year {user?.year || '1'}, Sem {user?.semester || '1'}</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            Let&apos;s complete your student profile so students across RVCE departments can discover and team up with you.
          </p>

          {/* Stepper */}
          <div className="flex items-center justify-center gap-2 mt-6">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 rounded-full transition-all duration-300 ${
                  s === step ? 'w-10 bg-brand-600' : s < step ? 'w-6 bg-brand-400' : 'w-6 bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xl shadow-slate-200/50 p-6 sm:p-8">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Step 1: Your Technical & Creative Skills</h2>
                <p className="text-xs text-slate-500">
                  Tag the tools, languages, and competencies you bring to hackathon or research teams.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Active Skills
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-brand-50 text-brand-700 rounded-xl text-xs font-semibold border border-brand-200"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(skill)}
                        className="text-brand-400 hover:text-brand-600 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                    className="flex-1 px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    placeholder="e.g. PyTorch, Figma, SolidWorks, Embedded C, Next.js"
                  />
                  <button
                    type="button"
                    onClick={handleAddSkill}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors"
                  >
                    Add Skill
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Areas of Interest & Collaboration Goals
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {interests.map((interest) => (
                    <span
                      key={interest}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-semibold border border-emerald-200"
                    >
                      {interest}
                      <button
                        type="button"
                        onClick={() => handleRemoveInterest(interest)}
                        className="text-emerald-400 hover:text-emerald-600 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newInterest}
                    onChange={(e) => setNewInterest(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddInterest())}
                    className="flex-1 px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                    placeholder="e.g. Autonomous Drones, EdTech, Medical Devices, Smart Cities"
                  />
                  <button
                    type="button"
                    onClick={handleAddInterest}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors"
                  >
                    Add Interest
                  </button>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold rounded-xl flex items-center gap-2 transition-all shadow-sm"
                >
                  <span>Next: Portfolio Links</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Step 2: Portfolio, GitHub & Resume</h2>
                <p className="text-xs text-slate-500">
                  Provide external proof of your prior work so peers can trust before sending collaboration requests.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    GitHub Profile
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Github className="w-4 h-4" />
                    </div>
                    <input
                      type="url"
                      value={links.github}
                      onChange={(e) => setLinks({ ...links, github: e.target.value })}
                      className="w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                      placeholder="https://github.com/yourhandle"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    LinkedIn Profile
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Linkedin className="w-4 h-4" />
                    </div>
                    <input
                      type="url"
                      value={links.linkedin}
                      onChange={(e) => setLinks({ ...links, linkedin: e.target.value })}
                      className="w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                      placeholder="https://linkedin.com/in/yourprofile"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Portfolio or Personal Website
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Globe className="w-4 h-4" />
                    </div>
                    <input
                      type="url"
                      value={links.portfolio}
                      onChange={(e) => setLinks({ ...links, portfolio: e.target.value })}
                      className="w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                      placeholder="https://yourportfolio.dev"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Resume Link (Google Drive / Notion)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <FileText className="w-4 h-4" />
                    </div>
                    <input
                      type="url"
                      value={links.resume}
                      onChange={(e) => setLinks({ ...links, resume: e.target.value })}
                      className="w-full pl-10 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                      placeholder="https://drive.google.com/file/..."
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
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold rounded-xl flex items-center gap-2 transition-all shadow-sm"
                >
                  <span>Next: Bio & Availability</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Step 3: Bio & Collaboration Availability</h2>
                <p className="text-xs text-slate-500">
                  Describe what kind of projects you are seeking and your current time commitments.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Short Bio (Headline for other students)
                </label>
                <textarea
                  rows={3}
                  value={links.bio}
                  onChange={(e) => setLinks({ ...links, bio: e.target.value })}
                  className="w-full p-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none leading-relaxed"
                  placeholder="Tell your story, your engineering interests, and what you love building..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Current Availability
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                      links.availability === 'AVAILABLE'
                        ? 'border-emerald-500 bg-emerald-50/50 text-emerald-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="availability"
                      value="AVAILABLE"
                      checked={links.availability === 'AVAILABLE'}
                      onChange={() => setLinks({ ...links, availability: 'AVAILABLE' })}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <p className="text-xs font-bold">Actively Available</p>
                      <p className="text-[11px] text-slate-500">Ready to join a team immediately</p>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                      links.availability === 'OPEN_FOR_PROJECTS'
                        ? 'border-brand-500 bg-brand-50/50 text-brand-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="availability"
                      value="OPEN_FOR_PROJECTS"
                      checked={links.availability === 'OPEN_FOR_PROJECTS'}
                      onChange={() => setLinks({ ...links, availability: 'OPEN_FOR_PROJECTS' })}
                      className="text-brand-600 focus:ring-brand-500"
                    />
                    <div>
                      <p className="text-xs font-bold">Open for High-Impact Projects</p>
                      <p className="text-[11px] text-slate-500">Interested in hackathons or research</p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="pt-4 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 text-slate-600 hover:text-slate-900 text-sm font-semibold flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={loading}
                  className="px-7 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold rounded-xl flex items-center gap-2 transition-all shadow-md shadow-brand-500/20 disabled:opacity-60"
                >
                  {loading ? (
                    <span>Saving Profile...</span>
                  ) : (
                    <>
                      <span>Complete & Launch Dashboard</span>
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
