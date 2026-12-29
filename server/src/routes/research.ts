import { Router } from 'express';
import { db } from '../db/store';
import {
  AuthenticatedRequest,
  authenticate,
  requireFaculty,
  requireStudent,
} from '../utils/auth';
import { SocketManager } from '../sockets/socketHandler';
import { ResearchOpportunity, ResearchApplication } from '../../../src/shared/types';
import { normalizeInstitutionId } from '../services/announcementService';
import { isPrivilegedForInstitution, isSameInstitution } from '../utils/httpHelpers';

export function createResearchRouter(socketManager?: SocketManager): Router {
  const router = Router();

  router.get('/research/opportunities', authenticate, (req: AuthenticatedRequest, res) => {
    const { department, facultyId, status, search } = req.query;
    const opportunities = db
      .getResearchOpportunities({
        department: department as string,
        facultyId: facultyId as string,
        status: status as string,
        search: search as string,
      })
      .filter(
        (opp) =>
          req.user!.role === 'ADMIN' ||
          isSameInstitution(req.user!.institutionId, opp.institutionId)
      );
    return res.json({ success: true, data: opportunities });
  });

  router.get('/research/opportunities/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const opp = db.getResearchOpportunityById(req.params.id);
    if (!opp || (req.user!.role !== 'ADMIN' && !isSameInstitution(req.user!.institutionId, opp.institutionId))) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }
    return res.json({ success: true, data: opp });
  });

  router.post('/research/opportunities', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const {
      title,
      department,
      description,
      requiredSkills,
      prerequisites,
      stipend,
      credits,
      spots,
      deadline,
    } = req.body;

    if (!title || !description || !requiredSkills) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title, description, and required skills are mandatory.' },
      });
    }

    const user = req.user!;
    const now = new Date().toISOString();
    const newOpp: ResearchOpportunity = {
      id: `opp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: normalizeInstitutionId(user.institutionId),
      title: String(title).trim(),
      department: department || user.department,
      facultyId: user.id,
      facultyName: user.name,
      facultyAvatar: user.avatar,
      designation: user.designation || 'Faculty',
      description: String(description).trim(),
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [String(requiredSkills)],
      prerequisites: typeof prerequisites === 'string' ? prerequisites.trim() : undefined,
      stipend: typeof stipend === 'string' && stipend.trim() ? stipend.trim() : 'Unpaid / Academic Credits',
      credits: Number(credits) || 3,
      spots: Number(spots) || 2,
      filledSpots: 0,
      deadline: deadline || new Date(Date.now() + 30 * 86400000).toISOString(),
      status: 'OPEN',
      applicantsCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const created = db.createResearchOpportunity(newOpp);
    if (socketManager) {
      socketManager.broadcastEvent('research:new_opportunity', created);
    }
    return res.status(201).json({ success: true, data: created });
  });

  router.put('/research/opportunities/:id', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const existing = db.getResearchOpportunityById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }

    if (existing.facultyId !== req.user!.id && !isPrivilegedForInstitution(req.user!, existing.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only edit research opportunities you created.' },
      });
    }

    const allowedFields = [
      'title',
      'department',
      'description',
      'requiredSkills',
      'prerequisites',
      'stipend',
      'credits',
      'spots',
      'deadline',
      'status',
    ];
    const updates: Record<string, any> = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    const updated = db.updateResearchOpportunity(req.params.id, updates);
    return res.json({ success: true, data: updated });
  });

  router.delete('/research/opportunities/:id', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const existing = db.getResearchOpportunityById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }

    if (existing.facultyId !== req.user!.id && !isPrivilegedForInstitution(req.user!, existing.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only delete research opportunities you created.' },
      });
    }

    db.deleteResearchOpportunity(req.params.id);
    return res.json({ success: true, message: 'Research opportunity deleted successfully.' });
  });

  router.get('/research/applications', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const filters: { opportunityId?: string; facultyId?: string; studentId?: string } = {};

    if (user.role === 'STUDENT') {
      filters.studentId = user.id;
    } else if (user.role === 'FACULTY' || user.role === 'PROFESSOR') {
      filters.facultyId = user.id;
    }

    if (req.query.opportunityId) {
      filters.opportunityId = req.query.opportunityId as string;
    }

    const applications = db
      .getResearchApplications(filters)
      .filter(
        (app) =>
          user.role === 'ADMIN' ||
          isSameInstitution(user.institutionId, app.institutionId)
      );
    return res.json({ success: true, data: applications });
  });

  router.post('/research/applications', authenticate, requireStudent, (req: AuthenticatedRequest, res) => {
    const { opportunityId, statementOfPurpose, resumeUrl, githubUrl } = req.body;

    if (!opportunityId || !statementOfPurpose) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Opportunity ID and Statement of Purpose are required.' },
      });
    }

    const opp = db.getResearchOpportunityById(opportunityId);
    if (!opp || !isSameInstitution(req.user!.institutionId, opp.institutionId)) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }

    if (opp.status !== 'OPEN') {
      return res.status(400).json({
        success: false,
        error: { code: 'OPPORTUNITY_CLOSED', message: 'This research opportunity is no longer accepting applications.' },
      });
    }

    const student = req.user!;
    const existing = db.getResearchApplications({ opportunityId, studentId: student.id });
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_APPLIED', message: 'You have already submitted an application for this research opportunity.' },
      });
    }

    const now = new Date().toISOString();
    const application: ResearchApplication = {
      id: `rapp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: normalizeInstitutionId(student.institutionId),
      opportunityId,
      opportunityTitle: opp.title,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentAvatar: student.avatar,
      studentDepartment: student.department,
      studentYear: student.year,
      studentGpa: student.gpa,
      skills: student.skills,
      statementOfPurpose: String(statementOfPurpose).trim(),
      resumeUrl: resumeUrl || student.resume,
      githubUrl: githubUrl || student.github,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    const created = db.createResearchApplication(application);

    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: opp.facultyId,
      type: 'REQUEST_RECEIVED',
      title: 'New Research Fellowship Application',
      message: `${student.name} (${student.department}) applied for "${opp.title}".`,
      relatedUserId: student.id,
      read: false,
      createdAt: now,
    });

    if (socketManager) {
      socketManager.sendNotificationToUser(opp.facultyId, notif);
      socketManager.sendToUser(opp.facultyId, 'research:new_application', created);
    }

    return res.status(201).json({ success: true, data: created });
  });

  router.patch('/research/applications/:id/status', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const { status, feedback } = req.body;
    if (!['ACCEPTED', 'REJECTED', 'PENDING'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Status must be ACCEPTED, REJECTED, or PENDING.' },
      });
    }

    const app = db.getResearchApplicationById(req.params.id);
    if (!app) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research application not found.' },
      });
    }

    const opp = db.getResearchOpportunityById(app.opportunityId);
    if (!opp) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Associated research opportunity not found.' },
      });
    }

    if (opp.facultyId !== req.user!.id && !isPrivilegedForInstitution(req.user!, opp.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the supervising faculty can review applications.' },
      });
    }

    const updated = db.updateResearchApplication(req.params.id, {
      status,
      feedback: typeof feedback === 'string' ? feedback.trim() : undefined,
    });

    const now = new Date().toISOString();
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: app.studentId,
      type: status === 'ACCEPTED' ? 'REQUEST_ACCEPTED' : 'REQUEST_REJECTED',
      title: status === 'ACCEPTED' ? 'Research Application Accepted!' : 'Research Application Status Update',
      message: status === 'ACCEPTED'
        ? `Congratulations! ${req.user!.name} accepted your application for "${opp.title}".`
        : `Your application for "${opp.title}" has been reviewed: ${feedback || 'Not selected for this cycle.'}`,
      relatedUserId: req.user!.id,
      read: false,
      createdAt: now,
    });

    if (socketManager) {
      socketManager.sendNotificationToUser(app.studentId, notif);
      socketManager.sendToUser(app.studentId, 'research:application_reviewed', updated);
    }

    return res.json({ success: true, data: updated });
  });

  return router;
}
