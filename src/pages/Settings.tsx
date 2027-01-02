import React, { useState } from 'react';
import {
  Settings as SettingsIcon,
  ShieldCheck,
  User,
  Bell,
  CheckCircle2,
  Lock,
  Save,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../api/client';
import { TrustBadge } from '../components/common/TrustBadge';
import { PwaInstallButton } from '../pwa/PwaProvider';

export const Settings: React.FC = () => {
  const { user, updateUser, refreshUser } = useAuth();

  const [bio, setBio] = useState(user?.bio || '');
  const [availability, setAvailability] = useState(user?.availability || 'AVAILABLE');
  const [skillsStr, setSkillsStr] = useState(user?.skills?.join(', ') || '');
  const [interestsStr, setInterestsStr] = useState(user?.interests?.join(', ') || '');
  const [github, setGithub] = useState(user?.github || '');
  const [linkedin, setLinkedin] = useState(user?.linkedin || '');
  const [portfolio, setPortfolio] = useState(user?.portfolio || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveMessage('');
    setSaveError('');

    const skills = skillsStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const interests = interestsStr
      .split(',')
      .map((i) => i.trim())
      .filter(Boolean);

    const updates = {
      bio,
      availability: availability as any,
      skills,
      interests,
      github: github.trim(),
      linkedin: linkedin.trim(),
      portfolio: portfolio.trim(),
    };

    if (!user) {
      setIsSaving(false);
      return;
    }
    const res = await api.patch(`/users/${user.id}`, updates);
    setIsSaving(false);

    if (res.success && res.data) {
      updateUser(res.data);
      setSaveMessage('Profile and collaboration preferences saved successfully!');
      setTimeout(() => setSaveMessage(''), 3000);
    } else {
      setSaveError(res.error?.message || 'Your changes could not be saved. Please try again.');
    }
  };

  return (
    <div id="settings-page" className="max-w-3xl mx-auto space-y-6 animate-in fade-in">
      <div>
        <h1 className="text-2xl font-bold text-[#20372e] tracking-tight flex items-center gap-2">
          <SettingsIcon size={22} className="text-[#365c47]" />
          Settings & Campus Identity
        </h1>
        <p className="text-xs text-[#66705f] mt-0.5">
          Manage your institutional identity, collaboration availability, and cross-department presence.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-lg font-semibold text-brand-950">Campus Connect app</h2>
        <p className="text-sm text-slate-600">Install the app for quick access from your home screen or desktop.</p>
        <PwaInstallButton />
      </section>

      {saveMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}
      {saveError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{saveError}</p>}

      {/* Institutional Verification Card (Read-only verified data) */}
      <div className="p-6 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#20372e] flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#365c47]" />
            Institutional Verification Status
          </h3>
          <TrustBadge verified={user?.verified} size="md" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#f6f4ed] border border-[#d5d9cc]">
            <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">
              University Email
            </span>
            <p className="font-mono font-medium text-[#314638] mt-0.5 truncate">{user?.email}</p>
          </div>

          <div className="p-3 rounded-lg bg-[#f6f4ed] border border-[#d5d9cc]">
            <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">
              Department & Year
            </span>
            <p className="font-medium text-[#314638] mt-0.5">{user?.department} • {user?.year}</p>
          </div>

          <div className="p-3 rounded-lg bg-[#f6f4ed] border border-[#d5d9cc]">
            <span className="text-xs font-semibold text-[#66705f] uppercase tracking-wider block">
              Institution ID
            </span>
            <p className="font-mono font-medium text-[#314638] mt-0.5">
              {user?.usn || user?.studentId || user?.facultyId || '—'}
            </p>
          </div>
        </div>

        <p className="text-[11px] text-[#66705f]">
          {user?.verified
            ? 'Verified by your institution administrator.'
            : 'Pending verification by your institution administrator.'}
        </p>
      </div>

      {/* Profile & Collaboration Preferences Form */}
      <form onSubmit={handleSave} className="p-6 rounded-xl bg-white border border-[#d5d9cc] shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-[#20372e]">Collaboration Preferences</h3>

        {/* Availability */}
        <div>
          <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
            Availability Status
          </label>
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value as any)}
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
          >
            <option value="AVAILABLE">AVAILABLE - Actively seeking new project collaborations</option>
            <option value="OPEN_FOR_PROJECTS">OPEN FOR PROJECTS - Open to exciting team proposals</option>
            <option value="BUSY">BUSY - At team capacity for this academic quarter</option>
          </select>
        </div>

        {/* Bio */}
        <div>
          <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
            Bio & Value Proposition
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638] resize-none"
          />
        </div>

        {/* Skills */}
        <div>
          <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
            Technical & Practical Skills (comma separated)
          </label>
          <input
            type="text"
            value={skillsStr}
            onChange={(e) => setSkillsStr(e.target.value)}
            placeholder="e.g. React, Figma, Python, SolidWorks"
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
          />
        </div>

        {/* Academic Interests */}
        <div>
          <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
            Interests & Exploration Areas (comma separated)
          </label>
          <input
            type="text"
            value={interestsStr}
            onChange={(e) => setInterestsStr(e.target.value)}
            placeholder="e.g. Robotics, Sustainable Tech, HealthTech, AI Agents"
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638]"
          />
        </div>

        {/* Social and Portfolio URLs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
              GitHub Handle
            </label>
            <input
              type="text"
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              placeholder="github.com/username"
              className="w-full px-3 py-1.5 text-xs bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:border-[#365c47] text-[#314638]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
              LinkedIn
            </label>
            <input
              type="text"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="linkedin.com/in/username"
              className="w-full px-3 py-1.5 text-xs bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:border-[#365c47] text-[#314638]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
              Portfolio URL
            </label>
            <input
              type="text"
              value={portfolio}
              onChange={(e) => setPortfolio(e.target.value)}
              placeholder="myportfolio.dev"
              className="w-full px-3 py-1.5 text-xs bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:border-[#365c47] text-[#314638]"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#F1F5F9] flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#365c47] hover:bg-[#20372e] rounded-md shadow-sm transition-colors"
          >
            <Save size={14} />
            {isSaving ? 'Saving Updates...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
