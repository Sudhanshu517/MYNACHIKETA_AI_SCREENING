// ============================================================
// Shared TypeScript types for ScreenWise AI backend
// ============================================================

export interface CandidateRow {
  name: string;
  email: string;
  college: string;
  branch: string;
  cgpa: string;
  bestAiProject: string;
  researchWork: string;
  githubProfile: string;
  resumeLink: string;
}

export interface EvaluationScores {
  overall: number;
  technicalMatch: number;
  educationMatch: number;
  projectStrength: number;
  experienceStrength: number;
  communicationEstimate: number;
}

export interface EvaluationResult {
  scores: EvaluationScores;
  matchingSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  summary: string;
  recommendation: 'Strong Hire' | 'Hire' | 'Consider' | 'No Hire';
}

export type ResumeStatus = 'pending' | 'downloaded' | 'failed' | 'parsed';

export type GitHubStatus = 'pending' | 'success' | 'failed' | 'invalid';

// ─────────────────────────────────────────────────────────────────────────────
// GitHub data types
// ─────────────────────────────────────────────────────────────────────────────

export interface GitHubRepoSummary {
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  size: number; // KB
  topics: string[];
  createdAt: string;
  updatedAt: string;
  defaultBranch: string;
  license: string | null;
}

export interface GitHubAnalysis {
  // Profile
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

  // Repositories (top 100 by update date)
  repositories: GitHubRepoSummary[];

  // Computed metrics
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

export interface GitHubFetchResult {
  status: GitHubStatus;
  analysis: GitHubAnalysis | null;
  fetchedAt: Date;
  error?: string;
}

export type ProcessingStatus = 'idle' | 'running' | 'completed' | 'failed';

export interface ProcessingState {
  status: ProcessingStatus;
  total: number;
  completed: number;
  failed: number;
  startedAt: Date | null;
  finishedAt: Date | null;
}
