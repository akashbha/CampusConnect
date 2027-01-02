import { readDatabase, writeDatabase } from './sqlite';
import bcryptjs from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { Institution, CentreOfExcellence, Opportunity, MatchScoreResult, User,
  PortfolioItem,
  Project,
  CollaborationRequest,
  Conversation,
  Message,
  Notification,
  Event,
  Review,
  Report,
  ResearchOpportunity,
  ResearchApplication,
  Announcement,
  AnnouncementRead,
  AnnouncementAcknowledgement,
  AnnouncementAuditLog,
  PublisherPermissionRecord,
  DepartmentInfo,
  CounsellingAssignment,
  CounsellingAssignmentHistoryEntry,
  CounsellingSession,
  StudentProgress,
  CounsellingConcern,
  CounsellingActionItem,
  CounsellingAuditLog,
} from '../../../src/shared/types';

interface StoreData {
  users: User[];
  portfolioItems: PortfolioItem[];
  projects: Project[];
  requests: CollaborationRequest[];
  conversations: Conversation[];
  messages: Message[];
  notifications: Notification[];
  events: Event[];
  eventRegistrations: any[];
  reviews: Review[];
  reports: Report[];
  matchScores: MatchScoreResult[];
  researchOpportunities: ResearchOpportunity[];
  researchApplications: ResearchApplication[];
  announcements: Announcement[];
  departments: DepartmentInfo[];
  institutions: Institution[];
  coes: CentreOfExcellence[];
  opportunities: Opportunity[];
  counsellingAssignments?: CounsellingAssignment[];
  counsellingSessions?: CounsellingSession[];
  studentProgress?: StudentProgress[];
  counsellingConcerns?: CounsellingConcern[];
  counsellingActionItems?: CounsellingActionItem[];
  counsellingAuditLogs?: CounsellingAuditLog[];
  counsellingConfig?: {
    maxStudentsPerProfessor: number;
  };
  announcementPublishers?: PublisherPermissionRecord[];
  announcementReads?: AnnouncementRead[];
  announcementAcknowledgements?: AnnouncementAcknowledgement[];
  announcementAuditLogs?: AnnouncementAuditLog[];
}

if (process.env.NODE_ENV === 'production' && !process.env.CAMPUS_CONNECT_DATA_FILE && !process.env.CAMPUS_CONNECT_DATABASE) {
  throw new Error('CAMPUS_CONNECT_DATA_FILE is required in production.');
}
const DATA_FILE = process.env.CAMPUS_CONNECT_DATA_FILE
  ? path.resolve(process.env.CAMPUS_CONNECT_DATA_FILE)
  : process.env.NODE_ENV === 'production'
    ? ''
    : path.resolve(path.join(process.cwd(), '.campus_connect_data.json'));

class DatabaseStore {
  private data: StoreData;
  public isReady: boolean = false;

