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
  DepartmentInfo,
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
}

const DATA_FILE = path.join(process.cwd(), '.campus_connect_data.json');

class DatabaseStore {
  private data: StoreData;
  public isReady: boolean = false;

  constructor() {
    this.data = this.loadInitialData();
    this.isReady = true;
    this.seedRVCE();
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
        headEmail: 'rajeshwar.rao@apex.edu',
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
        headEmail: 'sagarbm@rvce.edu.in',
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
        headEmail: 'sathishbabu@rvce.edu.in',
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
        headEmail: 'km.murthy@apex.edu',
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
        headEmail: 'srivanisg@rvce.edu.in',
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
        headEmail: 'vk.sharma@apex.edu',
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
        headEmail: 'rs.patil@apex.edu',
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
        headEmail: 'vidyaniranjan@rvce.edu.in',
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
        headEmail: 'ravindrask@rvce.edu.in',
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
        headEmail: 'lourduantonyraj@rvce.edu.in',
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
        headEmail: 'sridharck@rvce.edu.in',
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
        headEmail: 'andhedharani@rvce.edu.in',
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
        headEmail: 'sunita.raman@apex.edu',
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
        headEmail: 'anjali.mehta@apex.edu',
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

  public saveData() { fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2)); }
  private loadInitialData(): StoreData {
    const seed = this.generateSeedData();
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed.users && parsed.projects) {
          let modified = false;

          // Merge newly seeded faculty and principal users if missing or update credentials
          seed.users.forEach((seedUser) => {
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
            usr_principal: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede',
          };

          parsed.users.forEach((u: any) => {
            if (!u.institutionId) {
              u.institutionId = 'inst_apex';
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
              p.institutionId = 'inst_apex';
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
    } catch {
      // Fallback to fresh seed
    }
    this.persist(seed);
    return seed;
  }

  private persist(dataToSave?: StoreData) {
    try {
      const target = dataToSave || this.data;
      fs.writeFileSync(DATA_FILE, JSON.stringify(target, null, 2), 'utf-8');
    } catch (e) {
      console.error('Failed to persist database to file:', e);
    }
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
        email: 'akashbhagoji90163@gmail.com',
        
        studentId: 'AIT-2024-MCA-089',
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
        portfolio: 'https://akashbhagoji.dev',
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
        email: 'priya.sharma@apex.edu',
        
        studentId: 'AIT-2024-DES-014',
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
        email: 'rahul.verma@apex.edu',
        
        studentId: 'AIT-2023-MEC-102',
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
        email: 'ananya.iyer@apex.edu',
        
        studentId: 'AIT-2024-MBA-033',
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
        email: 'vivek.patel@apex.edu',
        
        studentId: 'AIT-2023-ECE-077',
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
        email: 'sneha.kulkarni@apex.edu',
        
        studentId: 'AIT-2024-CSE-210',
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
        email: 'arjun.deshmukh@apex.edu',
        
        studentId: 'AIT-2023-CIV-045',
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
        email: 'meera.nambiar@apex.edu',
        
        studentId: 'AIT-2024-SCI-019',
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
        email: 'rajeshwar.rao@apex.edu',
        
        institutionId: 'inst_apex',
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
        email: 'sunita.raman@apex.edu',
        
        institutionId: 'inst_apex',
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
      // College Head / Principal / Institution Admin Persona
      {
        id: 'usr_principal',
        name: 'Dr. H. V. Venkatesh',
        email: 'principal@apex.edu',
        
        institutionId: 'inst_apex',
        facultyId: 'PRIN-ADM-001',
        designation: 'Principal & College Head',
        department: 'Academic Administration',
        year: 4,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DrVenkateshPrincipal&backgroundColor=c0aede&top=shortHairSides&facialHair=mustacheMagnum&accessories=round&clothing=blazerAndShirt&eyes=happy&mouth=smile',
        bio: 'Principal and Institutional Chief Executive at Apex Institute of Technology. Championing interdisciplinary engineering, student patent incubation, and industry-academic research ecosystems across all campus departments.',
        skills: ['Institutional Governance', 'Academic Accreditation', 'Research Grants', 'Strategic Planning', 'Cross-Dept Synergy'],
        interests: ['Institutional Governance', 'Higher Education Policy', 'Campus Innovation', 'Industry Partnerships'],
        institutionName: 'Apex Institute of Technology',
        institutionEmail: 'principal@apex.edu',
        principalName: 'Dr. H. V. Venkatesh',
        institutionAddress: 'Apex Knowledge Enclave, Tech Corridor, Bangalore 560059',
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
      u.institutionId = u.institutionId || 'inst_apex';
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
        title: 'Apex Campus Transit UX Redesign',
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
        location: 'Apex Innovation Complex, Central Atrium & Lab 4',
        registrationUrl: 'https://ideathon2026.apex.edu',
        departments: ['Computer Science', 'Design', 'Mechanical', 'MBA', 'ECE', 'Civil'],
        organizer: 'Apex Entrepreneurship & Student Affairs Cell',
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
        registrationUrl: 'https://design.apex.edu/workshops/figma-code',
        departments: ['Design', 'Computer Science'],
        organizer: 'Priya Sharma (Apex Design Guild)',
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
        organizer: 'Apex Incubator Cell',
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
        institutionId: 'inst_apex',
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
        institutionId: 'inst_apex',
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
        institutionId: 'inst_apex',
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
    ];

    const researchApplications: ResearchApplication[] = [
      {
        id: 'app_1',
        institutionId: 'inst_apex',
        opportunityId: 'opp_1',
        opportunityTitle: 'Edge-Adaptive Swarm Telemetry & Autonomy',
        studentId: 'usr_akash',
        studentName: 'Akash Bhagoji',
        studentEmail: 'akashbhagoji90163@gmail.com',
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
        institutionId: 'inst_apex',
        opportunityId: 'opp_2',
        opportunityTitle: 'Accessible Spatial Interfaces for Neurodivergent Learners',
        studentId: 'usr_priya',
        studentName: 'Priya Sharma',
        studentEmail: 'priya.sharma@apex.edu',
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
        institutionId: 'inst_apex',
        opportunityId: 'opp_1',
        opportunityTitle: 'Edge-Adaptive Swarm Telemetry & Autonomy',
        studentId: 'usr_vivek',
        studentName: 'Vivek Patel',
        studentEmail: 'vivek.patel@apex.edu',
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
        institutionId: 'inst_apex',
        title: 'Apex Interdisciplinary Innovation Grant 2026 Announced',
        content: 'The Office of the Principal has allocated ₹25 Lakhs for student-faculty collaborative projects bridging Computer Science, Design, and Hardware Engineering. Teams must have members from at least two separate academic departments to qualify for the seed grant.',
        category: 'CIRCULAR',
        targetRole: 'ALL',
        authorId: 'usr_principal',
        authorName: 'Dr. H. V. Venkatesh (Principal)',
        authorRole: 'COLLEGE_ADMIN',
        authorAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80',
        pinned: true,
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      },
      {
        id: 'ann_2',
        institutionId: 'inst_apex',
        title: 'Undergraduate Research Fellowships in AI & Edge Computing',
        content: 'Machine Intelligence Lab is accepting applications for the Spring research cohort. Selected undergraduate fellows receive a monthly research stipend of ₹15,000 and 4 academic course credits.',
        category: 'RESEARCH',
        targetRole: 'STUDENT',
        authorId: 'usr_prof_rao',
        authorName: 'Dr. Rajeshwar Rao',
        authorRole: 'FACULTY',
        authorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        department: 'Computer Science',
        pinned: false,
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
      {
        id: 'ann_3',
        institutionId: 'inst_apex',
        title: 'Mid-Semester Project Milestone & Evaluation Reviews',
        content: 'All student project leaders and team members are reminded to update their live progress indicators and milestone deliverables in the portal ahead of departmental reviews next week.',
        category: 'ACADEMIC',
        targetRole: 'ALL',
        authorId: 'usr_admin',
        authorName: 'Campus Connect Administration',
        authorRole: 'ADMIN',
        pinned: false,
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ];

    const departments: DepartmentInfo[] = [
      {
        id: 'dept_cse',
        institutionId: 'inst_apex',
        name: 'Computer Science & Engineering',
        code: 'CSE',
        headName: 'Dr. Rajeshwar Rao',
        headEmail: 'rajeshwar.rao@apex.edu',
        studentCount: 420,
        facultyCount: 28,
        activeProjects: 24,
        collaborationIndex: 92,
        topSkills: ['Python', 'React', 'AI/ML', 'Cloud', 'TypeScript'],
      },
      {
        id: 'dept_des',
        institutionId: 'inst_apex',
        name: 'Department of Design',
        code: 'DES',
        headName: 'Dr. Sunita Raman',
        headEmail: 'sunita.raman@apex.edu',
        studentCount: 160,
        facultyCount: 12,
        activeProjects: 14,
        collaborationIndex: 88,
        topSkills: ['UI/UX', 'Figma', 'User Research', 'Design Systems', 'Prototyping'],
      },
      {
        id: 'dept_ece',
        institutionId: 'inst_apex',
        name: 'Electronics & Communication',
        code: 'ECE',
        headName: 'Dr. K. M. Murthy',
        headEmail: 'km.murthy@apex.edu',
        studentCount: 310,
        facultyCount: 22,
        activeProjects: 18,
        collaborationIndex: 85,
        topSkills: ['IoT', 'Embedded C', 'PCB Design', 'Robotics', 'VLSI'],
      },
      {
        id: 'dept_mba',
        institutionId: 'inst_apex',
        name: 'Department of Management Studies',
        code: 'MBA',
        headName: 'Dr. Anjali Mehta',
        headEmail: 'anjali.mehta@apex.edu',
        studentCount: 190,
        facultyCount: 16,
        activeProjects: 11,
        collaborationIndex: 79,
        topSkills: ['Product Strategy', 'Market Research', 'Financial Modeling', 'Pitch Decks'],
      },
      {
        id: 'dept_sci',
        institutionId: 'inst_apex',
        name: 'Bioinformatics & Computational Sciences',
        code: 'SCI',
        headName: 'Dr. P. K. Sundaram',
        headEmail: 'pk.sundaram@apex.edu',
        studentCount: 140,
        facultyCount: 14,
        activeProjects: 9,
        collaborationIndex: 81,
        topSkills: ['Bioinformatics', 'Data Science', 'PyTorch', 'Statistical Modeling'],
      },
      {
        id: 'dept_civil',
        institutionId: 'inst_apex',
        name: 'Civil & Environmental Engineering',
        code: 'CIVIL',
        headName: 'Dr. R. S. Patil',
        headEmail: 'rs.patil@apex.edu',
        studentCount: 220,
        facultyCount: 18,
        activeProjects: 8,
        collaborationIndex: 74,
        topSkills: ['GIS', 'AutoCAD', 'Structural Analysis', 'Smart Cities'],
      },
      {
        id: 'dept_mech',
        institutionId: 'inst_apex',
        name: 'Mechanical Engineering & Automation',
        code: 'MECH',
        headName: 'Dr. V. K. Sharma',
        headEmail: 'vk.sharma@apex.edu',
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
  public getUsers(): User[] {
    return this.data.users;
  }

  public getUserById(id: string): User | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  public getUserByEmail(email: string): User | undefined {
    const norm = (email || '').trim().toLowerCase();
    if (!norm) return undefined;

    if (norm === 'akashbhagoji90163@gmail.com') {
      const akash = this.data.users.find((u) => u.id === 'usr_akash');
      if (akash) return akash;
    }

    // Allow logging in with USN or studentId
    const byUsn = this.data.users.find((u) => u.usn?.toLowerCase() === norm || u.studentId?.toLowerCase() === norm);
    if (byUsn) return byUsn;

    // Allow logging in with Faculty ID
    const byFacultyId = this.data.users.find((u) => u.facultyId?.toLowerCase() === norm);
    if (byFacultyId) return byFacultyId;

    // Exact email match
    const exact = this.data.users.find((u) => u.email.toLowerCase() === norm);
    if (exact) return exact;

    // Domain equivalence: allow @rvce.edu.in to match @apex.edu or @campusconnect.edu
    if (norm.endsWith('@rvce.edu.in')) {
      const prefix = norm.replace('@rvce.edu.in', '');
      const apexMatch = this.data.users.find((u) => u.email.toLowerCase() === `${prefix}@apex.edu`);
      if (apexMatch) return apexMatch;

      const adminMatch = this.data.users.find((u) => u.email.toLowerCase() === `${prefix}@campusconnect.edu`);
      if (adminMatch) return adminMatch;

      // Common RVCE aliases:
      if (prefix === 'subramanya.kn' || prefix === 'subramanya' || prefix === 'principal' || prefix === 'principal.admin') {
        const principal = this.data.users.find((u) => u.id === 'usr_principal' || u.role === 'COLLEGE_ADMIN');
        if (principal) return principal;
      }
      if (prefix === 'rajeshwar.rao' || prefix === 'rajeshwar') {
        const prof = this.data.users.find((u) => u.id === 'usr_prof_rao');
        if (prof) return prof;
      }
      if (prefix === 'sunita.raman' || prefix === 'sunita') {
        const prof = this.data.users.find((u) => u.id === 'usr_prof_raman');
        if (prof) return prof;
      }
      if (prefix === 'admin') {
        const adm = this.data.users.find((u) => u.role === 'ADMIN');
        if (adm) return adm;
      }
    }

    // Generic prefix fallback if user only entered username
    if (norm.includes('@')) {
      const prefix = norm.split('@')[0];
      const matchPrefix = this.data.users.find((u) => u.email.toLowerCase().startsWith(prefix + '@'));
      if (matchPrefix) return matchPrefix;
    }

    return undefined;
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
    return this.data.opportunities.map((p) => ({
      ...p,
      creator: this.getUserById(p.creatorId),
      memberUsers: p.members.map((mId) => this.getUserById(mId)).filter(Boolean) as User[],
    }));
  }

  public getOpportunityById(id: string): Opportunity | undefined {
    const p = this.data.opportunities.find((proj) => proj.id === id);
    if (!p) return undefined;
    return {
      ...p,
      creator: this.getUserById(p.creatorId),
      memberUsers: p.members.map((mId) => this.getUserById(mId)).filter(Boolean) as User[],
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
      sender: this.getUserById(r.senderId),
      receiver: this.getUserById(r.receiverId),
      project: r.projectId ? this.getOpportunityById(r.projectId) as any : undefined,
    }));
  }

  public getRequestById(id: string): CollaborationRequest | undefined {
    const r = this.data.requests.find((req) => req.id === id);
    if (!r) return undefined;
    return {
      ...r,
      sender: this.getUserById(r.senderId),
      receiver: this.getUserById(r.receiverId),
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
        participantUsers: c.participants.map((pId) => this.getUserById(pId)).filter(Boolean) as User[],
        project: c.projectId ? this.getOpportunityById(c.projectId) as any : undefined,
      }))
      .sort((a, b) => new Date(b.lastMessageAt || b.createdAt).getTime() - new Date(a.lastMessageAt || a.createdAt).getTime());
  }

  public getConversationById(id: string): Conversation | undefined {
    const c = this.data.conversations.find((conv) => conv.id === id);
    if (!c) return undefined;
    return {
      ...c,
      participantUsers: c.participants.map((pId) => this.getUserById(pId)).filter(Boolean) as User[],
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
        sender: this.getUserById(m.senderId),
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
      sender: this.getUserById(msg.senderId),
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
        relatedUser: n.relatedUserId ? this.getUserById(n.relatedUserId) : undefined,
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
        reviewer: this.getUserById(r.reviewerId),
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
        reporter: this.getUserById(r.reporterId),
        reportedUser: r.reportedUserId ? this.getUserById(r.reportedUserId) : undefined,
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
      const creator = this.getUserById(p.creatorId);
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
}

export const db = new DatabaseStore();
