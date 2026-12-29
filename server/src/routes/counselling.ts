import { Router } from 'express';
import { db } from '../db/store';
import {
  AuthenticatedRequest,
  authenticate,
  requireCollegeAdmin,
  requireFaculty,
  requireStudent,
} from '../utils/auth';
import { SocketManager } from '../sockets/socketHandler';
import { normalizeInstitutionId } from '../services/announcementService';
import { isSameInstitution } from '../utils/httpHelpers';

const sanitizeSessionForStudent = (s: any) => {
  const { confidentialNotes, ...safeSession } = s;
  return safeSession;
};

const sanitizeProgressForStudent = (p: any) => {
  if (!p) return p;
  const { confidentialFacultyAssessment, ...safeProgress } = p;
  return safeProgress;
};

export function createCounsellingRouter(socketManager?: SocketManager): Router {
  const router = Router();

  // 1. ADMIN COUNSELLING ALLOCATION & ANALYTICS
  router.get('/counselling/admin/analytics', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const analytics = db.getCounsellingAnalytics();
    const assignments = db
      .getCounsellingAssignments({ status: 'ACTIVE' })
      .filter(
        (a) =>
          isSameInstitution(req.user!.institutionId, a.student?.institutionId) &&
          isSameInstitution(req.user!.institutionId, a.professor?.institutionId)
      );
    const allStudents = db.getUsers()
      .filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE' && isSameInstitution(req.user!.institutionId, u.institutionId))
      .map((u) => {
        const safe = db.sanitizeUser(u);
        const activeAsgn = assignments.find((a) => a.studentId === u.id);
        const progress = db.getStudentProgress(u.id);
        return {
          ...safe,
          assignedProfessorId: activeAsgn?.professorId || null,
          assignedProfessorName: activeAsgn?.professor?.name || null,
          assignedAt: activeAsgn?.assignedAt || null,
          cgpa: progress?.cgpa ?? u.gpa ?? null,
          attendancePercentage: progress?.attendancePercentage ?? null,
          academicStanding: progress?.academicStanding || 'GOOD',
          requiresFollowUp: progress?.requiresFollowUp || false,
        };
      });

    const allFaculty = db.getUsers()
      .filter((u) => (u.role === 'FACULTY' || u.role === 'PROFESSOR') && u.status === 'ACTIVE' && isSameInstitution(req.user!.institutionId, u.institutionId))
      .map((u) => {
        const safe = db.sanitizeUser(u);
        const count = assignments.filter((a) => a.professorId === u.id).length;
        return {
          ...safe,
          assignedCount: count,
          maxCapacity: analytics.maxStudentsPerProfessor,
          availableSlots: Math.max(0, analytics.maxStudentsPerProfessor - count),
        };
      });

    const instUserIds = new Set(
      db
        .getUsers()
        .filter((u) => req.user!.role === 'ADMIN' || isSameInstitution(req.user!.institutionId, u.institutionId))
        .map((u) => u.id)
    );
    const auditLogs = db
      .getCounsellingAuditLogs(100)
      .filter(
        (log) =>
          req.user!.role === 'ADMIN' ||
          instUserIds.has(log.actorId) ||
          (log.targetStudentId ? instUserIds.has(log.targetStudentId) : false)
      )
      .slice(0, 40);

    return res.json({
      success: true,
      data: {
        analytics,
        assignments,
        students: allStudents,
        professors: allFaculty,
        auditLogs,
      },
    });
  });

  router.put('/counselling/admin/config', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const { maxStudentsPerProfessor } = req.body;
    const parsedMax = Number(maxStudentsPerProfessor);
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 50) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'maxStudentsPerProfessor must be a whole number between 1 and 50.' },
      });
    }
    const updatedMax = db.setMaxStudentsPerProfessor(parsedMax);
    db.logCounsellingAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'UPDATED_MAX_ALLOCATION_CONFIG',
      resourceType: 'ASSIGNMENT',
      details: `Updated maximum student counselling allocation per professor to ${updatedMax}.`,
    });
    return res.json({ success: true, data: { maxStudentsPerProfessor: updatedMax } });
  });

  router.post('/counselling/admin/assign', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const { studentIds, professorId, reason } = req.body;
    if (!Array.isArray(studentIds) || studentIds.length === 0 || !professorId) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'studentIds array and professorId are required.' },
      });
    }

    const prof = db.getUserById(professorId);
    if (!prof || !isSameInstitution(req.user!.institutionId, prof.institutionId)) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Selected professor not found in your institution.' },
      });
    }
    const validStudentIds = studentIds.filter((id) => {
      const stu = typeof id === 'string' ? db.getUserById(id) : undefined;
      return stu && isSameInstitution(req.user!.institutionId, stu.institutionId);
    });
    if (validStudentIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'No eligible students found in your institution.' },
      });
    }

    try {
      const result = db.assignStudentsToProfessor({
        studentIds: validStudentIds,
        professorId,
        actor: req.user!,
        reason: reason || 'Assigned by Institution Administrator',
        actionType: 'ASSIGNED',
        enforceMaxLimit: true,
      });

      const now = new Date().toISOString();

      result.assigned.forEach((asgn) => {
        const stuNotif = db.createNotification({
          id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          recipientId: asgn.studentId,
          type: 'COUNSELLING_ASSIGNED',
          title: 'Faculty Counsellor Assigned',
          message: `${prof?.name || 'A faculty mentor'} (${prof?.department}) has been assigned as your academic counsellor.`,
          relatedUserId: professorId,
          read: false,
          createdAt: now,
        });
        if (socketManager) {
          socketManager.sendNotificationToUser(asgn.studentId, stuNotif);
        }
      });

      if (result.assigned.length > 0 && prof) {
        const profNotif = db.createNotification({
          id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          recipientId: prof.id,
          type: 'COUNSELLING_ASSIGNED',
          title: 'New Counselling Students Allocated',
          message: `${result.assigned.length} student(s) have been allocated to your counselling cohort by ${req.user!.name}.`,
          relatedUserId: req.user!.id,
          read: false,
          createdAt: now,
        });
        if (socketManager) {
          socketManager.sendNotificationToUser(prof.id, profNotif);
        }
      }

      return res.json({ success: true, data: result });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: { code: 'ALLOCATION_ERROR', message: err.message || 'Failed to assign students.' },
      });
    }
  });

  router.post('/counselling/admin/transfer', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const { studentId, newProfessorId, reason } = req.body;
    if (!studentId || !newProfessorId) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'studentId and newProfessorId are required.' },
      });
    }

    const targetStudent = db.getUserById(studentId);
    const targetProf = db.getUserById(newProfessorId);
    if (
      !targetStudent ||
      !targetProf ||
      !isSameInstitution(req.user!.institutionId, targetStudent.institutionId) ||
      !isSameInstitution(req.user!.institutionId, targetProf.institutionId)
    ) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Student or professor not found in your institution.' },
      });
    }

    try {
      const result = db.assignStudentsToProfessor({
        studentIds: [studentId],
        professorId: newProfessorId,
        actor: req.user!,
        reason: reason || 'Administrative counsellor transfer',
        actionType: 'TRANSFERRED',
        enforceMaxLimit: true,
      });

      if (result.assigned.length === 0 && result.skipped.length > 0) {
        return res.status(400).json({
          success: false,
          error: { code: 'TRANSFER_SKIPPED', message: result.skipped[0].reason },
        });
      }

      const newProf = db.getUserById(newProfessorId);
      const now = new Date().toISOString();
      const stuNotif = db.createNotification({
        id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        recipientId: studentId,
        type: 'COUNSELLING_ASSIGNED',
        title: 'Faculty Counsellor Updated',
        message: `Your counselling assignment has been transferred to ${newProf?.name} (${newProf?.department}).`,
        relatedUserId: newProfessorId,
        read: false,
        createdAt: now,
      });
      if (socketManager) {
        socketManager.sendNotificationToUser(studentId, stuNotif);
      }

      return res.json({ success: true, data: result.assigned[0] });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: { code: 'TRANSFER_ERROR', message: err.message || 'Failed to transfer student.' },
      });
    }
  });

  router.post('/counselling/admin/auto-distribute', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const result = db.autoDistributeUnassignedStudents(req.user!);
      return res.json({ success: true, data: result });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: { code: 'AUTO_DISTRIBUTE_ERROR', message: err.message || 'Auto-distribution failed.' },
      });
    }
  });

  // 2. FACULTY COUNSELLING DASHBOARD & ASSIGNED STUDENT MONITORING
  router.get('/counselling/faculty/dashboard', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const profId = req.user!.id;
    const maxCapacity = db.getMaxStudentsPerProfessor();
    const activeAssignments = db.getCounsellingAssignments({ professorId: profId, status: 'ACTIVE' });

    const assignedStudents = activeAssignments
      .map((asgn) => {
        const stu = asgn.student;
        if (!stu) return null;
        const progress = db.getStudentProgress(stu.id);
        const sessions = db.getCounsellingSessions({ professorId: profId, studentId: stu.id });
        const concerns = db.getCounsellingConcerns({ professorId: profId, studentId: stu.id });
        const actionItems = db.getCounsellingActionItems({ professorId: profId, studentId: stu.id });

        const lastCompleted = sessions.find((s) => s.status === 'COMPLETED');
        const nextUpcoming = sessions
          .filter((s) => s.status === 'PENDING' || s.status === 'REQUESTED')
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0];

        return {
          assignmentId: asgn.id,
          assignedAt: asgn.assignedAt,
          student: stu,
          cgpa: progress?.cgpa ?? stu.gpa ?? 8.0,
          attendancePercentage: progress?.attendancePercentage ?? 85,
          activeBacklogs: progress?.activeBacklogs ?? 0,
          academicStanding: progress?.academicStanding || 'GOOD',
          requiresFollowUp: progress?.requiresFollowUp || false,
          followUpReason: progress?.followUpReason,
          lastCounsellingDate: progress?.lastCounsellingDate || lastCompleted?.date || null,
          nextFollowUpDate: progress?.nextFollowUpDate || nextUpcoming?.date || null,
          openConcernsCount: concerns.filter((c) => c.status !== 'RESOLVED').length,
          pendingActionItemsCount: actionItems.filter((a) => a.status !== 'COMPLETED').length,
          updatedAt: progress?.updatedAt || asgn.updatedAt,
        };
      })
      .filter(Boolean);

    const allSessions = db.getCounsellingSessions({ professorId: profId });
    const upcomingSessions = allSessions.filter((s) => s.status === 'PENDING' || s.status === 'REQUESTED');
    const allActionItems = db.getCounsellingActionItems({ professorId: profId });
    const pendingActionItems = allActionItems.filter((a) => a.status !== 'COMPLETED');
    const allConcerns = db.getCounsellingConcerns({ professorId: profId });
    const openConcerns = allConcerns.filter((c) => c.status !== 'RESOLVED');

    const todayStr = new Date().toISOString().split('T')[0];
    const studentsRequiringFollowUp = assignedStudents.filter(
      (s: any) =>
        s.requiresFollowUp ||
        s.attendancePercentage < 75 ||
        s.academicStanding === 'WARNING' ||
        s.academicStanding === 'PROBATION' ||
        (s.nextFollowUpDate && s.nextFollowUpDate <= todayStr)
    );

    const recentlyUpdatedRecords = [...assignedStudents]
      .sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5);

    return res.json({
      success: true,
      data: {
        summary: {
          totalAssigned: assignedStudents.length,
          maxCapacity,
          requiringFollowUpCount: studentsRequiringFollowUp.length,
          upcomingSessionsCount: upcomingSessions.length,
          pendingActionItemsCount: pendingActionItems.length,
          openConcernsCount: openConcerns.length,
        },
        assignedStudents,
        upcomingSessions,
        pendingActionItems,
        openConcerns,
        recentlyUpdatedRecords,
      },
    });
  });

  // Individual Student Counselling Profile (Restricted to Assigned Professor)
  router.get('/counselling/faculty/students/:studentId', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const profId = req.user!.id;
    const { studentId } = req.params;

    const assignment = db.getActiveAssignmentForStudent(studentId);
    if (!assignment || assignment.professorId !== profId) {
      db.logCounsellingAudit({
        actorId: req.user!.id,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        targetStudentId: studentId,
        action: 'UNAUTHORIZED_COUNSELLING_ACCESS_ATTEMPT',
        resourceType: 'PROGRESS',
        details: `Blocked attempt by ${req.user!.name} to access unassigned student (${studentId}) counselling profile.`,
      });
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN_UNASSIGNED_STUDENT',
          message: "Access denied: Professors can access only their assigned students' counselling records.",
        },
      });
    }

    const student = db.getUserById(studentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Student not found.' },
      });
    }

    const safeStudent = db.sanitizeUser(student);
    const progress = db.getStudentProgress(studentId);
    const sessions = db.getCounsellingSessions({ professorId: profId, studentId });
    const concerns = db.getCounsellingConcerns({ studentId });
    const actionItems = db.getCounsellingActionItems({ studentId });
    const portfolioItems = db.getPortfolioItems(studentId);
    const studentProjects = db
      .getOpportunities()
      .filter((p) => p.creatorId === studentId || (p.members && p.members.includes(studentId)));

    db.logCounsellingAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetStudentId: studentId,
      targetStudentName: student.name,
      action: 'VIEWED_STUDENT_COUNSELLING_PROFILE',
      resourceType: 'PROGRESS',
      resourceId: progress?.id,
      details: `Accessed full counselling profile & confidential notes for ${student.name} (${student.usn || student.id}).`,
    });

    return res.json({
      success: true,
      data: {
        assignment,
        student: safeStudent,
        progress,
        sessions,
        concerns,
        actionItems,
        portfolioItems,
        projects: studentProjects,
      },
    });
  });

  // Update Assigned Student Monitoring Progress & Confidential Assessment (Assigned Professor Only)
  router.put('/counselling/faculty/students/:studentId/progress', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const profId = req.user!.id;
    const { studentId } = req.params;

    const assignment = db.getActiveAssignmentForStudent(studentId);
    if (!assignment || assignment.professorId !== profId) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN_UNASSIGNED_STUDENT',
          message: 'Access denied: You can only update counselling progress for your assigned students.',
        },
      });
    }

    const allowedProgressFields = [
      'cgpa',
      'semesterSGPAs',
      'attendancePercentage',
      'subjectAttendance',
      'activeBacklogs',
      'academicStanding',
      'requiresFollowUp',
      'followUpReason',
      'lastCounsellingDate',
      'nextFollowUpDate',
      'careerGoals',
      'achievements',
      'confidentialFacultyAssessment',
    ];
    const updates: Record<string, any> = {};
    for (const field of allowedProgressFields) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    const updated = db.updateStudentProgress(studentId, updates, req.user!);
    return res.json({ success: true, data: updated });
  });

  // 3. COUNSELLING SESSION MANAGEMENT
  router.post('/counselling/sessions', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const isFacultyUser = user.role === 'FACULTY' || user.role === 'PROFESSOR';
    const isStudentUser = user.role === 'STUDENT';
    if (!isFacultyUser && !isStudentUser) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only students and their assigned faculty counsellor can schedule sessions.' },
      });
    }

    const studentId = isStudentUser ? user.id : req.body.studentId;
    if (!studentId) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'studentId is required.' },
      });
    }

    const assignment = db.getActiveAssignmentForStudent(studentId);
    if (!assignment) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_COUNSELLOR_ASSIGNED', message: 'This student does not have an active counsellor assigned yet.' },
      });
    }

    if (isFacultyUser && assignment.professorId !== user.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only schedule counselling sessions with your assigned students.' },
      });
    }

    const { date, time, sessionType, mode, locationOrLink, agenda, summary, confidentialNotes, followUpRequirements, nextMeetingDate, status } = req.body;
    if (!date || !time || !sessionType) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Date, time, and session type are required.' },
      });
    }

    const stu = db.getUserById(studentId)!;
    const prof = db.getUserById(assignment.professorId)!;
    const now = new Date().toISOString();

    const newSession = db.createCounsellingSession(
      {
        id: `csess_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        institutionId: normalizeInstitutionId(stu.institutionId || user.institutionId),
        assignmentId: assignment.id,
        studentId: stu.id,
        studentName: stu.name,
        studentUsn: stu.usn || stu.studentId,
        studentDepartment: stu.department,
        studentAvatar: stu.avatar,
        professorId: prof.id,
        professorName: prof.name,
        professorDepartment: prof.department,
        professorAvatar: prof.avatar,
        date,
        time,
        durationMinutes: Number(req.body.durationMinutes) || 30,
        sessionType,
        mode: mode || 'In-Person',
        locationOrLink: locationOrLink || prof.officeHours || 'Faculty Cabin',
        status: isStudentUser ? 'REQUESTED' : (status || 'PENDING'),
        requestedBy: isStudentUser ? 'STUDENT' : 'FACULTY',
        agenda: agenda?.trim(),
        summary: isFacultyUser ? summary?.trim() : undefined,
        confidentialNotes: isFacultyUser ? confidentialNotes?.trim() : undefined,
        followUpRequirements: isFacultyUser ? followUpRequirements?.trim() : undefined,
        nextMeetingDate: isFacultyUser ? nextMeetingDate : undefined,
        createdAt: now,
        updatedAt: now,
      },
      user
    );

    const recipientId = isStudentUser ? prof.id : stu.id;
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId,
      type: 'COUNSELLING_SESSION_SCHEDULED',
      title: isStudentUser ? 'New Counselling Appointment Request' : 'Counselling Session Scheduled',
      message: isStudentUser
        ? `${stu.name} (${stu.usn || stu.department}) requested a "${sessionType}" counselling session on ${date} at ${time}.`
        : `${prof.name} scheduled a "${sessionType}" counselling session with you on ${date} at ${time}.`,
      relatedUserId: user.id,
      read: false,
      createdAt: now,
    });

    if (socketManager) {
      socketManager.sendNotificationToUser(recipientId, notif);
    }

    return res.status(201).json({
      success: true,
      data: isStudentUser ? sanitizeSessionForStudent(newSession) : newSession,
    });
  });

  router.put('/counselling/sessions/:sessionId', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { sessionId } = req.params;
    const session = db.getCounsellingSessionById(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Counselling session not found.' },
      });
    }

    const isAssignedProf = (user.role === 'FACULTY' || user.role === 'PROFESSOR') && session.professorId === user.id;
    const isSessionStudent = user.role === 'STUDENT' && session.studentId === user.id;

    if (!isAssignedProf && !isSessionStudent) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to modify this counselling session.' },
      });
    }

    const allowedUpdates: any = {};
    if (isAssignedProf) {
      const { date, time, sessionType, mode, locationOrLink, status, agenda, summary, confidentialNotes, followUpRequirements, nextMeetingDate } = req.body;
      if (date !== undefined) allowedUpdates.date = date;
      if (time !== undefined) allowedUpdates.time = time;
      if (sessionType !== undefined) allowedUpdates.sessionType = sessionType;
      if (mode !== undefined) allowedUpdates.mode = mode;
      if (locationOrLink !== undefined) allowedUpdates.locationOrLink = locationOrLink;
      if (status !== undefined) allowedUpdates.status = status;
      if (agenda !== undefined) allowedUpdates.agenda = agenda;
      if (summary !== undefined) allowedUpdates.summary = summary;
      if (confidentialNotes !== undefined) allowedUpdates.confidentialNotes = confidentialNotes;
      if (followUpRequirements !== undefined) allowedUpdates.followUpRequirements = followUpRequirements;
      if (nextMeetingDate !== undefined) allowedUpdates.nextMeetingDate = nextMeetingDate;
    } else if (isSessionStudent) {
      if (req.body.status === 'CANCELLED') allowedUpdates.status = 'CANCELLED';
      if (req.body.agenda !== undefined) allowedUpdates.agenda = req.body.agenda;
    }

    const updated = db.updateCounsellingSession(sessionId, allowedUpdates, user);
    if (!updated) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Session not found.' } });
    }

    if (isAssignedProf) {
      const now = new Date().toISOString();
      const notif = db.createNotification({
        id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        recipientId: session.studentId,
        type: 'COUNSELLING_SESSION_UPDATED',
        title: updated.status === 'COMPLETED' ? 'Counselling Session Summary Recorded' : 'Counselling Appointment Updated',
        message:
          updated.status === 'COMPLETED'
            ? `${user.name} recorded the summary and follow-up plan for your ${updated.sessionType} session.`
            : `Your ${updated.sessionType} appointment on ${updated.date} (${updated.time}) is now ${updated.status}.`,
        relatedUserId: user.id,
        read: false,
        createdAt: now,
      });
      if (socketManager) {
        socketManager.sendNotificationToUser(session.studentId, notif);
      }
    }

    return res.json({
      success: true,
      data: isSessionStudent ? sanitizeSessionForStudent(updated) : updated,
    });
  });

  // 4. FOLLOW-UP ACTION ITEMS
  router.post('/counselling/action-items', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const prof = req.user!;
    const { studentId, sessionId, title, description, category, priority, dueDate } = req.body;

    if (!studentId || !title || !dueDate) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'studentId, title, and dueDate are required.' },
      });
    }

    const assignment = db.getActiveAssignmentForStudent(studentId);
    if (!assignment || assignment.professorId !== prof.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only assign action items to your assigned counselling students.' },
      });
    }

    const stu = db.getUserById(studentId);
    const now = new Date().toISOString();

    const item = db.createCounsellingActionItem({
      id: `cact_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: normalizeInstitutionId(prof.institutionId),
      studentId,
      studentName: stu?.name,
      professorId: prof.id,
      professorName: prof.name,
      sessionId,
      title: title.trim(),
      description: (description || '').trim(),
      category: category || 'Academic',
      priority: priority || 'MEDIUM',
      dueDate,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    });

    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: studentId,
      type: 'COUNSELLING_ACTION_ITEM',
      title: 'New Counselling Action Item Assigned',
      message: `${prof.name} assigned a follow-up item: "${item.title}" (Due: ${dueDate}).`,
      relatedUserId: prof.id,
      read: false,
      createdAt: now,
    });
    if (socketManager) {
      socketManager.sendNotificationToUser(studentId, notif);
    }

    return res.status(201).json({ success: true, data: item });
  });

  router.put('/counselling/action-items/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const items = db.getCounsellingActionItems();
    const existing = items.find((i) => i.id === req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Action item not found.' },
      });
    }

    const isAssignedProf = (user.role === 'FACULTY' || user.role === 'PROFESSOR') && existing.professorId === user.id;
    const isItemStudent = user.role === 'STUDENT' && existing.studentId === user.id;

    if (!isAssignedProf && !isItemStudent) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not authorized to update this action item.' },
      });
    }

    const updates: any = {};
    if (isAssignedProf) {
      const { title, description, category, priority, dueDate, status, professorFeedback } = req.body;
      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (category !== undefined) updates.category = category;
      if (priority !== undefined) updates.priority = priority;
      if (dueDate !== undefined) updates.dueDate = dueDate;
      if (status !== undefined) updates.status = status;
      if (professorFeedback !== undefined) updates.professorFeedback = professorFeedback;
    } else if (isItemStudent) {
      if (req.body.status && ['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(req.body.status)) {
        updates.status = req.body.status;
      }
      if (req.body.studentProgressNote !== undefined) {
        updates.studentProgressNote = req.body.studentProgressNote;
      }
    }

    const updated = db.updateCounsellingActionItem(existing.id, updates);
    return res.json({ success: true, data: updated });
  });

  // 5. STUDENT CONCERNS & FACULTY RESPONSES
  router.put('/counselling/concerns/:id', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const prof = req.user!;
    const concerns = db.getCounsellingConcerns();
    const existing = concerns.find((c) => c.id === req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Concern record not found.' },
      });
    }

    const assignment = db.getActiveAssignmentForStudent(existing.studentId);
    if (existing.professorId !== prof.id && assignment?.professorId !== prof.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: "Only the student's assigned counsellor can respond to this concern." },
      });
    }

    const { status, professorResponse } = req.body;
    const updated = db.updateCounsellingConcern(existing.id, {
      status: status || existing.status,
      professorResponse: professorResponse !== undefined ? professorResponse : existing.professorResponse,
    });

    const now = new Date().toISOString();
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: existing.studentId,
      type: 'COUNSELLING_CONCERN_UPDATE',
      title: 'Counsellor Responded to Your Concern',
      message: `${prof.name} updated your concern "${existing.subject}" (${updated?.status}).`,
      relatedUserId: prof.id,
      read: false,
      createdAt: now,
    });
    if (socketManager) {
      socketManager.sendNotificationToUser(existing.studentId, notif);
    }

    return res.json({ success: true, data: updated });
  });

  // 6. STUDENT PORTAL ("MY COUNSELLOR") ENDPOINTS
  router.get('/counselling/student/me', authenticate, requireStudent, (req: AuthenticatedRequest, res) => {
    const student = req.user!;
    const assignment = db.getActiveAssignmentForStudent(student.id);
    const rawProgress = db.getStudentProgress(student.id);
    const rawSessions = db.getCounsellingSessions({ studentId: student.id });
    const concerns = db.getCounsellingConcerns({ studentId: student.id });
    const actionItems = db.getCounsellingActionItems({ studentId: student.id });

    return res.json({
      success: true,
      data: {
        assignment: assignment || null,
        counsellor: assignment?.professor || null,
        progress: sanitizeProgressForStudent(rawProgress) || null,
        sessions: rawSessions.map(sanitizeSessionForStudent),
        concerns,
        actionItems,
      },
    });
  });

  router.post('/counselling/student/concerns', authenticate, requireStudent, (req: AuthenticatedRequest, res) => {
    const student = req.user!;
    const assignment = db.getActiveAssignmentForStudent(student.id);
    if (!assignment || !assignment.professor) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_COUNSELLOR_ASSIGNED', message: 'You do not have an assigned faculty counsellor yet.' },
      });
    }

    const { category, priority, subject, description } = req.body;
    if (!subject || !description) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Subject and description are required.' },
      });
    }

    const now = new Date().toISOString();
    const created = db.createCounsellingConcern({
      id: `cconc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: normalizeInstitutionId(student.institutionId),
      studentId: student.id,
      studentName: student.name,
      studentUsn: student.usn || student.studentId,
      studentDepartment: student.department,
      professorId: assignment.professorId,
      professorName: assignment.professor.name,
      category: category || 'ACADEMIC',
      priority: priority || 'MEDIUM',
      subject: subject.trim(),
      description: description.trim(),
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
    });

    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: assignment.professorId,
      type: 'COUNSELLING_CONCERN_UPDATE',
      title: `New Student Concern: ${created.priority}`,
      message: `${student.name} (${student.usn || student.department}) raised a concern: "${created.subject}".`,
      relatedUserId: student.id,
      read: false,
      createdAt: now,
    });
    if (socketManager) {
      socketManager.sendNotificationToUser(assignment.professorId, notif);
    }

    return res.status(201).json({ success: true, data: created });
  });

  router.put('/counselling/student/goals', authenticate, requireStudent, (req: AuthenticatedRequest, res) => {
    const student = req.user!;
    const { careerGoals, achievements } = req.body;

    const updates: any = {};
    if (careerGoals) updates.careerGoals = careerGoals;
    if (Array.isArray(achievements)) updates.achievements = achievements;

    const updated = db.updateStudentProgress(student.id, updates, student);
    return res.json({
      success: true,
      data: sanitizeProgressForStudent(updated),
    });
  });

  return router;
}
