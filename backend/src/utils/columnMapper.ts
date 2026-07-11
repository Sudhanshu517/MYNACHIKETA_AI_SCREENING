// ── Column Mapper ─────────────────────────────────────────────────────────────
// Normalises raw CSV/XLSX row headers into the internal camelCase field names.
// Handles:
//   • The application's own camelCase convention  (bestAiProject, resumeLink …)
//   • The actual ScreenWise AI dataset columns      (best_ai_project, resume, test_la, test_code …)
//   • Case-insensitive matching and extra whitespace
// Columns not listed in the map (s_no …) are silently dropped.

export interface NormalizedRow {
  name: string;
  email: string;
  college: string;
  branch: string;
  cgpa: string;
  bestAiProject: string;
  researchWork: string;
  githubProfile: string;
  resumeLink: string;
  // Optional assessment scores from the dataset (test_la, test_code)
  // Empty string means the column was absent in the source file.
  logicalAptitudeScore: string;
  codingTestScore: string;
}

// Maps every known alias (lowercased, no spaces) → internal field name
const COLUMN_MAP: Record<string, keyof NormalizedRow> = {
  // name
  name: 'name',

  // email
  email: 'email',

  // college / institution
  college: 'college',
  institution: 'college',
  university: 'college',

  // branch / department
  branch: 'branch',
  department: 'branch',
  stream: 'branch',

  // cgpa / gpa
  cgpa: 'cgpa',
  gpa: 'cgpa',
  score: 'cgpa',

  // bestAiProject — camelCase and snake_case variants
  bestaiproject: 'bestAiProject',
  best_ai_project: 'bestAiProject',
  aiproject: 'bestAiProject',
  ai_project: 'bestAiProject',

  // researchWork — camelCase and snake_case variants
  researchwork: 'researchWork',
  research_work: 'researchWork',
  research: 'researchWork',

  // githubProfile — multiple common names
  githubprofile: 'githubProfile',
  github_profile: 'githubProfile',
  github: 'githubProfile',
  githuburl: 'githubProfile',
  github_url: 'githubProfile',

  // resumeLink — multiple common names
  resumelink: 'resumeLink',
  resume_link: 'resumeLink',
  resume: 'resumeLink',
  resumeurl: 'resumeLink',
  resume_url: 'resumeLink',
  cv: 'resumeLink',
  cvlink: 'resumeLink',
  cv_link: 'resumeLink',

  // logicalAptitudeScore — dataset column: test_la
  test_la: 'logicalAptitudeScore',
  testla: 'logicalAptitudeScore',
  logicalapt: 'logicalAptitudeScore',
  logicalaptitudescore: 'logicalAptitudeScore',
  logical_aptitude_score: 'logicalAptitudeScore',
  aptitude: 'logicalAptitudeScore',

  // codingTestScore — dataset column: test_code
  test_code: 'codingTestScore',
  testcode: 'codingTestScore',
  codingtestscore: 'codingTestScore',
  coding_test_score: 'codingTestScore',
  codingtest: 'codingTestScore',
  coding_test: 'codingTestScore',
};

/**
 * Converts a raw row from a CSV or XLSX parser into the internal NormalizedRow shape.
 * Unknown columns are silently ignored.
 */
export function normalizeRow(raw: Record<string, string>): NormalizedRow {
  const result: NormalizedRow = {
    name: '',
    email: '',
    college: '',
    branch: '',
    cgpa: '',
    bestAiProject: '',
    researchWork: '',
    githubProfile: '',
    resumeLink: '',
    logicalAptitudeScore: '', // empty = missing column → treated as null downstream
    codingTestScore: '',      // empty = missing column → treated as null downstream
  };

  for (const rawKey of Object.keys(raw)) {
    // Normalise the column header: lowercase + strip all whitespace/underscores for lookup
    const lookupKey = rawKey.trim().toLowerCase().replace(/\s+/g, '_');
    const internalField = COLUMN_MAP[lookupKey];

    // Also try stripping underscores for camelCase-style lookups
    const lookupKeyNoSep = rawKey.trim().toLowerCase().replace(/[\s_]+/g, '');
    const internalFieldNoSep = COLUMN_MAP[lookupKeyNoSep];

    const field = internalField ?? internalFieldNoSep;
    if (field) {
      result[field] = (raw[rawKey] ?? '').trim();
    }
  }

  return result;
}

/**
 * Returns the set of internal field names that were populated from the raw row.
 * Useful for logging which columns were detected.
 */
export function detectColumnNames(sampleRow: Record<string, string>): string[] {
  const detected: string[] = [];
  for (const rawKey of Object.keys(sampleRow)) {
    const lookupKey = rawKey.trim().toLowerCase().replace(/\s+/g, '_');
    const lookupKeyNoSep = rawKey.trim().toLowerCase().replace(/[\s_]+/g, '');
    const field = COLUMN_MAP[lookupKey] ?? COLUMN_MAP[lookupKeyNoSep];
    if (field) detected.push(`${rawKey} → ${field}`);
    else detected.push(`${rawKey} → (ignored)`);
  }
  return detected;
}
