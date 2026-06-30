import { Request, Response } from 'express';
import { parseCsvAndSaveCandidates, getCandidates, getCandidateById } from '../services/candidateService';
import { sendSuccess, sendError } from '../utils/apiResponse';

export async function uploadCandidates(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    sendError(res, 'No CSV file uploaded', 400);
    return;
  }

  const jobId = req.body.jobId as string;
  if (!jobId) {
    sendError(res, 'jobId is required', 400);
    return;
  }

  const result = await parseCsvAndSaveCandidates(req.file.path, jobId);
  sendSuccess(
    res,
    result,
    `Imported ${result.imported} of ${result.total} candidates (${result.skipped} skipped)`,
    201
  );
}

export async function listCandidates(req: Request, res: Response): Promise<void> {
  const jobId = String(req.query.jobId || '');

  if (!jobId) {
    sendError(res, 'jobId query parameter is required', 400);
    return;
  }

  const search = String(req.query.search || '');
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '10'), 10)));
  const recommendation = req.query.recommendation ? String(req.query.recommendation) : undefined;
  const minScore = req.query.minScore ? parseInt(String(req.query.minScore), 10) : undefined;

  // ── Debug logging ────────────────────────────────────────────────────────
  console.log('[GET /candidates] Query params:', { jobId, search, page, limit, recommendation, minScore });

  const result = await getCandidates(jobId, search, page, limit, recommendation, minScore);
  sendSuccess(res, result);
}

export async function getCandidateDetail(req: Request, res: Response): Promise<void> {
  const id = String(req.params['id']);
  const result = await getCandidateById(id);


  if (!result) {
    sendError(res, 'Candidate not found', 404);
    return;
  }

  sendSuccess(res, result);
}
