
export type UserRole = 'STUDENT' | 'FACULTY' | 'PROFESSOR' | 'COLLEGE_ADMIN' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
export type VerificationStatus = 'VERIFIED' | 'PENDING' | 'REJECTED';
export type AvailabilityStatus = 'AVAILABLE' | 'BUSY' | 'OPEN_FOR_PROJECTS' | 'UNAVAILABLE';
export type DegreeLevel = 'UG' | 'PG';

export interface Publication {
  id: string;
  title: string;
  journal: string;
  year: number;
  url?: string;
  citations?: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  institutionId?: string;
  departmentId?: string;
  studentId?: string; 
  usn?: string;
  degreeLevel?: DegreeLevel;
  program?: string;
  department: string;
  year: number; 
  semester?: number; 
  avatar: string;
  bio: string;
  skills: string[];
  interests: string[];
  languages: string[];
  availability: AvailabilityStatus;
  github?: string;
  linkedin?: string;
  portfolio?: string;
  portfolioItems?: PortfolioItem[];
  resume?: string;
  verified: boolean;
  verificationStatus?: VerificationStatus;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  role: UserRole;
  status: UserStatus;
  lastSeen: string;
  createdAt: string;
  updatedAt: string;
  gpa?: number;
  facultyId?: string;
  coeMemberships?: string[];
  coeRoles?: string[];
  coordinators?: string[];
  designation?: string; 
  researchInterests?: string[];
  areasOfExpertise?: string[];
  qualifications?: string[];
  publications?: Publication[];
  researchProjectsCount?: number;
  googleScholar?: string;
  orcid?: string;
  officeHours?: string;
  institutionName?: string;
  institutionEmail?: string;
  principalName?: string;
  institutionAddress?: string;
  institutionLogo?: string;
  stats?: {
    completedProjects: number;
    collaborationCount: number;
    rating: number;
    reviewCount: number;
  };
}

export interface PortfolioItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  technologies: string[];
  image?: string;
  projectUrl?: string;
  githubUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus = 'PLANNING' | 'RECRUITING' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CLOSED';
export type OpportunityStatus = ProjectStatus;

