import { useState, useEffect, useCallback } from 'react';
import { fetchCandidates, type CandidateFilters } from '../services/api';
import type { PaginatedResponse, RankedCandidate } from '../types';

export function useCandidates(filters: CandidateFilters) {
  const [result, setResult] = useState<PaginatedResponse<RankedCandidate> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!filters.jobId) return;

    try {
      setLoading(true);
      setError(null);
      const data = await fetchCandidates(filters);
      setResult(data);
    } catch (err) {
      setError('Failed to load candidates');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(filters)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch whenever filters change
  useEffect(() => {
    load();
  }, [load]);

  // Auto-refetch when processing completes, regardless of which page triggered it
  useEffect(() => {
    function handleProcessingCompleted() {
      load();
    }
    window.addEventListener('processing:completed', handleProcessingCompleted);
    return () => window.removeEventListener('processing:completed', handleProcessingCompleted);
  }, [load]);

  return { result, loading, error, refetch: load };
}
