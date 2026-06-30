import axios from 'axios';
import type {
  ApiResponse,
  Job,
  Candidate,
  CandidateDetail,
  PaginatedResponse,
  RankedCandidate,
  ProcessingState,
  UploadResult,
} from '../types';

// Uses Vite dev proxy in development, VITE_API_URL in production
const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
});

// ── Jobs ──────────────────────────────────────────────────────────

export async function createJob(title: string, description: string): Promise<Job> {
  const res = await api.post<ApiResponse<Job>>('/jobs', { title, description });
  return res.data.data;
}

export async function fetchJobs(): Promise<Job[]> {
  const res = await api.get<ApiResponse<Job[]>>('/jobs');
  return res.data.data;
}

// ── Candidates ────────────────────────────────────────────────────

export interface CandidateFilters {
  jobId: string;
  search?: string;
  page?: number;
  limit?: number;
  recommendation?: string;
  minScore?: number;
}

export async function uploadCandidates(
  file: File,
  jobId: string
): Promise<UploadResult> {
  const form = new FormData();
  form.append('file', file);
  form.append('jobId', jobId);

  const res = await api.post<ApiResponse<UploadResult>>('/candidates/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export async function fetchCandidates(
  filters: CandidateFilters
): Promise<PaginatedResponse<RankedCandidate>> {
  const res = await api.get<ApiResponse<PaginatedResponse<RankedCandidate>>>('/candidates', {
    params: filters,
  });
  return res.data.data;
}

export async function fetchCandidateById(id: string): Promise<CandidateDetail> {
  const res = await api.get<ApiResponse<CandidateDetail>>(`/candidates/${id}`);
  return res.data.data;
}

// ── Processing ────────────────────────────────────────────────────

export async function startProcessing(jobId: string): Promise<ProcessingState> {
  const res = await api.post<ApiResponse<ProcessingState>>('/process', { jobId });
  return res.data.data;
}

export async function fetchProcessingStatus(): Promise<ProcessingState> {
  const res = await api.get<ApiResponse<ProcessingState>>('/process/status');
  return res.data.data;
}

// Re-export the axios instance for ad-hoc use if needed
export { api };

// Unused import suppression
export type { Candidate };
