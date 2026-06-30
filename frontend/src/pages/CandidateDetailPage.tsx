import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Github, ExternalLink, CheckCircle, XCircle, BarChart3, ClipboardList, Code2, Brain, FolderKanban, GraduationCap, Star, GitFork, AlertTriangle, Activity, Globe, Users } from 'lucide-react';
import { fetchCandidateById } from '../services/api';
import { ScoreBar } from '../components/ScoreBar';
import { Badge } from '../components/Badge';
import { SkeletonBlock } from '../components/SkeletonRow';
import { recommendationBadge, resumeStatusBadge, scoreColor, scoreBarColor } from '../utils/cn';
import type { CandidateDetail, GitHubAnalysis, GitHubStatus } from '../types';

// ── Contribution Card ────────────────────────────────────────────────────────

interface ContribCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | null;
  max: number; // category maximum (e.g. 40 for resume, 30 for coding)
  color: string; // tailwind bg-* class for the bar
}

function ContribCard({ icon, label, value, max, color }: ContribCardProps) {
  const display = value ?? 0;
  const pct = Math.min(100, Math.round((display / max) * 100));
  return (
    <div className="glass rounded-xl border border-border p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-sm font-medium">{label}</span>
        {value === null && (
          <Badge className="ml-auto bg-gray-500/10 text-gray-400 border border-gray-500/20 text-xs">
            N/A
          </Badge>
        )}
      </div>
      <div className="flex items-end gap-3">
        <span className={`text-3xl font-bold ${scoreColor(display)}`}>{display}</span>
        <span className="text-xs text-muted-foreground mb-1">/ {max} pts</span>
      </div>
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ── Score Pill ───────────────────────────────────────────────────────────────

interface ScorePillProps {
  label: string;
  value: number | null;
}

function ScorePill({ label, value }: ScorePillProps) {
  if (value === null) {
    return (
      <div className="glass rounded-lg border border-border p-3 flex flex-col items-center gap-1">
        <span className="text-lg font-bold text-muted-foreground">—</span>
        <span className="text-xs text-muted-foreground text-center">{label}</span>
      </div>
    );
  }
  return (
    <div className="glass rounded-lg border border-border p-3 flex flex-col items-center gap-1">
      <span className={`text-2xl font-bold ${scoreColor(value)}`}>{value}</span>
      <span className="text-xs text-muted-foreground text-center">{label}</span>
    </div>
  );
}

// ── GitHub Status Warning ─────────────────────────────────────────────────

function githubStatusMessage(status: GitHubStatus, profileUrl: string): string {
  switch (status) {
    case 'invalid':
      return `The stored GitHub URL "${profileUrl}" is not a valid profile URL and was skipped.`;
    case 'failed':
      return 'GitHub profile could not be fetched (private profile, not found, or API rate limit). Gemini evaluated without GitHub data.';
    case 'pending':
      return 'GitHub analysis has not been run yet for this candidate.';
    default:
      return '';
  }
}

// ── Language Pill ─────────────────────────────────────────────────────

const LANG_COLORS: Record<string, string> = {
  TypeScript: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  JavaScript: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  Python: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  Rust: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  Go: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  Java: 'bg-red-500/20 text-red-300 border-red-500/30',
  'C++': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  C: 'bg-gray-500/20 text-gray-300 border-gray-500/30',
  Ruby: 'bg-red-400/20 text-red-300 border-red-400/30',
  Kotlin: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
  Swift: 'bg-orange-400/20 text-orange-300 border-orange-400/30',
  Dart: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  Shell: 'bg-green-500/20 text-green-300 border-green-500/30',
  HTML: 'bg-orange-600/20 text-orange-300 border-orange-600/30',
  CSS: 'bg-blue-600/20 text-blue-300 border-blue-600/30',
};

function LangBadge({ lang }: { lang: string }) {
  const cls = LANG_COLORS[lang] ?? 'bg-slate-500/20 text-slate-300 border-slate-500/30';
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-mono ${cls}`}>{lang}</span>
  );
}

// ── GitHub Analysis Section ───────────────────────────────────────────

interface GitHubSectionProps {
  analysis: GitHubAnalysis | null;
  githubStatus: GitHubStatus;
  githubScore: number | null;
  githubJustification: string;
  profileUrl: string;
}

function GitHubSection({
  analysis,
  githubStatus,
  githubScore,
  githubJustification,
  profileUrl,
}: GitHubSectionProps) {
  const hasData = githubStatus === 'success' && analysis !== null;

  return (
    <div className="glass rounded-xl border border-slate-500/20 p-6">
      {/* Header */}
      <h2 className="font-semibold mb-5 flex items-center gap-2">
        <Github className="w-4 h-4 text-slate-300" />
        GitHub Analysis
        {hasData && (
          <a
            href={analysis.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3" />
            @{analysis.username}
          </a>
        )}
      </h2>

      {/* Warning banner for non-success statuses */}
      {!hasData && (
        <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 mb-5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-300">
            {githubStatusMessage(githubStatus, profileUrl)}
          </p>
        </div>
      )}

      {hasData && (
        <>
          {/* Profile bio row */}
          {analysis.bio && (
            <p className="text-sm text-muted-foreground mb-4 italic leading-relaxed">
              “{analysis.bio}”
            </p>
          )}

          {/* Stats grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="glass rounded-lg border border-border p-3 flex flex-col gap-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Globe className="w-3 h-3" /> Repositories
              </span>
              <span className="text-2xl font-bold text-primary">{analysis.publicRepos}</span>
            </div>
            <div className="glass rounded-lg border border-border p-3 flex flex-col gap-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Star className="w-3 h-3 text-yellow-400" /> Total Stars
              </span>
              <span className="text-2xl font-bold text-yellow-400">{analysis.totalStars}</span>
            </div>
            <div className="glass rounded-lg border border-border p-3 flex flex-col gap-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Users className="w-3 h-3" /> Followers
              </span>
              <span className="text-2xl font-bold">{analysis.followers}</span>
            </div>
            <div className="glass rounded-lg border border-border p-3 flex flex-col gap-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Activity className="w-3 h-3" /> Recent Repos (6m)
              </span>
              <span className={`text-2xl font-bold ${
                analysis.reposUpdatedLast6Months > 0 ? 'text-emerald-400' : 'text-muted-foreground'
              }`}>
                {analysis.reposUpdatedLast6Months}
              </span>
            </div>
          </div>

          {/* Languages + Diversity */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <span className="text-xs text-muted-foreground mr-1">Top languages:</span>
            {analysis.topLanguages.length > 0 ? (
              analysis.topLanguages.map((l) => <LangBadge key={l} lang={l} />)
            ) : (
              <span className="text-xs text-muted-foreground">None detected</span>
            )}
            <span className="ml-auto">
              <Badge
                className={`text-xs border ${
                  analysis.repositoryDiversity === 'High'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : analysis.repositoryDiversity === 'Medium'
                    ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                    : 'bg-gray-500/10 text-gray-400 border-gray-500/20'
                }`}
              >
                {analysis.repositoryDiversity} Diversity
              </Badge>
            </span>
          </div>

          {/* AI/ML + Web chips */}
          <div className="flex items-center gap-3 mb-5 flex-wrap">
            {analysis.aiMlRepoCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25">
                <Brain className="w-3 h-3" />
                {analysis.aiMlRepoCount} AI / ML {analysis.aiMlRepoCount === 1 ? 'repo' : 'repos'}
              </span>
            )}
            {analysis.webDevRepoCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/25">
                <Code2 className="w-3 h-3" />
                {analysis.webDevRepoCount} Web {analysis.webDevRepoCount === 1 ? 'repo' : 'repos'}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
                analysis.recentActivity
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                  : 'bg-gray-500/10 text-gray-400 border-gray-500/20'
              }`}
            >
              <Activity className="w-3 h-3" />
              {analysis.recentActivity ? 'Recently Active' : 'No Recent Activity'}
            </span>
            {analysis.averageStars > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-yellow-500/10 text-yellow-300 border border-yellow-500/20">
                <Star className="w-3 h-3" />
                {analysis.averageStars} avg stars
              </span>
            )}
          </div>
        </>
      )}

      {/* GitHub Score — always shown if we have an evaluation */}
      {(githubScore !== null || githubJustification) && (
        <div className="border-t border-border/50 pt-4">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-sm font-medium flex items-center gap-1.5">
              <Github className="w-3.5 h-3.5" />
              GitHub Quality Score
            </span>
            <span className={`text-xl font-bold ml-auto ${
              githubScore === null
                ? 'text-muted-foreground'
                : githubScore >= 4
                ? 'text-emerald-400'
                : githubScore >= 3
                ? 'text-yellow-400'
                : 'text-red-400'
            }`}>
              {githubScore ?? '—'} <span className="text-xs font-normal text-muted-foreground">/ 5</span>
            </span>
          </div>
          {githubScore !== null && (
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden mb-3">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  githubScore >= 4 ? 'bg-emerald-400' : githubScore >= 3 ? 'bg-yellow-400' : 'bg-red-400'
                }`}
                style={{ width: `${(githubScore / 5) * 100}%` }}
              />
            </div>
          )}
          {githubJustification && (
            <p className="text-xs text-muted-foreground leading-relaxed">{githubJustification}</p>
          )}
        </div>
      )}

      {/* Top repos table */}
      {hasData && analysis.repositories.length > 0 && (
        <div className="mt-5">
          <p className="text-xs text-muted-foreground mb-2 font-medium">Top Repositories</p>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
            {analysis.repositories.slice(0, 8).map((repo) => (
              <div
                key={repo.name}
                className="flex items-center justify-between gap-3 text-xs p-2 rounded-lg bg-secondary/40 border border-border/50"
              >
                <span className="font-mono font-medium truncate max-w-[160px]">{repo.name}</span>
                <div className="flex items-center gap-3 shrink-0">
                  {repo.language && <LangBadge lang={repo.language} />}
                  <span className="flex items-center gap-0.5 text-yellow-400">
                    <Star className="w-3 h-3" />
                    {repo.stars}
                  </span>
                  <span className="flex items-center gap-0.5 text-muted-foreground">
                    <GitFork className="w-3 h-3" />
                    {repo.forks}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export function CandidateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<CandidateDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetchCandidateById(id)
      .then(setDetail)
      .catch(() => setError('Failed to load candidate'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <SkeletonBlock className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-6">
          <SkeletonBlock className="h-48" />
          <SkeletonBlock className="h-48" />
        </div>
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="text-center py-16">
        <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <p className="text-lg font-medium">{error || 'Candidate not found'}</p>
        <Link to="/candidates" className="text-primary text-sm hover:underline mt-2 inline-block">
          ← Back to rankings
        </Link>
      </div>
    );
  }

  const { candidate, evaluation } = detail;

  const hasAssessmentScores =
    candidate.logicalAptitudeScore !== null || candidate.codingTestScore !== null;

  const hasContributions =
    evaluation &&
    (evaluation.resumeContribution !== null ||
      evaluation.codingContribution !== null ||
      evaluation.aptitudeContribution !== null ||
      evaluation.projectContribution !== null ||
      evaluation.cgpaContribution !== null);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back */}
      <Link
        to="/candidates"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Rankings
      </Link>

      {/* Header */}
      <div className="glass rounded-xl border border-border p-6 mb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold mb-1">{candidate.name}</h1>
            <p className="text-muted-foreground text-sm">{candidate.email}</p>
            <div className="flex items-center gap-3 mt-3">
              <span className="text-sm">
                <span className="text-muted-foreground">College: </span>
                <span className="font-medium">{candidate.college}</span>
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="text-sm">
                <span className="text-muted-foreground">Branch: </span>
                <span className="font-medium">{candidate.branch}</span>
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="text-sm">
                <span className="text-muted-foreground">CGPA: </span>
                <span className="font-bold text-primary">{candidate.cgpa}</span>
              </span>
            </div>

            {/* Assessment Scores — shown here in the header if available */}
            {hasAssessmentScores && (
              <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border/50">
                {candidate.logicalAptitudeScore !== null && (
                  <span className="text-sm flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-violet-400" />
                    <span className="text-muted-foreground">Aptitude: </span>
                    <span className={`font-bold ${scoreColor(candidate.logicalAptitudeScore)}`}>
                      {candidate.logicalAptitudeScore}
                    </span>
                  </span>
                )}
                {candidate.codingTestScore !== null && (
                  <>
                    {candidate.logicalAptitudeScore !== null && (
                      <span className="text-muted-foreground">·</span>
                    )}
                    <span className="text-sm flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="text-muted-foreground">Coding Test: </span>
                      <span className={`font-bold ${scoreColor(candidate.codingTestScore)}`}>
                        {candidate.codingTestScore}
                      </span>
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            {evaluation && (
              <>
                <span className={`text-4xl font-bold ${scoreColor(evaluation.scores.overall)}`}>
                  {evaluation.scores.overall}
                </span>
                <Badge className={recommendationBadge(evaluation.recommendation)}>
                  {evaluation.recommendation}
                </Badge>
              </>
            )}
            <Badge className={resumeStatusBadge(candidate.resumeStatus)}>
              Resume: {candidate.resumeStatus}
            </Badge>
          </div>
        </div>

        {/* Links */}
        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border">
          {candidate.githubProfile && (
            <a
              href={candidate.githubProfile}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
          )}
          {candidate.resumeLink && (
            <a
              href={candidate.resumeLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Resume Link
            </a>
          )}
        </div>
      </div>

      {/* Assessment Scores Section — detailed, only shown if either score exists */}
      {hasAssessmentScores && (
        <div className="glass rounded-xl border border-violet-500/20 p-6 mb-6">
          <h2 className="font-semibold mb-4 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-violet-400" />
            Official Assessment Results
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <ScorePill label="Logical Aptitude Score" value={candidate.logicalAptitudeScore} />
            <ScorePill label="Coding Test Score" value={candidate.codingTestScore} />
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            These are objective assessment scores provided by the company and are considered alongside resume quality during AI evaluation.
          </p>
        </div>
      )}

      {/* GitHub Analysis Section — always rendered (shows warning if data unavailable) */}
      {(evaluation || candidate.githubProfile) && (
        <div className="mb-6">
          <GitHubSection
            analysis={evaluation?.githubAnalysis ?? null}
            githubStatus={(evaluation?.githubStatus ?? (candidate.githubProfile ? 'pending' : 'invalid')) as GitHubStatus}
            githubScore={evaluation?.githubScore ?? null}
            githubJustification={evaluation?.githubJustification ?? ''}
            profileUrl={candidate.githubProfile}
          />
        </div>
      )}

      {!evaluation ? (
        <div className="glass rounded-xl border border-amber-500/20 p-8 text-center">
          <p className="text-amber-400 font-medium">No AI evaluation found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Run processing for this candidate's job to generate an evaluation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {/* AI Summary */}
          <div className="glass rounded-xl border border-border p-6">
            <h2 className="font-semibold mb-3">AI Summary</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{evaluation.summary}</p>
          </div>

          {/* Evaluation Breakdown — contribution cards */}
          {hasContributions && (
            <div className="glass rounded-xl border border-border p-6">
              <h2 className="font-semibold mb-5 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                Evaluation Breakdown
                <span className="text-xs font-normal text-muted-foreground ml-1">
                  — how each factor influenced the overall score
                </span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <ContribCard
                  icon={<ExternalLink className="w-4 h-4" />}
                  label="Resume & Skills"
                  value={evaluation.resumeContribution}
                  max={40}
                  color={scoreBarColor(evaluation.resumeContribution ?? 0)}
                />
                <ContribCard
                  icon={<Code2 className="w-4 h-4" />}
                  label="Coding Test"
                  value={evaluation.codingContribution}
                  max={30}
                  color="bg-cyan-500"
                />
                <ContribCard
                  icon={<Brain className="w-4 h-4" />}
                  label="Logical Aptitude"
                  value={evaluation.aptitudeContribution}
                  max={15}
                  color="bg-violet-500"
                />
                <ContribCard
                  icon={<FolderKanban className="w-4 h-4" />}
                  label="Projects"
                  value={evaluation.projectContribution}
                  max={10}
                  color="bg-amber-500"
                />
                <ContribCard
                  icon={<GraduationCap className="w-4 h-4" />}
                  label="CGPA"
                  value={evaluation.cgpaContribution}
                  max={5}
                  color="bg-emerald-500"
                />
                {/* Overall Score as the final card */}
                <div className="glass rounded-xl border border-primary/30 p-4 flex flex-col gap-3 bg-primary/5">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-primary" />
                    <span className="text-sm font-semibold text-primary">Overall Score</span>
                  </div>
                  <div className="flex items-end gap-3">
                    <span className={`text-3xl font-bold ${scoreColor(evaluation.scores.overall)}`}>
                      {evaluation.scores.overall}
                    </span>
                    <span className="text-xs text-muted-foreground mb-1">/ 100</span>
                  </div>
                  <div className="h-2 bg-secondary rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${scoreBarColor(evaluation.scores.overall)}`}
                      style={{ width: `${evaluation.scores.overall}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Score Breakdown */}
          <div className="glass rounded-xl border border-border p-6">
            <h2 className="font-semibold mb-5">Score Breakdown</h2>
            <div className="space-y-4">
              <ScoreBar label="Technical Match" score={evaluation.scores.technicalMatch} />
              <ScoreBar label="Education Match" score={evaluation.scores.educationMatch} />
              <ScoreBar label="Project Strength" score={evaluation.scores.projectStrength} />
              <ScoreBar label="Experience Strength" score={evaluation.scores.experienceStrength} />
              <ScoreBar label="Communication Estimate" score={evaluation.scores.communicationEstimate} />
            </div>
          </div>

          {/* Skills */}
          <div className="grid grid-cols-2 gap-6">
            <div className="glass rounded-xl border border-emerald-500/20 p-5">
              <h3 className="font-medium text-emerald-400 mb-3 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Matching Skills
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {evaluation.matchingSkills.length > 0 ? (
                  evaluation.matchingSkills.map((s) => (
                    <Badge
                      key={s}
                      className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs"
                    >
                      {s}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">None identified</p>
                )}
              </div>
            </div>

            <div className="glass rounded-xl border border-red-500/20 p-5">
              <h3 className="font-medium text-red-400 mb-3 flex items-center gap-2">
                <XCircle className="w-4 h-4" />
                Missing Skills
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {evaluation.missingSkills.length > 0 ? (
                  evaluation.missingSkills.map((s) => (
                    <Badge
                      key={s}
                      className="bg-red-500/10 text-red-400 border border-red-500/20 text-xs"
                    >
                      {s}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">None identified</p>
                )}
              </div>
            </div>
          </div>

          {/* Strengths & Weaknesses */}
          <div className="grid grid-cols-2 gap-6">
            <div className="glass rounded-xl border border-border p-5">
              <h3 className="font-medium mb-3">Strengths</h3>
              <ul className="space-y-2">
                {evaluation.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            <div className="glass rounded-xl border border-border p-5">
              <h3 className="font-medium mb-3">Weaknesses</h3>
              <ul className="space-y-2">
                {evaluation.weaknesses.map((w, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <XCircle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Extra Info */}
          {(candidate.bestAiProject || candidate.researchWork) && (
            <div className="glass rounded-xl border border-border p-6">
              <h2 className="font-semibold mb-4">Additional Information</h2>
              <div className="space-y-3">
                {candidate.bestAiProject && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Best AI Project</p>
                    <p className="text-sm">{candidate.bestAiProject}</p>
                  </div>
                )}
                {candidate.researchWork && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Research Work</p>
                    <p className="text-sm">{candidate.researchWork}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
