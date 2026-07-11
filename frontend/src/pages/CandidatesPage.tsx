import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight, Users, ChevronDown } from 'lucide-react';
import { useJobs } from '../hooks/useJobs';
import { useCandidates } from '../hooks/useCandidates';
import { Badge } from '../components/Badge';
import { SkeletonRow } from '../components/SkeletonRow';
import { scoreColor, recommendationBadge, resumeStatusBadge } from '../utils/cn';
import type { RankedCandidate } from '../types';

const RECOMMENDATION_OPTIONS = [
  'Strong Hire',
  'Hire',
  'Consider',
  'No Hire',
];

function EmptyState() {
  return (
    <tr>
      <td colSpan={7}>
        <div className="py-16 text-center">
          <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="font-medium mb-1">No candidates found</p>
          <p className="text-sm text-muted-foreground">
            Upload candidates and run processing first
          </p>
        </div>
      </td>
    </tr>
  );
}

export function CandidatesPage() {
  const { jobs, loading: jobsLoading } = useJobs();

  const [selectedJobId, setSelectedJobId] = useState('');
  // searchInput drives the visible text box immediately (no lag while typing)
  const [searchInput, setSearchInput] = useState('');
  // debouncedSearch is what actually goes to the API — updated 300ms after typing stops
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [minScore, setMinScore] = useState('');
  const [page, setPage] = useState(1);

  // Debounce: update debouncedSearch 300ms after the user stops typing
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function handleSearchChange(value: string) {
    setSearchInput(value);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 300);
  }

  const { result, loading } = useCandidates({
    jobId: selectedJobId,
    search: debouncedSearch || undefined,
    recommendation: recommendation || undefined,
    minScore: minScore ? parseInt(minScore) : undefined,
    page,
    limit: 10,
  });

  function handleFilter(update: Partial<{ recommendation: string; minScore: string }>) {
    setPage(1);
    if ('recommendation' in update) setRecommendation(update.recommendation ?? '');
    if ('minScore' in update) setMinScore(update.minScore ?? '');
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Candidate Rankings</h1>
        <p className="text-muted-foreground">
          Candidates sorted by AI-evaluated overall score. Click a row to view full details.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="glass rounded-xl border border-border p-4 mb-6 flex flex-wrap gap-3 items-center">
        {/* Job selector */}
        <div className="relative min-w-[200px]">
          <select
            id="ranking-job-select"
            value={selectedJobId}
            onChange={(e) => { setSelectedJobId(e.target.value); setPage(1); }}
            disabled={jobsLoading}
            className="w-full appearance-none bg-secondary border border-border rounded-lg px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
          >
            <option value="">All Jobs</option>
            {jobs.map((j) => (
              <option key={j._id} value={j._id}>{j.title}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
          <input
            id="candidate-search"
            type="text"
            placeholder="Search name, email, college..."
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full bg-secondary border border-border rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-muted-foreground"
          />
        </div>

        {/* Recommendation Filter */}
        <div className="relative">
          <select
            id="recommendation-filter"
            value={recommendation}
            onChange={(e) => handleFilter({ recommendation: e.target.value })}
            className="appearance-none bg-secondary border border-border rounded-lg px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            <option value="">All Recommendations</option>
            {RECOMMENDATION_OPTIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
        </div>

        {/* Min Score */}
        <input
          id="min-score-filter"
          type="number"
          min={0}
          max={100}
          placeholder="Min score"
          value={minScore}
          onChange={(e) => handleFilter({ minScore: e.target.value })}
          className="bg-secondary border border-border rounded-lg px-3 py-2 text-sm w-28 focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-muted-foreground"
        />
      </div>

      {/* Table */}
      <div className="glass rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-secondary/30">
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Rank
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Candidate
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  College
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  CGPA
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Score
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Recommendation
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Resume
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={7} />)
              ) : !result || result.data.length === 0 ? (
                <EmptyState />
              ) : (
                result.data.map((item: RankedCandidate, index: number) => {
                  const rank = (result.page - 1) * result.limit + index + 1;
                  return (
                    <tr
                      key={item.candidate._id}
                      className="border-b border-border hover:bg-accent/50 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-4">
                        <span className="text-sm font-bold text-muted-foreground">#{rank}</span>
                      </td>
                      <td className="px-4 py-4">
                        <Link
                          to={`/candidates/${item.candidate._id}`}
                          className="hover:text-primary transition-colors"
                        >
                          <p className="text-sm font-medium">{item.candidate.name}</p>
                          <p className="text-xs text-muted-foreground">{item.candidate.email}</p>
                        </Link>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm text-muted-foreground truncate max-w-[150px]">
                          {item.candidate.college}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-sm font-medium">{item.candidate.cgpa}</span>
                      </td>
                      <td className="px-4 py-4">
                        {item.scores ? (
                          <span className={`text-lg font-bold ${scoreColor(item.scores.overall)}`}>
                            {item.scores.overall}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <Badge className={recommendationBadge(item.recommendation)}>
                          {item.recommendation}
                        </Badge>
                      </td>
                      <td className="px-4 py-4">
                        <Badge className={resumeStatusBadge(item.candidate.resumeStatus)}>
                          {item.candidate.resumeStatus}
                        </Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {result && result.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-sm text-muted-foreground">
              Showing {(result.page - 1) * result.limit + 1}–
              {Math.min(result.page * result.limit, result.total)} of {result.total}
            </p>
            <div className="flex items-center gap-2">
              <button
                id="prev-page-btn"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg hover:bg-accent disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm px-3">
                {page} / {result.totalPages}
              </span>
              <button
                id="next-page-btn"
                onClick={() => setPage((p) => Math.min(result.totalPages, p + 1))}
                disabled={page === result.totalPages}
                className="p-1.5 rounded-lg hover:bg-accent disabled:opacity-40 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
