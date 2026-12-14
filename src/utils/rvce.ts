// RVCE Institutional Configuration and Validation Utilities

export const ALLOWED_EMAIL_DOMAIN = 'rvce.edu.in';

export type DegreeLevel = 'UG' | 'PG';

export const RVCE_DEGREE_LEVELS = [
  { id: 'UG' as DegreeLevel, label: 'Undergraduate (UG)', subtitle: 'B.E. Programs (4 Years / 8 Semesters)' },
  { id: 'PG' as DegreeLevel, label: 'Postgraduate (PG)', subtitle: 'M.Tech & MCA Programs (2 Years / 4 Semesters)' },
];

export interface RVCEDepartment {
  id: string;
  name: string;
  code: string;
  branchCode: string; // VTU 2-letter branch code in USN
}

export interface RVCEProgram {
  id: string;
  name: string;
  degreeLevel: DegreeLevel;
  departmentCode: string;
  departmentName: string;
  branchCode: string; // Used in VTU USN
  durationYears: number;
  totalSemesters: number;
}

export const RVCE_DEPARTMENTS: RVCEDepartment[] = [
  { id: 'dept_cse', name: 'Computer Science and Engineering (CSE)', code: 'CSE', branchCode: 'CS' },
  { id: 'dept_ise', name: 'Information Science and Engineering (ISE)', code: 'ISE', branchCode: 'IS' },
  { id: 'dept_aiml', name: 'AI & Machine Learning (AI&ML)', code: 'AIML', branchCode: 'AI' },
  { id: 'dept_aids', name: 'AI & Data Science (AI&DS)', code: 'AIDS', branchCode: 'AD' },
  { id: 'dept_ece', name: 'Electronics and Communication Engineering (ECE)', code: 'ECE', branchCode: 'EC' },
  { id: 'dept_eee', name: 'Electrical and Electronics Engineering (EEE)', code: 'EEE', branchCode: 'EE' },
  { id: 'dept_me', name: 'Mechanical Engineering (ME)', code: 'ME', branchCode: 'ME' },
  { id: 'dept_cv', name: 'Civil Engineering (CV)', code: 'CV', branchCode: 'CV' },
  { id: 'dept_iem', name: 'Industrial Engineering and Management (IEM)', code: 'IEM', branchCode: 'IM' },
  { id: 'dept_che', name: 'Chemical Engineering', code: 'CH', branchCode: 'CH' },
  { id: 'dept_bt', name: 'Biotechnology', code: 'BT', branchCode: 'BT' },
  { id: 'dept_as', name: 'Aerospace Engineering', code: 'AS', branchCode: 'AS' },
  { id: 'dept_ete', name: 'Electronics & Telecommunication Engineering', code: 'ETE', branchCode: 'TE' },
  { id: 'dept_eie', name: 'Electronics & Instrumentation Engineering', code: 'EIE', branchCode: 'EI' },
  { id: 'dept_mca', name: 'Master of Computer Applications (MCA)', code: 'MCA', branchCode: 'MCA' },
];

