// ============================================================
// Frontend TypeScript types that mirror backend data shapes
// ============================================================

export type GitHubStatus = 'pending' | 'success' | 'failed' | 'invalid';

export interface GitHubRepoSummary {
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  size: number;
  topics: string[];
  createdAt: string;
  updatedAt: string;
  defaultBranch: string;
  license: string | null;
}

export interface GitHubAnalysis {
  username: string;
  displayName: string | null;
  bio: string | null;
  followers: number;
  following: number;
  publicRepos: number;
  accountCreatedAt: string;
  profileUrl: string;
  avatarUrl: string;
  location: string | null;
  company: string | null;
  blog: string | null;
  repositories: GitHubRepoSummary[];
  totalStars: number;
  averageStars: number;
  reposUpdatedLastYear: number;
  reposUpdatedLast6Months: number;
  languages: string[];
  topLanguages: string[];
  largestRepo: string | null;
  averageRepoSize: number;
  hasLicense: boolean;
  aiMlRepoCount: number;
  webDevRepoCount: number;
  repositoryDiversity: 'Low' | 'Medium' | 'High';
  recentActivity: boolean;
  contributionConsistency: 'Low' | 'Medium' | 'High';
}

export interface Job {
  _id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface Candidate {
  _id: string;
  name: string;
  email: string;
  college: string;
  branch: string;
  cgpa: number;
  bestAiProject: string;
  researchWork: string;
  githubProfile: string;
  resumeLink: string;
  resumeText: string;
  resumeStatus: 'pending' | 'downloaded' | 'failed' | 'parsed';
  jobId: string;
  createdAt: string;
  // Assessment scores from the ScreenWise AI dataset (null if not in the imported file)
  logicalAptitudeScore: number | null;
  codingTestScore: number | null;
}

export interface EvaluationScores {
  overall: number;
  technicalMatch: number;
  educationMatch: number;
  projectStrength: number;
  experienceStrength: number;
  communicationEstimate: number;
}

export interface Evaluation {
  _id: string;
  candidateId: string;
  jobId: string;
  scores: EvaluationScores;
  // Contribution breakdown — how much each factor influenced the overall score
  resumeContribution: number | null;
  codingContribution: number | null;
  aptitudeContribution: number | null;
  projectContribution: number | null;
  cgpaContribution: number | null;
  matchingSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  summary: string;
  recommendation: 'Strong Hire' | 'Hire' | 'Consider' | 'No Hire';
  evaluatedAt: string;
  // GitHub analysis fields
  githubAnalysis: GitHubAnalysis | null;
  githubFetchedAt: string | null;
  githubStatus: GitHubStatus;
  githubScore: number | null;       // 0-5, Gemini-scored within resumeContribution
  githubJustification: string;
}

export interface RankedCandidate {
  candidate: Candidate;
  scores: EvaluationScores | null;
  matchingSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  summary: string;
  recommendation: string;
  // Contribution breakdown (null before evaluation runs)
  resumeContribution: number | null;
  codingContribution: number | null;
  aptitudeContribution: number | null;
  projectContribution: number | null;
  cgpaContribution: number | null;
  // GitHub quick-view (for list cards)
  githubStatus: GitHubStatus;
  githubScore: number | null;
}

export interface CandidateDetail {
  candidate: Candidate;
  evaluation: Evaluation | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ProcessingState {
  status: 'idle' | 'running' | 'completed' | 'failed';
  total: number;
  completed: number;
  failed: number;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface UploadResult {
  total: number;
  imported: number;
  skipped: number;
  errors: Array<{ row: number; candidateName: string; reason: string }>;
}
