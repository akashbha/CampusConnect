import { normalizeInstitutionId } from '../services/announcementService';
import { imageAttachment } from '../../../src/shared/media';
import { Opportunity, User } from '../../../src/shared/types';

export function paginate<T>(list: T[], pageStr?: unknown, limitStr?: unknown) {
  const page = Math.max(1, parseInt(String(pageStr ?? ''), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(limitStr ?? ''), 10) || 20));
  const skip = (page - 1) * limit;
  return {
    data: list.slice(skip, skip + limit),
    pagination: { page, limit, total: list.length },
  };
}

export function isSafeHttpUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed);
  if (schemeMatch && schemeMatch[1].toLowerCase() !== 'http' && schemeMatch[1].toLowerCase() !== 'https') {
    return false;
  }
  const candidate = schemeMatch ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeMediaOrUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:')) return imageAttachment(trimmed);
  return isSafeHttpUrl(trimmed);
}

export function isSameInstitution(a?: string, b?: string): boolean {
  return normalizeInstitutionId(a) === normalizeInstitutionId(b);
}

export function isPrivilegedForInstitution(actor: User, targetInstitutionId?: string): boolean {
  if (actor.role === 'ADMIN') return true;
  return actor.role === 'COLLEGE_ADMIN' && isSameInstitution(actor.institutionId, targetInstitutionId);
}

export function canViewOpportunity(user: User, opp: Opportunity): boolean {
  if (user.role === 'ADMIN') return true;
  if (!isSameInstitution(user.institutionId, opp.institutionId)) return false;
  if (user.role === 'COLLEGE_ADMIN') return true;
  if (user.role === 'STUDENT') {
    if (opp.opportunityType === 'INDUSTRY_REQUIREMENT') return false;
    return ['STUDENTS_ONLY', 'STUDENTS_AND_FACULTY', 'ALL'].includes(opp.visibility || '');
  }
  if (user.role === 'FACULTY' || user.role === 'PROFESSOR') {
    if (opp.visibility === 'STUDENTS_ONLY' && opp.createdBy !== user.id && opp.creatorId !== user.id) {
      return false;
    }
    return true;
  }
  return false;
}