export const RVCE_UG_PROGRAMS: RVCEProgram[] = [
  {
    id: 'ug_cse',
    name: 'B.E. Computer Science and Engineering',
    degreeLevel: 'UG',
    departmentCode: 'CSE',
    departmentName: 'Computer Science and Engineering (CSE)',
    branchCode: 'CS',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_ise',
    name: 'B.E. Information Science and Engineering',
    degreeLevel: 'UG',
    departmentCode: 'ISE',
    departmentName: 'Information Science and Engineering (ISE)',
    branchCode: 'IS',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_aiml',
    name: 'B.E. Artificial Intelligence & Machine Learning',
    degreeLevel: 'UG',
    departmentCode: 'AIML',
    departmentName: 'AI & Machine Learning (AI&ML)',
    branchCode: 'AI',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_aids',
    name: 'B.E. Computer Science & Engineering (Data Science)',
    degreeLevel: 'UG',
    departmentCode: 'AIDS',
    departmentName: 'AI & Data Science (AI&DS)',
    branchCode: 'AD',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_ece',
    name: 'B.E. Electronics and Communication Engineering',
    degreeLevel: 'UG',
    departmentCode: 'ECE',
    departmentName: 'Electronics and Communication Engineering (ECE)',
    branchCode: 'EC',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_eee',
    name: 'B.E. Electrical and Electronics Engineering',
    degreeLevel: 'UG',
    departmentCode: 'EEE',
    departmentName: 'Electrical and Electronics Engineering (EEE)',
    branchCode: 'EE',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_me',
    name: 'B.E. Mechanical Engineering',
    degreeLevel: 'UG',
    departmentCode: 'ME',
    departmentName: 'Mechanical Engineering (ME)',
    branchCode: 'ME',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_cv',
    name: 'B.E. Civil Engineering',
    degreeLevel: 'UG',
    departmentCode: 'CV',
    departmentName: 'Civil Engineering (CV)',
    branchCode: 'CV',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_as',
    name: 'B.E. Aerospace Engineering',
    degreeLevel: 'UG',
    departmentCode: 'AS',
    departmentName: 'Aerospace Engineering',
    branchCode: 'AS',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_bt',
    name: 'B.E. Biotechnology',
    degreeLevel: 'UG',
    departmentCode: 'BT',
    departmentName: 'Biotechnology',
    branchCode: 'BT',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_che',
    name: 'B.E. Chemical Engineering',
    degreeLevel: 'UG',
    departmentCode: 'CH',
    departmentName: 'Chemical Engineering',
    branchCode: 'CH',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_iem',
    name: 'B.E. Industrial Engineering and Management',
    degreeLevel: 'UG',
    departmentCode: 'IEM',
    departmentName: 'Industrial Engineering and Management (IEM)',
    branchCode: 'IM',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_ete',
    name: 'B.E. Electronics & Telecommunication Engineering',
    degreeLevel: 'UG',
    departmentCode: 'ETE',
    departmentName: 'Electronics & Telecommunication Engineering',
    branchCode: 'TE',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_eie',
    name: 'B.E. Electronics & Instrumentation Engineering',
    degreeLevel: 'UG',
    departmentCode: 'EIE',
    departmentName: 'Electronics & Instrumentation Engineering',
    branchCode: 'EI',
    durationYears: 4,
    totalSemesters: 8,
  },
  {
    id: 'ug_cy',
    name: 'B.E. Computer Science & Engineering (Cyber Security)',
    degreeLevel: 'UG',
    departmentCode: 'CSE',
    departmentName: 'Computer Science and Engineering (CSE)',
    branchCode: 'CY',
    durationYears: 4,
    totalSemesters: 8,
  },
];

export const RVCE_PG_PROGRAMS: RVCEProgram[] = [
  {
    id: 'pg_mtech_cse',
    name: 'M.Tech in Computer Science & Engineering',
    degreeLevel: 'PG',
    departmentCode: 'CSE',
    departmentName: 'Computer Science and Engineering (CSE)',
    branchCode: 'SCS',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_se',
    name: 'M.Tech in Software Engineering',
    degreeLevel: 'PG',
    departmentCode: 'ISE',
    departmentName: 'Information Science and Engineering (ISE)',
    branchCode: 'SSE',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_vlsi',
    name: 'M.Tech in VLSI Design & Embedded Systems',
    degreeLevel: 'PG',
    departmentCode: 'ECE',
    departmentName: 'Electronics and Communication Engineering (ECE)',
    branchCode: 'LVS',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_dc',
    name: 'M.Tech in Digital Communication',
    degreeLevel: 'PG',
    departmentCode: 'ECE',
    departmentName: 'Electronics and Communication Engineering (ECE)',
    branchCode: 'LDC',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_pe',
    name: 'M.Tech in Power Electronics',
    degreeLevel: 'PG',
    departmentCode: 'EEE',
    departmentName: 'Electrical and Electronics Engineering (EEE)',
    branchCode: 'EPE',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_md',
    name: 'M.Tech in Machine Design',
    degreeLevel: 'PG',
    departmentCode: 'ME',
    departmentName: 'Mechanical Engineering (ME)',
    branchCode: 'MMD',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_str',
    name: 'M.Tech in Structural Engineering',
    degreeLevel: 'PG',
    departmentCode: 'CV',
    departmentName: 'Civil Engineering (CV)',
    branchCode: 'CSE',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_bt',
    name: 'M.Tech in Biotechnology',
    degreeLevel: 'PG',
    departmentCode: 'BT',
    departmentName: 'Biotechnology',
    branchCode: 'BBI',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_ht',
    name: 'M.Tech in Highway Technology',
    degreeLevel: 'PG',
    departmentCode: 'CV',
    departmentName: 'Civil Engineering (CV)',
    branchCode: 'CHT',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mtech_it',
    name: 'M.Tech in Information Technology',
    degreeLevel: 'PG',
    departmentCode: 'ISE',
    departmentName: 'Information Science and Engineering (ISE)',
    branchCode: 'MIT',
    durationYears: 2,
    totalSemesters: 4,
  },
  {
    id: 'pg_mca',
    name: 'Master of Computer Applications (MCA)',
    degreeLevel: 'PG',
    departmentCode: 'MCA',
    departmentName: 'Master of Computer Applications (MCA)',
    branchCode: 'MCA',
    durationYears: 2,
    totalSemesters: 4,
  },
];