  constructor() {
    this.data = this.loadInitialData();
    this.isReady = true;
    if (process.env.NODE_ENV !== 'production') {
      this.seedRVCE();
      this.seedCounsellingModule();
      this.seedOfficialAnnouncementsModule();
    }
  }

  
  public seedRVCE() {
    const rvceId = 'inst_rvce_1';
    const rvceInst = this.data.institutions.find(i => i.id === rvceId);
    if (!rvceInst) {
      this.data.institutions.push({
        id: rvceId,
        name: 'R.V. College of Engineering',
        shortName: 'RVCE',
        domain: 'rvce.edu.in',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    const coesToSeed = [
      { name: 'Centre of Excellence in Materials Fabrication and Characterization', shortName: 'CoE-MFC', dept: 'ECE' },
      { name: 'Centre of Excellence in RVCE-HPCC Systems Cognitive Intelligent Systems for Sustainable Solutions', shortName: 'CISSS', dept: 'CSE' },
      { name: 'Centre of Excellence in Internet of Things - CISCO-RVCE', shortName: 'IoT-CISCO', dept: 'MCA' },
      { name: 'Centre of Excellence in Computational Genomics', shortName: 'CCG', dept: 'Biotechnology' },
      { name: 'Centre of Excellence in Smart Antenna Systems and Measurements', shortName: 'SASM', dept: 'ECE' },
      { name: 'Centre of Excellence in Interdisciplinary Research in Quantum Information and Technology', shortName: 'CIRCUIT', dept: 'Physics' },
      { name: 'Centre of Excellence in Connected Autonomous Vehicles', shortName: 'CAV', dept: 'ECE' },
      { name: 'Centre of Excellence in e-Mobility', shortName: 'e-Mobility', dept: 'EEE' },
      { name: 'Centre of Excellence in Hydrogen and Green Technology', shortName: 'HGT', dept: 'Chemical Engineering' },
      { name: 'Centre of Excellence in Computer Vision Research', shortName: 'CVR', dept: 'CSE' },
      { name: 'Centre of Excellence in Logistics & Supply Chain Management', shortName: 'LSCM', dept: 'IEM' },
      { name: 'Centre of Excellence in RVCE-BOSTON AI Research and Business Solutions', shortName: 'AI-BOSTON', dept: 'AI/ML' },
      { name: 'Women in Cloud Centre of Excellence in India', shortName: 'WiC', dept: 'ISE' },
      { name: 'Centre of Excellence in Sensor Technology Applications', shortName: 'CSTA', dept: 'EIE' },
      { name: 'Centre for Nanomaterials and Devices', shortName: 'CND', dept: 'Physics' }, // and Chemical
      { name: 'Centre of Excellence in Integrated Circuits and Systems', shortName: 'CoE-ICAS', dept: 'ECE' },
      { name: 'RV-Toyota Kirloskar Centre of Excellence in Automotive Engineering', shortName: 'RV-Toyota', dept: 'Mechanical' },
      { name: 'Centre of Excellence in 3S Infrastructure', shortName: '3S', dept: 'Civil' },
      { name: 'Extended Reality Center for Education and Research', shortName: 'XR', dept: 'MCA' },
      { name: 'Centre of Excellence in Health Care Technology Research', shortName: 'CHTR', dept: 'EIE' }
    ];

    coesToSeed.forEach((coe, i) => {
      const coeId = 'coe_' + i;
      if (!this.data.coes.find(c => c.name === coe.name)) {
        this.data.coes.push({
          id: coeId,
          institutionId: rvceId,
          name: coe.name,
          shortName: coe.shortName,
          departmentIds: [coe.dept],
          description: `RVCE ${coe.name}`,
          domainTags: [],
          coordinators: [],
          facultyMembers: [],
          active: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
    });

    // Seed/Update Comprehensive RVCE Academic Departments and their Heads of Departments (HODs)
    const departmentsToSeed: DepartmentInfo[] = [
      {
        id: 'dept_cse',
        institutionId: rvceId,
        name: 'Computer Science & Engineering',
        code: 'CSE',
        headName: 'Dr. Rajeshwar Rao',
        headEmail: 'rajeshwar.rao@rvce.edu.in',
        studentCount: 480,
        facultyCount: 36,
        activeProjects: 28,
        collaborationIndex: 94,
        topSkills: ['Distributed Systems', 'Cloud Native', 'AI/ML', 'Full Stack', 'Cybersecurity'],
      },
      {
        id: 'dept_ise',
        institutionId: rvceId,
        name: 'Information Science & Engineering',
        code: 'ISE',
        headName: 'Dr. B. M. Sagar',
        headEmail: 'hod.cse@rvce.edu.in',
        studentCount: 380,
        facultyCount: 28,
        activeProjects: 22,
        collaborationIndex: 91,
        topSkills: ['Big Data Analytics', 'Information Security', 'Machine Learning', 'DevOps'],
      },
      {
        id: 'dept_aiml',
        institutionId: rvceId,
        name: 'Artificial Intelligence & Machine Learning',
        code: 'AI&ML',
        headName: 'Dr. B. Sathish Babu',
        headEmail: 'hod.ece@rvce.edu.in',
        studentCount: 240,
        facultyCount: 20,
        activeProjects: 24,
        collaborationIndex: 96,
        topSkills: ['Deep Learning', 'Computer Vision', 'NLP', 'Reinforcement Learning', 'Edge AI'],
      },
      {
        id: 'dept_ece',
        institutionId: rvceId,
        name: 'Electronics & Communication Engineering',
        code: 'ECE',
        headName: 'Dr. K. M. Murthy',
        headEmail: 'km.murthy@rvce.edu.in',
        studentCount: 420,
        facultyCount: 32,
        activeProjects: 21,
        collaborationIndex: 89,
        topSkills: ['VLSI Design', 'Embedded Systems', 'Signal Processing', 'RF & Microwave', 'IoT'],
      },
      {
        id: 'dept_eee',
        institutionId: rvceId,
        name: 'Electrical & Electronics Engineering',
        code: 'EEE',
        headName: 'Dr. S. G. Srivani',
        headEmail: 'hod.me@rvce.edu.in',
        studentCount: 290,
        facultyCount: 24,
        activeProjects: 17,
        collaborationIndex: 87,
        topSkills: ['Smart Grids', 'Power Electronics', 'EV Drives', 'Renewable Energy', 'SCADA'],
      },
      {
        id: 'dept_mech',
        institutionId: rvceId,
        name: 'Mechanical Engineering',
        code: 'ME',
        headName: 'Dr. V. K. Sharma',
        headEmail: 'vk.sharma@rvce.edu.in',
        studentCount: 340,
        facultyCount: 26,
        activeProjects: 19,
        collaborationIndex: 85,
        topSkills: ['Automotive Dynamics', 'CFD Simulation', 'Additive Manufacturing', 'Robotics'],
      },
      {
        id: 'dept_civil',
        institutionId: rvceId,
        name: 'Civil Engineering',
        code: 'CV',
        headName: 'Dr. R. S. Patil',
        headEmail: 'rs.patil@rvce.edu.in',
        studentCount: 260,
        facultyCount: 22,
        activeProjects: 12,
        collaborationIndex: 78,
        topSkills: ['Structural Engineering', 'GIS Remote Sensing', 'Smart City Infra', 'Geotech'],
      },
      {
        id: 'dept_bt',
        institutionId: rvceId,
        name: 'Biotechnology',
        code: 'BT',
        headName: 'Dr. Vidya Niranjan',
        headEmail: 'hod.bt@rvce.edu.in',
        studentCount: 210,
        facultyCount: 18,
        activeProjects: 15,
        collaborationIndex: 84,
        topSkills: ['Computational Genomics', 'Bioinformatics', 'Drug Discovery', 'Bioprocess'],
      },
      {
        id: 'dept_as',
        institutionId: rvceId,
        name: 'Aerospace Engineering',
        code: 'AS',
        headName: 'Dr. Ravindra S. Kulkarni',
        headEmail: 'hod.ete@rvce.edu.in',
        studentCount: 180,
        facultyCount: 16,
        activeProjects: 14,
        collaborationIndex: 88,
        topSkills: ['Aerodynamics', 'Propulsion Systems', 'Avionics', 'UAV Flight Controls'],
      },
      {
        id: 'dept_che',
        institutionId: rvceId,
        name: 'Chemical Engineering',
        code: 'CH',
        headName: 'Dr. M. A. Lourdu Antony Raj',
        headEmail: 'hod.as@rvce.edu.in',
        studentCount: 160,
        facultyCount: 14,
        activeProjects: 10,
        collaborationIndex: 80,
        topSkills: ['Process Optimization', 'Hydrogen Fuel Cells', 'Polymer Science', 'Thermodynamics'],
      },
      {
        id: 'dept_iem',
        institutionId: rvceId,
        name: 'Industrial Engineering & Management',
        code: 'IEM',
        headName: 'Dr. C. K. Sridhar',
        headEmail: 'hod.iem@rvce.edu.in',
        studentCount: 210,
        facultyCount: 18,
        activeProjects: 13,
        collaborationIndex: 82,
        topSkills: ['Supply Chain Logistics', 'Operations Research', 'Lean Six Sigma', 'ERP Systems'],
      },
      {
        id: 'dept_mca',
        institutionId: rvceId,
        name: 'Master of Computer Applications',
        code: 'MCA',
        headName: 'Dr. Andhe Dharani',
        headEmail: 'hod.mca@rvce.edu.in',
        studentCount: 240,
        facultyCount: 20,
        activeProjects: 16,
        collaborationIndex: 89,
        topSkills: ['Enterprise Applications', 'Cloud Architecture', 'Cybersecurity', 'Web3'],
      },
      {
        id: 'dept_des',
        institutionId: rvceId,
        name: 'Department of Design',
        code: 'DES',
        headName: 'Dr. Sunita Raman',
        headEmail: 'sunita.raman@rvce.edu.in',
        studentCount: 160,
        facultyCount: 14,
        activeProjects: 15,
        collaborationIndex: 90,
        topSkills: ['UI/UX Architecture', 'Design Systems', 'HCI Research', 'Interaction Design'],
      },
      {
        id: 'dept_mba',
        institutionId: rvceId,
        name: 'Department of Management Studies',
        code: 'MBA',
        headName: 'Dr. Anjali Mehta',
        headEmail: 'anjali.mehta@rvce.edu.in',
        studentCount: 200,
        facultyCount: 16,
        activeProjects: 12,
        collaborationIndex: 81,
        topSkills: ['Tech Product Strategy', 'Venture Financing', 'IP Management', 'Commercialization'],
      },
    ];

    if (!this.data.departments || this.data.departments.length === 0) {
      this.data.departments = departmentsToSeed;
    } else {
      departmentsToSeed.forEach((d) => {
        const existingIdx = this.data.departments.findIndex((ed) => ed.code === d.code || ed.id === d.id);
        if (existingIdx === -1) {
          this.data.departments.push(d);
        } else {
          // Update HOD details and metrics
          this.data.departments[existingIdx] = {
            ...this.data.departments[existingIdx],
            ...d,
          };
        }
      });
    }

    this.saveData();
  }

  public saveData() { this.persist(); }
  public reload() { this.data = readDatabase() || this.data; }
  private emptyStore(): StoreData {
    const now = new Date().toISOString();
    return {
      users: [], portfolioItems: [], projects: [], requests: [], conversations: [], messages: [],
      notifications: [], events: [], eventRegistrations: [], reviews: [], reports: [], matchScores: [],
      researchOpportunities: [], researchApplications: [], announcements: [], departments: [], coes: [],
      opportunities: [], institutions: [{ id: 'inst_rvce', name: 'R.V. College of Engineering', shortName: 'RVCE',
        domain: process.env.ALLOWED_EMAIL_DOMAIN || 'rvce.edu.in', createdAt: now, updatedAt: now }],
      counsellingConfig: { maxStudentsPerProfessor: 20 },
    };
  }
  private loadInitialData(): StoreData {
    const existing = readDatabase();
    if (existing) return { ...this.emptyStore(), ...existing };
    // A new production database can be provisioned without importing demo data.
    if (process.env.NODE_ENV === 'production' && process.env.CAMPUS_CONNECT_DATABASE && !DATA_FILE) {
      const empty = this.emptyStore();
      this.persist(empty);
      return empty;
    }
    const seed = this.generateSeedData();
    try {
      if (DATA_FILE && fs.existsSync(DATA_FILE)) {
        if (
          process.env.NODE_ENV === 'production' &&
          path.basename(DATA_FILE) === '.campus_connect_data.json' &&
          process.env.ALLOW_DEMO_SEED_IN_PRODUCTION !== 'true'
        ) {
          throw new Error(
            'Refusing to import demonstration dataset (.campus_connect_data.json) in production. Provision a clean data file or run create-admin --create.'
          );
        }
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed.users && parsed.projects) {
          if (process.env.NODE_ENV === 'production') { this.persist(parsed); return parsed; }
          let modified = false;

          // Merge newly seeded faculty and principal users if missing or update credentials
          if (process.env.NODE_ENV !== 'production') seed.users.forEach((seedUser) => {
            const existingIdx = parsed.users.findIndex((u: any) => u.id === seedUser.id || u.email === seedUser.email);
            if (existingIdx === -1) {
              parsed.users.push(seedUser);
              modified = true;
            } else {
              // Ensure passwordHash exists and is populated
              if (!(parsed.users[existingIdx] as any).passwordHash) {
                (parsed.users[existingIdx] as any).passwordHash = (seedUser as any).passwordHash;
                modified = true;
              }
              // Ensure facultyId/designation exists for faculty/admin
              if (seedUser.facultyId && !parsed.users[existingIdx].facultyId) {
                parsed.users[existingIdx].facultyId = seedUser.facultyId;
                modified = true;
              }
              if (seedUser.designation && !parsed.users[existingIdx].designation) {
                parsed.users[existingIdx].designation = seedUser.designation;
                modified = true;
              }
            }
          });

          // Ensure multi-tenancy institutionId and upgrade to animated face avatars
          const ANIMATED_AVATAR_MAP: Record<string, string> = {
            usr_akash: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AkashBhagoji&backgroundColor=b6e3f4',
            usr_priya: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PriyaSharma&backgroundColor=ffd5dc',
            usr_rahul: 'https://api.dicebear.com/7.x/avataaars/svg?seed=RahulVerma&backgroundColor=c0aede',
            usr_ananya: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AnanyaIyer&backgroundColor=ffdfbf',
            usr_vivek: 'https://api.dicebear.com/7.x/avataaars/svg?seed=VivekPatel&backgroundColor=d1d4f9',
            usr_sneha: 'https://api.dicebear.com/7.x/avataaars/svg?seed=SnehaKulkarni&backgroundColor=ffd5dc',
            usr_arjun: 'https://api.dicebear.com/7.x/avataaars/svg?seed=ArjunDeshmukh&backgroundColor=b6e3f4',
            usr_meera: 'https://api.dicebear.com/7.x/avataaars/svg?seed=MeeraNambiar&backgroundColor=c0aede',
            usr_admin: 'https://api.dicebear.com/7.x/avataaars/svg?seed=CampusAdmin&backgroundColor=b6e3f4',
            usr_prof_rao: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
            usr_prof_raman: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrSunitaRaman&backgroundColor=ffdfbf',
            usr_prof_dharani: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrAndheDharani&backgroundColor=b6e3f4',
            usr_principal: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede',
          };

          parsed.users.forEach((u: any) => {
            if (!u.institutionId) {
              u.institutionId = 'inst_rvce';
              modified = true;
            }

            // Always upgrade from static Unsplash photos or missing avatars to lively animated face avatars
            if (ANIMATED_AVATAR_MAP[u.id]) {
              if (u.avatar !== ANIMATED_AVATAR_MAP[u.id]) {
                u.avatar = ANIMATED_AVATAR_MAP[u.id];
                modified = true;
              }
            } else if (!u.avatar || u.avatar.includes('images.unsplash.com')) {
              const seed = encodeURIComponent((u.name || u.id || 'User').replace(/[^a-zA-Z0-9]/g, ''));
              u.avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}&backgroundColor=b6e3f4,ffd5dc,c0aede,ffdfbf&mouth=smile&eyes=happy`;
              modified = true;
            }
          });

          parsed.projects = parsed.projects.map((p: any) => {
            if (p.status === 'OPEN') {
              p.status = 'RECRUITING';
              modified = true;
            }
            if (!p.institutionId) {
              p.institutionId = 'inst_rvce';
              modified = true;
            }
            if (typeof p.progress !== 'number') {
              p.progress = p.status === 'COMPLETED' ? 100 : p.status === 'IN_PROGRESS' ? 65 : p.status === 'PLANNING' ? 20 : 40;
              modified = true;
            }
            if (!p.currentMilestone) {
              p.currentMilestone = p.status === 'COMPLETED' ? 'Showcase & final deliverables' : p.status === 'IN_PROGRESS' ? 'Sprint execution & prototyping' : p.status === 'PLANNING' ? 'Scope definition & tech stack architecture' : 'Recruiting cross-department team members';
              modified = true;
            }
            return p;
          });

          // Ensure portal collections exist
          if (!parsed.researchOpportunities || parsed.researchOpportunities.length === 0) {
            parsed.researchOpportunities = seed.researchOpportunities;
            modified = true;
          } else {
            seed.researchOpportunities?.forEach((so) => {
              if (!parsed.researchOpportunities.some((o: any) => o.id === so.id)) {
                parsed.researchOpportunities.push(so);
                modified = true;
              }
            });
          }
          if (!parsed.researchApplications || parsed.researchApplications.length === 0) {
            parsed.researchApplications = seed.researchApplications;
            modified = true;
          }
          if (!parsed.announcements || parsed.announcements.length === 0) {
            parsed.announcements = seed.announcements;
            modified = true;
          }
          
          if (!parsed.departments || parsed.departments.length === 0) {
            parsed.departments = seed.departments;
            modified = true;
          }

          if (modified) {
            this.persist(parsed);
          }
          return parsed;

        }
      }
    } catch (error) {
      if (DATA_FILE && fs.existsSync(DATA_FILE)) throw error;
    }
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Production data file is missing. Configure CAMPUS_CONNECT_DATA_FILE with a provisioned data store.');
    }
    this.persist(seed);
    return seed;
  }

  private persist(dataToSave?: StoreData) {
    try { writeDatabase(dataToSave || this.data); }
    catch (error) { this.data = readDatabase() || this.data; throw error; }
  }

  public resetSeed() {
    this.data = this.generateSeedData();
    this.persist();
    return this.data;
  }

  public generateSeedData(): StoreData {
    const studentPasswordHash = bcryptjs.hashSync('Student@123', 10);
    const adminPasswordHash = bcryptjs.hashSync('Admin@123', 10);

    const now = new Date();
    const isoNow = now.toISOString();

    const users: User[] = [
      {
        id: 'usr_akash',
        name: 'Akash Bhagoji',
        email: 'demo.student@rvce.edu.in',
        
        studentId: '1RV24MC089',
        department: 'Computer Science',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AkashBhagoji&backgroundColor=b6e3f4&top=shortHairShortFlat&facialHair=beardLight&accessories=prescription02&clothing=hoodie&eyes=happy&mouth=smile',
        bio: 'MCA student passionate about building scalable fullstack systems, AI-driven workflows, and real-time collaboration platforms. Looking for UI designers and hardware engineers for interdisciplinary projects.',
        skills: ['React', 'Node.js', 'TypeScript', 'Python', 'AI/LLM Integration', 'System Design', 'PostgreSQL'],
        interests: ['Distributed Systems', 'Generative AI', 'Developer Tools', 'FinTech', 'Hackathons'],
        languages: ['English', 'Hindi', 'Kannada'],
        availability: 'AVAILABLE',
        github: 'https://github.com/akash-dev',
        linkedin: 'https://linkedin.com/in/akash-bhagoji',
        portfolio: 'https://demo-student.example.edu',
        resume: 'https://example.com/resumes/akash-cv.pdf',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 4,
          collaborationCount: 7,
          rating: 4.9,
          reviewCount: 6,
        },
      },
      {
        id: 'usr_priya',
        name: 'Priya Sharma',
        email: 'priya.sharma@rvce.edu.in',
        
        studentId: '1RV24DS014',
        department: 'Design',
        year: 3,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PriyaSharma&backgroundColor=ffd5dc&top=longHairStraight&clothing=overall&eyes=happy&mouth=smile&hairColor=auburn',
        bio: 'Product Designer focusing on user research, design systems, and inclusive UI/UX. Love collaborating with engineers to turn complex technical architectures into delightful, accessible experiences.',
        skills: ['UI/UX Design', 'Figma', 'User Research', 'Design Systems', 'Prototyping', 'Interaction Design'],
        interests: ['Accessibility', 'Spatial Computing', 'Typography', 'Human-Computer Interaction'],
        languages: ['English', 'Hindi'],
        availability: 'OPEN_FOR_PROJECTS',
        github: 'https://github.com/priyasharmadesign',
        linkedin: 'https://linkedin.com/in/priya-sharma-ux',
        portfolio: 'https://priyadesigns.framer.website',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 45 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 5,
          collaborationCount: 9,
          rating: 5.0,
          reviewCount: 8,
        },
      },
      {
        id: 'usr_rahul',
        name: 'Rahul Verma',
        email: 'rahul.verma@rvce.edu.in',
        
        studentId: '1RV23ME102',
        department: 'Mechanical',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=RahulVerma&backgroundColor=c0aede&top=shortHairDreads01&clothing=graphicShirt&eyes=wink&mouth=smile',
        bio: 'Robotics enthusiast and mechanical designer. Captain of the university Formula SAE chassis team. Experienced with 3D CAD, kinematics simulation, and finite element analysis.',
        skills: ['SolidWorks', 'CAD Modeling', 'Robotics', 'MATLAB', 'FEA Simulation', '3D Printing', 'Kinematics'],
        interests: ['Autonomous Vehicles', 'Bipedal Robotics', 'Additive Manufacturing', 'Aerodynamics'],
        languages: ['English', 'Hindi', 'Punjabi'],
        availability: 'AVAILABLE',
        github: 'https://github.com/rahul-mech-bot',
        linkedin: 'https://linkedin.com/in/rahul-verma-robotics',
        portfolio: 'https://rahulverma-cad.com',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 80 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 3,
          collaborationCount: 5,
          rating: 4.8,
          reviewCount: 5,
        },
      },
      {
        id: 'usr_ananya',
        name: 'Ananya Iyer',
        email: 'ananya.iyer@rvce.edu.in',
        
        studentId: '1RV24MB033',
        department: 'MBA',
        year: 2,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AnanyaIyer&backgroundColor=ffdfbf&top=longHairBob&clothing=blazerAndShirt&eyes=happy&mouth=smile',
        bio: 'MBA candidate focusing on tech entrepreneurship, go-to-market strategies, and financial viability models. Seeking technical builders to co-found venture-backed campus startups.',
        skills: ['Go-To-Market', 'Product Strategy', 'Financial Modeling', 'Pitch Decks', 'Market Research', 'Operations'],
        interests: ['Venture Capital', 'CleanTech', 'EdTech', 'SaaS Business Models'],
        languages: ['English', 'Tamil', 'Hindi'],
        availability: 'OPEN_FOR_PROJECTS',
        linkedin: 'https://linkedin.com/in/ananya-iyer-mba',
        portfolio: 'https://ananyaiyer.substack.com',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 2,
          collaborationCount: 4,
          rating: 4.7,
          reviewCount: 4,
        },
      },
      {
        id: 'usr_vivek',
        name: 'Vivek Patel',
        email: 'vivek.patel@rvce.edu.in',
        
        studentId: '1RV23EC077',
        department: 'ECE',
        year: 3,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=VivekPatel&backgroundColor=d1d4f9&top=shortHairFrizzle&accessories=round&clothing=hoodie&eyes=happy&mouth=smile',
        bio: 'Embedded hardware and IoT hacker. Love soldering custom PCBs, programming microcontrollers with Rust/C++, and building edge sensor telemetry nodes for smart cities.',
        skills: ['Embedded C/C++', 'IoT Architecture', 'PCB Design', 'KiCAD', 'Raspberry Pi', 'BLE / Zigbee', 'Arduino'],
        interests: ['Smart Agriculture', 'Drone Telemetry', 'Edge AI', 'Renewable Microgrids'],
        languages: ['English', 'Gujarati', 'Hindi'],
        availability: 'AVAILABLE',
        github: 'https://github.com/vivek-embedded',
        linkedin: 'https://linkedin.com/in/vivek-patel-ece',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 50 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 4,
          collaborationCount: 6,
          rating: 4.9,
          reviewCount: 5,
        },
      },
      {
        id: 'usr_sneha',
        name: 'Sneha Kulkarni',
        email: 'sneha.kulkarni@rvce.edu.in',
        
        studentId: '1RV24CS210',
        department: 'Computer Science',
        year: 3,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=SnehaKulkarni&backgroundColor=ffd5dc&top=longHairCurly&clothing=collarAndSweater&eyes=happy&mouth=smile',
        bio: 'Cloud architecture & DevOps geek. Kubernetes certified application developer. Passionate about automated CI/CD pipelines, Docker security, and microservice resilience.',
        skills: ['Kubernetes', 'Docker', 'Go', 'AWS / Cloud Run', 'Terraform', 'CI/CD Pipelines', 'Linux'],
        interests: ['Site Reliability Engineering', 'Open Source', 'Microservices', 'Platform Engineering'],
        languages: ['English', 'Marathi', 'Hindi'],
        availability: 'BUSY',
        github: 'https://github.com/sneha-cloud',
        linkedin: 'https://linkedin.com/in/sneha-kulkarni-devops',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 40 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 3,
          collaborationCount: 5,
          rating: 4.8,
          reviewCount: 4,
        },
      },
      {
        id: 'usr_arjun',
        name: 'Arjun Deshmukh',
        email: 'arjun.deshmukh@rvce.edu.in',
        
        studentId: '1RV23CV045',
        department: 'Civil',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=ArjunDeshmukh&backgroundColor=b6e3f4&top=shortHairTheCaesar&clothing=sweater&eyes=happy&mouth=smile',
        bio: 'Structural modeling and GIS specialist. Researching green building materials and smart urban stormwater planning. Need software developers for environmental modeling simulations.',
        skills: ['AutoCAD', 'GIS Mapping', 'Revit BIM', 'Structural Analysis', 'Sustainable Concrete', 'Urban Planning'],
        interests: ['Smart Cities', 'Climate Resilient Infrastructure', 'Geospatial Analytics'],
        languages: ['English', 'Hindi', 'Marathi'],
        availability: 'AVAILABLE',
        linkedin: 'https://linkedin.com/in/arjun-deshmukh-civil',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 65 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 2,
          collaborationCount: 3,
          rating: 4.6,
          reviewCount: 3,
        },
      },
      {
        id: 'usr_meera',
        name: 'Meera Nambiar',
        email: 'meera.nambiar@rvce.edu.in',
        
        studentId: '1RV24BT019',
        department: 'Science',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=MeeraNambiar&backgroundColor=c0aede&top=longHairStraight2&accessories=prescription01&clothing=blazerAndShirt&eyes=happy&mouth=smile',
        bio: 'Data scientist & bioinformatics researcher. Working on genomic sequence classification using graph neural networks and PyTorch. Always happy to collaborate on biomedical data challenges.',
        skills: ['PyTorch', 'Data Science', 'Bioinformatics', 'Python', 'SQL', 'Scientific Computing', 'Statistical Modeling'],
        interests: ['Computational Biology', 'Deep Learning', 'Drug Discovery', 'Open Science'],
        languages: ['English', 'Malayalam', 'Hindi'],
        availability: 'AVAILABLE',
        github: 'https://github.com/meera-bioai',
        linkedin: 'https://linkedin.com/in/meera-nambiar-data',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
        updatedAt: isoNow,
        stats: {
          completedProjects: 3,
          collaborationCount: 4,
          rating: 4.9,
          reviewCount: 4,
        },
      },
      {
        id: 'usr_admin',
        name: 'Campus Connect Administration',
        email: 'admin@campusconnect.edu',
        
        studentId: 'STAFF-ADM-001',
        department: 'Administration',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=CampusAdmin&backgroundColor=b6e3f4&top=shortHairSides&clothing=blazerAndShirt&eyes=happy&mouth=smile',
        bio: 'Official university moderator and student innovation office supervisor. Ensuring safe, trusted, and interdisciplinary collaboration across all university colleges.',
        skills: ['Platform Moderation', 'Student Safety', 'University Affairs', 'Grant Allocation'],
        interests: ['Campus Innovation', 'Interdisciplinary Research', 'Ethics in Tech'],
        languages: ['English', 'Hindi'],
        availability: 'AVAILABLE',
        verified: true,
        role: 'ADMIN',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 100 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      // Faculty / Faculty Personas
      {
        id: 'usr_prof_rao',
        name: 'Dr. Rajeshwar Rao',
        email: 'rajeshwar.rao@rvce.edu.in',
        
        institutionId: 'inst_rvce',
        facultyId: 'FAC-CSE-042',
        designation: 'Faculty & Head of AI Research',
        department: 'Computer Science',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9&top=shortHairShortWaved&facialHair=beardMajestic&accessories=round&clothing=blazerAndSweater&eyes=happy&mouth=smile',
        bio: 'Head of Machine Intelligence & Distributed Systems Lab. Mentoring student innovation teams in Edge AI, multi-agent robotics, and full-stack cloud systems. Actively sponsoring research stipends and academic credits.',
        skills: ['Artificial Intelligence', 'Multi-Agent Systems', 'PyTorch', 'Distributed Systems', 'Research Supervision'],
        interests: ['Edge AI', 'Autonomous Systems', 'Generative Modeling', 'Robotic Swarms'],
        researchInterests: ['Edge AI', 'Autonomous Systems', 'Generative Modeling', 'Robotic Swarms'],
        qualifications: ['Ph.D. in Computer Science & Automation, IISc Bangalore', 'M.Tech in CS'],
        publications: [
          { id: 'pub_1', title: 'Edge-Adaptive Consensus in Multi-Agent Robotic Swarms', journal: 'IEEE Transactions on Mobile Computing', year: 2024, citations: 46 },
          { id: 'pub_2', title: 'Federated Graph Attention Networks for Heterogeneous Campus Telemetry', journal: 'ACM Transactions on Knowledge Discovery', year: 2023, citations: 78 },
          { id: 'pub_3', title: 'Low-latency Inference for Constrained Edge Hardware', journal: 'Journal of Systems Architecture', year: 2022, citations: 112 }
        ],
        googleScholar: 'https://scholar.google.com/citations?user=rao_rajeshwar',
        orcid: '0000-0002-1825-0097',
        officeHours: 'Tue & Thu, 2:00 PM - 5:00 PM (Lab 402)',
        researchProjectsCount: 4,
        languages: ['English', 'Kannada', 'Hindi'],
        availability: 'AVAILABLE',
        verified: true,
        verificationStatus: 'VERIFIED',
        role: 'FACULTY',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 120 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'usr_prof_raman',
        name: 'Dr. Sunita Raman',
        email: 'sunita.raman@rvce.edu.in',
        
        institutionId: 'inst_rvce',
        facultyId: 'FAC-DES-018',
        designation: 'Associate Faculty of Design & HCI',
        department: 'Design',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrSunitaRaman&backgroundColor=ffdfbf&top=longHairStraightStrand&accessories=prescription02&clothing=blazerAndShirt&eyes=happy&mouth=smile',
        bio: 'Usability scientist and inclusive design researcher. Investigating accessible spatial interaction and multimodal UI/UX systems for neurodivergent learners.',
        skills: ['Human-Computer Interaction', 'User Experience', 'Multimodal UI', 'Qualitative Methods', 'Design Thinking'],
        interests: ['Assistive Technology', 'Spatial UI/UX', 'Design Systems for Higher Ed'],
        researchInterests: ['Assistive Technology', 'Spatial UI/UX', 'Design Systems for Higher Ed'],
        qualifications: ['Ph.D. in Human-Centered Design, IIT Bombay', 'M.Des in Interaction Design'],
        publications: [
          { id: 'pub_4', title: 'Haptic Feedback Modalities for Visual Impairment Navigation', journal: 'ACM CHI Proceedings', year: 2024, citations: 32 }
        ],
        googleScholar: 'https://scholar.google.com/citations?user=sunita_raman',
        orcid: '0000-0003-9941-8821',
        officeHours: 'Mon & Wed, 10:00 AM - 1:00 PM (Studio 201)',
        researchProjectsCount: 3,
        languages: ['English', 'Hindi', 'Marathi'],
        availability: 'AVAILABLE',
        verified: true,
        verificationStatus: 'VERIFIED',
        role: 'FACULTY',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 110 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'usr_prof_dharani',
        name: 'Dr. Andhe Dharani',
        email: 'hod.mca@rvce.edu.in',
        institutionId: 'inst_rvce',
        facultyId: 'FAC-RV-MCA-001',
        designation: 'Professor & Director, MCA',
        department: 'Master of Computer Applications (MCA)',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrAndheDharani&backgroundColor=b6e3f4',
        bio: 'Professor & Director, Department of Master of Computer Applications (MCA) at RVCE. Spearheading research in Enterprise Cloud Architectures, Web3 Distributed Systems, and Applied AI.',
        skills: ['Cloud Architecture', 'Distributed Systems', 'Enterprise Web Apps', 'Cybersecurity', 'Research Supervision'],
        interests: ['Cloud Computing', 'Web3 & Blockchain', 'Enterprise Software', 'AI Applications'],
        researchInterests: ['Cloud Computing', 'Enterprise Software Architecture', 'Applied AI', 'Cybersecurity'],
        qualifications: ['Ph.D. in Computer Science & Applications', 'M.Tech in Software Engineering', 'MCA'],
        publications: [
          { id: 'pub_mca_1', title: 'Scalable Microservices Architecture for Hybrid Cloud Environments', journal: 'IEEE Cloud Computing', year: 2024, citations: 52 },
          { id: 'pub_mca_2', title: 'Decentralized Identity Verification for Academic Credentials', journal: 'Journal of Network and Computer Applications', year: 2023, citations: 64 },
        ],
        googleScholar: 'https://scholar.google.com/citations?user=andhe_dharani_rvce',
        orcid: '0000-0002-7718-4912',
        officeHours: 'Mon, Wed & Fri, 11:00 AM - 1:00 PM (MCA Dept, 2nd Floor)',
        researchProjectsCount: 3,
        languages: ['English', 'Kannada', 'Hindi'],
        availability: 'AVAILABLE',
        verified: true,
        verificationStatus: 'VERIFIED',
        role: 'FACULTY',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 130 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      // College Head / Principal / Institution Admin Persona
      {
        id: 'usr_principal',
        name: 'Dr. H. V. Venkatesh',
        email: 'principal@rvce.edu.in',
        
        institutionId: 'inst_rvce',
        facultyId: 'PRIN-ADM-001',
        designation: 'Principal & College Head',
        department: 'Academic Administration',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede&top=shortHairSides&facialHair=mustacheMagnum&accessories=round&clothing=blazerAndShirt&eyes=happy&mouth=smile',
        bio: 'Principal and Institutional Chief Executive at R.V. College of Engineering. Championing interdisciplinary engineering, student patent incubation, and industry-academic research ecosystems across all campus departments.',
        skills: ['Institutional Governance', 'Academic Accreditation', 'Research Grants', 'Strategic Planning', 'Cross-Dept Synergy'],
        interests: ['Institutional Governance', 'Higher Education Policy', 'Campus Innovation', 'Industry Partnerships'],
        institutionName: 'R.V. College of Engineering',
        institutionEmail: 'principal@rvce.edu.in',
        principalName: 'Dr. H. V. Venkatesh',
        institutionAddress: 'Mysore Road, RV Vidyaniketan Post, Bengaluru 560059',
        languages: ['English', 'Kannada', 'Hindi'],
        availability: 'AVAILABLE',
        verified: true,
        verificationStatus: 'VERIFIED',
        role: 'COLLEGE_ADMIN',
        status: 'ACTIVE',
        lastSeen: isoNow,
        createdAt: new Date(Date.now() - 150 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
    ];

    // Password hashes setup
    const facultyPasswordHash = bcryptjs.hashSync('Faculty@123', 10);
    const principalPasswordHash = bcryptjs.hashSync('Principal@123', 10);
    (users as any).forEach((u: any) => {
      u.institutionId = u.institutionId || 'inst_rvce';
      if (u.role === 'FACULTY') {
        u.passwordHash = facultyPasswordHash;
      } else if (u.role === 'COLLEGE_ADMIN') {
        u.passwordHash = principalPasswordHash;
      } else if (u.role === 'ADMIN') {
        u.passwordHash = adminPasswordHash;
      } else {
        u.passwordHash = studentPasswordHash;
      }
    });

    const portfolioItems: PortfolioItem[] = [
      {
        id: 'port_1',
        ownerId: 'usr_akash',
        title: 'Nexus Real-Time Code Collab',
        description: 'Collaborative code editor supporting operational transformation, audio chat rooms, and Docker sandbox execution.',
        technologies: ['React', 'TypeScript', 'WebSockets', 'Docker', 'Tailwind CSS'],
        image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=600&q=80',
        projectUrl: 'https://nexuscollab.dev',
        githubUrl: 'https://github.com/akash-dev/nexus-collab',
        createdAt: new Date(Date.now() - 40 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'port_2',
        ownerId: 'usr_akash',
        title: 'Campus Food Rescue Pipeline',
        description: 'Automated notification & logistics platform distributing excess dining hall food to local community pantries.',
        technologies: ['Node.js', 'Express', 'React', 'MongoDB', 'Twilio'],
        image: 'https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=600&q=80',
        githubUrl: 'https://github.com/akash-dev/food-rescue',
        createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'port_3',
        ownerId: 'usr_priya',
        title: 'RVCE Campus Transit UX Redesign',
        description: 'Comprehensive research and UI kit revamp for the campus shuttle app, reducing passenger arrival anxiety by 42%.',
        technologies: ['Figma', 'User Testing', 'Design Systems', 'Micro-interactions'],
        image: 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=600&q=80',
        projectUrl: 'https://www.behance.net/gallery/campus-transit',
        createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'port_4',
        ownerId: 'usr_rahul',
        title: 'Carbon-Fiber Robotic Gripper with Haptic Feedback',
        description: 'Lightweight end-effector fabricated via continuous fiber 3D printing with embedded load cells for fragile object handling.',
        technologies: ['SolidWorks', 'FEA', '3D Printing', 'Arduino', 'Strain Gauges'],
        image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=600&q=80',
        githubUrl: 'https://github.com/rahul-mech-bot/haptic-gripper',
        createdAt: new Date(Date.now() - 50 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'port_5',
        ownerId: 'usr_vivek',
        title: 'Solar Powered LoRa Water Quality Buoy',
        description: 'Floating environmental telemetry station reporting pH, dissolved oxygen, and turbidity to campus biology labs over 8km LoRa links.',
        technologies: ['KiCAD', 'Embedded C', 'LoRaWAN', 'ESP32', 'Solar Energy Harvesting'],
        image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
        githubUrl: 'https://github.com/vivek-embedded/water-lora-buoy',
        createdAt: new Date(Date.now() - 42 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
    ];

    const projects: any[] = [
      {
        id: 'proj_1',
        title: 'UniNav: Accessible AR Campus Wayfinding',
        description: 'Building an interactive augmented-reality indoor/outdoor navigation tool for wheelchair users, visitors, and visually impaired students across multi-floor campus complexes.',
        creatorId: 'usr_akash',
        department: 'Computer Science',
        category: 'Mobile & AR',
        requiredSkills: ['UI/UX Design', 'Figma', 'Three.js', 'Mobile App Development', 'Accessibility'],
        teamSize: 4,
        members: ['usr_akash', 'usr_priya'],
        deadline: new Date(Date.now() + 60 * 86400000).toISOString(),
        status: 'RECRUITING',
        progress: 40,
        currentMilestone: 'Recruiting UI/UX Lead & AR Spatial Developers',
        tags: ['AR', 'Accessibility', 'Campus Life', 'Mobile'],
        createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'proj_2',
        title: 'Autonomous Solar Rover for Soil Nutrient Mapping',
        description: 'Designing an unmanned ground vehicle that traverses university research farm plots, drills automated core samples, and analyzes nitrogen/phosphorus levels via onboard spectral sensors.',
        creatorId: 'usr_rahul',
        department: 'Mechanical',
        category: 'Robotics & Hardware',
        requiredSkills: ['Robotics', 'Embedded C/C++', 'PCB Design', 'Python', 'CAD Modeling'],
        teamSize: 5,
        members: ['usr_rahul', 'usr_vivek'],
        deadline: new Date(Date.now() + 75 * 86400000).toISOString(),
        status: 'IN_PROGRESS',
        progress: 65,
        currentMilestone: 'Chassis CAD fabricated, motor telemetry firmware testing',
        tags: ['Robotics', 'Agriculture', 'CleanTech', 'Hardware'],
        createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'proj_3',
        title: 'Campus Peer Textbook & Hardware Rental Exchange',
        description: 'A circular economy marketplace allowing students to lease expensive engineering calculators, lab gear, and textbooks securely with university escrow and reputation score tracking.',
        creatorId: 'usr_ananya',
        department: 'MBA',
        category: 'FinTech & Web3',
        requiredSkills: ['React', 'Node.js', 'Product Strategy', 'UI/UX Design', 'Payment Gateway'],
        teamSize: 4,
        members: ['usr_ananya', 'usr_akash'],
        deadline: new Date(Date.now() + 45 * 86400000).toISOString(),
        status: 'PLANNING',
        progress: 25,
        currentMilestone: 'User journey mapping & escrow smart contract specs',
        tags: ['Campus Economy', 'Sustainability', 'Student Startup'],
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'proj_4',
        title: 'BioWear: Real-Time Hydration & Core Temp Patch',
        description: 'Wearable microfluidic patch interfacing with a flexible BLE sensor node to monitor electrolyte loss and heatstroke risk for college varsity athletes during intense summer training.',
        creatorId: 'usr_vivek',
        department: 'ECE',
        category: 'BioTech & Health',
        requiredSkills: ['Bioinformatics', 'Data Science', 'BLE / Zigbee', 'Mobile App Development'],
        teamSize: 4,
        members: ['usr_vivek', 'usr_meera'],
        deadline: new Date(Date.now() + 90 * 86400000).toISOString(),
        status: 'RECRUITING',
        progress: 45,
        currentMilestone: 'Sensor node calibrated, onboarding BLE iOS/Android lead',
        tags: ['BioTech', 'Sports Science', 'IoT', 'Wearables'],
        createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'proj_5',
        title: 'Smart Stormwater Runoff Modeling using Satellite Imagery',
        description: 'Applying convolutional neural networks to high-resolution multispectral imagery to forecast flash-flood retention across urban watersheds and suggest permeable pavement retrofits.',
        creatorId: 'usr_arjun',
        department: 'Civil',
        category: 'AI & Environmental',
        requiredSkills: ['Python', 'Data Science', 'PyTorch', 'GIS Mapping', 'AutoCAD'],
        teamSize: 3,
        members: ['usr_arjun'],
        deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
        status: 'PLANNING',
        progress: 15,
        currentMilestone: 'GIS dataset curation & hydrological boundary segmentation',
        tags: ['Civil Eng', 'Geospatial', 'Climate Change', 'Machine Learning'],
        createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'proj_6',
        title: 'Formula Student Electric Vehicle: Telemetry Dashboard',
        description: 'Live CAN-bus telemetry visualizer displaying inverter temperatures, battery cell voltage imbalances, and tire slip angles in the pit lane via WebSockets and Recharts.',
        creatorId: 'usr_rahul',
        department: 'Mechanical',
        category: 'Automotive & IoT',
        requiredSkills: ['React', 'TypeScript', 'Node.js', 'System Design', 'IoT Architecture'],
        teamSize: 5,
        members: ['usr_rahul', 'usr_akash', 'usr_vivek'],
        deadline: new Date(Date.now() - 5 * 86400000).toISOString(),
        status: 'COMPLETED',
        progress: 100,
        currentMilestone: 'Deployed in track-side pit telemetry station',
        tags: ['Formula SAE', 'Motorsport', 'Telemetry', 'Fullstack'],
        createdAt: new Date(Date.now() - 90 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
    ];

    const requests: CollaborationRequest[] = [
      {
        id: 'req_1',
        senderId: 'usr_akash',
        receiverId: 'usr_priya',
        projectId: 'proj_1',
        purpose: 'Accessible Navigation UI/UX Lead',
        requiredSkill: 'UI/UX Design',
        reason: 'I loved your work on the campus transit app redesign! Your user testing methodology is exactly what our UniNav project needs for the wheelchair routing flow.',
        expectedContribution: 'Help conduct 5 student accessibility interviews and produce interactive Figma components for the indoor turn-by-turn navigation screens.',
        availability: '5-8 hours per week, preferably Thursday afternoons and weekends.',
        status: 'ACCEPTED',
        createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 11 * 86400000).toISOString(),
      },
      {
        id: 'req_2',
        senderId: 'usr_rahul',
        receiverId: 'usr_vivek',
        projectId: 'proj_2',
        purpose: 'Autonomous Rover Hardware Architecture',
        requiredSkill: 'Embedded C/C++',
        reason: 'Our chassis CAD is ready in SolidWorks. We need someone who can program the motor controllers and write the sensor acquisition routines on the microcontroller.',
        expectedContribution: 'Design the power distribution board and flash the STM32/ESP32 motor control firmware.',
        availability: 'Weekends in the robotics workshop.',
        status: 'ACCEPTED',
        createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 17 * 86400000).toISOString(),
      },
      {
        id: 'req_3',
        senderId: 'usr_arjun',
        receiverId: 'usr_meera',
        projectId: 'proj_5',
        purpose: 'Satellite Runoff Machine Learning Modeling',
        requiredSkill: 'PyTorch',
        reason: 'We have compiled 5 years of spatial elevation models from local civil surveys. We need a data scientist to train the segmentation models.',
        expectedContribution: 'Build and train a PyTorch U-Net on our GIS raster tiles and evaluate intersection-over-union.',
        availability: 'Around 6 hours weekly with flexible scheduling.',
        status: 'PENDING',
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
      {
        id: 'req_4',
        senderId: 'usr_ananya',
        receiverId: 'usr_akash',
        projectId: 'proj_3',
        purpose: 'Technical Co-Founder / Lead Fullstack Developer',
        requiredSkill: 'System Design',
        reason: 'I have validated student demand for our textbook rental platform with 240 surveyed students and secured mentorship from the business incubation lab. Need a rock-solid technical partner.',
        expectedContribution: 'Lead the architecture of the React frontend, Node backend, and automated escrow transaction engine.',
        availability: '8-10 hours weekly including weekly sprint syncs.',
        status: 'ACCEPTED',
        createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      },
      {
        id: 'req_5',
        senderId: 'usr_sneha',
        receiverId: 'usr_akash',
        purpose: 'Open Source Kubernetes Cluster Monitoring',
        requiredSkill: 'React',
        reason: 'Hey Akash, saw your Nexus Collab project on GitHub! I am building a visual dashboard for distributed edge nodes and would love your frontend expertise.',
        expectedContribution: 'Design real-time cluster graph nodes and telemetry stream charts.',
        availability: 'Flexible weekends.',
        status: 'PENDING',
        createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      },
    ];

    const conversations: Conversation[] = [
      {
        id: 'conv_akash_priya',
        participants: ['usr_akash', 'usr_priya'],
        projectId: 'proj_1',
        lastMessage: 'I have uploaded the initial Figma low-fi wireframes to the project board! Take a look when you have time.',
        lastMessageAt: new Date(Date.now() - 2 * 3600000).toISOString(),
        lastMessageSenderId: 'usr_priya',
        createdAt: new Date(Date.now() - 11 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 3600000).toISOString(),
      },
      {
        id: 'conv_akash_ananya',
        participants: ['usr_akash', 'usr_ananya'],
        projectId: 'proj_3',
        lastMessage: 'Awesome! Let us meet tomorrow at 4 PM in the Innovation Hub meeting room to review the sprint backlog.',
        lastMessageAt: new Date(Date.now() - 18 * 3600000).toISOString(),
        lastMessageSenderId: 'usr_ananya',
        createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 18 * 3600000).toISOString(),
      },
      {
        id: 'conv_rahul_vivek',
        participants: ['usr_rahul', 'usr_vivek'],
        projectId: 'proj_2',
        lastMessage: 'The custom motor driver boards just arrived from fabrication. Ready for bench testing on Friday.',
        lastMessageAt: new Date(Date.now() - 24 * 3600000).toISOString(),
        lastMessageSenderId: 'usr_vivek',
        createdAt: new Date(Date.now() - 17 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 24 * 3600000).toISOString(),
      },
    ];

    const messages: Message[] = [
      {
        id: 'msg_1',
        conversationId: 'conv_akash_priya',
        senderId: 'usr_akash',
        content: 'Hi Priya! Excited to collaborate with you on UniNav. Your campus transit redesign was super impressive.',
        deliveredAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        readAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      },
      {
        id: 'msg_2',
        conversationId: 'conv_akash_priya',
        senderId: 'usr_priya',
        content: 'Thanks so much Akash! Really happy to join the team. Accessible wayfinding is an area with huge impact potential.',
        deliveredAt: new Date(Date.now() - 9 * 86400000).toISOString(),
        readAt: new Date(Date.now() - 9 * 86400000).toISOString(),
        createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
      },
      {
        id: 'msg_3',
        conversationId: 'conv_akash_priya',
        senderId: 'usr_akash',
        content: 'I have set up the Three.js canvas foundation and sensor orientation handlers. Whenever you are ready with the route step layout, we can integrate the UI overlays.',
        deliveredAt: new Date(Date.now() - 5 * 3600000).toISOString(),
        readAt: new Date(Date.now() - 4 * 3600000).toISOString(),
        createdAt: new Date(Date.now() - 5 * 3600000).toISOString(),
      },
      {
        id: 'msg_4',
        conversationId: 'conv_akash_priya',
        senderId: 'usr_priya',
        content: 'I have uploaded the initial Figma low-fi wireframes to the project board! Take a look when you have time.',
        deliveredAt: new Date(Date.now() - 2 * 3600000).toISOString(),
        readAt: new Date(Date.now() - 2 * 3600000).toISOString(),
        createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
      },
      {
        id: 'msg_5',
        conversationId: 'conv_akash_ananya',
        senderId: 'usr_ananya',
        content: 'Hi Akash, thanks for accepting the collaboration request! The business faculty mentor just approved our incubation proposal for the peer rental platform.',
        deliveredAt: new Date(Date.now() - 20 * 3600000).toISOString(),
        readAt: new Date(Date.now() - 19 * 3600000).toISOString(),
        createdAt: new Date(Date.now() - 20 * 3600000).toISOString(),
      },
      {
        id: 'msg_6',
        conversationId: 'conv_akash_ananya',
        senderId: 'usr_akash',
        content: 'That is fantastic news! Let us nail down the student verification flow so only verified students can rent hardware without collateral friction.',
        deliveredAt: new Date(Date.now() - 19 * 3600000).toISOString(),
        readAt: new Date(Date.now() - 19 * 3600000).toISOString(),
        createdAt: new Date(Date.now() - 19 * 3600000).toISOString(),
      },
      {
        id: 'msg_7',
        conversationId: 'conv_akash_ananya',
        senderId: 'usr_ananya',
        content: 'Awesome! Let us meet tomorrow at 4 PM in the Innovation Hub meeting room to review the sprint backlog.',
        deliveredAt: new Date(Date.now() - 18 * 3600000).toISOString(),
        readAt: new Date(Date.now() - 18 * 3600000).toISOString(),
        createdAt: new Date(Date.now() - 18 * 3600000).toISOString(),
      },
    ];

    const notifications: Notification[] = [
      {
        id: 'notif_1',
        recipientId: 'usr_akash',
        type: 'REQUEST_RECEIVED',
        title: 'New Collaboration Request',
        message: 'Sneha Kulkarni wants to collaborate with you on Kubernetes Cluster Monitoring.',
        relatedUserId: 'usr_sneha',
        relatedRequestId: 'req_5',
        read: false,
        createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      },
      {
        id: 'notif_2',
        recipientId: 'usr_akash',
        type: 'REQUEST_ACCEPTED',
        title: 'Collaboration Request Accepted!',
        message: 'Priya Sharma accepted your collaboration request for UniNav.',
        relatedUserId: 'usr_priya',
        relatedProjectId: 'proj_1',
        relatedRequestId: 'req_1',
        read: true,
        createdAt: new Date(Date.now() - 11 * 86400000).toISOString(),
      },
      {
        id: 'notif_3',
        recipientId: 'usr_akash',
        type: 'NEW_MESSAGE',
        title: 'New message from Priya Sharma',
        message: 'I have uploaded the initial Figma low-fi wireframes to the project board...',
        relatedUserId: 'usr_priya',
        read: false,
        createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
      },
      {
        id: 'notif_4',
        recipientId: 'usr_akash',
        type: 'NEW_REVIEW',
        title: 'New Collaboration Review Received',
        message: 'Rahul Verma submitted a 5-star review for your Formula Student Telemetry work!',
        relatedUserId: 'usr_rahul',
        read: true,
        createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      },
      {
        id: 'notif_5',
        recipientId: 'usr_akash',
        type: 'EVENT_REGISTRATION',
        title: 'Hackathon Registration Confirmed',
        message: 'You are registered for Campus Ideathon 2026: Cross-Department Innovation.',
        relatedEventId: 'evt_1',
        read: true,
        createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      },
    ];

    const events: Event[] = [
      {
        id: 'evt_1',
        title: 'Campus Ideathon 2026: Cross-Department Innovation',
        description: '48-hour interdisciplinary hackathon pairing Computer Science, Design, Mechanical, and Business students to build solutions for UN Sustainable Development Goals.',
        banner: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=800&q=80',
        category: 'Hackathon',
        date: new Date(Date.now() + 15 * 86400000).toISOString(),
        location: 'RVCE Innovation Complex, Central Atrium & Lab 4',
        registrationUrl: 'https://ideathon2026.rvce.edu.in',
        departments: ['Computer Science', 'Design', 'Mechanical', 'MBA', 'ECE', 'Civil'],
        organizer: 'RVCE Entrepreneurship & Student Affairs Cell',
        organizerId: 'usr_admin',
        participantsCount: 142,
        createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'evt_2',
        title: 'Figma to Code: Design Systems for Engineers & Designers',
        description: 'Hands-on masterclass covering tokenized design systems, WCAG 2.1 AA accessibility standards, and seamless handoff between Figma variables and Tailwind CSS.',
        banner: 'https://images.unsplash.com/photo-1542744094-3a31f272c490?auto=format&fit=crop&w=800&q=80',
        category: 'Workshop',
        date: new Date(Date.now() + 8 * 86400000).toISOString(),
        location: 'Design Studio 3B & Virtual Live Stream',
        registrationUrl: 'https://design.rvce.edu.in/workshops/figma-code',
        departments: ['Design', 'Computer Science'],
        organizer: 'Priya Sharma (RVCE Design Guild)',
        organizerId: 'usr_priya',
        participantsCount: 88,
        createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'evt_3',
        title: 'RoboClash: Autonomous Maze & Obstacle Challenge',
        description: 'University robotics competition evaluating line-following, ultrasonic obstacle avoidance, and computer vision payload delivery on simulated disaster terrains.',
        banner: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=800&q=80',
        category: 'Competition',
        date: new Date(Date.now() + 22 * 86400000).toISOString(),
        location: 'Mechanical Engineering Mechatronics Arena',
        departments: ['Mechanical', 'ECE', 'Computer Science'],
        organizer: 'Robotics Society & IEEE Student Branch',
        organizerId: 'usr_rahul',
        participantsCount: 64,
        createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'evt_4',
        title: 'Research Symposium: AI in Environmental Sciences',
        description: 'Faculty keynote presentations and student poster sessions exploring satellite data, machine learning hydrology models, and smart urban sustainability metrics.',
        banner: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80',
        category: 'Research',
        date: new Date(Date.now() + 30 * 86400000).toISOString(),
        location: 'Auditorium 1, Science Block',
        departments: ['Science', 'Civil', 'Computer Science'],
        organizer: 'Department of Interdisciplinary Research',
        organizerId: 'usr_admin',
        participantsCount: 110,
        createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'evt_5',
        title: 'Student Startup Pitch Day & Seed Grant Showcase',
        description: 'Pitch your interdisciplinary student venture to university alumni angel investors, incubator directors, and industry executives for up to $15,000 in non-dilutive campus grants.',
        banner: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=800&q=80',
        category: 'Innovation Challenge',
        date: new Date(Date.now() + 40 * 86400000).toISOString(),
        location: 'Management Studies Executive Hall',
        departments: ['MBA', 'Computer Science', 'Design', 'Mechanical', 'ECE'],
        organizer: 'RVCE Incubator Cell',
        organizerId: 'usr_ananya',
        participantsCount: 95,
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
    ];

    const eventRegistrations = [
      { eventId: 'evt_1', userId: 'usr_akash', joinedAt: new Date(Date.now() - 7 * 86400000).toISOString() },
      { eventId: 'evt_1', userId: 'usr_priya', joinedAt: new Date(Date.now() - 6 * 86400000).toISOString() },
      { eventId: 'evt_1', userId: 'usr_rahul', joinedAt: new Date(Date.now() - 5 * 86400000).toISOString() },
      { eventId: 'evt_2', userId: 'usr_akash', joinedAt: new Date(Date.now() - 4 * 86400000).toISOString() },
      { eventId: 'evt_3', userId: 'usr_vivek', joinedAt: new Date(Date.now() - 3 * 86400000).toISOString() },
    ];

    const reviews: Review[] = [
      {
        id: 'rev_1',
        reviewerId: 'usr_rahul',
        revieweeId: 'usr_akash',
        projectId: 'proj_6',
        projectTitle: 'Formula Student EV Telemetry',
        communication: 5,
        technicalSkills: 5,
        reliability: 5,
        teamwork: 5,
        overall: 5.0,
        comment: 'Akash architected our CAN-bus live telemetry dashboard under immense time constraints right before track testing. Ultra responsive, disciplined engineer who communicates technical tradeoffs crystal clearly.',
        createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      },
      {
        id: 'rev_2',
        reviewerId: 'usr_vivek',
        revieweeId: 'usr_akash',
        projectId: 'proj_6',
        projectTitle: 'Formula Student EV Telemetry',
        communication: 5,
        technicalSkills: 5,
        reliability: 4,
        teamwork: 5,
        overall: 4.8,
        comment: 'Super easy to integrate my ESP32 telemetry packets with his WebSocket server. Great attention to packet latency and reliable client-side buffering.',
        createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      },
      {
        id: 'rev_3',
        reviewerId: 'usr_akash',
        revieweeId: 'usr_priya',
        projectId: 'proj_1',
        projectTitle: 'UniNav Wayfinding',
        communication: 5,
        technicalSkills: 5,
        reliability: 5,
        teamwork: 5,
        overall: 5.0,
        comment: 'Priya transformed our raw technical mockups into a truly accessible, human-centric interface. Her user testing insights completely reshaped how we present multi-level floor transitions.',
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
      {
        id: 'rev_4',
        reviewerId: 'usr_akash',
        revieweeId: 'usr_rahul',
        projectId: 'proj_6',
        projectTitle: 'Formula Student EV Telemetry',
        communication: 5,
        technicalSkills: 5,
        reliability: 5,
        teamwork: 5,
        overall: 5.0,
        comment: 'Rahul is an exceptional mechanical team leader. His deep knowledge of vehicle dynamics and sensor calibration made our telemetry integration seamless.',
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ];

    const reports: Report[] = [
      {
        id: 'rep_1',
        reporterId: 'usr_priya',
        reportedUserId: 'usr_sneha',
        reason: 'Commercial solicitation spam',
        description: 'Sent unprompted promotional links for private paid tutoring courses in a team discussion room.',
        status: 'RESOLVED',
        adminNotes: 'Warned user regarding university policy on commercial solicitation; removed promotional links.',
        createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
        resolvedAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      },
    ];

    const researchOpportunities: ResearchOpportunity[] = [
      {
        id: 'opp_1',
        institutionId: 'inst_rvce',
        title: 'Edge-Adaptive Swarm Telemetry & Autonomy',
        department: 'Computer Science',
        facultyId: 'usr_prof_rao',
        facultyName: 'Dr. Rajeshwar Rao',
        facultyAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        designation: 'Faculty & Head of AI Lab',
        description: 'Investigating decentralized synchronization algorithms for resource-constrained edge micro-nodes and autonomous drones. Fellows will work with ROS2, Jetson Nano boards, and lightweight PyTorch models.',
        requiredSkills: ['Python', 'PyTorch', 'ROS2 / Robotics', 'Edge Computing', 'C++'],
        prerequisites: 'Coursework in Operating Systems or Embedded Systems; GPA > 3.5',
        stipend: '₹15,000 / month',
        credits: 4,
        spots: 3,
        filledSpots: 1,
        deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
        status: 'OPEN',
        applicantsCount: 2,
        createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'opp_2',
        institutionId: 'inst_rvce',
        title: 'Accessible Spatial Interfaces for Neurodivergent Learners',
        department: 'Design',
        facultyId: 'usr_prof_raman',
        facultyName: 'Dr. Sunita Raman',
        facultyAvatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=400&q=80',
        designation: 'Associate Faculty of Design & HCI',
        description: 'Designing and usability-testing multimodal haptic and auditory feedback systems in digital classrooms. Open to UX researchers, qualitative designers, and front-end developers.',
        requiredSkills: ['UI/UX Design', 'User Research', 'React', 'Figma', 'Accessibility (WCAG)'],
        prerequisites: 'Portfolio showcasing empathetic user studies or design systems',
        stipend: '₹12,000 / month',
        credits: 3,
        spots: 2,
        filledSpots: 1,
        deadline: new Date(Date.now() + 25 * 86400000).toISOString(),
        status: 'OPEN',
        applicantsCount: 1,
        createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'opp_3',
        institutionId: 'inst_rvce',
        title: 'Temporal Graph Neural Networks for Campus Microgrids',
        department: 'Computer Science',
        facultyId: 'usr_prof_rao',
        facultyName: 'Dr. Rajeshwar Rao',
        facultyAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        designation: 'Faculty & Head of AI Lab',
        description: 'Predicting voltage fluctuations and optimizing distributed battery storage across campus buildings using graph attention networks. Joint initiative with Electrical Engineering.',
        requiredSkills: ['Python', 'PyTorch', 'Data Science', 'Energy Systems', 'Graph Neural Networks'],
        prerequisites: 'Solid background in linear algebra and neural networks',
        stipend: '₹18,000 / month',
        credits: 4,
        spots: 2,
        filledSpots: 0,
        deadline: new Date(Date.now() + 40 * 86400000).toISOString(),
        status: 'OPEN',
        applicantsCount: 0,
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
      {
        id: 'opp_mca_1',
        institutionId: 'inst_rvce',
        title: 'Enterprise Cloud Microservices & Scalable API Gateway',
        department: 'Master of Computer Applications (MCA)',
        facultyId: 'usr_prof_dharani',
        facultyName: 'Dr. Andhe Dharani',
        facultyAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrAndheDharani&backgroundColor=b6e3f4',
        designation: 'Professor & Director, MCA',
        description: 'Building high-throughput, fault-tolerant microservice architectures and automated deployment pipelines with Kubernetes, Go, and Kafka. Open to committed MCA, CSE, and ISE student researchers.',
        requiredSkills: ['Node.js', 'Go', 'Docker', 'Kubernetes', 'System Design', 'Kafka'],
        prerequisites: 'Strong grasp of distributed backend architectures and RESTful/gRPC APIs',
        stipend: '₹16,000 / month',
        credits: 4,
        spots: 3,
        filledSpots: 1,
        deadline: new Date(Date.now() + 35 * 86400000).toISOString(),
        status: 'OPEN',
        applicantsCount: 2,
        createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        updatedAt: isoNow,
      },
    ];

    const researchApplications: ResearchApplication[] = [
      {
        id: 'app_1',
        institutionId: 'inst_rvce',
        opportunityId: 'opp_1',
        opportunityTitle: 'Edge-Adaptive Swarm Telemetry & Autonomy',
        studentId: 'usr_akash',
        studentName: 'Akash Bhagoji',
        studentEmail: 'demo.student@rvce.edu.in',
        studentAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
        studentDepartment: 'Computer Science',
        studentYear: 4,
        studentGpa: 3.9,
        skills: ['Python', 'PyTorch', 'System Design', 'TypeScript', 'Distributed Systems'],
        statementOfPurpose: 'I have strong interest in distributed edge computing and low-latency communication protocols. I previously built real-time WebSocket collaborative systems and want to contribute to the swarm consensus telemetry engine.',
        githubUrl: 'https://github.com/akash-dev',
        status: 'ACCEPTED',
        feedback: 'Strong systems background and proven project execution. Welcome to the Machine Intelligence lab.',
        createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      },
      {
        id: 'app_2',
        institutionId: 'inst_rvce',
        opportunityId: 'opp_2',
        opportunityTitle: 'Accessible Spatial Interfaces for Neurodivergent Learners',
        studentId: 'usr_priya',
        studentName: 'Priya Sharma',
        studentEmail: 'priya.sharma@rvce.edu.in',
        studentAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
        studentDepartment: 'Design',
        studentYear: 4,
        studentGpa: 4.0,
        skills: ['UI/UX Design', 'User Research', 'Figma', 'Accessibility (WCAG)'],
        statementOfPurpose: 'Passionate about cognitive accessibility and assistive UI design. Looking forward to conducting participatory design sessions and usability experiments with students.',
        status: 'ACCEPTED',
        feedback: 'Exceptional portfolio in inclusive UX and strong human-centered design ethos. Approved.',
        createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      },
      {
        id: 'app_3',
        institutionId: 'inst_rvce',
        opportunityId: 'opp_1',
        opportunityTitle: 'Edge-Adaptive Swarm Telemetry & Autonomy',
        studentId: 'usr_vivek',
        studentName: 'Vivek Patel',
        studentEmail: 'vivek.patel@rvce.edu.in',
        studentAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
        studentDepartment: 'ECE',
        studentYear: 4,
        studentGpa: 3.8,
        skills: ['Embedded C/C++', 'PCB Design', 'IoT Architecture', 'Raspberry Pi'],
        statementOfPurpose: 'I have built custom telemetry sensor boards and hardware telemetry nodes. I would like to assist with hardware sensor calibration and edge board firmware on the micro-drones.',
        githubUrl: 'https://github.com/vivek-embedded',
        status: 'PENDING',
        createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      },
    ];

    const announcements: Announcement[] = [
      {
        id: 'ann_1',
        institutionId: 'inst_rvce',
        title: 'RVCE Interdisciplinary Innovation Grant 2026 Announced',
        description: 'The Office of the Principal has allocated ₹25 Lakhs for student-faculty collaborative projects bridging Computer Science, Design, and Hardware Engineering. Teams must have members from at least two separate academic departments to qualify for the seed grant.',
        content: 'The Office of the Principal has allocated ₹25 Lakhs for student-faculty collaborative projects bridging Computer Science, Design, and Hardware Engineering. Teams must have members from at least two separate academic departments to qualify for the seed grant.',
        category: 'Administrative Notice',
        priority: 'IMPORTANT',
        publisherId: 'usr_principal',
        publisherName: 'Dr. H. V. Venkatesh',
        publisherDesignation: 'Principal',
        targetAudience: 'ALL_STUDENTS_AND_FACULTY',
        targetRole: 'ALL',
        departmentIds: [],
        academicYears: [],
        programs: [],
        attachments: [],
        status: 'PUBLISHED',
        publishedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        isPinned: true,
        requiresAcknowledgement: false,
        authorId: 'usr_principal',
        authorName: 'Dr. H. V. Venkatesh (Principal)',
        authorRole: 'COLLEGE_ADMIN',
        authorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede',
        pinned: true,
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      },
      {
        id: 'ann_2',
        institutionId: 'inst_rvce',
        title: 'Undergraduate Research Fellowships in AI & Edge Computing',
        description: 'Machine Intelligence Lab is accepting applications for the Spring research cohort. Selected undergraduate fellows receive a monthly research stipend of ₹15,000 and 4 academic course credits.',
        content: 'Machine Intelligence Lab is accepting applications for the Spring research cohort. Selected undergraduate fellows receive a monthly research stipend of ₹15,000 and 4 academic course credits.',
        category: 'Research & Innovation',
        priority: 'GENERAL',
        publisherId: 'usr_prof_rao',
        publisherName: 'Dr. Rajeshwar Rao',
        publisherDesignation: 'Dean Research',
        targetAudience: 'ALL_STUDENTS',
        targetRole: 'STUDENT',
        departmentIds: ['dept_cse'],
        academicYears: [],
        programs: [],
        attachments: [],
        status: 'PUBLISHED',
        publishedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        isPinned: false,
        requiresAcknowledgement: false,
        authorId: 'usr_prof_rao',
        authorName: 'Dr. Rajeshwar Rao',
        authorRole: 'FACULTY',
        authorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
        department: 'Computer Science',
        pinned: false,
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
      {
        id: 'ann_3',
        institutionId: 'inst_rvce',
        title: 'Mid-Semester Project Milestone & Evaluation Reviews',
        description: 'All student project leaders and team members are reminded to update their live progress indicators and milestone deliverables in the portal ahead of departmental reviews next week.',
        content: 'All student project leaders and team members are reminded to update their live progress indicators and milestone deliverables in the portal ahead of departmental reviews next week.',
        category: 'Academic Notice',
        priority: 'IMPORTANT',
        publisherId: 'usr_admin',
        publisherName: 'Campus Connect Administration',
        publisherDesignation: 'Authorized College Administrator',
        targetAudience: 'ALL_STUDENTS_AND_FACULTY',
        targetRole: 'ALL',
        departmentIds: [],
        academicYears: [],
        programs: [],
        attachments: [],
        status: 'PUBLISHED',
        publishedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        isPinned: false,
        requiresAcknowledgement: true,
        authorId: 'usr_admin',
        authorName: 'Campus Connect Administration',
        authorRole: 'ADMIN',
        pinned: false,
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ];

    const departments: DepartmentInfo[] = [
      {
        id: 'dept_cse',
        institutionId: 'inst_rvce',
        name: 'Computer Science & Engineering',
        code: 'CSE',
        headName: 'Dr. Rajeshwar Rao',
        headEmail: 'rajeshwar.rao@rvce.edu.in',
        studentCount: 420,
        facultyCount: 28,
        activeProjects: 24,
        collaborationIndex: 92,
        topSkills: ['Python', 'React', 'AI/ML', 'Cloud', 'TypeScript'],
      },
      {
        id: 'dept_des',
        institutionId: 'inst_rvce',
        name: 'Department of Design',
        code: 'DES',
        headName: 'Dr. Sunita Raman',
        headEmail: 'sunita.raman@rvce.edu.in',
        studentCount: 160,
        facultyCount: 12,
        activeProjects: 14,
        collaborationIndex: 88,
        topSkills: ['UI/UX', 'Figma', 'User Research', 'Design Systems', 'Prototyping'],
      },
      {
        id: 'dept_ece',
        institutionId: 'inst_rvce',
        name: 'Electronics & Communication',
        code: 'ECE',
        headName: 'Dr. K. M. Murthy',
        headEmail: 'km.murthy@rvce.edu.in',
        studentCount: 310,
        facultyCount: 22,
        activeProjects: 18,
        collaborationIndex: 85,
        topSkills: ['IoT', 'Embedded C', 'PCB Design', 'Robotics', 'VLSI'],
      },
      {
        id: 'dept_mba',
        institutionId: 'inst_rvce',
        name: 'Department of Management Studies',
        code: 'MBA',
        headName: 'Dr. Anjali Mehta',
        headEmail: 'anjali.mehta@rvce.edu.in',
        studentCount: 190,
        facultyCount: 16,
        activeProjects: 11,
        collaborationIndex: 79,
        topSkills: ['Product Strategy', 'Market Research', 'Financial Modeling', 'Pitch Decks'],
      },
      {
        id: 'dept_sci',
        institutionId: 'inst_rvce',
        name: 'Bioinformatics & Computational Sciences',
        code: 'SCI',
        headName: 'Dr. P. K. Sundaram',
        headEmail: 'pk.sundaram@rvce.edu.in',
        studentCount: 140,
        facultyCount: 14,
        activeProjects: 9,
        collaborationIndex: 81,
        topSkills: ['Bioinformatics', 'Data Science', 'PyTorch', 'Statistical Modeling'],
      },
      {
        id: 'dept_civil',
        institutionId: 'inst_rvce',
        name: 'Civil & Environmental Engineering',
        code: 'CIVIL',
        headName: 'Dr. R. S. Patil',
        headEmail: 'rs.patil@rvce.edu.in',
        studentCount: 220,
        facultyCount: 18,
        activeProjects: 8,
        collaborationIndex: 74,
        topSkills: ['GIS', 'AutoCAD', 'Structural Analysis', 'Smart Cities'],
      },
      {
        id: 'dept_mech',
        institutionId: 'inst_rvce',
        name: 'Mechanical Engineering & Automation',
        code: 'MECH',
        headName: 'Dr. V. K. Sharma',
        headEmail: 'vk.sharma@rvce.edu.in',
        studentCount: 280,
        facultyCount: 20,
        activeProjects: 12,
        collaborationIndex: 83,
        topSkills: ['SolidWorks', 'CFD', 'Manufacturing', 'EV Dynamics'],
      },
    ];

    const mappedOpportunities: any[] = projects.map(p => ({
      id: p.id,
      institutionId: 'inst_rvce_1',
      createdBy: p.creatorId,
      creatorRole: p.creatorId === 'usr_faculty_2' ? 'FACULTY' : 'STUDENT',
      departmentId: p.department,
      title: p.title,
      description: p.description,
      opportunityType: p.creatorId === 'usr_faculty_2' ? 'FACULTY_PROJECT' : 'STUDENT_REQUIREMENT',
      requiredSkills: p.requiredSkills,
      teamSize: p.teamSize,
      currentMembers: p.members,
      members: p.members, // keep for backward compatibility
      category: p.category, // keep for backward compatibility
      deadline: p.deadline,
      status: p.status,
      visibility: p.creatorId === 'usr_faculty_2' ? 'STUDENTS_AND_FACULTY' : 'STUDENTS_ONLY',
      tags: [],
      createdAt: p.createdAt,
      updatedAt: p.updatedAt
    }));
    
    // Add some CoE and Industry opportunities
    mappedOpportunities.push({
      id: 'opp_coe_1',
      institutionId: 'inst_rvce_1',
      createdBy: 'usr_faculty_2',
      creatorRole: 'FACULTY',
      coeId: 'coe_cv',
      departmentId: 'CSE',
      title: 'AI-Based Industrial Defect Detection',
      description: 'Looking for students to work on real-time defect detection algorithms.',
      opportunityType: 'COE_OPPORTUNITY',
      requiredSkills: ['Python', 'OpenCV', 'Deep Learning'],
      teamSize: 4,
      currentMembers: [],
      members: [],
      category: 'AI & Data',
      deadline: '2026-12-01T00:00:00Z',
      status: 'OPEN',
      visibility: 'STUDENTS_AND_FACULTY',
      tags: ['AI', 'Computer Vision'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    mappedOpportunities.push({
      id: 'opp_industry_1',
      institutionId: 'inst_rvce_1',
      createdBy: 'usr_principal',
      creatorRole: 'COLLEGE_ADMIN',
      departmentId: 'ECE',
      title: 'Automotive Vision System',
      description: 'Industry requirement for autonomous vehicle perception system.',
      opportunityType: 'INDUSTRY_REQUIREMENT',
      requiredSkills: ['Computer Vision', 'Embedded Systems', 'Robotics'],
      teamSize: 5,
      currentMembers: [],
      members: [],
      category: 'Robotics & Hardware',
      deadline: '2026-11-01T00:00:00Z',
      status: 'OPEN',
      visibility: 'FACULTY_ONLY',
      tags: ['Automotive', 'Industry'],
      industryPartner: 'Toyota Kirloskar',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    return {
      users,
      portfolioItems,
      projects,
      requests,
      conversations,
      messages,
      notifications,
      events,
      eventRegistrations,
      reviews,
      reports,
      matchScores: [],
      researchOpportunities,
      researchApplications,
      announcements,
      departments,
      institutions: [],
      coes: [],
      opportunities: mappedOpportunities
    };
  }

  // Users
  public sanitizeUser<T extends Partial<User> | undefined>(user: T): T {
    if (!user) return user;
    const { passwordHash, sessionVersion, ...safe } = user as any;
    return safe as T;
  }

  public getUsers(): User[] {
    return this.data.users;
  }

  public getPublicUsers(): User[] {
    return this.data.users.map((u) => this.sanitizeUser(u));
  }

  public getUserById(id: string): User | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  public getPublicUserById(id: string): User | undefined {
    return this.sanitizeUser(this.getUserById(id));
  }

  /**
   * Exact, case-insensitive email lookup.
   * Does not perform prefix matching, USN matching, or cross-domain aliasing.
   */
  public getUserByEmail(email: string): User | undefined {
    const norm = (email || '').trim().toLowerCase();
    if (!norm) return undefined;
    return this.data.users.find((u) => u.email.toLowerCase() === norm);
  }

  /**
   * Login-only identifier lookup supporting exact email, USN/studentId, or facultyId.
   */
  public getUserByLoginIdentifier(identifier: string): User | undefined {
    const norm = (identifier || '').trim().toLowerCase();
    if (!norm) return undefined;

    const exact = this.data.users.find((u) => u.email.toLowerCase() === norm);
    if (exact) return exact;

    const byUsn = this.data.users.find(
      (u) => u.usn?.toLowerCase() === norm || u.studentId?.toLowerCase() === norm
    );
    if (byUsn) return byUsn;

    return this.data.users.find((u) => u.facultyId?.toLowerCase() === norm);
  }

  public createUser(user: User): User {
    this.data.users.push(user);
    this.persist();
    return user;
  }

  public updateUser(id: string, updates: Partial<User>): User | undefined {
    const idx = this.data.users.findIndex((u) => u.id === id);
    if (idx === -1) return undefined;
    this.data.users[idx] = {
      ...this.data.users[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.data.users[idx];
  }

  public deleteUser(id: string): boolean {
    const idx = this.data.users.findIndex((u) => u.id === id);
    if (idx === -1) return false;
    this.data.users.splice(idx, 1);
    this.persist();
    return true;
  }

  // Portfolio
  public getPortfolioItems(ownerId: string): PortfolioItem[] {
    return this.data.portfolioItems.filter((p) => p.ownerId === ownerId);
  }

  public addPortfolioItem(item: PortfolioItem): PortfolioItem {
    this.data.portfolioItems.push(item);
    this.persist();
    return item;
  }

  public deletePortfolioItem(id: string, ownerId: string): boolean {
    const before = this.data.portfolioItems.length;
    this.data.portfolioItems = this.data.portfolioItems.filter((p) => !(p.id === id && p.ownerId === ownerId));
    if (this.data.portfolioItems.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  // Projects
  public getOpportunities(): Opportunity[] {
    return this.data.opportunities.map((p) => {
      const ownerId = p.creatorId || p.createdBy;
      const memberIds = p.members || p.currentMembers || [];
      return {
        ...p,
        creator: ownerId ? this.getPublicUserById(ownerId) : undefined,
        memberUsers: memberIds.map((mId) => this.getPublicUserById(mId)).filter(Boolean) as User[],
      };
    });
  }

  public getOpportunityById(id: string): Opportunity | undefined {
    const p = this.data.opportunities.find((proj) => proj.id === id);
    if (!p) return undefined;
    const ownerId = p.creatorId || p.createdBy;
    const memberIds = p.members || p.currentMembers || [];
    return {
      ...p,
      creator: ownerId ? this.getPublicUserById(ownerId) : undefined,
      memberUsers: memberIds.map((mId) => this.getPublicUserById(mId)).filter(Boolean) as User[],
    };
  }

  public createOpportunity(proj: Opportunity): Opportunity {
    this.data.opportunities.unshift(proj);
    this.persist();
    return this.getOpportunityById(proj.id)!;
  }

  public updateOpportunity(id: string, updates: Partial<Opportunity>): Opportunity | undefined {
    const idx = this.data.opportunities.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    this.data.opportunities[idx] = {
      ...this.data.opportunities[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.getOpportunityById(id);
  }

  public deleteOpportunity(id: string): boolean {
    const before = this.data.opportunities.length;
    this.data.opportunities = this.data.opportunities.filter((p) => p.id !== id);
    if (this.data.opportunities.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  // Collaboration Requests
  public getRequests(userId?: string): CollaborationRequest[] {
    let list = this.data.requests;
    if (userId) {
      list = list.filter((r) => r.senderId === userId || r.receiverId === userId);
    }
    return list.map((r): any => ({
      ...r,
      sender: this.getPublicUserById(r.senderId),
      receiver: this.getPublicUserById(r.receiverId),
      project: r.projectId ? this.getOpportunityById(r.projectId) as any : undefined,
    }));
  }

  public getRequestById(id: string): CollaborationRequest | undefined {
    const r = this.data.requests.find((req) => req.id === id);
    if (!r) return undefined;
    return {
      ...r,
      sender: this.getPublicUserById(r.senderId),
      receiver: this.getPublicUserById(r.receiverId),
      project: r.projectId ? this.getOpportunityById(r.projectId) as any : undefined,
    };
  }

  public createRequest(req: CollaborationRequest): CollaborationRequest {
    this.data.requests.unshift(req);
    this.persist();
    return this.getRequestById(req.id)!;
  }

  public updateRequest(id: string, updates: Partial<CollaborationRequest>): CollaborationRequest | undefined {
    const idx = this.data.requests.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    this.data.requests[idx] = {
      ...this.data.requests[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.getRequestById(id);
  }

  // Conversations
  public getConversationsForUser(userId: string): Conversation[] {
    return this.data.conversations
      .filter((c) => c.participants.includes(userId))
      .map((c) => ({
        ...c,
        participantUsers: c.participants.map((pId) => this.getPublicUserById(pId)).filter(Boolean) as User[],
        project: c.projectId ? this.getOpportunityById(c.projectId) as any : undefined,
      }))
      .sort((a, b) => new Date(b.lastMessageAt || b.createdAt).getTime() - new Date(a.lastMessageAt || a.createdAt).getTime());
  }

  public getConversationById(id: string): Conversation | undefined {
    const c = this.data.conversations.find((conv) => conv.id === id);
    if (!c) return undefined;
    return {
      ...c,
      participantUsers: c.participants.map((pId) => this.getPublicUserById(pId)).filter(Boolean) as User[],
      project: c.projectId ? this.getOpportunityById(c.projectId) as any : undefined,
    };
  }

  public findConversationBetween(userId1: string, userId2: string, projectId?: string): Conversation | undefined {
    return this.data.conversations.find((c) => {
      const hasBoth = c.participants.includes(userId1) && c.participants.includes(userId2);
      if (projectId) {
        return hasBoth && c.projectId === projectId;
      }
      return hasBoth;
    });
  }

  public createConversation(conv: Conversation): Conversation {
    this.data.conversations.unshift(conv);
    this.persist();
    return this.getConversationById(conv.id)!;
  }

  public updateConversation(id: string, updates: Partial<Conversation>): Conversation | undefined {
    const idx = this.data.conversations.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    this.data.conversations[idx] = {
      ...this.data.conversations[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.getConversationById(id);
  }

  // Messages
  public getMessages(conversationId: string): Message[] {
    return this.data.messages
      .filter((m) => m.conversationId === conversationId)
      .map((m) => ({
        ...m,
        sender: this.getPublicUserById(m.senderId),
      }))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  public createMessage(msg: Message): Message {
    this.data.messages.push(msg);
    // Update conversation last message
    this.updateConversation(msg.conversationId, {
      lastMessage: msg.content,
      lastMessageAt: msg.createdAt,
      lastMessageSenderId: msg.senderId,
    });
    this.persist();
    return {
      ...msg,
      sender: this.getPublicUserById(msg.senderId),
    };
  }

  public markMessagesRead(conversationId: string, readerUserId: string): void {
    const now = new Date().toISOString();
    let changed = false;
    this.data.messages.forEach((m) => {
      if (m.conversationId === conversationId && m.senderId !== readerUserId && !m.readAt) {
        m.readAt = now;
        changed = true;
      }
    });
    if (changed) {
      this.persist();
    }
  }

  // Notifications
  public getNotifications(userId: string): Notification[] {
    return this.data.notifications
      .filter((n) => n.recipientId === userId)
      .map((n) => ({
        ...n,
        relatedUser: n.relatedUserId ? this.getPublicUserById(n.relatedUserId) : undefined,
        relatedProject: n.relatedProjectId ? this.getOpportunityById(n.relatedProjectId) as any : undefined,
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public createNotification(notif: Notification): Notification {
    this.data.notifications.unshift(notif);
    this.persist();
    return notif;
  }

  public markNotificationRead(id: string, userId: string): boolean {
    const n = this.data.notifications.find((not) => not.id === id && not.recipientId === userId);
    if (n) {
      n.read = true;
      this.persist();
      return true;
    }
    return false;
  }

  public markAllNotificationsRead(userId: string): void {
    this.data.notifications.forEach((n) => {
      if (n.recipientId === userId) {
        n.read = true;
      }
    });
    this.persist();
  }

  // Events
  public getEvents(userId?: string): Event[] {
    return this.data.events.map((e) => {
      const isRegistered = userId
        ? this.data.eventRegistrations.some((r) => r.eventId === e.id && r.userId === userId)
        : false;
      const count = this.data.eventRegistrations.filter((r) => r.eventId === e.id).length;
      return {
        ...e,
        isRegistered,
        participantsCount: Math.max(e.participantsCount, count),
      };
    });
  }

  public getEventById(id: string, userId?: string): Event | undefined {
    const e = this.data.events.find((ev) => ev.id === id);
    if (!e) return undefined;
    const isRegistered = userId
      ? this.data.eventRegistrations.some((r) => r.eventId === e.id && r.userId === userId)
      : false;
    const count = this.data.eventRegistrations.filter((r) => r.eventId === e.id).length;
    return {
      ...e,
      isRegistered,
      participantsCount: Math.max(e.participantsCount, count),
    };
  }

  public createEvent(event: Event): Event {
    this.data.events.unshift(event);
    this.persist();
    return event;
  }

  public joinEvent(eventId: string, userId: string): boolean {
    const exists = this.data.eventRegistrations.some((r) => r.eventId === eventId && r.userId === userId);
    if (exists) return false;
    this.data.eventRegistrations.push({
      eventId,
      userId,
      joinedAt: new Date().toISOString(),
    });
    const ev = this.data.events.find((e) => e.id === eventId);
    if (ev) {
      ev.participantsCount += 1;
    }
    this.persist();
    return true;
  }

  // Reviews
  public getReviewsForUser(userId: string): Review[] {
    return this.data.reviews
      .filter((r) => r.revieweeId === userId)
      .map((r) => ({
        ...r,
        reviewer: this.getPublicUserById(r.reviewerId),
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public createReview(review: Review): Review {
    this.data.reviews.unshift(review);
    // Recalculate reviewee average rating
    const userReviews = this.data.reviews.filter((r) => r.revieweeId === review.revieweeId);
    const avg = Number((userReviews.reduce((acc, curr) => acc + curr.overall, 0) / userReviews.length).toFixed(1));
    const user = this.getUserById(review.revieweeId);
    if (user) {
      const stats = user.stats || { completedProjects: 1, collaborationCount: 1, rating: 5, reviewCount: 0 };
      stats.rating = avg;
      stats.reviewCount = userReviews.length;
      this.updateUser(review.revieweeId, { stats });
    }
    this.persist();
    return review;
  }

  public hasReviewed(reviewerId: string, revieweeId: string, projectId?: string): boolean {
    return this.data.reviews.some((r) => {
      if (projectId) {
        return r.reviewerId === reviewerId && r.revieweeId === revieweeId && r.projectId === projectId;
      }
      return r.reviewerId === reviewerId && r.revieweeId === revieweeId;
    });
  }

  // Reports
  public getReports(): Report[] {
    return this.data.reports
      .map((r) => ({
        ...r,
        reporter: this.getPublicUserById(r.reporterId),
        reportedUser: r.reportedUserId ? this.getPublicUserById(r.reportedUserId) : undefined,
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public createReport(report: Report): Report {
    this.data.reports.unshift(report);
    this.persist();
    return report;
  }

  public updateReport(id: string, updates: Partial<Report>): Report | undefined {
    const idx = this.data.reports.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    this.data.reports[idx] = {
      ...this.data.reports[idx],
      ...updates,
    };
    this.persist();
    return this.data.reports[idx];
  }

  // Research Opportunities
  public getResearchOpportunities(filters?: { department?: string; facultyId?: string; status?: string; search?: string }): ResearchOpportunity[] {
    let list = this.data.researchOpportunities || [];
    if (filters?.department) {
      list = list.filter((r) => r.department.toLowerCase() === filters.department?.toLowerCase());
    }
    if (filters?.facultyId) {
      list = list.filter((r) => r.facultyId === filters.facultyId);
    }
    if (filters?.status) {
      list = list.filter((r) => r.status === filters.status);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.facultyName.toLowerCase().includes(q) ||
          r.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    }
    // Update live applicant counts
    return list.map((opp) => {
      const apps = (this.data.researchApplications || []).filter((a) => a.opportunityId === opp.id);
      return {
        ...opp,
        applicantsCount: apps.length,
      };
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getResearchOpportunityById(id: string): ResearchOpportunity | undefined {
    const opp = (this.data.researchOpportunities || []).find((r) => r.id === id);
    if (!opp) return undefined;
    const apps = (this.data.researchApplications || []).filter((a) => a.opportunityId === opp.id);
    return {
      ...opp,
      applicantsCount: apps.length,
    };
  }

  public createResearchOpportunity(opp: ResearchOpportunity): ResearchOpportunity {
    if (!this.data.researchOpportunities) this.data.researchOpportunities = [];
    this.data.researchOpportunities.unshift(opp);
    this.persist();
    return opp;
  }

  public updateResearchOpportunity(id: string, updates: Partial<ResearchOpportunity>): ResearchOpportunity | undefined {
    if (!this.data.researchOpportunities) this.data.researchOpportunities = [];
    const idx = this.data.researchOpportunities.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    this.data.researchOpportunities[idx] = {
      ...this.data.researchOpportunities[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.data.researchOpportunities[idx];
  }

  public deleteResearchOpportunity(id: string): boolean {
    if (!this.data.researchOpportunities) return false;
    const initialLen = this.data.researchOpportunities.length;
    this.data.researchOpportunities = this.data.researchOpportunities.filter((r) => r.id !== id);
    if (this.data.researchOpportunities.length !== initialLen) {
      this.persist();
      return true;
    }
    return false;
  }

  // Research Applications
  public getResearchApplications(filters?: { opportunityId?: string; facultyId?: string; studentId?: string }): ResearchApplication[] {
    let list = this.data.researchApplications || [];
    if (filters?.opportunityId) {
      list = list.filter((a) => a.opportunityId === filters.opportunityId);
    }
    if (filters?.studentId) {
      list = list.filter((a) => a.studentId === filters.studentId);
    }
    if (filters?.facultyId) {
      const oppIds = (this.data.researchOpportunities || [])
        .filter((o) => o.facultyId === filters.facultyId)
        .map((o) => o.id);
      list = list.filter((a) => oppIds.includes(a.opportunityId));
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getResearchApplicationById(id: string): ResearchApplication | undefined {
    return (this.data.researchApplications || []).find((a) => a.id === id);
  }

  public createResearchApplication(app: ResearchApplication): ResearchApplication {
    if (!this.data.researchApplications) this.data.researchApplications = [];
    this.data.researchApplications.unshift(app);
    this.persist();
    return app;
  }

  public updateResearchApplication(id: string, updates: Partial<ResearchApplication>): ResearchApplication | undefined {
    if (!this.data.researchApplications) this.data.researchApplications = [];
    const idx = this.data.researchApplications.findIndex((a) => a.id === id);
    if (idx === -1) return undefined;
    this.data.researchApplications[idx] = {
      ...this.data.researchApplications[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    // If accepted, check if spots filled
    if (updates.status === 'ACCEPTED') {
      const oppId = this.data.researchApplications[idx].opportunityId;
      const opp = this.data.researchOpportunities.find((o) => o.id === oppId);
      if (opp) {
        const acceptedCount = this.data.researchApplications.filter(
          (a) => a.opportunityId === oppId && a.status === 'ACCEPTED'
        ).length;
        opp.filledSpots = acceptedCount;
      }
    }
    this.persist();
    return this.data.researchApplications[idx];
  }

  // Announcements
  public getAnnouncements(targetRole?: string): Announcement[] {
    let list = this.data.announcements || [];
    if (targetRole && targetRole !== 'ALL' && targetRole !== 'ADMIN' && targetRole !== 'COLLEGE_ADMIN') {
      list = list.filter((a) => a.targetRole === 'ALL' || a.targetRole === targetRole);
    }
    return list.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  public createAnnouncement(announcement: Announcement): Announcement {
    if (!this.data.announcements) this.data.announcements = [];
    this.data.announcements.unshift(announcement);
    this.persist();
    return announcement;
  }

  public deleteAnnouncement(id: string): boolean {
    if (!this.data.announcements) return false;
    const initialLen = this.data.announcements.length;
    this.data.announcements = this.data.announcements.filter((a) => a.id !== id);
    if (this.data.announcements.length !== initialLen) {
      this.persist();
      return true;
    }
    return false;
  }

  // Departments
  public getDepartments(): DepartmentInfo[] {
    return this.data.departments || [];
  }

  public createDepartment(dept: DepartmentInfo): DepartmentInfo {
    if (!this.data.departments) this.data.departments = [];
    this.data.departments.push(dept);
    this.persist();
    return dept;
  }

  public updateDepartment(id: string, updates: Partial<DepartmentInfo>): DepartmentInfo | undefined {
    if (!this.data.departments) this.data.departments = [];
    const idx = this.data.departments.findIndex((d) => d.id === id);
    if (idx === -1) return undefined;
    this.data.departments[idx] = {
      ...this.data.departments[idx],
      ...updates,
    };
    this.persist();
    return this.data.departments[idx];
  }

  // Institution Metrics
  public getInstitutionMetrics(): any {
    const students = this.data.users.filter((u) => u.role === 'STUDENT');
    const faculty = this.data.users.filter((u) => u.role === 'FACULTY');
    const verifiedStudents = students.filter((u) => u.verified).length;
    const verifiedFaculty = faculty.filter((u) => u.verified).length;
    const activeProjects = (this.data.opportunities || []).filter((p) => p.status !== 'COMPLETED').length;
    const collaborations = (this.data.requests || []).filter((r) => r.status === 'ACCEPTED').length;
    
    // Cross department collaborations calculation
    const crossDeptCollaborations = (this.data.opportunities || []).filter((p) => {
      const ownerId = p.creatorId || p.createdBy;
      const creator = ownerId ? this.getUserById(ownerId) : undefined;
      if (!creator || !p.members || p.members.length === 0) return false;
      return p.members.some((mId) => {
        const member = this.getUserById(mId);
        return member && member.department !== creator.department;
      });
    }).length;

    const researchOpportunities = (this.data.researchOpportunities || []).length;
    const events = (this.data.events || []).length;

    const departmentDistribution = (this.data.departments || []).map((d) => ({
      name: d.name,
      code: d.code,
      count: d.studentCount,
      facultyCount: d.facultyCount,
      activeProjects: d.activeProjects,
      collaborationIndex: d.collaborationIndex,
    }));

    const collaborationTrends = [
      { month: 'Nov', collaborations: 14, crossDept: 6 },
      { month: 'Dec', collaborations: 21, crossDept: 11 },
      { month: 'Jan', collaborations: 32, crossDept: 18 },
      { month: 'Feb', collaborations: 45, crossDept: 29 },
      { month: 'Mar', collaborations: 58, crossDept: 38 },
    ];

    const popularSkills = [
      { skill: 'Python / AI', demand: 94 },
      { skill: 'React & TypeScript', demand: 89 },
      { skill: 'Embedded IoT / Robotics', demand: 82 },
      { skill: 'UI/UX Design Systems', demand: 76 },
      { skill: 'Data Science & PyTorch', demand: 73 },
      { skill: 'Cloud & System Design', demand: 68 },
    ];

    return {
      totalStudents: students.length > 10 ? students.length : 1530,
      totalFaculty: faculty.length > 5 ? faculty.length : 110,
      verifiedStudents: verifiedStudents > 5 ? verifiedStudents : 1420,
      verifiedFaculty: verifiedFaculty > 2 ? verifiedFaculty : 98,
      activeProjects: Math.max(activeProjects, 86),
      activeCollaborations: Math.max(collaborations, 142),
      crossDepartmentCollaborations: Math.max(crossDeptCollaborations, 68),
      researchOpportunities: Math.max(researchOpportunities, 12),
      events: Math.max(events, 16),
      participationRate: 84,
      departmentDistribution,
      collaborationTrends,
      popularSkills,
    };
  }

  // ==========================================================
  // FACULTY COUNSELLING & STUDENT MONITORING MODULE
  // ==========================================================

  public seedCounsellingModule() {
    let modified = false;
    const now = new Date();
    const isoNow = now.toISOString();

    if (!this.data.counsellingConfig) {
      this.data.counsellingConfig = { maxStudentsPerProfessor: 15 };
      modified = true;
    }

    // Ensure existing core students have valid VTU USNs and GPAs
    const coreUsnMap: Record<string, { usn: string; gpa: number; semester: number; degreeLevel: 'UG' | 'PG'; program: string }> = {
      usr_akash: { usn: '1RV21CS089', gpa: 9.15, semester: 7, degreeLevel: 'UG', program: 'B.E. Computer Science & Engineering' },
      usr_priya: { usn: '1RV22DS014', gpa: 9.42, semester: 5, degreeLevel: 'UG', program: 'B.Des Interaction & UI/UX Design' },
      usr_rahul: { usn: '1RV21ME102', gpa: 8.65, semester: 7, degreeLevel: 'UG', program: 'B.E. Mechanical Engineering' },
      usr_ananya: { usn: '1RV23MB033', gpa: 8.88, semester: 3, degreeLevel: 'PG', program: 'MBA Tech Management' },
      usr_vivek: { usn: '1RV22EC077', gpa: 8.94, semester: 5, degreeLevel: 'UG', program: 'B.E. Electronics & Communication' },
      usr_sneha: { usn: '1RV22CS210', gpa: 9.08, semester: 5, degreeLevel: 'UG', program: 'B.E. Computer Science & Engineering' },
      usr_arjun: { usn: '1RV21CV045', gpa: 8.12, semester: 7, degreeLevel: 'UG', program: 'B.E. Civil Engineering' },
      usr_meera: { usn: '1RV21BT019', gpa: 9.35, semester: 7, degreeLevel: 'UG', program: 'B.E. Biotechnology & Bioinformatics' },
    };

    this.data.users.forEach((u) => {
      if (coreUsnMap[u.id]) {
        if (!u.usn || !u.usn.startsWith('1RV')) {
          u.usn = coreUsnMap[u.id].usn;
          u.studentId = coreUsnMap[u.id].usn;
          modified = true;
        }
        if (!u.gpa) {
          u.gpa = coreUsnMap[u.id].gpa;
          modified = true;
        }
        if (!u.semester) {
          u.semester = coreUsnMap[u.id].semester;
          modified = true;
        }
        if (!u.degreeLevel) {
          u.degreeLevel = coreUsnMap[u.id].degreeLevel;
          u.program = coreUsnMap[u.id].program;
          modified = true;
        }
      }
    });

    // Seed additional RVCE students so professors have realistic ~12-15 student counselling cohorts + unassigned students
    const extraStudents: Partial<User>[] = [
      { id: 'usr_stu_rohan', name: 'Rohan Nadkarni', email: 'rohan.nadkarni@rvce.edu.in', usn: '1RV21CS104', department: 'Computer Science', year: 4, semester: 7, gpa: 7.45, skills: ['Java', 'Spring Boot', 'MySQL', 'Docker'], interests: ['Backend Engineering', 'Cloud Native'], bio: 'Final year CSE student building distributed backend microservices.' },
      { id: 'usr_stu_kavya', name: 'Kavya Hegde', email: 'kavya.hegde@rvce.edu.in', usn: '1RV22CS056', department: 'Computer Science', year: 3, semester: 5, gpa: 9.28, skills: ['Python', 'TensorFlow', 'Computer Vision', 'React'], interests: ['Medical Imaging AI', 'Deep Learning'], bio: 'Undergraduate researcher working on retinal scan diagnostics.' },
      { id: 'usr_stu_aditya', name: 'Aditya Kulkarni', email: 'aditya.k@rvce.edu.in', usn: '1RV22CS018', department: 'Computer Science', year: 3, semester: 5, gpa: 6.82, skills: ['C++', 'Data Structures', 'JavaScript', 'Node.js'], interests: ['Competitive Programming', 'Gaming'], bio: 'Passionate about algorithms and low-latency game servers.' },
      { id: 'usr_stu_nikhil', name: 'Nikhil Gowda', email: 'nikhil.gowda@rvce.edu.in', usn: '1RV23CS091', department: 'Computer Science', year: 2, semester: 3, gpa: 8.54, skills: ['TypeScript', 'Next.js', 'Tailwind CSS', 'PostgreSQL'], interests: ['Full Stack Web', 'Open Source'], bio: 'Sophomore developer contributing to campus developer tools.' },
      { id: 'usr_stu_shreya', name: 'Shreya Pai', email: 'shreya.pai@rvce.edu.in', usn: '1RV21CS142', department: 'Computer Science', year: 4, semester: 7, gpa: 8.95, skills: ['Rust', 'Cryptography', 'Zero Knowledge Proofs', 'Solidity'], interests: ['Cybersecurity', 'Applied Cryptography'], bio: 'Security researcher focusing on verifiable computation.' },
      { id: 'usr_stu_varun', name: 'Varun Bhat', email: 'varun.bhat@rvce.edu.in', usn: '1RV23CS115', department: 'Computer Science', year: 2, semester: 3, gpa: 7.18, skills: ['Python', 'Flask', 'SQL', 'Linux'], interests: ['Network Security', 'DevOps'], bio: 'Exploring Linux kernel internals and automated infrastructure.' },
      { id: 'usr_stu_tanvi', name: 'Tanvi Joshi', email: 'tanvi.joshi@rvce.edu.in', usn: '1RV22CS167', department: 'Computer Science', year: 3, semester: 5, gpa: 8.76, skills: ['PyTorch', 'NLP', 'LangChain', 'FastAPI'], interests: ['Generative AI', 'Multilingual LLMs'], bio: 'Building Indic language NLP pipelines and RAG assistants.' },
      { id: 'usr_stu_prateek', name: 'Prateek Shetty', email: 'prateek.shetty@rvce.edu.in', usn: '1RV21CS129', department: 'Computer Science', year: 4, semester: 7, gpa: 8.34, skills: ['Go', 'Kubernetes', 'Prometheus', 'gRPC'], interests: ['Cloud Infrastructure', 'SRE'], bio: 'Cloud native enthusiast interning in platform engineering.' },
      { id: 'usr_stu_ishita', name: 'Ishita Menon', email: 'ishita.menon@rvce.edu.in', usn: '1RV23CS044', department: 'Computer Science', year: 2, semester: 3, gpa: 9.51, skills: ['React Native', 'Swift', 'Firebase', 'Figma'], interests: ['Mobile Health Apps', 'HCI'], bio: 'Building cross-platform mobile experiences for student wellness.' },
      { id: 'usr_stu_siddharth', name: 'Siddharth Nair', email: 'siddharth.nair@rvce.edu.in', usn: '1RV22CS188', department: 'Computer Science', year: 3, semester: 5, gpa: 6.45, skills: ['HTML/CSS', 'JavaScript', 'React', 'MongoDB'], interests: ['Web Development', 'UI Engineering'], bio: 'Frontend developer working on improving academic consistency.' },

      // MCA Cohort for Dr. Andhe Dharani
      { id: 'usr_stu_kiran', name: 'Kiran Kumar R', email: 'kirankumar.mca@rvce.edu.in', usn: '1RV23MC012', degreeLevel: 'PG', program: 'Master of Computer Applications (MCA)', department: 'Master of Computer Applications (MCA)', year: 2, semester: 3, gpa: 8.92, skills: ['Java', 'Spring Cloud', 'AWS', 'React', 'Microservices'], interests: ['Enterprise Architecture', 'Cloud Computing'], bio: 'MCA student researching cloud-native enterprise resource systems.' },
      { id: 'usr_stu_deepika', name: 'Deepika Murthy', email: 'deepika.mca@rvce.edu.in', usn: '1RV23MC027', degreeLevel: 'PG', program: 'Master of Computer Applications (MCA)', department: 'Master of Computer Applications (MCA)', year: 2, semester: 3, gpa: 9.34, skills: ['Python', 'Data Analytics', 'PowerBI', 'Machine Learning', 'SQL'], interests: ['Predictive Analytics', 'FinTech'], bio: 'Focusing on financial fraud detection using ensemble ML models.' },
      { id: 'usr_stu_harish', name: 'Harish V', email: 'harish.mca@rvce.edu.in', usn: '1RV24MC008', degreeLevel: 'PG', program: 'Master of Computer Applications (MCA)', department: 'Master of Computer Applications (MCA)', year: 1, semester: 1, gpa: 7.25, skills: ['Node.js', 'Express', 'PostgreSQL', 'Docker'], interests: ['Backend Systems', 'API Security'], bio: 'First-year MCA student building secure REST and GraphQL APIs.' },
      { id: 'usr_stu_pooja', name: 'Pooja Kamath', email: 'pooja.mca@rvce.edu.in', usn: '1RV23MC041', degreeLevel: 'PG', program: 'Master of Computer Applications (MCA)', department: 'Master of Computer Applications (MCA)', year: 2, semester: 3, gpa: 8.68, skills: ['Flutter', 'Dart', 'Firebase', 'GraphQL'], interests: ['Cross-Platform Mobile', 'Extended Reality (XR)'], bio: 'Member of the RVCE XR Center building immersive mobile apps.' },
      { id: 'usr_stu_manoj', name: 'Manoj Prabhakar', email: 'manoj.mca@rvce.edu.in', usn: '1RV24MC019', degreeLevel: 'PG', program: 'Master of Computer Applications (MCA)', department: 'Master of Computer Applications (MCA)', year: 1, semester: 1, gpa: 6.95, skills: ['Python', 'Django', 'React', 'Git'], interests: ['Full Stack Web', 'DevOps'], bio: 'MCA student passionate about rapid web application prototyping.' },
      { id: 'usr_stu_divya', name: 'Divya Srinivas', email: 'divya.mca@rvce.edu.in', usn: '1RV23MC055', degreeLevel: 'PG', program: 'Master of Computer Applications (MCA)', department: 'Master of Computer Applications (MCA)', year: 2, semester: 3, gpa: 9.12, skills: ['Cybersecurity', 'Penetration Testing', 'Python', 'SIEM'], interests: ['Zero-Trust Security', 'Cloud Compliance'], bio: 'Researching automated vulnerability scanning for enterprise clouds.' },

      // Additional Unassigned Students across departments (for Admin Allocation & Auto-Distribute testing)
      { id: 'usr_stu_ayush', name: 'Ayush Singhania', email: 'ayush.ece@rvce.edu.in', usn: '1RV22EC112', department: 'ECE', year: 3, semester: 5, gpa: 8.48, skills: ['Verilog', 'FPGA', 'VLSI Design', 'Embedded C'], interests: ['Hardware Accelerators', 'RISC-V'], bio: 'Designing custom RISC-V neural network accelerators on FPGA.' },
      { id: 'usr_stu_neha', name: 'Neha Deshpande', email: 'neha.des@rvce.edu.in', usn: '1RV23DS029', department: 'Design', year: 2, semester: 3, gpa: 9.05, skills: ['Figma', 'Blender 3D', 'Motion Design', 'Design Research'], interests: ['3D Spatial Interfaces', 'AR/VR UX'], bio: 'Exploring spatial UI patterns for educational simulations.' },
      { id: 'usr_stu_karthik', name: 'Karthik Reddy', email: 'karthik.mech@rvce.edu.in', usn: '1RV22ME064', department: 'Mechanical', year: 3, semester: 5, gpa: 7.88, skills: ['ANSYS', 'SolidWorks', 'ROS2', 'Python'], interests: ['Mechatronics', 'UAV Design'], bio: 'Working on autonomous quadcopter airframes and thermal management.' },
      { id: 'usr_stu_ritika', name: 'Ritika Agarwal', email: 'ritika.cse@rvce.edu.in', usn: '1RV23CS152', department: 'Computer Science', year: 2, semester: 3, gpa: 8.82, skills: ['React', 'TypeScript', 'Python', 'Data Visualization'], interests: ['EdTech', 'Human-Centered AI'], bio: 'Building interactive algorithm visualizers for engineering students.' },
    ];

    const defaultStudentHash = bcryptjs.hashSync('Student@123', 10);
    extraStudents.forEach((es) => {
      if (!this.data.users.some((u) => u.id === es.id || u.usn === es.usn)) {
        const seedName = encodeURIComponent((es.name || 'Student').replace(/[^a-zA-Z0-9]/g, ''));
        const newStudent: User = {
          id: es.id!,
          name: es.name!,
          email: es.email!,
          institutionId: 'inst_rvce',
          studentId: es.usn!,
          usn: es.usn!,
          degreeLevel: es.degreeLevel || 'UG',
          program: es.program || `B.E. ${es.department}`,
          department: es.department!,
          year: es.year || 3,
          semester: es.semester || 5,
          gpa: es.gpa || 8.5,
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${seedName}&backgroundColor=b6e3f4,ffd5dc,c0aede,ffdfbf`,
          bio: es.bio || 'RVCE student collaborating on interdisciplinary projects.',
          skills: es.skills || ['Python', 'React'],
          interests: es.interests || ['Innovation', 'Research'],
          languages: ['English', 'Kannada', 'Hindi'],
          availability: 'AVAILABLE',
          verified: true,
          verificationStatus: 'VERIFIED',
          role: 'STUDENT',
          status: 'ACTIVE',
          lastSeen: isoNow,
          createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
          updatedAt: isoNow,
          stats: {
            completedProjects: 2,
            collaborationCount: 4,
            rating: 4.8,
            reviewCount: 3,
          },
        };
        (newStudent as any).passwordHash = defaultStudentHash;
        this.data.users.push(newStudent);
        modified = true;
      }
    });

    // Seed Counselling Assignments if empty
    if (!this.data.counsellingAssignments || this.data.counsellingAssignments.length === 0) {
      const raoStudents = [
        'usr_akash',
        'usr_sneha',
        'usr_stu_rohan',
        'usr_stu_kavya',
        'usr_stu_aditya',
        'usr_stu_nikhil',
        'usr_stu_shreya',
        'usr_stu_varun',
        'usr_stu_tanvi',
        'usr_stu_prateek',
        'usr_stu_ishita',
        'usr_stu_siddharth',
      ]; // 12 students assigned to Dr. Rajeshwar Rao (capacity 15)

      const dharaniStudents = [
        'usr_stu_kiran',
        'usr_stu_deepika',
        'usr_stu_harish',
        'usr_stu_pooja',
        'usr_stu_manoj',
        'usr_stu_divya',
      ]; // 6 MCA students assigned to Dr. Andhe Dharani (capacity 15)

      const ramanStudents = [
        'usr_priya',
        'usr_rahul',
        'usr_ananya',
        'usr_vivek',
        'usr_meera',
      ]; // 5 interdisciplinary students assigned to Dr. Sunita Raman (capacity 15)
      // Note: usr_arjun, usr_stu_ayush, usr_stu_neha, usr_stu_karthik, usr_stu_ritika (5 students) are left UNASSIGNED so Admin can test allocation!

      const assignments: CounsellingAssignment[] = [];

      const createInitialAssignment = (studentId: string, profId: string, profName: string, daysAgo: number) => {
        const stu = this.data.users.find((u) => u.id === studentId);
        if (!stu) return;
        const assignedTime = new Date(Date.now() - daysAgo * 86400000).toISOString();
        assignments.push({
          id: `casgn_${studentId}`,
          institutionId: 'inst_rvce',
          studentId,
          professorId: profId,
          department: stu.department,
          status: 'ACTIVE',
          assignedBy: 'usr_principal',
          assignedByName: 'Dr. H. V. Venkatesh',
          assignedAt: assignedTime,
          updatedAt: assignedTime,
          notes: 'Standard academic year faculty counselling cohort allocation.',
          history: [
            {
              id: `chist_${studentId}_1`,
              studentId,
              studentName: stu.name,
              newProfessorId: profId,
              newProfessorName: profName,
              assignedById: 'usr_principal',
              assignedByName: 'Dr. H. V. Venkatesh',
              action: 'ASSIGNED',
              reason: 'Initial departmental counselling allocation (Academic Year 2026-27)',
              timestamp: assignedTime,
            },
          ],
        });
      };

      raoStudents.forEach((sid, idx) => createInitialAssignment(sid, 'usr_prof_rao', 'Dr. Rajeshwar Rao', 45 - idx));
      dharaniStudents.forEach((sid, idx) => createInitialAssignment(sid, 'usr_prof_dharani', 'Dr. Andhe Dharani', 40 - idx));
      ramanStudents.forEach((sid, idx) => createInitialAssignment(sid, 'usr_prof_raman', 'Dr. Sunita Raman', 38 - idx));

      this.data.counsellingAssignments = assignments;
      modified = true;
    }

    // Seed StudentProgress for all students if missing
    if (!this.data.studentProgress) {
      this.data.studentProgress = [];
    }

    const allStudents = this.data.users.filter((u) => u.role === 'STUDENT');
    const progressProfiles: Record<string, Partial<StudentProgress>> = {
      usr_akash: {
        cgpa: 9.15,
        attendancePercentage: 91,
        activeBacklogs: 0,
        academicStanding: 'EXCELLENT',
        requiresFollowUp: false,
        lastCounsellingDate: new Date(Date.now() - 8 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Placement / Industry',
          targetRoles: ['Senior AI Systems Engineer', 'Full-Stack Product Architect', 'Founding Engineer'],
          targetCompaniesOrUniversities: ['Google', 'Microsoft Research', 'Atlassian', 'Stripe'],
          shortTermGoal: 'Publish research paper on multi-agent collaboration & complete capstone project UniNav.',
          longTermGoal: 'Lead distributed AI infrastructure engineering or build a venture-backed developer tool startup.',
          preparationProgress: 86,
        },
        achievements: [
          'Winner - Smart India Hackathon (National Finale)',
          'Best Undergraduate Research Prototype Award - RVCE CISSS CoE',
          'Published 4 full-stack open source campus platforms',
        ],
        confidentialFacultyAssessment: 'Exceptional technical maturity and leadership. Ready for Tier-1 R&D roles. Encourage him to file a provisional patent for the UniNav spatial wayfinding engine before semester end.',
      },
      usr_sneha: {
        cgpa: 9.08,
        attendancePercentage: 87,
        activeBacklogs: 0,
        academicStanding: 'EXCELLENT',
        requiresFollowUp: false,
        lastCounsellingDate: new Date(Date.now() - 12 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 18 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Placement / Industry',
          targetRoles: ['Site Reliability Engineer', 'Cloud Infrastructure Architect', 'DevSecOps Lead'],
          targetCompaniesOrUniversities: ['AWS', 'Cloudflare', 'Datadog', 'HashiCorp'],
          shortTermGoal: 'Complete CKS (Certified Kubernetes Security Specialist) certification.',
          longTermGoal: 'Architect planet-scale fault-tolerant cloud platforms.',
          preparationProgress: 82,
        },
        achievements: ['CNCF Certified Kubernetes Application Developer (CKAD)', 'Lead Organizer - RVCE Cloud Native Day'],
        confidentialFacultyAssessment: 'Strong systems fundamentals. Balancing multiple external DevOps internships—remind her to keep theory subject attendance safely above 85%.',
      },
      usr_stu_rohan: {
        cgpa: 7.45,
        attendancePercentage: 72,
        activeBacklogs: 1,
        academicStanding: 'WARNING',
        requiresFollowUp: true,
        followUpReason: 'Attendance in Compiler Design (68%) fell below mandatory 75% threshold; 1 active backlog in Theory of Computation.',
        lastCounsellingDate: new Date(Date.now() - 15 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Placement / Industry',
          targetRoles: ['Backend Developer', 'Java Microservices Engineer'],
          targetCompaniesOrUniversities: ['Oracle', 'SAP Labs', 'Cisco'],
          shortTermGoal: 'Clear Theory of Computation makeup exam and raise attendance above 80%.',
          longTermGoal: 'Become a senior backend architect in enterprise fintech.',
          preparationProgress: 54,
        },
        achievements: ['Finalist - RVCE CodeSprint 2025'],
        confidentialFacultyAssessment: 'Rohan is strong in practical Java coding but struggled with health issues in September causing missed morning lectures. Needs weekly bi-weekly check-in until attendance crosses 78%.',
      },
      usr_stu_aditya: {
        cgpa: 6.82,
        attendancePercentage: 69,
        activeBacklogs: 2,
        academicStanding: 'PROBATION',
        requiresFollowUp: true,
        followUpReason: 'Low attendance (69%) and 2 active backlogs requiring structured academic recovery plan.',
        lastCounsellingDate: new Date(Date.now() - 22 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0], // Overdue follow-up!
        careerGoals: {
          primaryTrack: 'Placement / Industry',
          targetRoles: ['Software Development Engineer', 'Game Engine Programmer'],
          targetCompaniesOrUniversities: ['Ubisoft', 'EA', 'Razorpay'],
          shortTermGoal: 'Clear both backlogs in upcoming supplementary exams and attend remedial tutorials.',
          longTermGoal: 'Build high-performance C++ simulation and game systems.',
          preparationProgress: 42,
        },
        achievements: ['Top 5% on Codeforces Campus Leaderboard'],
        confidentialFacultyAssessment: 'Spends late nights on competitive programming contests and misses 8:30 AM classes. Placed on structured attendance monitoring; paired with peer study group.',
      },
      usr_stu_siddharth: {
        cgpa: 6.45,
        attendancePercentage: 74,
        activeBacklogs: 1,
        academicStanding: 'WARNING',
        requiresFollowUp: true,
        followUpReason: 'CGPA below 6.75 placement cutoff; needs academic mentoring for CIE-2 assessments.',
        lastCounsellingDate: new Date(Date.now() - 19 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Placement / Industry',
          targetRoles: ['Frontend Engineer', 'UI Developer'],
          targetCompaniesOrUniversities: ['Swiggy', 'Freshworks', 'Zoho'],
          shortTermGoal: 'Achieve >8.0 SGPA this semester to push cumulative CGPA above 7.0.',
          longTermGoal: 'Full-stack product engineer.',
          preparationProgress: 48,
        },
        achievements: ['Built UI for RVCE Cultural Fest 8th Mile Portal'],
        confidentialFacultyAssessment: 'Capable frontend developer who loses focus in math-heavy courses. Recommended faculty tutorial slots on Wednesdays.',
      },
      usr_stu_varun: {
        cgpa: 7.18,
        attendancePercentage: 76,
        activeBacklogs: 0,
        academicStanding: 'WARNING',
        requiresFollowUp: true,
        followUpReason: 'Borderline attendance (76%) in Operating Systems & Computer Networks.',
        lastCounsellingDate: new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Higher Studies (MS / M.Tech)',
          targetRoles: ['Network Security Researcher', 'Systems Engineer'],
          targetCompaniesOrUniversities: ['TU Munich', 'ETH Zurich', 'Georgia Tech'],
          shortTermGoal: 'Improve GPA to 8.0+ and publish a workshop paper in network telemetry.',
          longTermGoal: 'Pursue MS in Systems & Network Security.',
          preparationProgress: 60,
        },
        achievements: ['2nd Place - RVCE CTF Cybersecurity Challenge'],
        confidentialFacultyAssessment: 'Needs consistent lecture attendance and structured GRE/GATE preparation timeline.',
      },
      usr_stu_kiran: {
        cgpa: 8.92,
        attendancePercentage: 93,
        activeBacklogs: 0,
        academicStanding: 'EXCELLENT',
        requiresFollowUp: false,
        lastCounsellingDate: new Date(Date.now() - 6 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Placement / Industry',
          targetRoles: ['Cloud Solutions Architect', 'Java Enterprise Developer'],
          targetCompaniesOrUniversities: ['IBM ISL', 'Morgan Stanley', 'Walmart Global Tech'],
          shortTermGoal: 'Complete AWS Solutions Architect Associate & MCA Capstone Phase 1.',
          longTermGoal: 'Lead cloud modernization architecture for enterprise banking.',
          preparationProgress: 88,
        },
        achievements: ['Class Representative - MCA Batch 2025-27', 'AWS Cloud Practitioner Certified'],
        confidentialFacultyAssessment: 'Very proactive MCA scholar. Guiding his Cisco-RVCE IoT CoE internship.',
      },
      usr_stu_harish: {
        cgpa: 7.25,
        attendancePercentage: 73,
        activeBacklogs: 1,
        academicStanding: 'WARNING',
        requiresFollowUp: true,
        followUpReason: 'First-semester transition support needed; attendance at 73% in Advanced DBMS.',
        lastCounsellingDate: new Date(Date.now() - 10 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Placement / Industry',
          targetRoles: ['Backend Node.js Engineer', 'Database Administrator'],
          targetCompaniesOrUniversities: ['Infosys Finacle', 'Dell Technologies', 'PhonePe'],
          shortTermGoal: 'Clear DBMS internal remedial test and bring attendance above 85%.',
          longTermGoal: 'Senior Backend Systems Engineer.',
          preparationProgress: 52,
        },
        achievements: ['Active Member - MCA Coding Club'],
        confidentialFacultyAssessment: 'Coming from a non-CS undergraduate background, Harish needed extra support in data structures and DBMS. Assigned peer buddy Kiran.',
      },
      usr_priya: {
        cgpa: 9.42,
        attendancePercentage: 95,
        activeBacklogs: 0,
        academicStanding: 'EXCELLENT',
        requiresFollowUp: false,
        lastCounsellingDate: new Date(Date.now() - 5 * 86400000).toISOString().split('T')[0],
        nextFollowUpDate: new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0],
        careerGoals: {
          primaryTrack: 'Higher Studies (MS / M.Tech)',
          targetRoles: ['Staff Product Designer', 'HCI Design Researcher'],
          targetCompaniesOrUniversities: ['Carnegie Mellon University (MHCI)', 'Royal College of Art', 'Figma', 'Apple'],
          shortTermGoal: 'Submit first-author HCI accessibility paper to ACM CHI Student Research Competition.',
          longTermGoal: 'Lead inclusive spatial computing design systems.',
          preparationProgress: 92,
        },
        achievements: ['Adobe Design Achievement Semifinalist', 'UX Lead for 3 Cross-Department RVCE Projects'],
        confidentialFacultyAssessment: 'Outstanding design portfolio. Writing her strong Letter of Recommendation for CMU MHCI.',
      },
    };

    allStudents.forEach((stu, index) => {
      if (!this.data.studentProgress!.some((sp) => sp.studentId === stu.id)) {
        const custom = progressProfiles[stu.id] || {};
        const cgpa = custom.cgpa ?? stu.gpa ?? Number((7.8 + (index % 16) * 0.1).toFixed(2));
        const att = custom.attendancePercentage ?? (cgpa >= 8.5 ? 89 + (index % 8) : cgpa < 7.2 ? 71 + (index % 5) : 82 + (index % 7));
        const backlogs = custom.activeBacklogs ?? (cgpa < 7.0 ? 1 : 0);
        const standing = custom.academicStanding ?? (cgpa >= 8.8 && att >= 85 ? 'EXCELLENT' : att < 75 || backlogs > 0 ? 'WARNING' : 'GOOD');
        const reqFollowUp = custom.requiresFollowUp ?? (standing === 'WARNING' || standing === 'PROBATION' || att < 78);

        const deptPrefix = stu.department.substring(0, 2).toUpperCase();
        const progressRecord: StudentProgress = {
          id: `sprog_${stu.id}`,
          institutionId: 'inst_rvce',
          studentId: stu.id,
          cgpa,
          semesterSGPAs: [
            { semester: 1, sgpa: Number(Math.min(10, Math.max(6.0, cgpa - 0.25)).toFixed(2)), creditsEarned: 20, backlogs: 0 },
            { semester: 2, sgpa: Number(Math.min(10, Math.max(6.0, cgpa - 0.1)).toFixed(2)), creditsEarned: 20, backlogs: 0 },
            { semester: 3, sgpa: Number(Math.min(10, Math.max(6.0, cgpa + 0.05)).toFixed(2)), creditsEarned: 22, backlogs: 0 },
            { semester: 4, sgpa: Number(Math.min(10, Math.max(6.0, cgpa + 0.15)).toFixed(2)), creditsEarned: 22, backlogs: backlogs },
          ],
          attendancePercentage: att,
          subjectAttendance: [
            { courseCode: `21${deptPrefix}51`, courseName: 'Core Systems & Architecture', attendedClasses: Math.round(42 * (att / 100)), totalClasses: 42, percentage: att },
            { courseCode: `21${deptPrefix}52`, courseName: 'Algorithms & Modeling Lab', attendedClasses: Math.min(38, Math.round(38 * ((att + 4) / 100))), totalClasses: 38, percentage: Math.min(100, att + 4) },
            { courseCode: `21${deptPrefix}53`, courseName: 'Database & Distributed Systems', attendedClasses: Math.round(40 * ((att - 3) / 100)), totalClasses: 40, percentage: Math.max(60, att - 3) },
            { courseCode: `21${deptPrefix}54`, courseName: 'Interdisciplinary Elective', attendedClasses: Math.min(36, Math.round(36 * ((att + 2) / 100))), totalClasses: 36, percentage: Math.min(100, att + 2) },
          ],
          activeBacklogs: backlogs,
          academicStanding: standing,
          requiresFollowUp: reqFollowUp,
          followUpReason: custom.followUpReason || (reqFollowUp ? 'Scheduled academic & attendance review required.' : undefined),
          lastCounsellingDate: custom.lastCounsellingDate || new Date(Date.now() - (10 + (index % 15)) * 86400000).toISOString().split('T')[0],
          nextFollowUpDate: custom.nextFollowUpDate || new Date(Date.now() + (7 + (index % 14)) * 86400000).toISOString().split('T')[0],
          careerGoals: custom.careerGoals || {
            primaryTrack: index % 3 === 0 ? 'Higher Studies (MS / M.Tech)' : 'Placement / Industry',
            targetRoles: stu.skills.slice(0, 2).map((s) => `${s} Specialist`),
            targetCompaniesOrUniversities: ['Cisco', 'Bosch', 'SAP Labs', 'IISc Bangalore'],
            shortTermGoal: 'Maintain >8.5 SGPA and complete an interdisciplinary CoE research project.',
            longTermGoal: 'Secure a core R&D engineering role or admission to a top graduate program.',
            preparationProgress: 70 + (index % 20),
          },
          achievements: custom.achievements || [
            `Active Contributor - ${stu.department} Innovation Cell`,
            'Completed RVCE Skill Verification Track',
          ],
          confidentialFacultyAssessment:
            custom.confidentialFacultyAssessment ||
            `Student is demonstrating steady progress in ${stu.department}. Encourage deeper participation in Centre of Excellence projects.`,
          updatedBy: 'usr_prof_rao',
          updatedAt: isoNow,
        };

        this.data.studentProgress!.push(progressRecord);
        modified = true;
      }
    });

    // Seed Counselling Sessions if empty
    if (!this.data.counsellingSessions || this.data.counsellingSessions.length === 0) {
      this.data.counsellingSessions = [
        {
          id: 'csess_1',
          institutionId: 'inst_rvce',
          assignmentId: 'casgn_usr_akash',
          studentId: 'usr_akash',
          studentName: 'Akash Bhagoji',
          studentUsn: '1RV21CS089',
          studentDepartment: 'Computer Science',
          studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AkashBhagoji&backgroundColor=b6e3f4',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          professorDepartment: 'Computer Science',
          professorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
          date: new Date(Date.now() - 8 * 86400000).toISOString().split('T')[0],
          time: '14:30',
          durationMinutes: 30,
          sessionType: 'Research & Project Mentoring',
          mode: 'In-Person',
          locationOrLink: 'Machine Intelligence Lab 402, CSE Block',
          status: 'COMPLETED',
          requestedBy: 'FACULTY',
          agenda: 'Mid-semester academic review, UniNav AR wayfinding architecture & placement readiness.',
          summary: 'Reviewed 7th semester academic progress (9.15 CGPA, 91% attendance). Discussed scaling the WebSocket telemetry pipeline for UniNav and preparing the IEEE conference manuscript draft.',
          confidentialNotes: 'CONFIDENTIAL: Akash is among the top 2% of the batch. Recommended him directly to the CISSS Centre of Excellence fellowship committee for funded hardware grant.',
          followUpRequirements: 'Submit IEEE paper draft abstract and system architecture diagram before next session.',
          nextMeetingDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
          createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 8 * 86400000).toISOString(),
        },
        {
          id: 'csess_2',
          institutionId: 'inst_rvce',
          assignmentId: 'casgn_usr_akash',
          studentId: 'usr_akash',
          studentName: 'Akash Bhagoji',
          studentUsn: '1RV21CS089',
          studentDepartment: 'Computer Science',
          studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AkashBhagoji&backgroundColor=b6e3f4',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          professorDepartment: 'Computer Science',
          professorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
          date: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
          time: '15:00',
          durationMinutes: 30,
          sessionType: 'Career & Placement Guidance',
          mode: 'In-Person',
          locationOrLink: 'Faculty Cabin 402, CSE Block',
          status: 'PENDING',
          requestedBy: 'FACULTY',
          agenda: 'Review resume for Tier-1 R&D roles and finalize CoE research publication submission.',
          createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        },
        {
          id: 'csess_3',
          institutionId: 'inst_rvce',
          assignmentId: 'casgn_usr_stu_rohan',
          studentId: 'usr_stu_rohan',
          studentName: 'Rohan Nadkarni',
          studentUsn: '1RV21CS104',
          studentDepartment: 'Computer Science',
          studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=RohanNadkarni&backgroundColor=b6e3f4',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          professorDepartment: 'Computer Science',
          professorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
          date: new Date(Date.now() - 15 * 86400000).toISOString().split('T')[0],
          time: '11:00',
          durationMinutes: 45,
          sessionType: 'Attendance Follow-up',
          mode: 'In-Person',
          locationOrLink: 'Faculty Cabin 402, CSE Block',
          status: 'COMPLETED',
          requestedBy: 'FACULTY',
          agenda: 'Mandatory counselling regarding 72% attendance and Theory of Computation backlog.',
          summary: 'Reviewed medical certificates from September viral fever. Formulated a 3-week attendance recovery plan and enrolled Rohan in evening remedial classes for Theory of Computation.',
          confidentialNotes: 'CONFIDENTIAL: Student was anxious about placement eligibility due to the 1 active backlog. Reassured him and spoke with the Compiler Design course instructor to allow make-up lab sessions.',
          followUpRequirements: 'Attend 100% of lectures for the next 15 working days and submit remedial assignment #2.',
          nextMeetingDate: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
          createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 15 * 86400000).toISOString(),
        },
        {
          id: 'csess_4',
          institutionId: 'inst_rvce',
          assignmentId: 'casgn_usr_stu_rohan',
          studentId: 'usr_stu_rohan',
          studentName: 'Rohan Nadkarni',
          studentUsn: '1RV21CS104',
          studentDepartment: 'Computer Science',
          studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=RohanNadkarni&backgroundColor=b6e3f4',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          professorDepartment: 'Computer Science',
          professorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
          date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
          time: '16:00',
          durationMinutes: 30,
          sessionType: 'Attendance Follow-up',
          mode: 'In-Person',
          locationOrLink: 'Faculty Cabin 402, CSE Block',
          status: 'PENDING',
          requestedBy: 'FACULTY',
          agenda: 'Bi-weekly attendance verification and CIE-2 preparation check.',
          createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        },
        {
          id: 'csess_5',
          institutionId: 'inst_rvce',
          assignmentId: 'casgn_usr_sneha',
          studentId: 'usr_sneha',
          studentName: 'Sneha Kulkarni',
          studentUsn: '1RV22CS210',
          studentDepartment: 'Computer Science',
          studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=SnehaKulkarni&backgroundColor=ffd5dc',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          professorDepartment: 'Computer Science',
          professorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrRajeshwarRao&backgroundColor=d1d4f9',
          date: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
          time: '14:00',
          durationMinutes: 30,
          sessionType: 'Academic Review',
          mode: 'Online / Video',
          locationOrLink: 'Google Meet (rvce-counselling-rao)',
          status: 'REQUESTED',
          requestedBy: 'STUDENT',
          agenda: 'Requesting NOC approval and credit mapping for upcoming Cloud Native Summer Fellowship.',
          createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
        },
        {
          id: 'csess_6',
          institutionId: 'inst_rvce',
          assignmentId: 'casgn_usr_stu_kiran',
          studentId: 'usr_stu_kiran',
          studentName: 'Kiran Kumar R',
          studentUsn: '1RV23MC012',
          studentDepartment: 'Master of Computer Applications (MCA)',
          studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=KiranKumarR&backgroundColor=b6e3f4',
          professorId: 'usr_prof_dharani',
          professorName: 'Dr. Andhe Dharani',
          professorDepartment: 'Master of Computer Applications (MCA)',
          professorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrAndheDharani&backgroundColor=b6e3f4',
          date: new Date(Date.now() - 6 * 86400000).toISOString().split('T')[0],
          time: '11:30',
          durationMinutes: 30,
          sessionType: 'Research & Project Mentoring',
          mode: 'In-Person',
          locationOrLink: 'Director Cabin, MCA Block 2nd Floor',
          status: 'COMPLETED',
          requestedBy: 'FACULTY',
          agenda: 'Review MCA 3rd Semester Enterprise Cloud Architecture project & Cisco-RVCE IoT CoE progress.',
          summary: 'Evaluated microservices deployment benchmarks. Approved cloud credits request for load testing.',
          confidentialNotes: 'CONFIDENTIAL: Strong candidate for the best outgoing MCA project award. Recommend pairing him with industry mentor from Cisco.',
          followUpRequirements: 'Complete Kubernetes horizontal pod autoscaler benchmark report.',
          nextMeetingDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
          createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
        },
        {
          id: 'csess_7',
          institutionId: 'inst_rvce',
          assignmentId: 'casgn_usr_priya',
          studentId: 'usr_priya',
          studentName: 'Priya Sharma',
          studentUsn: '1RV22DS014',
          studentDepartment: 'Design',
          studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PriyaSharma&backgroundColor=ffd5dc',
          professorId: 'usr_prof_raman',
          professorName: 'Dr. Sunita Raman',
          professorDepartment: 'Design',
          professorAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrSunitaRaman&backgroundColor=ffdfbf',
          date: new Date(Date.now() - 5 * 86400000).toISOString().split('T')[0],
          time: '10:30',
          durationMinutes: 40,
          sessionType: 'Career & Placement Guidance',
          mode: 'Lab / Office Visit',
          locationOrLink: 'HCI Studio 201, Design Dept',
          status: 'COMPLETED',
          requestedBy: 'STUDENT',
          agenda: 'Graduate school SOP review and ACM CHI student research competition submission.',
          summary: 'Reviewed Statement of Purpose for CMU MHCI and Royal College of Art. Refined user study methodology section for the accessibility paper.',
          confidentialNotes: 'CONFIDENTIAL: Exceptionally strong researcher. Will submit her fellowship nomination to the Dean of Academics this Friday.',
          followUpRequirements: 'Finalize IRB ethics consent form for campus usability testing.',
          nextMeetingDate: new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0],
          createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        },
      ];
      modified = true;
    }

    // Seed Counselling Concerns if empty
    if (!this.data.counsellingConcerns || this.data.counsellingConcerns.length === 0) {
      this.data.counsellingConcerns = [
        {
          id: 'cconc_1',
          institutionId: 'inst_rvce',
          studentId: 'usr_akash',
          studentName: 'Akash Bhagoji',
          studentUsn: '1RV21CS089',
          studentDepartment: 'Computer Science',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          category: 'PROJECT_RESEARCH',
          priority: 'MEDIUM',
          subject: 'Requesting GPU Server Cluster Access & Academic Credit Equivalence for CoE Research',
          description: 'Our interdisciplinary team is training spatial point-cloud models for the UniNav accessible navigation project. We need access to the CISSS A100 GPU node and guidance on mapping this work toward 7th-semester Open Elective credits.',
          status: 'IN_PROGRESS',
          professorResponse: 'I have approved your lab credentials for the CISSS GPU cluster (Node-03). Let us review the credit mapping form during our upcoming session.',
          createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        },
        {
          id: 'cconc_2',
          institutionId: 'inst_rvce',
          studentId: 'usr_stu_rohan',
          studentName: 'Rohan Nadkarni',
          studentUsn: '1RV21CS104',
          studentDepartment: 'Computer Science',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          category: 'ATTENDANCE',
          priority: 'HIGH',
          subject: 'Medical Condonation Request for September Hospitalization',
          description: 'I was hospitalized for dengue fever between Sept 12 and Sept 22, which caused my attendance in Compiler Design to drop to 72%. I have uploaded my discharge summary and medical certificate and request condonation.',
          status: 'OPEN',
          createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        },
        {
          id: 'cconc_3',
          institutionId: 'inst_rvce',
          studentId: 'usr_stu_aditya',
          studentName: 'Aditya Kulkarni',
          studentUsn: '1RV22CS018',
          studentDepartment: 'Computer Science',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          category: 'ACADEMIC',
          priority: 'URGENT',
          subject: 'Need Remedial Tutoring Support for Theory of Computation & Microprocessors',
          description: 'I am finding it difficult to balance my supplementary exam preparation with current 5th-semester lab submissions. Requesting guidance on prioritizing topics and joining the department remedial batch.',
          status: 'OPEN',
          createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
        },
        {
          id: 'cconc_4',
          institutionId: 'inst_rvce',
          studentId: 'usr_stu_harish',
          studentName: 'Harish V',
          studentUsn: '1RV24MC008',
          studentDepartment: 'Master of Computer Applications (MCA)',
          professorId: 'usr_prof_dharani',
          professorName: 'Dr. Andhe Dharani',
          category: 'ACADEMIC',
          priority: 'HIGH',
          subject: 'Bridge Course Material for Advanced Database Management Systems',
          description: 'Since my undergraduate degree was in B.Sc Mathematics, I need additional lab practice on query optimization and indexing in PostgreSQL.',
          status: 'IN_PROGRESS',
          professorResponse: 'Assigned you to the MCA Peer Mentorship group led by Kiran Kumar (3rd Sem) and unlocked the self-paced DBMS lab sandbox.',
          createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        },
      ];
      modified = true;
    }

    // Seed Counselling Action Items if empty
    if (!this.data.counsellingActionItems || this.data.counsellingActionItems.length === 0) {
      this.data.counsellingActionItems = [
        {
          id: 'cact_1',
          institutionId: 'inst_rvce',
          studentId: 'usr_akash',
          studentName: 'Akash Bhagoji',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          sessionId: 'csess_1',
          title: 'Submit IEEE Manuscript Draft for UniNav Spatial Wayfinding',
          description: 'Complete the 6-page IEEE double-column draft including latency benchmarks and accessibility user study metrics.',
          category: 'Project / Research',
          priority: 'HIGH',
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
          status: 'IN_PROGRESS',
          studentProgressNote: 'Completed sections 1-4 and benchmark graphs. Refining conclusion section.',
          professorFeedback: 'Great progress—include the indoor BLE beacon triangulation accuracy table.',
          createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        },
        {
          id: 'cact_2',
          institutionId: 'inst_rvce',
          studentId: 'usr_akash',
          studentName: 'Akash Bhagoji',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          sessionId: 'csess_1',
          title: 'Update Resume & Portfolio for Tier-1 R&D Campus Placements',
          description: 'Add quantified impact metrics for Campus Food Rescue Pipeline and Nexus Code Collab.',
          category: 'Career / Resume',
          priority: 'MEDIUM',
          dueDate: new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0],
          status: 'COMPLETED',
          studentProgressNote: 'Updated portfolio and resume PDF with GitHub links and architecture diagrams.',
          professorFeedback: 'Reviewed and approved.',
          completedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
          createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        },
        {
          id: 'cact_3',
          institutionId: 'inst_rvce',
          studentId: 'usr_stu_rohan',
          studentName: 'Rohan Nadkarni',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          sessionId: 'csess_3',
          title: 'Maintain 100% Attendance in Compiler Design & TOC Remedial Tutorials',
          description: 'Attend all morning lectures and submit weekly signed attendance sheet from course instructor.',
          category: 'Attendance',
          priority: 'HIGH',
          dueDate: new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0],
          status: 'IN_PROGRESS',
          studentProgressNote: 'Attended all 8 lectures over the last two weeks; overall attendance rose from 68% to 72%.',
          createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
        },
        {
          id: 'cact_4',
          institutionId: 'inst_rvce',
          studentId: 'usr_stu_aditya',
          studentName: 'Aditya Kulkarni',
          professorId: 'usr_prof_rao',
          professorName: 'Dr. Rajeshwar Rao',
          title: 'Submit Solved Previous 3-Year Question Papers for Backlog Subjects',
          description: 'Write out solutions for Theory of Computation and Microprocessors supplementary exam papers and get them verified.',
          category: 'Academic',
          priority: 'HIGH',
          dueDate: new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0],
          status: 'OVERDUE',
          createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        },
        {
          id: 'cact_5',
          institutionId: 'inst_rvce',
          studentId: 'usr_stu_kiran',
          studentName: 'Kiran Kumar R',
          professorId: 'usr_prof_dharani',
          professorName: 'Dr. Andhe Dharani',
          sessionId: 'csess_6',
          title: 'Complete Kubernetes Autoscaling Benchmark Report for MCA Capstone',
          description: 'Document p95 latency under 5,000 concurrent requests on the Cisco-RVCE IoT cluster.',
          category: 'Project / Research',
          priority: 'HIGH',
          dueDate: new Date(Date.now() + 6 * 86400000).toISOString().split('T')[0],
          status: 'PENDING',
          createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
        },
      ];
      modified = true;
    }

    // Seed Audit Logs if empty
    if (!this.data.counsellingAuditLogs || this.data.counsellingAuditLogs.length === 0) {
      this.data.counsellingAuditLogs = [
        {
          id: 'caudit_1',
          institutionId: 'inst_rvce',
          actorId: 'usr_principal',
          actorName: 'Dr. H. V. Venkatesh',
          actorRole: 'COLLEGE_ADMIN',
          action: 'BULK_ALLOCATION_INITIALIZED',
          resourceType: 'ASSIGNMENT',
          details: 'Allocated 23 students across 3 participating faculty counsellors (Max limit: 15 students/professor).',
          timestamp: new Date(Date.now() - 40 * 86400000).toISOString(),
        },
        {
          id: 'caudit_2',
          institutionId: 'inst_rvce',
          actorId: 'usr_prof_rao',
          actorName: 'Dr. Rajeshwar Rao',
          actorRole: 'FACULTY',
          targetStudentId: 'usr_akash',
          targetStudentName: 'Akash Bhagoji',
          action: 'RECORDED_CONFIDENTIAL_COUNSELLING_NOTE',
          resourceType: 'CONFIDENTIAL_NOTE',
          resourceId: 'csess_1',
          details: 'Recorded confidential faculty assessment and session notes for Akash Bhagoji (1RV21CS089).',
          timestamp: new Date(Date.now() - 8 * 86400000).toISOString(),
        },
        {
          id: 'caudit_3',
          institutionId: 'inst_rvce',
          actorId: 'usr_prof_rao',
          actorName: 'Dr. Rajeshwar Rao',
          actorRole: 'FACULTY',
          targetStudentId: 'usr_stu_rohan',
          targetStudentName: 'Rohan Nadkarni',
          action: 'UPDATED_ACADEMIC_FOLLOWUP_STATUS',
          resourceType: 'PROGRESS',
          resourceId: 'sprog_usr_stu_rohan',
          details: 'Flagged student for mandatory attendance follow-up and scheduled remedial review.',
          timestamp: new Date(Date.now() - 15 * 86400000).toISOString(),
        },
      ];
      modified = true;
    }

    if (modified) {
      this.persist();
    }
  }

  public getMaxStudentsPerProfessor(): number {
    return this.data.counsellingConfig?.maxStudentsPerProfessor || 15;
  }

  public setMaxStudentsPerProfessor(max: number): number {
    const cleanMax = Math.max(1, Math.min(50, Math.round(max)));
    this.data.counsellingConfig = { maxStudentsPerProfessor: cleanMax };
    this.persist();
    return cleanMax;
  }

  public logCounsellingAudit(entry: Omit<CounsellingAuditLog, 'id' | 'institutionId' | 'timestamp'>): CounsellingAuditLog {
    if (!this.data.counsellingAuditLogs) this.data.counsellingAuditLogs = [];
    const log: CounsellingAuditLog = {
      ...entry,
      id: `caudit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: 'inst_rvce',
      timestamp: new Date().toISOString(),
    };
    this.data.counsellingAuditLogs.unshift(log);
    // Keep most recent 300 logs
    if (this.data.counsellingAuditLogs.length > 300) {
      this.data.counsellingAuditLogs = this.data.counsellingAuditLogs.slice(0, 300);
    }
    this.persist();
    return log;
  }

  public getCounsellingAuditLogs(limit = 50): CounsellingAuditLog[] {
    return (this.data.counsellingAuditLogs || []).slice(0, limit);
  }

  public getCounsellingAssignments(filters?: { professorId?: string; studentId?: string; status?: string }): CounsellingAssignment[] {
    let list = this.data.counsellingAssignments || [];
    if (filters?.professorId) {
      list = list.filter((a) => a.professorId === filters.professorId);
    }
    if (filters?.studentId) {
      list = list.filter((a) => a.studentId === filters.studentId);
    }
    if (filters?.status) {
      list = list.filter((a) => a.status === filters.status);
    }
    return list.map((a) => {
      const stu = this.getUserById(a.studentId);
      const prof = this.getUserById(a.professorId);
      const { passwordHash: _sp, ...safeStu } = (stu || {}) as any;
      const { passwordHash: _pp, ...safeProf } = (prof || {}) as any;
      return {
        ...a,
        student: stu ? safeStu : undefined,
        professor: prof ? safeProf : undefined,
      };
    });
  }

  public getActiveAssignmentForStudent(studentId: string): CounsellingAssignment | undefined {
    const found = (this.data.counsellingAssignments || []).find(
      (a) => a.studentId === studentId && a.status === 'ACTIVE'
    );
    if (!found) return undefined;
    const stu = this.getUserById(found.studentId);
    const prof = this.getUserById(found.professorId);
    const { passwordHash: _sp, ...safeStu } = (stu || {}) as any;
    const { passwordHash: _pp, ...safeProf } = (prof || {}) as any;
    return {
      ...found,
      student: stu ? safeStu : undefined,
      professor: prof ? safeProf : undefined,
    };
  }

  public assignStudentsToProfessor(params: {
    studentIds: string[];
    professorId: string;
    actor: User;
    reason?: string;
    actionType?: 'ASSIGNED' | 'TRANSFERRED' | 'AUTO_DISTRIBUTED';
    enforceMaxLimit?: boolean;
  }): { assigned: CounsellingAssignment[]; skipped: { studentId: string; reason: string }[] } {
    if (!this.data.counsellingAssignments) this.data.counsellingAssignments = [];
    const maxLimit = this.getMaxStudentsPerProfessor();
    const prof = this.getUserById(params.professorId);
    if (!prof || (prof.role !== 'FACULTY' && prof.role !== 'PROFESSOR')) {
      throw new Error('Selected counsellor is not a valid faculty member.');
    }

    const assigned: CounsellingAssignment[] = [];
    const skipped: { studentId: string; reason: string }[] = [];
    const now = new Date().toISOString();

    for (const studentId of params.studentIds) {
      const stu = this.getUserById(studentId);
      if (!stu || stu.role !== 'STUDENT') {
        skipped.push({ studentId, reason: 'Invalid student ID.' });
        continue;
      }

      // Check current active count for target professor
      const currentProfCount = this.data.counsellingAssignments.filter(
        (a) => a.professorId === params.professorId && a.status === 'ACTIVE' && a.studentId !== studentId
      ).length;

      if (params.enforceMaxLimit !== false && currentProfCount >= maxLimit) {
        skipped.push({
          studentId,
          reason: `${prof.name} has reached the maximum allocation limit of ${maxLimit} students.`,
        });
        continue;
      }

      const existingIdx = this.data.counsellingAssignments.findIndex((a) => a.studentId === studentId);
      if (existingIdx !== -1) {
        const existing = this.data.counsellingAssignments[existingIdx];
        if (existing.professorId === params.professorId && existing.status === 'ACTIVE') {
          skipped.push({ studentId, reason: `Already assigned to ${prof.name}.` });
          continue;
        }
        const prevProf = this.getUserById(existing.professorId);
        const histEntry: CounsellingAssignmentHistoryEntry = {
          id: `chist_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          studentId,
          studentName: stu.name,
          previousProfessorId: existing.professorId,
          previousProfessorName: prevProf?.name || 'Previous Faculty',
          newProfessorId: prof.id,
          newProfessorName: prof.name,
          assignedById: params.actor.id,
          assignedByName: params.actor.name,
          action: params.actionType || 'TRANSFERRED',
          reason: params.reason || `Transferred to ${prof.name}`,
          timestamp: now,
        };
        existing.professorId = prof.id;
        existing.department = stu.department;
        existing.status = 'ACTIVE';
        existing.assignedBy = params.actor.id;
        existing.assignedByName = params.actor.name;
        existing.updatedAt = now;
        existing.notes = params.reason || existing.notes;
        existing.history = [histEntry, ...(existing.history || [])];

        // Also update professorId on open concerns and pending action items for continuity
        (this.data.counsellingConcerns || []).forEach((c) => {
          if (c.studentId === studentId && c.status !== 'RESOLVED') {
            c.professorId = prof.id;
            c.professorName = prof.name;
          }
        });
        (this.data.counsellingActionItems || []).forEach((ai) => {
          if (ai.studentId === studentId && ai.status !== 'COMPLETED') {
            ai.professorId = prof.id;
            ai.professorName = prof.name;
          }
        });

        assigned.push(this.getActiveAssignmentForStudent(studentId)!);
      } else {
        const histEntry: CounsellingAssignmentHistoryEntry = {
          id: `chist_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          studentId,
          studentName: stu.name,
          newProfessorId: prof.id,
          newProfessorName: prof.name,
          assignedById: params.actor.id,
          assignedByName: params.actor.name,
          action: params.actionType || 'ASSIGNED',
          reason: params.reason || `Assigned to ${prof.name}`,
          timestamp: now,
        };

        const newAsgn: CounsellingAssignment = {
          id: `casgn_${studentId}`,
          institutionId: 'inst_rvce',
          studentId,
          professorId: prof.id,
          department: stu.department,
          status: 'ACTIVE',
          assignedBy: params.actor.id,
          assignedByName: params.actor.name,
          assignedAt: now,
          updatedAt: now,
          notes: params.reason || 'Assigned via Admin Counselling Allocation',
          history: [histEntry],
        };
        this.data.counsellingAssignments.push(newAsgn);
        assigned.push(this.getActiveAssignmentForStudent(studentId)!);
      }
    }

    if (assigned.length > 0) {
      this.logCounsellingAudit({
        actorId: params.actor.id,
        actorName: params.actor.name,
        actorRole: params.actor.role,
        action: params.actionType === 'TRANSFERRED' ? 'STUDENT_COUNSELLOR_TRANSFER' : 'STUDENT_COUNSELLOR_ASSIGNMENT',
        resourceType: 'ASSIGNMENT',
        details: `${params.actionType === 'TRANSFERRED' ? 'Transferred' : 'Assigned'} ${assigned.length} student(s) to ${prof.name}. ${params.reason ? `Reason: ${params.reason}` : ''}`,
      });
      this.persist();
    }

    return { assigned, skipped };
  }

  public autoDistributeUnassignedStudents(actor: User): {
    assignedCount: number;
    assignments: CounsellingAssignment[];
    remainingUnassignedCount: number;
  } {
    const maxLimit = this.getMaxStudentsPerProfessor();
    const normInst = (id?: string) => {
      const v = (id || '').trim();
      return !v || v === 'inst_rvce' || v === 'inst_rvce_1' || v === 'inst_rvce' ? 'inst_rvce' : v;
    };
    const actorInst = normInst(actor.institutionId);
    const sameInst = (id?: string) => actor.role === 'ADMIN' || normInst(id) === actorInst;
    const allStudents = this.data.users.filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE' && sameInst(u.institutionId));
    const allFaculty = this.data.users.filter(
      (u) => (u.role === 'FACULTY' || u.role === 'PROFESSOR') && u.status === 'ACTIVE' && sameInst(u.institutionId)
    );

    const activeAssignedStudentIds = new Set(
      (this.data.counsellingAssignments || [])
        .filter((a) => a.status === 'ACTIVE')
        .map((a) => a.studentId)
    );

    const unassignedStudents = allStudents.filter((s) => !activeAssignedStudentIds.has(s.id));
    const newlyAssigned: CounsellingAssignment[] = [];

    for (const student of unassignedStudents) {
      // Compute current counts for each faculty
      const facultyWithCapacity = allFaculty
        .map((f) => {
          const count = (this.data.counsellingAssignments || []).filter(
            (a) => a.professorId === f.id && a.status === 'ACTIVE'
          ).length;
          const sameDept =
            f.department.toLowerCase().includes(student.department.toLowerCase()) ||
            student.department.toLowerCase().includes(f.department.toLowerCase());
          return { faculty: f, count, sameDept };
        })
        .filter((item) => item.count < maxLimit)
        .sort((a, b) => {
          if (a.sameDept && !b.sameDept) return -1;
          if (!a.sameDept && b.sameDept) return 1;
          return a.count - b.count; // least loaded professor first
        });

      if (facultyWithCapacity.length === 0) {
        break; // All professors at max capacity
      }

      const chosen = facultyWithCapacity[0].faculty;
      const res = this.assignStudentsToProfessor({
        studentIds: [student.id],
        professorId: chosen.id,
        actor,
        reason: 'Automatic balanced student distribution (Department & load optimized)',
        actionType: 'AUTO_DISTRIBUTED',
        enforceMaxLimit: true,
      });

      if (res.assigned.length > 0) {
        newlyAssigned.push(res.assigned[0]);
      }
    }

    const finalAssignedIds = new Set(
      (this.data.counsellingAssignments || [])
        .filter((a) => a.status === 'ACTIVE')
        .map((a) => a.studentId)
    );
    const remainingUnassignedCount = allStudents.filter((s) => !finalAssignedIds.has(s.id)).length;

    return {
      assignedCount: newlyAssigned.length,
      assignments: newlyAssigned,
      remainingUnassignedCount,
    };
  }

  public getStudentProgress(studentId: string): StudentProgress | undefined {
    return (this.data.studentProgress || []).find((p) => p.studentId === studentId);
  }

  public updateStudentProgress(studentId: string, updates: Partial<StudentProgress>, actor: User): StudentProgress {
    if (!this.data.studentProgress) this.data.studentProgress = [];
    const idx = this.data.studentProgress.findIndex((p) => p.studentId === studentId);
    const now = new Date().toISOString();

    if (idx === -1) {
      const stu = this.getUserById(studentId);
      const created: StudentProgress = {
        id: `sprog_${studentId}`,
        institutionId: 'inst_rvce',
        studentId,
        cgpa: updates.cgpa ?? stu?.gpa ?? 8.0,
        semesterSGPAs: updates.semesterSGPAs || [],
        attendancePercentage: updates.attendancePercentage ?? 85,
        subjectAttendance: updates.subjectAttendance || [],
        activeBacklogs: updates.activeBacklogs ?? 0,
        academicStanding: updates.academicStanding || 'GOOD',
        requiresFollowUp: updates.requiresFollowUp ?? false,
        followUpReason: updates.followUpReason,
        lastCounsellingDate: updates.lastCounsellingDate,
        nextFollowUpDate: updates.nextFollowUpDate,
        careerGoals: updates.careerGoals || {
          primaryTrack: 'Placement / Industry',
          targetRoles: [],
          targetCompaniesOrUniversities: [],
          shortTermGoal: '',
          longTermGoal: '',
          preparationProgress: 50,
        },
        achievements: updates.achievements || [],
        confidentialFacultyAssessment: updates.confidentialFacultyAssessment,
        updatedBy: actor.id,
        updatedAt: now,
      };
      this.data.studentProgress.push(created);
      this.persist();
      return created;
    }

    const current = this.data.studentProgress[idx];
    const updated: StudentProgress = {
      ...current,
      ...updates,
      careerGoals: updates.careerGoals
        ? { ...current.careerGoals, ...updates.careerGoals }
        : current.careerGoals,
      updatedBy: actor.id,
      updatedAt: now,
    };

    // Sync GPA on user object if CGPA was updated
    if (typeof updates.cgpa === 'number') {
      this.updateUser(studentId, { gpa: updates.cgpa });
    }

    this.data.studentProgress[idx] = updated;

    if (updates.confidentialFacultyAssessment !== undefined) {
      const stu = this.getUserById(studentId);
      this.logCounsellingAudit({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetStudentId: studentId,
        targetStudentName: stu?.name,
        action: 'UPDATED_CONFIDENTIAL_FACULTY_ASSESSMENT',
        resourceType: 'CONFIDENTIAL_NOTE',
        resourceId: updated.id,
        details: `Updated confidential faculty assessment for ${stu?.name || studentId}.`,
      });
    }

    this.persist();
    return updated;
  }

  // Counselling Sessions
  public getCounsellingSessions(filters?: { professorId?: string; studentId?: string; status?: string }): CounsellingSession[] {
    let list = this.data.counsellingSessions || [];
    if (filters?.professorId) {
      list = list.filter((s) => s.professorId === filters.professorId);
    }
    if (filters?.studentId) {
      list = list.filter((s) => s.studentId === filters.studentId);
    }
    if (filters?.status) {
      list = list.filter((s) => s.status === filters.status);
    }
    return list.sort((a, b) => {
      const da = new Date(`${a.date}T${a.time || '09:00'}`).getTime() || new Date(a.date).getTime();
      const dbTime = new Date(`${b.date}T${b.time || '09:00'}`).getTime() || new Date(b.date).getTime();
      return dbTime - da;
    });
  }

  public getCounsellingSessionById(id: string): CounsellingSession | undefined {
    return (this.data.counsellingSessions || []).find((s) => s.id === id);
  }

  public createCounsellingSession(session: CounsellingSession, actor: User): CounsellingSession {
    if (!this.data.counsellingSessions) this.data.counsellingSessions = [];
    this.data.counsellingSessions.unshift(session);

    if (session.nextMeetingDate) {
      this.updateStudentProgress(session.studentId, { nextFollowUpDate: session.nextMeetingDate }, actor);
    }
    if (session.status === 'COMPLETED') {
      this.updateStudentProgress(session.studentId, { lastCounsellingDate: session.date }, actor);
    }

    this.logCounsellingAudit({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      targetStudentId: session.studentId,
      targetStudentName: session.studentName,
      action: session.requestedBy === 'STUDENT' ? 'STUDENT_REQUESTED_SESSION' : 'FACULTY_SCHEDULED_SESSION',
      resourceType: 'SESSION',
      resourceId: session.id,
      details: `${session.sessionType} session scheduled for ${session.date} at ${session.time}.`,
    });

    this.persist();
    return session;
  }

  public updateCounsellingSession(id: string, updates: Partial<CounsellingSession>, actor: User): CounsellingSession | undefined {
    if (!this.data.counsellingSessions) this.data.counsellingSessions = [];
    const idx = this.data.counsellingSessions.findIndex((s) => s.id === id);
    if (idx === -1) return undefined;

    const current = this.data.counsellingSessions[idx];
    const updated: CounsellingSession = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.data.counsellingSessions[idx] = updated;

    if (updated.status === 'COMPLETED') {
      const progressUpdates: Partial<StudentProgress> = {
        lastCounsellingDate: updated.date,
      };
      if (updated.nextMeetingDate) {
        progressUpdates.nextFollowUpDate = updated.nextMeetingDate;
      }
      this.updateStudentProgress(updated.studentId, progressUpdates, actor);
    } else if (updates.nextMeetingDate) {
      this.updateStudentProgress(updated.studentId, { nextFollowUpDate: updates.nextMeetingDate }, actor);
    }

    if (updates.confidentialNotes !== undefined) {
      this.logCounsellingAudit({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetStudentId: updated.studentId,
        targetStudentName: updated.studentName,
        action: 'UPDATED_SESSION_CONFIDENTIAL_NOTES',
        resourceType: 'CONFIDENTIAL_NOTE',
        resourceId: updated.id,
        details: `Updated confidential session notes for ${updated.studentName} (${updated.date}).`,
      });
    }

    this.persist();
    return updated;
  }

  // Counselling Concerns
  public getCounsellingConcerns(filters?: { professorId?: string; studentId?: string; status?: string }): CounsellingConcern[] {
    let list = this.data.counsellingConcerns || [];
    if (filters?.professorId) {
      list = list.filter((c) => c.professorId === filters.professorId);
    }
    if (filters?.studentId) {
      list = list.filter((c) => c.studentId === filters.studentId);
    }
    if (filters?.status) {
      list = list.filter((c) => c.status === filters.status);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public createCounsellingConcern(concern: CounsellingConcern): CounsellingConcern {
    if (!this.data.counsellingConcerns) this.data.counsellingConcerns = [];
    this.data.counsellingConcerns.unshift(concern);
    this.persist();
    return concern;
  }

  public updateCounsellingConcern(id: string, updates: Partial<CounsellingConcern>): CounsellingConcern | undefined {
    if (!this.data.counsellingConcerns) this.data.counsellingConcerns = [];
    const idx = this.data.counsellingConcerns.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    this.data.counsellingConcerns[idx] = {
      ...this.data.counsellingConcerns[idx],
      ...updates,
      resolvedAt: updates.status === 'RESOLVED' ? now : this.data.counsellingConcerns[idx].resolvedAt,
      updatedAt: now,
    };
    this.persist();
    return this.data.counsellingConcerns[idx];
  }

  // Counselling Action Items
  public getCounsellingActionItems(filters?: { professorId?: string; studentId?: string; status?: string }): CounsellingActionItem[] {
    let list = this.data.counsellingActionItems || [];
    if (filters?.professorId) {
      list = list.filter((a) => a.professorId === filters.professorId);
    }
    if (filters?.studentId) {
      list = list.filter((a) => a.studentId === filters.studentId);
    }
    if (filters?.status) {
      list = list.filter((a) => a.status === filters.status);
    }
    return list.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }

  public createCounsellingActionItem(item: CounsellingActionItem): CounsellingActionItem {
    if (!this.data.counsellingActionItems) this.data.counsellingActionItems = [];
    this.data.counsellingActionItems.unshift(item);
    this.persist();
    return item;
  }

  public updateCounsellingActionItem(id: string, updates: Partial<CounsellingActionItem>): CounsellingActionItem | undefined {
    if (!this.data.counsellingActionItems) this.data.counsellingActionItems = [];
    const idx = this.data.counsellingActionItems.findIndex((a) => a.id === id);
    if (idx === -1) return undefined;
    const now = new Date().toISOString();
    this.data.counsellingActionItems[idx] = {
      ...this.data.counsellingActionItems[idx],
      ...updates,
      completedAt: updates.status === 'COMPLETED' ? now : this.data.counsellingActionItems[idx].completedAt,
      updatedAt: now,
    };
    this.persist();
    return this.data.counsellingActionItems[idx];
  }

  // Admin Analytics & Summary
  public getCounsellingAnalytics() {
    const maxPerProfessor = this.getMaxStudentsPerProfessor();
    const allStudents = this.data.users.filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE');
    const allFaculty = this.data.users.filter(
      (u) => (u.role === 'FACULTY' || u.role === 'PROFESSOR') && u.status === 'ACTIVE'
    );
    const activeAssignments = (this.data.counsellingAssignments || []).filter((a) => a.status === 'ACTIVE');
    const assignedStudentIds = new Set(activeAssignments.map((a) => a.studentId));

    const assignedStudentsCount = allStudents.filter((s) => assignedStudentIds.has(s.id)).length;
    const unassignedStudentsCount = allStudents.length - assignedStudentsCount;
    const totalCapacity = allFaculty.length * maxPerProfessor;
    const availableCapacity = Math.max(0, totalCapacity - assignedStudentsCount);

    const sessions = this.data.counsellingSessions || [];
    const completedSessionsCount = sessions.filter((s) => s.status === 'COMPLETED').length;
    const pendingSessionsCount = sessions.filter((s) => s.status === 'PENDING' || s.status === 'REQUESTED').length;
    const cancelledSessionsCount = sessions.filter((s) => s.status === 'CANCELLED').length;

    const todayStr = new Date().toISOString().split('T')[0];
    const progressList = this.data.studentProgress || [];
    const overdueFollowUps = progressList.filter(
      (p) =>
        assignedStudentIds.has(p.studentId) &&
        ((p.nextFollowUpDate && p.nextFollowUpDate < todayStr) || p.requiresFollowUp)
    );

    const professorBreakdown = allFaculty.map((prof) => {
      const profAssignments = activeAssignments.filter((a) => a.professorId === prof.id);
      const profSessions = sessions.filter((s) => s.professorId === prof.id);
      const profStudentIds = new Set(profAssignments.map((a) => a.studentId));
      const followUpNeededCount = progressList.filter(
        (p) => profStudentIds.has(p.studentId) && p.requiresFollowUp
      ).length;

      return {
        professorId: prof.id,
        professorName: prof.name,
        facultyId: prof.facultyId,
        department: prof.department,
        designation: prof.designation,
        avatar: prof.avatar,
        assignedCount: profAssignments.length,
        maxCapacity: maxPerProfessor,
        availableSlots: Math.max(0, maxPerProfessor - profAssignments.length),
        completedSessions: profSessions.filter((s) => s.status === 'COMPLETED').length,
        pendingSessions: profSessions.filter((s) => s.status === 'PENDING' || s.status === 'REQUESTED').length,
        followUpNeededCount,
      };
    });

    // Department-wise allocation statistics
    const deptMap = new Map<string, { department: string; totalStudents: number; assignedStudents: number; unassignedStudents: number; professorsCount: number; completedSessions: number }>();

    allStudents.forEach((s) => {
      const dept = s.department || 'General';
      if (!deptMap.has(dept)) {
        deptMap.set(dept, {
          department: dept,
          totalStudents: 0,
          assignedStudents: 0,
          unassignedStudents: 0,
          professorsCount: 0,
          completedSessions: 0,
        });
      }
      const entry = deptMap.get(dept)!;
      entry.totalStudents += 1;
      if (assignedStudentIds.has(s.id)) {
        entry.assignedStudents += 1;
      } else {
        entry.unassignedStudents += 1;
      }
    });

    allFaculty.forEach((f) => {
      const dept = f.department || 'General';
      if (!deptMap.has(dept)) {
        deptMap.set(dept, {
          department: dept,
          totalStudents: 0,
          assignedStudents: 0,
          unassignedStudents: 0,
          professorsCount: 0,
          completedSessions: 0,
        });
      }
      deptMap.get(dept)!.professorsCount += 1;
    });

    sessions.forEach((sess) => {
      if (sess.status === 'COMPLETED') {
        const dept = sess.studentDepartment || 'General';
        if (deptMap.has(dept)) {
          deptMap.get(dept)!.completedSessions += 1;
        }
      }
    });

    // Assignment history across all assignments
    const recentHistory: CounsellingAssignmentHistoryEntry[] = [];
    (this.data.counsellingAssignments || []).forEach((a) => {
      (a.history || []).forEach((h) => recentHistory.push(h));
    });
    recentHistory.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return {
      maxStudentsPerProfessor: maxPerProfessor,
      totalProfessorsParticipating: allFaculty.filter((f) =>
        activeAssignments.some((a) => a.professorId === f.id)
      ).length,
      totalFacultyCount: allFaculty.length,
      totalStudentsCount: allStudents.length,
      assignedStudentsCount,
      unassignedStudentsCount,
      totalCapacity,
      availableCapacity,
      completedSessionsCount,
      pendingSessionsCount,
      cancelledSessionsCount,
      overdueFollowUpsCount: overdueFollowUps.length,
      professorBreakdown,
      departmentStats: Array.from(deptMap.values()),
      recentAssignmentHistory: recentHistory.slice(0, 30),
    };
  }

  // =========================================================================
  // OFFICIAL ANNOUNCEMENTS & CIRCULARS MODULE STORAGE
  // =========================================================================
  public seedOfficialAnnouncementsModule() {
    let modified = false;

    if (!this.data.announcements) {
      this.data.announcements = [];
      modified = true;
    }
    if (!this.data.announcementPublishers) {
      this.data.announcementPublishers = [];
      modified = true;
    }
    if (!this.data.announcementReads) {
      this.data.announcementReads = [];
      modified = true;
    }
    if (!this.data.announcementAcknowledgements) {
      this.data.announcementAcknowledgements = [];
      modified = true;
    }
    if (!this.data.announcementAuditLogs) {
      this.data.announcementAuditLogs = [];
      modified = true;
    }

    // Upgrade any legacy announcement records in place without inventing new notices
    const legacyCategoryMap: Record<string, Announcement['category']> = {
      CIRCULAR: 'Administrative Notice',
      ACADEMIC: 'Academic Notice',
      RESEARCH: 'Research & Innovation',
      EVENT: 'Events',
      GENERAL: 'General Notice',
    };

    this.data.announcements = this.data.announcements.map((raw: any) => {
      let changed = false;
      const a = { ...raw };
      if (!a.description && a.content) {
        a.description = a.content;
        changed = true;
      }
      if (!a.content && a.description) {
        a.content = a.description;
        changed = true;
      }
      if (legacyCategoryMap[a.category]) {
        a.category = legacyCategoryMap[a.category];
        changed = true;
      }
      if (!a.priority) {
        a.priority = a.pinned || a.isPinned ? 'IMPORTANT' : 'GENERAL';
        changed = true;
      }
      if (!a.status) {
        a.status = 'PUBLISHED';
        changed = true;
      }
      if (!a.publisherId) {
        a.publisherId = a.authorId || 'usr_admin';
        changed = true;
      }
      if (!a.publisherName) {
        a.publisherName = a.authorName || 'RVCE Administration';
        changed = true;
      }
      if (!a.publisherDesignation) {
        if (a.authorId === 'usr_principal') a.publisherDesignation = 'Principal';
        else if (a.authorId === 'usr_prof_rao') a.publisherDesignation = 'Dean Research';
        else if (a.authorId === 'usr_prof_dharani') a.publisherDesignation = 'HOD';
        else a.publisherDesignation = 'Authorized College Administrator';
        changed = true;
      }
      if (!a.targetAudience) {
        if (a.targetRole === 'STUDENT') a.targetAudience = 'ALL_STUDENTS';
        else if (a.targetRole === 'FACULTY') a.targetAudience = 'ALL_FACULTY';
        else a.targetAudience = 'ALL_STUDENTS_AND_FACULTY';
        changed = true;
      }
      if (!Array.isArray(a.departmentIds)) {
        a.departmentIds = a.department ? [a.department] : [];
        changed = true;
      }
      if (!Array.isArray(a.academicYears)) {
        a.academicYears = [];
        changed = true;
      }
      if (!Array.isArray(a.programs)) {
        a.programs = [];
        changed = true;
      }
      if (!Array.isArray(a.attachments)) {
        a.attachments = [];
        changed = true;
      }
      if (typeof a.isPinned !== 'boolean') {
        a.isPinned = Boolean(a.pinned);
        changed = true;
      }
      if (typeof a.pinned !== 'boolean') {
        a.pinned = Boolean(a.isPinned);
        changed = true;
      }
      if (typeof a.requiresAcknowledgement !== 'boolean') {
        a.requiresAcknowledgement = false;
        changed = true;
      }
      if (a.status === 'PUBLISHED' && !a.publishedAt) {
        a.publishedAt = a.createdAt || new Date().toISOString();
        changed = true;
      }
      if (!a.updatedAt) {
        a.updatedAt = a.createdAt || new Date().toISOString();
        changed = true;
      }
      if (!a.institutionId || a.institutionId === 'inst_rvce' || a.institutionId === 'inst_rvce_1') {
        a.institutionId = 'inst_rvce';
        changed = true;
      }
      if (changed) modified = true;
      return a as Announcement;
    });

    // Seed baseline publisher authority records if none exist yet
    if (this.data.announcementPublishers.length === 0) {
      const now = new Date().toISOString();
      const allPermissions: PublisherPermissionRecord['permissions'] = [
        'announcement.create',
        'announcement.publish',
        'announcement.edit.own',
        'announcement.edit.any',
        'announcement.delete',
        'announcement.cancel',
        'announcement.schedule',
        'announcement.publish.institution',
        'announcement.publish.department',
        'announcement.view.analytics',
        'announcement.manage.publishers',
      ];

      const defaults: PublisherPermissionRecord[] = [
        {
          id: 'pub_principal',
          userId: 'usr_principal',
          institutionId: 'inst_rvce',
          designation: 'Principal',
          permissions: allPermissions,
          allowedDepartments: [],
          isActive: true,
          grantedBy: 'usr_admin',
          grantedByName: 'Campus Connect Administration',
          notes: 'Default institutional Principal authority',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'pub_admin',
          userId: 'usr_admin',
          institutionId: 'inst_rvce',
          designation: 'Authorized College Administrator',
          permissions: allPermissions,
          allowedDepartments: [],
          isActive: true,
          grantedBy: 'usr_admin',
          grantedByName: 'Campus Connect Administration',
          notes: 'Default institutional super-admin publisher & permission manager',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'pub_dean_rao',
          userId: 'usr_prof_rao',
          institutionId: 'inst_rvce',
          designation: 'Dean Research',
          permissions: [
            'announcement.create',
            'announcement.publish',
            'announcement.edit.own',
            'announcement.cancel',
            'announcement.schedule',
            'announcement.publish.institution',
            'announcement.publish.department',
            'announcement.view.analytics',
          ],
          allowedDepartments: [],
          isActive: true,
          grantedBy: 'usr_principal',
          grantedByName: 'Dr. H. V. Venkatesh',
          notes: 'Dean Research authority for research & academic circulars',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'pub_hod_dharani',
          userId: 'usr_prof_dharani',
          institutionId: 'inst_rvce',
          designation: 'HOD',
          permissions: [
            'announcement.create',
            'announcement.publish',
            'announcement.edit.own',
            'announcement.cancel',
            'announcement.schedule',
            'announcement.publish.department',
            'announcement.view.analytics',
          ],
          allowedDepartments: ['dept_mca', 'Master of Computer Applications (MCA)', 'MCA'],
          isActive: true,
          grantedBy: 'usr_principal',
          grantedByName: 'Dr. H. V. Venkatesh',
          notes: 'HOD department-scoped publishing authority for MCA',
          createdAt: now,
          updatedAt: now,
        },
      ];

      this.data.announcementPublishers = defaults;
      modified = true;
    }

    if (modified) {
      this.persist();
    }
  }

  public getAllAnnouncements(): Announcement[] {
    return this.data.announcements || [];
  }

  public getAnnouncementById(id: string): Announcement | undefined {
    return (this.data.announcements || []).find((a) => a.id === id);
  }

  public updateAnnouncement(id: string, updates: Partial<Announcement>): Announcement | undefined {
    if (!this.data.announcements) return undefined;
    const idx = this.data.announcements.findIndex((a) => a.id === id);
    if (idx === -1) return undefined;
    this.data.announcements[idx] = {
      ...this.data.announcements[idx],
      ...updates,
      updatedAt: updates.updatedAt || new Date().toISOString(),
    };
    this.persist();
    return this.data.announcements[idx];
  }

  public getAnnouncementPublishers(institutionId?: string): PublisherPermissionRecord[] {
    const list = this.data.announcementPublishers || [];
    if (!institutionId) return list;
    return list.filter((p) => p.institutionId === institutionId);
  }

  public getAnnouncementPublisherById(id: string): PublisherPermissionRecord | undefined {
    return (this.data.announcementPublishers || []).find((p) => p.id === id);
  }

  public getAnnouncementPublisherByUserId(userId: string, institutionId?: string): PublisherPermissionRecord | undefined {
    return (this.data.announcementPublishers || []).find(
      (p) => p.userId === userId && (!institutionId || p.institutionId === institutionId)
    );
  }

  public createAnnouncementPublisher(record: PublisherPermissionRecord): PublisherPermissionRecord {
    if (!this.data.announcementPublishers) this.data.announcementPublishers = [];
    this.data.announcementPublishers.unshift(record);
    this.persist();
    return record;
  }

  public updateAnnouncementPublisher(id: string, updates: Partial<PublisherPermissionRecord>): PublisherPermissionRecord | undefined {
    if (!this.data.announcementPublishers) return undefined;
    const idx = this.data.announcementPublishers.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    this.data.announcementPublishers[idx] = {
      ...this.data.announcementPublishers[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    return this.data.announcementPublishers[idx];
  }

  public deleteAnnouncementPublisher(id: string): boolean {
    if (!this.data.announcementPublishers) return false;
    const before = this.data.announcementPublishers.length;
    this.data.announcementPublishers = this.data.announcementPublishers.filter((p) => p.id !== id);
    if (this.data.announcementPublishers.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  public recordAnnouncementRead(announcementId: string, userId: string, institutionId: string): { record: AnnouncementRead; created: boolean } {
    if (!this.data.announcementReads) this.data.announcementReads = [];
    const existing = this.data.announcementReads.find(
      (r) => r.announcementId === announcementId && r.userId === userId
    );
    if (existing) {
      return { record: existing, created: false };
    }
    const record: AnnouncementRead = {
      id: `ann_read_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      announcementId,
      userId,
      institutionId,
      readAt: new Date().toISOString(),
    };
    this.data.announcementReads.push(record);
    this.persist();
    return { record, created: true };
  }

  public getAnnouncementReads(announcementId?: string, userId?: string): AnnouncementRead[] {
    let list = this.data.announcementReads || [];
    if (announcementId) list = list.filter((r) => r.announcementId === announcementId);
    if (userId) list = list.filter((r) => r.userId === userId);
    return list;
  }

  public recordAnnouncementAcknowledgement(
    announcementId: string,
    userId: string,
    institutionId: string
  ): { record: AnnouncementAcknowledgement; created: boolean } {
    if (!this.data.announcementAcknowledgements) this.data.announcementAcknowledgements = [];
    const existing = this.data.announcementAcknowledgements.find(
      (a) => a.announcementId === announcementId && a.userId === userId
    );
    if (existing) {
      return { record: existing, created: false };
    }
    const record: AnnouncementAcknowledgement = {
      id: `ann_ack_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      announcementId,
      userId,
      institutionId,
      acknowledgedAt: new Date().toISOString(),
    };
    this.data.announcementAcknowledgements.push(record);
    this.persist();
    return { record, created: true };
  }

  public getAnnouncementAcknowledgements(announcementId?: string, userId?: string): AnnouncementAcknowledgement[] {
    let list = this.data.announcementAcknowledgements || [];
    if (announcementId) list = list.filter((a) => a.announcementId === announcementId);
    if (userId) list = list.filter((a) => a.userId === userId);
    return list;
  }

  public addAnnouncementAuditLog(log: AnnouncementAuditLog): AnnouncementAuditLog {
    if (!this.data.announcementAuditLogs) this.data.announcementAuditLogs = [];
    this.data.announcementAuditLogs.unshift(log);
    // Keep audit logs bounded cleanly while preserving full recent history
    if (this.data.announcementAuditLogs.length > 2000) {
      this.data.announcementAuditLogs = this.data.announcementAuditLogs.slice(0, 2000);
    }
    this.persist();
    return log;
  }

  public getAnnouncementAuditLogs(filters?: {
    institutionId?: string;
    announcementId?: string;
    publisherPermissionId?: string;
    limit?: number;
  }): AnnouncementAuditLog[] {
    let list = this.data.announcementAuditLogs || [];
    if (filters?.institutionId) {
      list = list.filter((l) => l.institutionId === filters.institutionId);
    }
    if (filters?.announcementId) {
      list = list.filter((l) => l.announcementId === filters.announcementId);
    }
    if (filters?.publisherPermissionId) {
      list = list.filter((l) => l.publisherPermissionId === filters.publisherPermissionId);
    }
    return list.slice(0, filters?.limit || 100);
  }

  public hasAnnouncementNotification(recipientId: string, announcementId: string): boolean {
    return (this.data.notifications || []).some(
      (n) => n.recipientId === recipientId && n.relatedAnnouncementId === announcementId
    );
  }
}

export const db = new DatabaseStore();

