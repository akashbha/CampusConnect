
export type UserRole = 'STUDENT' | 'FACULTY' | 'PROFESSOR' | 'COLLEGE_ADMIN' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
export type VerificationStatus = 'VERIFIED' | 'PENDING' | 'REJECTED';
export type AvailabilityStatus = 'AVAILABLE' | 'BUSY' | 'OPEN_FOR_PROJECTS' | 'UNAVAILABLE';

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
  | 'NEW_REVIEW';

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

export type AnnouncementCategory = 'CIRCULAR' | 'ACADEMIC' | 'RESEARCH' | 'EVENT' | 'GENERAL';
export type TargetRole = 'ALL' | 'STUDENT' | 'FACULTY';
export interface Announcement {
  id: string;
  institutionId: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  targetRole: TargetRole;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatar?: string;
  department?: string;
  pinned?: boolean;
  createdAt: string;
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
