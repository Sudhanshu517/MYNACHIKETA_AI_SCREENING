import axios, { AxiosInstance } from 'axios';
import { GitHubAnalysis, GitHubFetchResult, GitHubRepoSummary, GitHubStatus } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// GitHub REST API service
// Completely independent of Gemini. Fetches profile + repos, computes metrics.
// ─────────────────────────────────────────────────────────────────────────────

// Keywords for AI/ML repository classification
const AI_ML_KEYWORDS = [
  'ai', 'ml', 'machine-learning', 'deep-learning', 'neural', 'nlp',
  'computer-vision', 'tensorflow', 'pytorch', 'keras', 'sklearn',
  'scikit', 'huggingface', 'transformers', 'llm', 'gpt', 'bert',
  'diffusion', 'generative', 'reinforcement', 'chatbot', 'opencv',
  'yolo', 'cnn', 'rnn', 'lstm', 'gan',
];

// Keywords for web development repository classification
const WEB_DEV_KEYWORDS = [
  'web', 'frontend', 'backend', 'fullstack', 'react', 'vue', 'angular',
  'next', 'nuxt', 'express', 'django', 'flask', 'fastapi', 'spring',
  'laravel', 'rails', 'node', 'html', 'css', 'tailwind', 'bootstrap',
  'graphql', 'rest', 'api', 'website', 'portfolio', 'ecommerce',
  'dashboard', 'cms', 'blog',
];

// ─────────────────────────────────────────────────────────────────────────────
// URL Validation
// Accepts: https://github.com/username  or  https://github.com/username/
// Rejects: repos, orgs, invalid hosts, non-GitHub URLs
// ─────────────────────────────────────────────────────────────────────────────

export function validateGitHubProfileUrl(url: string): {
  valid: boolean;
  username?: string;
  reason?: string;
} {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    return { valid: false, reason: 'URL is empty or missing' };
  }

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return { valid: false, reason: 'URL is not a valid URL format' };
  }

  if (parsed.hostname !== 'github.com') {
    return { valid: false, reason: 'URL hostname is not github.com' };
  }

  // pathname examples:
  //   /username        → valid profile
  //   /username/       → valid profile (trailing slash stripped by URL parser)
  //   /username/repo   → invalid (repository URL)
  //   /                → invalid (root)
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (segments.length === 0) {
    return { valid: false, reason: 'URL has no username segment' };
  }

  if (segments.length > 1) {
    return {
      valid: false,
      reason: 'URL appears to be a repository or sub-page URL, not a profile URL',
    };
  }

  const username = segments[0];

  // GitHub usernames: 1-39 chars, alphanumeric + hyphens, no leading/trailing hyphen
  const usernameRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$|^[a-zA-Z0-9]$/;
  if (!usernameRegex.test(username)) {
    return { valid: false, reason: `"${username}" is not a valid GitHub username` };
  }

  // Reject known GitHub system paths that look like usernames
  const SYSTEM_PATHS = new Set([
    'orgs', 'organizations', 'apps', 'marketplace', 'topics',
    'trending', 'explore', 'features', 'enterprise', 'pricing',
    'blog', 'about', 'contact', 'login', 'signup', 'join',
  ]);
  if (SYSTEM_PATHS.has(username.toLowerCase())) {
    return { valid: false, reason: 'URL points to a GitHub system path, not a user profile' };
  }

  return { valid: true, username };
}

// ─────────────────────────────────────────────────────────────────────────────
// Axios instance factory
// ─────────────────────────────────────────────────────────────────────────────

