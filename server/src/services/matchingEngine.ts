import { User, MatchScoreResult } from '../../../src/shared/types';
import { db } from '../db/store';

// Cross-department affinity matrix: interdisciplinary collaboration bonus
const COMPLEMENTARY_PAIRS: Record<string, string[]> = {
  'Computer Science': ['Design', 'MBA', 'Mechanical', 'ECE', 'Science', 'Civil'],
  'Design': ['Computer Science', 'MBA', 'Mechanical', 'ECE'],
  'MBA': ['Computer Science', 'Design', 'Mechanical', 'Science'],
  'Mechanical': ['ECE', 'Computer Science', 'Design', 'Civil'],
  'ECE': ['Mechanical', 'Computer Science', 'Design', 'Science'],
  'Civil': ['Computer Science', 'Mechanical', 'Science', 'Design'],
  'Science': ['Computer Science', 'ECE', 'Design', 'Civil'],
};

function canonicalDept(dept?: string): string {
  const d = (dept || '').toLowerCase();
  if (d.includes('computer science') || d.includes('cse') || d.includes('information science') || d.includes('ise') || d.includes('mca') || d.includes('computer applications') || d.includes('ai')) return 'Computer Science';
  if (d.includes('design')) return 'Design';
  if (d.includes('mba') || d.includes('management')) return 'MBA';
  if (d.includes('mechanical') || d.includes('aerospace')) return 'Mechanical';
  if (d.includes('ece') || d.includes('electronics') || d.includes('eee') || d.includes('electrical') || d.includes('telecommunication') || d.includes('instrumentation')) return 'ECE';
  if (d.includes('civil')) return 'Civil';
  if (d.includes('bio') || d.includes('chemical') || d.includes('physics') || d.includes('science')) return 'Science';
  return dept || '';
}

