import React, { useState } from 'react';
import { X, Plus, Trash2, FolderPlus } from 'lucide-react';
import { api } from '../../api/client';
import { Opportunity } from '../../shared/types';

interface CreateOpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (opportunity: Opportunity) => void;
}

const CATEGORIES = [
  'Mobile & AR',
  'Robotics & Hardware',
  'AI & Environmental',
  'BioTech & Health',
  'FinTech & Web3',
  'Automotive & IoT',
  'Design & Creative',
  'Campus Infrastructure',
];

export const CreateOpportunityModal: React.FC<CreateOpportunityModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [teamSize, setTeamSize] = useState(4);
  const [skillInput, setSkillInput] = useState('');
  const [requiredSkills, setRequiredSkills] = useState<string[]>(['React', 'UI/UX Design']);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(['Campus Innovation']);
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState<Opportunity['status']>('RECRUITING');
  const [progress, setProgress] = useState(30);
  const [currentMilestone, setCurrentMilestone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleAddSkill = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    if (skillInput.trim() && !requiredSkills.includes(skillInput.trim())) {
      setRequiredSkills([...requiredSkills, skillInput.trim()]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setRequiredSkills(requiredSkills.filter((s) => s !== skill));
  };

  const handleAddTag = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (t: string) => {
    setTags(tags.filter((item) => item !== t));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('Please provide a opportunity title and description.');
      return;
    }

    if (requiredSkills.length === 0) {
      setError('Please specify at least one required skill for cross-department recruitment.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    const res = await api.post<Opportunity>('/opportunities', {
      title: title.trim(),
      description: description.trim(),
      category,
      requiredSkills,
      teamSize,
      tags,
      deadline: deadline || new Date(Date.now() + 60 * 86400000).toISOString(),
      status,
      progress,
      currentMilestone: currentMilestone.trim() || undefined,
    });

    setIsSubmitting(false);

    if (res.success && res.data) {
      onSuccess?.(res.data);
      onClose();
    } else {
      setError(res.error?.message || 'Failed to post opportunity.');
    }
  };

  return (
    <div
      id="create-opportunity-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in"
    >
      <div
        id="create-opportunity-modal"
        className="relative w-full max-w-xl bg-white rounded-xl shadow-xl border border-[#E2E8F0] overflow-hidden"
      >
        <div className="flex items-center justify-between p-5 border-b border-[#E2E8F0] bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center border border-blue-100">
              <FolderPlus size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Post an Interdisciplinary Opportunity</h3>
              <p className="text-xs text-[#64748B]">Recruit skilled co-creators across university departments</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 rounded-md border border-red-200">
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
              Opportunity Title <span className="text-red-500">*</span>
            </label>
            <input
              id="new-opportunity-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Autonomous Solar Rover for Soil Nutrient Mapping"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Category
              </label>
              <select
                id="new-opportunity-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Target Team Size
              </label>
              <input
                id="new-opportunity-team-size"
                type="number"
                min={2}
                max={12}
                value={teamSize}
                onChange={(e) => setTeamSize(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
              />
            </div>
          </div>

          {/* Opportunity Status & Initial Progress */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Opportunity Status
              </label>
              <select
                id="new-opportunity-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as Opportunity['status'])}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
              >
                <option value="PLANNING">Planning</option>
                <option value="RECRUITING">Recruiting</option>
                <option value="IN_PROGRESS">In-Progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Progress ({progress}%)
              </label>
              <input
                id="new-opportunity-progress"
                type="number"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Math.min(100, Math.max(0, Number(e.target.value))))}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
                Current Milestone
              </label>
              <input
                id="new-opportunity-milestone"
                type="text"
                value={currentMilestone}
                onChange={(e) => setCurrentMilestone(e.target.value)}
                placeholder="e.g. Ideation & UI Specs"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
              Detailed Vision & Problem Statement <span className="text-red-500">*</span>
            </label>
            <textarea
              id="new-opportunity-description"
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What problem are you solving? What departments are you looking to partner with?"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B] resize-none"
            />
          </div>

          {/* Required Skills */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
              Required Skills / Disciplines Needed <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={handleAddSkill}
                placeholder="e.g. Figma, Embedded C, Marketing, PyTorch"
                className="flex-1 px-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] hover:bg-slate-100 text-[#1E293B] border border-[#E2E8F0] rounded-md transition-colors shadow-sm"
              >
                Add Skill
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {requiredSkills.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#EFF6FF] text-[#2563EB] border border-blue-200"
                >
                  {s}
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(s)}
                    className="hover:text-blue-900"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1">
              Tags
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder="e.g. Hackathon, CleanTech, FormulaSAE"
                className="flex-1 px-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] text-[#1E293B]"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFC] hover:bg-slate-100 text-[#1E293B] border border-[#E2E8F0] rounded-md transition-colors shadow-sm"
              >
                Add Tag
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0]"
                >
                  #{t}
                  <button type="button" onClick={() => handleRemoveTag(t)} className="hover:text-[#0F172A]">
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-[#475569] hover:bg-slate-100 rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              id="submit-create-opportunity-btn"
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 rounded-md shadow-sm transition-colors"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Opportunity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