function createGitHubClient(): AxiosInstance {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'MY_NACHIKETA-Bot/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return axios.create({
    baseURL: 'https://api.github.com',
    timeout: 10_000,
    headers,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// GitHub raw API response shapes (subset of fields we use)
// ─────────────────────────────────────────────────────────────────────────────

interface GitHubUserResponse {
  login: string;
  name: string | null;
  bio: string | null;
  followers: number;
  following: number;
  public_repos: number;
  created_at: string;
  html_url: string;
  avatar_url: string;
  location: string | null;
  company: string | null;
  blog: string | null;
}

interface GitHubRepoResponse {
  name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  size: number;
  topics: string[];
  created_at: string;
  updated_at: string;
  default_branch: string;
  license: { name: string } | null;
  fork: boolean;
  private: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Profile fetch
// ─────────────────────────────────────────────────────────────────────────────

async function fetchProfile(
  client: AxiosInstance,
  username: string
): Promise<GitHubUserResponse> {
  const response = await client.get<GitHubUserResponse>(`/users/${username}`);
  return response.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Repository fetch — paginated, all public non-forked repos
// ─────────────────────────────────────────────────────────────────────────────

async function fetchAllRepos(
  client: AxiosInstance,
  username: string
): Promise<GitHubRepoResponse[]> {
  const allRepos: GitHubRepoResponse[] = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const response = await client.get<GitHubRepoResponse[]>(
      `/users/${username}/repos`,
      {
        params: {
          per_page: perPage,
          page,
          type: 'owner',
          sort: 'updated',
          direction: 'desc',
        },
      }
    );

    const repos = response.data;
    // Include only public, non-forked repos (candidate's own work)
    const ownPublicRepos = repos.filter((r) => !r.private && !r.fork);
    allRepos.push(...ownPublicRepos);

    if (repos.length < perPage) break; // Last page reached
    page++;
    if (page > 10) break; // Safety cap at 1000 repos
  }

  return allRepos;
}

// ─────────────────────────────────────────────────────────────────────────────
// Compute metrics — pure function, no network calls
// ─────────────────────────────────────────────────────────────────────────────

function computeMetrics(
  profile: GitHubUserResponse,
  rawRepos: GitHubRepoResponse[]
): GitHubAnalysis {
  const now = new Date();
  const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  const sixMonthsAgo = new Date(now.getTime() - 183 * 24 * 60 * 60 * 1000);

  // ── Repository summaries ──────────────────────────────────────────────────
  const repositories: GitHubRepoSummary[] = rawRepos.map((r) => ({
    name: r.name,
    description: r.description,
    language: r.language,
    stars: r.stargazers_count,
    forks: r.forks_count,
    size: r.size,
    topics: Array.isArray(r.topics) ? r.topics : [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    defaultBranch: r.default_branch,
    license: r.license?.name ?? null,
  }));

  // ── Star metrics ──────────────────────────────────────────────────────────
  const totalStars = repositories.reduce((sum, r) => sum + r.stars, 0);
  const averageStars =
    repositories.length > 0
      ? Math.round((totalStars / repositories.length) * 10) / 10
      : 0;

  // ── Recency metrics ───────────────────────────────────────────────────────
  const reposUpdatedLastYear = repositories.filter(
    (r) => new Date(r.updatedAt) >= oneYearAgo
  ).length;
  const reposUpdatedLast6Months = repositories.filter(
    (r) => new Date(r.updatedAt) >= sixMonthsAgo
  ).length;
  const recentActivity = reposUpdatedLast6Months > 0;

  // ── Language metrics ──────────────────────────────────────────────────────
  const langCounts: Record<string, number> = {};
  for (const r of repositories) {
    if (r.language) {
      langCounts[r.language] = (langCounts[r.language] ?? 0) + 1;
    }
  }
  const languages = Object.keys(langCounts);
  const topLanguages = Object.entries(langCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([lang]) => lang);

  // ── Size metrics ──────────────────────────────────────────────────────────
  const largestRepo =
    repositories.length > 0
      ? repositories.reduce((prev, curr) =>
          curr.size > prev.size ? curr : prev
        ).name
      : null;

  const averageRepoSize =
    repositories.length > 0
      ? Math.round(
          repositories.reduce((sum, r) => sum + r.size, 0) / repositories.length
        )
      : 0;

  // ── Quality signals ───────────────────────────────────────────────────────
  const hasLicense = repositories.some((r) => r.license !== null);

  // ── Category classification ───────────────────────────────────────────────
  function matchesKeywords(repo: GitHubRepoSummary, keywords: string[]): boolean {
    const text = [repo.name, repo.description ?? '', ...repo.topics]
      .join(' ')
      .toLowerCase();
    return keywords.some((kw) => text.includes(kw));
  }

  const aiMlRepoCount = repositories.filter((r) =>
    matchesKeywords(r, AI_ML_KEYWORDS)
  ).length;
  const webDevRepoCount = repositories.filter((r) =>
    matchesKeywords(r, WEB_DEV_KEYWORDS)
  ).length;

  // ── Diversity ─────────────────────────────────────────────────────────────
  let repositoryDiversity: 'Low' | 'Medium' | 'High';
  if (languages.length > 5) {
    repositoryDiversity = 'High';
  } else if (languages.length >= 3) {
    repositoryDiversity = 'Medium';
  } else {
    repositoryDiversity = 'Low';
  }

  // ── Contribution consistency ──────────────────────────────────────────────
  // Based on how many repos have been updated within different time windows
  let contributionConsistency: 'Low' | 'Medium' | 'High';
  if (reposUpdatedLast6Months >= 5) {
    contributionConsistency = 'High';
  } else if (reposUpdatedLastYear >= 3) {
    contributionConsistency = 'Medium';
  } else {
    contributionConsistency = 'Low';
  }

  return {
    // Profile fields
    username: profile.login,
    displayName: profile.name,
    bio: profile.bio,
    followers: profile.followers,
    following: profile.following,
    publicRepos: profile.public_repos,
    accountCreatedAt: profile.created_at,
    profileUrl: profile.html_url,
    avatarUrl: profile.avatar_url,
    location: profile.location,
    company: profile.company,
    blog: profile.blog || null,

    // Repositories
    repositories,

    // Metrics
    totalStars,
    averageStars,
    reposUpdatedLastYear,
    reposUpdatedLast6Months,
    languages,
    topLanguages,
    largestRepo,
    averageRepoSize,
    hasLicense,
    aiMlRepoCount,
    webDevRepoCount,
    repositoryDiversity,
    recentActivity,
    contributionConsistency,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Rate-limit-aware error classifier
// ─────────────────────────────────────────────────────────────────────────────

function classifyGitHubError(err: unknown): { status: GitHubStatus; message: string } {
  if (axios.isAxiosError(err)) {
    const httpStatus = err.response?.status;
    const remaining = err.response?.headers?.['x-ratelimit-remaining'];
    const apiMessage =
      (err.response?.data as { message?: string })?.message ?? err.message;

    if (httpStatus === 403) {
      if (remaining === '0') {
        return {
          status: 'failed',
          message:
            'GitHub API rate limit exceeded. Add GITHUB_TOKEN to .env for 5,000 req/hr.',
        };
      }
      return {
        status: 'failed',
        message: `GitHub API access forbidden: ${apiMessage}`,
      };
    }

    if (httpStatus === 404) {
      return {
        status: 'failed',
        message: 'GitHub profile not found (private or non-existent)',
      };
    }

    if (httpStatus === 422) {
      return {
        status: 'failed',
        message: `GitHub API unprocessable entity: ${apiMessage}`,
      };
    }

    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      return { status: 'failed', message: 'GitHub API request timed out (10s)' };
    }

    return {
      status: 'failed',
      message: `GitHub API error (HTTP ${httpStatus ?? 'unknown'}): ${apiMessage}`,
    };
  }

  return { status: 'failed', message: `Unexpected GitHub error: ${String(err)}` };
}

// ─────────────────────────────────────────────────────────────────────────────
// Main export: fetchGitHubAnalysis
//
// Validates URL → checks 24h cache → fetches profile + repos → computes metrics.
//
// Never throws. Always returns GitHubFetchResult with an appropriate status.
// The caller (processingService) continues evaluation regardless of outcome.
// ─────────────────────────────────────────────────────────────────────────────

export async function fetchGitHubAnalysis(
  githubProfileUrl: string,
  cached?: {
    status: GitHubStatus;
    analysis: GitHubAnalysis | null;
    fetchedAt: Date | null;
  }
): Promise<GitHubFetchResult> {
  const fetchedAt = new Date();

  // ── Step 1: Validate URL ──────────────────────────────────────────────────
  const validation = validateGitHubProfileUrl(githubProfileUrl);
  if (!validation.valid) {
    console.warn(
      `[GitHub] ✗ Invalid profile URL "${githubProfileUrl}": ${validation.reason}`
    );
    return { status: 'invalid', analysis: null, fetchedAt, error: validation.reason };
  }

  const username = validation.username!;

  // ── Step 2: Check 24-hour cache ───────────────────────────────────────────
  if (
    cached &&
    cached.status === 'success' &&
    cached.analysis !== null &&
    cached.fetchedAt !== null
  ) {
    const ageMs = fetchedAt.getTime() - new Date(cached.fetchedAt).getTime();
    const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

    if (ageMs < CACHE_TTL_MS) {
      console.log(
        `[GitHub] ↩ Using cached analysis for "${username}" ` +
          `(cached ${Math.round(ageMs / 60000)}m ago, TTL 24h)`
      );
      return {
        status: 'success',
        analysis: cached.analysis,
        fetchedAt: new Date(cached.fetchedAt),
      };
    }
  }

  // ── Step 3: Fetch profile ─────────────────────────────────────────────────
  const client = createGitHubClient();
  console.log(`[GitHub] Fetching profile for "${username}"…`);

  let profile: GitHubUserResponse;
  try {
    profile = await fetchProfile(client, username);
    console.log(
      `[GitHub] ✓ Profile: ${profile.name ?? username} | ` +
        `${profile.public_repos} public repos | ` +
        `${profile.followers} followers`
    );
  } catch (err) {
    const { status, message } = classifyGitHubError(err);
    console.warn(`[GitHub] ✗ Profile fetch failed for "${username}": ${message}`);
    return { status, analysis: null, fetchedAt, error: message };
  }

  // ── Step 4: Fetch repositories ────────────────────────────────────────────
  let rawRepos: GitHubRepoResponse[] = [];
  try {
    rawRepos = await fetchAllRepos(client, username);
    console.log(
      `[GitHub] ✓ ${rawRepos.length} public non-forked repos fetched for "${username}"`
    );
  } catch (err) {
    const { message } = classifyGitHubError(err);
    // Non-fatal — continue with profile data only, repos empty
    console.warn(
      `[GitHub] ⚠ Repo fetch failed for "${username}": ${message} — continuing with empty repos`
    );
  }

  // ── Step 5: Compute metrics ───────────────────────────────────────────────
  const analysis = computeMetrics(profile, rawRepos);

  console.log(
    `[GitHub] ✓ Metrics computed for "${username}": ` +
      `${analysis.totalStars} ★ | ` +
      `langs: [${analysis.topLanguages.join(', ')}] | ` +
      `AI/ML: ${analysis.aiMlRepoCount} | ` +
      `diversity: ${analysis.repositoryDiversity} | ` +
      `recentActivity: ${analysis.recentActivity}`
  );

  return { status: 'success', analysis, fetchedAt };
}