export const RVCE_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
export const RVCE_YEARS = [1, 2, 3, 4];

export function getProgramsByDegreeLevel(level: DegreeLevel): RVCEProgram[] {
  return level === 'PG' ? RVCE_PG_PROGRAMS : RVCE_UG_PROGRAMS;
}

export function getSemestersForDegreeLevel(level: DegreeLevel, programName?: string): number[] {
  if (level === 'PG') {
    return [1, 2, 3, 4];
  }
  return [1, 2, 3, 4, 5, 6, 7, 8];
}

export function getYearsForDegreeLevel(level: DegreeLevel): { year: number; label: string }[] {
  if (level === 'PG') {
    return [
      { year: 1, label: '1st Year (Sem 1-2)' },
      { year: 2, label: '2nd Year (Sem 3-4)' },
    ];
  }
  return [
    { year: 1, label: '1st Year (Sem 1-2)' },
    { year: 2, label: '2nd Year (Sem 3-4)' },
    { year: 3, label: '3rd Year (Sem 5-6)' },
    { year: 4, label: '4th Year (Sem 7-8)' },
  ];
}

/**
 * Validates VTU USN format:
 * - UG: 1RV<YY><2-letter branch><NNN> (e.g. 1RV21CS045)
 * - PG: 1RV<YY><2 to 4 letter branch><NN or NNN> (e.g. 1RV23SCS01, 1RV23MCA021, 1RV23LVS12)
 */
export function validateUSN(
  usn: string,
  selectedDeptName?: string,
  degreeLevel?: DegreeLevel,
  programName?: string
): {
  isValid: boolean;
  message?: string;
  detectedBranch?: string;
  branchMismatch?: boolean;
} {
  const trimmed = (usn || '').trim().toUpperCase();
  if (!trimmed) {
    return { isValid: false, message: 'USN is required' };
  }

  // Regex pattern for RVCE VTU USN:
  // Starts with 1RV, 2 digits year, 2 to 4 letters branch code, 2 to 3 digits roll number
  const usnRegex = /^1RV[0-9]{2}[A-Z]{2,4}[0-9]{2,3}$/;
  if (!usnRegex.test(trimmed)) {
    return {
      isValid: false,
      message: 'USN must follow VTU format: 1RV<YY><BRANCH><NUMBER> (e.g. 1RV21CS045 or 1RV23SCS01)',
    };
  }

  // Extract branch letters (between index 5 and first trailing digit)
  const match = trimmed.match(/^1RV[0-9]{2}([A-Z]{2,4})[0-9]{2,3}$/);
  const branchCode = match ? match[1] : '';

  let branchMismatch = false;

  if (programName) {
    const allPrograms = [...RVCE_UG_PROGRAMS, ...RVCE_PG_PROGRAMS];
    const prog = allPrograms.find(
      (p) => p.name.toLowerCase() === programName.toLowerCase() || p.id === programName
    );
    if (prog && prog.branchCode && branchCode && prog.branchCode !== branchCode) {
      // Check if it matches department branch code or program branch code
      if (!prog.departmentCode.includes(branchCode)) {
        branchMismatch = true;
      }
    }
  }

  return {
    isValid: true,
    detectedBranch: branchCode,
    branchMismatch,
    message: branchMismatch
      ? `Branch code '${branchCode}' in USN differs from selected program code`
      : undefined,
  };
}

/**
 * Validates official RVCE email address
 */
export function validateRVCEEmail(email: string): { isValid: boolean; message?: string } {
  const trimmed = (email || '').trim().toLowerCase();
  if (!trimmed) {
    return { isValid: false, message: 'Email is required' };
  }

  if (!trimmed.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)) {
    return {
      isValid: false,
      message: `Registration is restricted to @${ALLOWED_EMAIL_DOMAIN} institutional accounts.`,
    };
  }

  return { isValid: true };
}
