// RVCE Institutional Configuration and Validation Utilities

export const ALLOWED_EMAIL_DOMAIN = 'rvce.edu.in';

export interface RVCEDepartment {
  id: string;
  name: string;
  code: string;
  branchCode: string; // VTU 2-letter branch code in USN
}

export const RVCE_DEPARTMENTS: RVCEDepartment[] = [
  { id: 'dept_cse', name: 'Computer Science and Engineering (CSE)', code: 'CSE', branchCode: 'CS' },
  { id: 'dept_ise', name: 'Information Science and Engineering (ISE)', code: 'ISE', branchCode: 'IS' },
  { id: 'dept_ece', name: 'Electronics and Communication Engineering (ECE)', code: 'ECE', branchCode: 'EC' },
  { id: 'dept_eee', name: 'Electrical and Electronics Engineering (EEE)', code: 'EEE', branchCode: 'EE' },
  { id: 'dept_me', name: 'Mechanical Engineering (ME)', code: 'ME', branchCode: 'ME' },
  { id: 'dept_cv', name: 'Civil Engineering (CV)', code: 'CV', branchCode: 'CV' },
  { id: 'dept_iem', name: 'Industrial Engineering and Management (IEM)', code: 'IEM', branchCode: 'IM' },
  { id: 'dept_che', name: 'Chemical Engineering', code: 'CH', branchCode: 'CH' },
  { id: 'dept_bt', name: 'Biotechnology', code: 'BT', branchCode: 'BT' },
  { id: 'dept_as', name: 'Aerospace Engineering', code: 'AS', branchCode: 'AS' },
  { id: 'dept_aiml', name: 'AI & Machine Learning (AI&ML)', code: 'AIML', branchCode: 'AI' },
  { id: 'dept_aids', name: 'AI & Data Science (AI&DS)', code: 'AIDS', branchCode: 'AD' },
];

export const RVCE_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
export const RVCE_YEARS = [1, 2, 3, 4];

/**
 * Validates VTU USN format: 1RV<YY><BRANCH><NNN>
 * Example: 1RV21CS045
 */
export function validateUSN(usn: string, selectedDeptName?: string): {
  isValid: boolean;
  message?: string;
  detectedBranch?: string;
  branchMismatch?: boolean;
} {
  const trimmed = (usn || '').trim().toUpperCase();
  if (!trimmed) {
    return { isValid: false, message: 'USN is required' };
  }

  // Regex pattern for RVCE VTU USN: 1RV followed by 2 digits year, 2 letters branch, 3 digits roll
  const usnRegex = /^1RV[0-9]{2}[A-Z]{2}[0-9]{3}$/;
  if (!usnRegex.test(trimmed)) {
    return {
      isValid: false,
      message: 'USN must follow VTU format: 1RV<YY><BRANCH><NNN> (e.g. 1RV21CS045)',
    };
  }

  const branchCode = trimmed.substring(5, 7);
  let branchMismatch = false;

  if (selectedDeptName) {
    const dept = RVCE_DEPARTMENTS.find(
      (d) =>
        d.name.toLowerCase() === selectedDeptName.toLowerCase() ||
        d.code.toLowerCase() === selectedDeptName.toLowerCase() ||
        selectedDeptName.toLowerCase().includes(d.code.toLowerCase())
    );

    if (dept && dept.branchCode !== branchCode) {
      branchMismatch = true;
    }
  }

  return {
    isValid: true,
    detectedBranch: branchCode,
    branchMismatch,
    message: branchMismatch
      ? `Branch code '${branchCode}' in USN differs from selected department`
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
