import { Request, Response } from 'express';
import { startProcessing, getProcessingState } from '../services/processingService';
import { startProcessSchema } from '../validators/candidateValidator';
import { sendSuccess, sendError } from '../utils/apiResponse';

export async function triggerProcessing(req: Request, res: Response): Promise<void> {
  const parsed = startProcessSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 'Validation error', 400, parsed.error.errors);
    return;
  }

  try {
    await startProcessing(parsed.data.jobId);
    sendSuccess(res, getProcessingState(), 'Processing started');
  } catch (err) {
    sendError(res, (err as Error).message, 400);
  }
}

export async function getStatus(req: Request, res: Response): Promise<void> {
  const status = getProcessingState();
  sendSuccess(res, status);
}