export interface Project {
  id: string;
  title: string;
  description: string;
  creatorId: string;
  creator?: User;
  department: string;
  category: string;
  requiredSkills: string[];
  teamSize: number;
  members: string[]; 
  memberUsers?: User[];
  deadline: string;
  status: ProjectStatus;
  progress?: number; 
  currentMilestone?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type OpportunityType = 'STUDENT_REQUIREMENT' | 'FACULTY_PROJECT' | 'FACULTY_RESEARCH' | 'COE_OPPORTUNITY' | 'INDUSTRY_REQUIREMENT';
export type OpportunityVisibility = 'STUDENTS_ONLY' | 'FACULTY_ONLY' | 'STUDENTS_AND_FACULTY' | 'ALL';

export interface Opportunity extends Partial<Project> {
  id: string;
  institutionId?: string;
  createdBy?: string;
  creatorRole?: string;
  departmentId?: string;
  coeId?: string;
  title: string;
  description: string;
  opportunityType?: OpportunityType;
  requiredSkills: string[];
  requiredDepartments?: string[];
  teamSize: number;
  currentMembers?: string[];
  deadline: string;
  status: OpportunityStatus;
  visibility?: OpportunityVisibility;
  tags: string[];
  industryPartner?: string;
  applicationMode?: string;
  createdAt: string;
  updatedAt: string;
}

export type RequestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
export interface CollaborationRequest {
  id: string;
  senderId: string;
  sender?: User;
  receiverId: string;
  receiver?: User;
  projectId?: string;
  opportunityId?: string;
  opportunity?: Opportunity;
  project?: Project;
  purpose: string;
  requiredSkill: string;
  reason: string;
  expectedContribution: string;
  availability: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  participants: string[]; 
  participantUsers?: User[];
  projectId?: string;
  opportunityId?: string;
  opportunity?: Opportunity;
  project?: Project;
  lastMessage?: string;
  lastMessageAt?: string;
  lastMessageSenderId?: string;
  unreadCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MessageAttachment {
  name: string;
  url: string;
  type: string;
  size?: number;
}
export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  sender?: User;
  content: string;
  attachments?: MessageAttachment[];
  deliveredAt?: string;
  readAt?: string;
  createdAt: string;
}

export type NotificationType =
  | 'REQUEST_RECEIVED'
  | 'REQUEST_ACCEPTED'
  | 'REQUEST_REJECTED'
  | 'NEW_MESSAGE'
  | 'PROJECT_INVITE'
  | 'PROJECT_UPDATE'
  | 'EVENT_REGISTRATION'
  | 'ADMIN_ANNOUNCEMENT'
  | 'NEW_REVIEW'
  | 'COUNSELLING_ASSIGNED'
  | 'COUNSELLING_SESSION_SCHEDULED'
  | 'COUNSELLING_SESSION_UPDATED'
  | 'COUNSELLING_ACTION_ITEM'
  | 'COUNSELLING_CONCERN_UPDATE';

export interface Notification {
  id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedUserId?: string;
  relatedUser?: User;
  relatedProjectId?: string;
  relatedOpportunityId?: string;
  relatedOpportunity?: Opportunity;
  relatedProject?: Project;
  relatedRequestId?: string;
  relatedEventId?: string;
  relatedAnnouncementId?: string;
  read: boolean;
  createdAt: string;
}

export type EventCategory = 'Hackathon' | 'Workshop' | 'Competition' | 'Seminar' | 'Research' | 'Skill Exchange' | 'Innovation Challenge';
export interface Event {
  id: string;
  title: string;
  description: string;
  banner: string;
  category: EventCategory;
  date: string;
  location: string;
  registrationUrl?: string;
  departments: string[];
  organizer: string;
  organizerId?: string;
  participantsCount: number;
  isRegistered?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  reviewerId: string;
  reviewer?: User;
  revieweeId: string;
  projectId?: string;
  opportunityId?: string;
  opportunity?: Opportunity;
  projectTitle?: string;
  communication: number; 
  technicalSkills: number; 
  reliability: number; 
  teamwork: number; 
  overall: number; 
  comment: string;
  createdAt: string;
}

export type ReportStatus = 'PENDING' | 'INVESTIGATING' | 'RESOLVED' | 'DISMISSED';
export interface Report {
  id: string;
  reporterId: string;
  reporter?: User;
  reportedUserId?: string;
  reportedUser?: User;
  reportedProjectId?: string;
  reportedMessageId?: string;
  reason: string;
  description: string;
  status: ReportStatus;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  action?: 'NONE' | 'WARNED' | 'SUSPENDED' | 'CONTENT_REMOVED' | 'DISMISSED';
  adminNotes?: string;
}

export interface MatchScoreResult {
  score: number; 
  user: User;
  reasons: string[];
  breakdown: {
    skillCompatibility: number;
    projectAlignment: number;
    sharedInterests: number;
    availability: number;
    crossDepartmentDiversity: number;
    reputation: number;
  };
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}
export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export type ResearchStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CLOSED';
export interface ResearchOpportunity {
  id: string;
  institutionId: string;
  title: string;
  department: string;
  facultyId: string;
  facultyName: string;
  facultyAvatar?: string;
  designation?: string;
  description: string;
  requiredSkills: string[];
  prerequisites?: string;
  stipend?: string;
  credits?: number;
  spots: number;
  filledSpots: number;
  deadline: string;
  status: ResearchStatus;
  applicantsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export interface ResearchApplication {
  id: string;
  institutionId: string;
  opportunityId: string;
  opportunityTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentAvatar?: string;
  studentDepartment: string;
  studentYear: number;
  studentGpa?: number;
  skills: string[];
  statementOfPurpose: string;
  resumeUrl?: string;
  githubUrl?: string;
  status: ApplicationStatus;
  feedback?: string;
  createdAt: string;
  updatedAt: string;
}

export type OfficialDesignation =
  | 'Principal'
  | 'Dean Academics'
  | 'Dean Student Affairs'
  | 'Dean Research'
  | 'Registrar'
  | 'Examination Controller'
  | 'HOD'
  | 'Authorized College Administrator';

export type AnnouncementPermission =
  | 'announcement.create'
  | 'announcement.publish'
  | 'announcement.edit.own'
  | 'announcement.edit.any'
  | 'announcement.delete'
  | 'announcement.cancel'
  | 'announcement.schedule'
  | 'announcement.publish.institution'
  | 'announcement.publish.department'
  | 'announcement.view.analytics'
  | 'announcement.manage.publishers';

export type OfficialAnnouncementCategory =
  | 'Holiday'
  | 'Academic Notice'
  | 'Examination'
  | 'Student Affairs'
  | 'Administrative Notice'
  | 'Events'
  | 'Research & Innovation'
  | 'Placement & Career'
  | 'Emergency'
  | 'General Notice';

export type LegacyAnnouncementCategory = 'CIRCULAR' | 'ACADEMIC' | 'RESEARCH' | 'EVENT' | 'GENERAL';
export type AnnouncementCategory = OfficialAnnouncementCategory | LegacyAnnouncementCategory;
export type AnnouncementPriority = 'URGENT' | 'IMPORTANT' | 'GENERAL';
export type AnnouncementStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'CANCELLED' | 'EXPIRED' | 'ARCHIVED';
export type AnnouncementAudienceType =
  | 'ALL_STUDENTS'
  | 'ALL_FACULTY'
  | 'ALL_STUDENTS_AND_FACULTY'
  | 'SPECIFIC_DEPARTMENT'
  | 'SPECIFIC_ACADEMIC_YEAR'
  | 'SPECIFIC_PROGRAM'
  | 'SELECTED_STUDENT_GROUPS';

export type TargetRole = 'ALL' | 'STUDENT' | 'FACULTY';

export interface AnnouncementAttachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface Announcement {
  id: string;
  institutionId: string;
  title: string;
  description: string;
  /** Legacy alias kept in sync with description for existing dashboard views */
  content: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  publisherId: string;
  publisherName?: string;
  publisherDesignation: OfficialDesignation | string;
  targetAudience: AnnouncementAudienceType;
  /** Legacy alias kept in sync with targetAudience for existing dashboard views */
  targetRole: TargetRole;
  departmentIds: string[];
  academicYears: number[];
  programs: string[];
  studentGroupIds?: string[];
  attachments: AnnouncementAttachment[];
  status: AnnouncementStatus;
  publishAt?: string;
  publishedAt?: string;
  expiresAt?: string;
  isPinned: boolean;
  requiresAcknowledgement: boolean;
  cancelledAt?: string;
  cancellationReason?: string;
  archivedAt?: string;
  notificationsDispatchedAt?: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatar?: string;
  department?: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
  // Hydrated per-request student/client fields
  isRead?: boolean;
  readAt?: string;
  isAcknowledged?: boolean;
  acknowledgedAt?: string;
  stats?: {
    totalTargeted: number;
    readCount: number;
    acknowledgedCount: number;
    unacknowledgedCount: number;
    readPercentage: number;
    acknowledgementPercentage: number;
  };
}

export interface PublisherPermissionRecord {
  id: string;
  userId: string;
  institutionId: string;
  designation: OfficialDesignation;
  permissions: AnnouncementPermission[];
  allowedDepartments: string[];
  allowedCategories?: OfficialAnnouncementCategory[];
  isActive: boolean;
  grantedBy: string;
  grantedByName?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    department: string;
    avatar?: string;
    facultyId?: string;
  };
}

export interface AnnouncementRead {
  id: string;
  announcementId: string;
  userId: string;
  institutionId: string;
  readAt: string;
}

export interface AnnouncementAcknowledgement {
  id: string;
  announcementId: string;
  userId: string;
  institutionId: string;
  acknowledgedAt: string;
}

export type AnnouncementAuditAction =
  | 'CREATED_DRAFT'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'AUTO_PUBLISHED_SCHEDULED'
  | 'UPDATED'
  | 'CANCELLED'
  | 'ARCHIVED'
  | 'EXPIRED'
  | 'DELETED'
  | 'PIN_TOGGLED'
  | 'PUBLISHER_GRANTED'
  | 'PUBLISHER_UPDATED'
  | 'PUBLISHER_REVOKED';

export interface AnnouncementAuditLog {
  id: string;
  announcementId?: string;
  publisherPermissionId?: string;
  actorId: string;
  actorName?: string;
  institutionId: string;
  action: AnnouncementAuditAction;
  reason?: string;
  previousValues?: Record<string, any>;
  newValues?: Record<string, any>;
  timestamp: string;
}

export interface DepartmentInfo {
  id: string;
  institutionId: string;
  name: string;
  code: string;
  headName: string;
  headEmail: string;
  studentCount: number;
  facultyCount: number;
  activeProjects: number;
  collaborationIndex: number; 
  topSkills: string[];
}

export interface InstitutionMetrics {
  totalStudents: number;
  totalFaculty: number;
  verifiedStudents: number;
  verifiedFaculty: number;
  activeProjects: number;
  activeCollaborations: number;
  crossDepartmentCollaborations: number;
  researchOpportunities: number;
  events: number;
  participationRate: number; 
  departmentDistribution: { name: string; count: number; code: string }[];
  collaborationTrends: { month: string; collaborations: number; crossDept: number }[];
  popularSkills: { skill: string; demand: number }[];
}

export interface Institution {
  id: string;
  name: string;
  shortName: string;
  domain: string;
  logo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CentreOfExcellence {
  id: string;
  institutionId: string;
  name: string;
  shortName: string;
  departmentIds: string[];
  description: string;
  domainTags: string[];
  website?: string;
  logo?: string;
  coordinators: string[];
  facultyMembers: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// FACULTY COUNSELLING & STUDENT MONITORING MODULE
// ==========================================

export interface CounsellingAssignmentHistoryEntry {
  id: string;
  studentId: string;
  studentName?: string;
  previousProfessorId?: string;
  previousProfessorName?: string;
  newProfessorId: string;
  newProfessorName: string;
  assignedById: string;
  assignedByName: string;
  action: 'ASSIGNED' | 'TRANSFERRED' | 'AUTO_DISTRIBUTED' | 'UNASSIGNED';
  reason?: string;
  timestamp: string;
}

export interface CounsellingAssignment {
  id: string;
  institutionId: string;
  studentId: string;
  student?: User;
  professorId: string;
  professor?: User;
  department: string;
  status: 'ACTIVE' | 'TRANSFERRED' | 'INACTIVE';
  assignedBy: string;
  assignedByName?: string;
  assignedAt: string;
  updatedAt: string;
  notes?: string;
  history: CounsellingAssignmentHistoryEntry[];
}

export type CounsellingSessionType =
  | 'Academic Review'
  | 'Attendance Follow-up'
  | 'Career & Placement Guidance'
  | 'Research & Project Mentoring'
  | 'Personal / Well-being Support'
  | 'General Check-in';

export type CounsellingSessionMode = 'In-Person' | 'Online / Video' | 'Lab / Office Visit';

export type CounsellingSessionStatus = 'REQUESTED' | 'PENDING' | 'COMPLETED' | 'CANCELLED';

export interface CounsellingSession {
  id: string;
  institutionId: string;
  assignmentId?: string;
  studentId: string;
  studentName: string;
  studentUsn?: string;
  studentDepartment: string;
  studentAvatar?: string;
  professorId: string;
  professorName: string;
  professorDepartment: string;
  professorAvatar?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or formatted time
  durationMinutes?: number;
  sessionType: CounsellingSessionType;
  mode: CounsellingSessionMode;
  locationOrLink?: string;
  status: CounsellingSessionStatus;
  requestedBy: 'STUDENT' | 'FACULTY';
  agenda?: string;
  summary?: string; // Permitted meeting summary visible to both student and professor
  confidentialNotes?: string; // Restricted strictly to assigned professor! Never exposed to student
  followUpRequirements?: string;
  nextMeetingDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SemesterSGPA {
  semester: number;
  sgpa: number;
  creditsEarned: number;
  backlogs: number;
}

export interface SubjectAttendance {
  courseCode: string;
  courseName: string;
  attendedClasses: number;
  totalClasses: number;
  percentage: number;
}

export interface StudentProgress {
  id: string;
  institutionId: string;
  studentId: string;
  cgpa: number;
  semesterSGPAs: SemesterSGPA[];
  attendancePercentage: number;
  subjectAttendance: SubjectAttendance[];
  activeBacklogs: number;
  academicStanding: 'EXCELLENT' | 'GOOD' | 'WARNING' | 'PROBATION';
  requiresFollowUp: boolean;
  followUpReason?: string;
  lastCounsellingDate?: string;
  nextFollowUpDate?: string;
  careerGoals: {
    primaryTrack: 'Placement / Industry' | 'Higher Studies (MS / M.Tech)' | 'Entrepreneurship / Startup' | 'Research / Ph.D.';
    targetRoles: string[];
    targetCompaniesOrUniversities: string[];
    shortTermGoal: string;
    longTermGoal: string;
    preparationProgress: number; // 0-100
  };
  achievements: string[];
  confidentialFacultyAssessment?: string; // Strictly restricted to assigned professor
  updatedBy?: string;
  updatedAt: string;
}

export type ConcernCategory = 'ACADEMIC' | 'ATTENDANCE' | 'CAREER' | 'PROJECT_RESEARCH' | 'PERSONAL_WELLBEING' | 'FINANCIAL_ADMIN';
export type ConcernStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
export type ConcernPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface CounsellingConcern {
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  studentUsn?: string;
  studentDepartment: string;
  professorId: string;
  professorName?: string;
  category: ConcernCategory;
  priority: ConcernPriority;
  subject: string;
  description: string;
  status: ConcernStatus;
  professorResponse?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ActionItemStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE';

export interface CounsellingActionItem {
  id: string;
  institutionId: string;
  studentId: string;
  studentName?: string;
  professorId: string;
  professorName?: string;
  sessionId?: string;
  title: string;
  description: string;
  category: 'Academic' | 'Attendance' | 'Skill Building' | 'Project / Research' | 'Career / Resume' | 'General';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  dueDate: string;
  status: ActionItemStatus;
  studentProgressNote?: string;
  professorFeedback?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CounsellingAuditLog {
  id: string;
  institutionId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  targetStudentId?: string;
  targetStudentName?: string;
  action: string;
  resourceType: 'ASSIGNMENT' | 'SESSION' | 'PROGRESS' | 'CONFIDENTIAL_NOTE' | 'CONCERN' | 'ACTION_ITEM';
  resourceId?: string;
  details: string;
  timestamp: string;
}