export function calculateMatch(
  targetUser: User,
  candidateUser: User,
  preloadedTargetProjects?: ReturnType<typeof db.getOpportunities>
): MatchScoreResult {
  const reasons: string[] = [];

  // 1. Skill Compatibility (35%)
  // Candidates with complementary skills or matching project stack
  const targetSkills = new Set<string>(targetUser.skills.map((s) => s.toLowerCase()));
  const candidateSkills = new Set<string>(candidateUser.skills.map((s) => s.toLowerCase()));

  // Count shared or high-value complementary skills
  let sharedSkillCount = 0;
  for (const s of Array.from(targetSkills)) {
    if (candidateSkills.has(s)) {
      sharedSkillCount++;
    }
  }

  // Complementary pair heuristics: e.g. React + Figma, AI + Python, CAD + Hardware
  let complementarySkillHits = 0;
  const targetSkillStr = Array.from(targetSkills).join(' ');
  const candSkillStr = Array.from(candidateSkills).join(' ');

  if ((targetSkillStr.includes('react') || targetSkillStr.includes('frontend')) && candSkillStr.includes('figma')) {
    complementarySkillHits++;
    reasons.push('Complementary UI/UX & Frontend engineering synergy');
  }
  if (targetSkillStr.includes('ai') && (candSkillStr.includes('data') || candSkillStr.includes('pytorch'))) {
    complementarySkillHits++;
    reasons.push('Direct Machine Learning & Data Science stack alignment');
  }
  if (targetSkillStr.includes('cad') && (candSkillStr.includes('embedded') || candSkillStr.includes('iot'))) {
    complementarySkillHits++;
    reasons.push('Robotics mechanical & embedded electronics pairing');
  }
  if (targetSkillStr.includes('system design') && (candSkillStr.includes('go-to-market') || candSkillStr.includes('strategy'))) {
    complementarySkillHits++;
    reasons.push('Technical architecture & Business venture co-founder fit');
  }

  let skillCompatibilityScore = 0;
  if (sharedSkillCount > 0 || complementarySkillHits > 0) {
    const rawSkillScore = Math.min(100, (sharedSkillCount * 25) + (complementarySkillHits * 40));
    skillCompatibilityScore = (rawSkillScore / 100) * 35;
    if (sharedSkillCount > 0) {
      reasons.push(`Shared technical familiarity with ${sharedSkillCount} common skillset(s)`);
    }
  } else {
    skillCompatibilityScore = 15; // baseline
  }

  // 2. Project Alignment (25%)
  // Check if candidate fits skills needed by targetUser's open projects
  const targetProjects =
    preloadedTargetProjects ??
    db.getOpportunities().filter((p) => p.creatorId === targetUser.id && (p.status === 'OPEN' || p.status === 'RECRUITING') && p.opportunityType === 'STUDENT_REQUIREMENT');
  let projectAlignmentRaw = 50; // default medium alignment
  let projectMatchReason = '';

  for (const proj of targetProjects) {
    for (const reqSkill of proj.requiredSkills) {
      if (candidateSkills.has(reqSkill.toLowerCase())) {
        projectAlignmentRaw = 95;
        projectMatchReason = `Matches required skill "${reqSkill}" for your project "${proj.title}"`;
        break;
      }
    }
    if (projectMatchReason) break;
  }

  if (projectMatchReason) {
    reasons.push(projectMatchReason);
  } else {
    reasons.push('Complementary project capability across modern tech stacks');
  }
  const projectAlignmentScore = (projectAlignmentRaw / 100) * 25;

  // 3. Shared Interests (15%)
  const targetInterests = new Set<string>(targetUser.interests.map((i) => i.toLowerCase()));
  const candidateInterests = new Set<string>(candidateUser.interests.map((i) => i.toLowerCase()));
  let sharedInterestCount = 0;
  const commonInterests: string[] = [];

  for (const interest of Array.from(targetInterests)) {
    if (candidateInterests.has(interest)) {
      sharedInterestCount++;
      commonInterests.push(interest);
    }
  }

  let sharedInterestsRaw = 40;
  if (sharedInterestCount > 0) {
    sharedInterestsRaw = Math.min(100, sharedInterestCount * 45);
    reasons.push(`Shared mutual enthusiasm in ${commonInterests.slice(0, 2).join(' & ')}`);
  }
  const sharedInterestsScore = (sharedInterestsRaw / 100) * 15;

  // 4. Availability (10%)
  let availabilityScore = 7;
  if (candidateUser.availability === 'AVAILABLE') {
    availabilityScore = 10;
    reasons.push('Actively available for new team collaborations');
  } else if (candidateUser.availability === 'OPEN_FOR_PROJECTS') {
    availabilityScore = 9;
    reasons.push('Open to explore compelling student projects');
  } else if (candidateUser.availability === 'BUSY') {
    availabilityScore = 4;
  } else {
    availabilityScore = 2;
  }

  // 5. Cross-Department Diversity (10%) - Critical university goal!
  let crossDeptScore = 5;
  const targetDept = targetUser.department;
  const candidateDept = candidateUser.department;
  const targetGroup = canonicalDept(targetDept);
  const candidateGroup = canonicalDept(candidateDept);

  if (targetDept !== candidateDept) {
    const complementary = COMPLEMENTARY_PAIRS[targetGroup] || [];
    if (complementary.includes(candidateGroup)) {
      crossDeptScore = 10;
      reasons.push(`Interdisciplinary fit: ${targetDept} × ${candidateDept} collaboration`);
    } else {
      crossDeptScore = 8;
      reasons.push(`Cross-department perspective (${candidateDept})`);
    }
  } else {
    crossDeptScore = 4; // Same department is allowed but not prioritized
  }

  // 6. Reputation (5%)
  const rating = candidateUser.stats?.rating || 0;
  const reviewCount = candidateUser.stats?.reviewCount || 0;
  const reputationRaw = reviewCount > 0 ? Math.min(100, (rating / 5) * 80 + Math.min(20, reviewCount * 4)) : 50;
  const reputationScore = (reputationRaw / 100) * 5;

  if (rating >= 4.8 && reviewCount >= 3) {
    reasons.push(`High community reputation (${rating}★ across ${reviewCount} reviews)`);
  }

  const totalScore = Math.min(
    99,
    Math.max(
      0,
      Math.round(
        skillCompatibilityScore +
        projectAlignmentScore +
        sharedInterestsScore +
        availabilityScore +
        crossDeptScore +
        reputationScore
      )
    )
  );

  return {
    score: totalScore,
    user: db.sanitizeUser(candidateUser),
    reasons: reasons.slice(0, 4),
    breakdown: {
      skillCompatibility: Math.round(skillCompatibilityScore),
      projectAlignment: Math.round(projectAlignmentScore),
      sharedInterests: Math.round(sharedInterestsScore),
      availability: Math.round(availabilityScore),
      crossDepartmentDiversity: Math.round(crossDeptScore),
      reputation: Math.round(reputationScore),
    },
  };
}

function normalizeInst(institutionId?: string): string {
  const val = (institutionId || '').trim();
  if (!val || val === 'inst_apex' || val === 'inst_rvce_1' || val === 'inst_rvce') {
    return 'inst_rvce';
  }
  return val;
}

export function getRankedMatches(userId: string): MatchScoreResult[] {
  const currentUser = db.getUserById(userId);
  if (!currentUser) return [];

  const instId = normalizeInst(currentUser.institutionId);
  const targetProjects = db
    .getOpportunities()
    .filter((p) => p.creatorId === userId && (p.status === 'OPEN' || p.status === 'RECRUITING') && p.opportunityType === 'STUDENT_REQUIREMENT');
  const allUsers = db.getUsers().filter(
    (u) =>
      u.id !== userId &&
      u.role !== 'ADMIN' &&
      u.status === 'ACTIVE' &&
      normalizeInst(u.institutionId) === instId
  );
  const scored = allUsers.map((candidate) => calculateMatch(currentUser, candidate, targetProjects));

  return scored.sort((a, b) => b.score - a.score);
}
