import { Request, Response } from 'express';
import { createJob, getAllJobs } from '../services/jobService';
import { createJobSchema } from '../validators/candidateValidator';
import { sendSuccess, sendError } from '../utils/apiResponse';

export async function createJobHandler(req: Request, res: Response): Promise<void> {
  const parsed = createJobSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 'Validation error', 400, parsed.error.errors);
    return;
  }

  const job = await createJob(parsed.data);
  sendSuccess(res, job, 'Job created successfully', 201);
}

export async function listJobs(req: Request, res: Response): Promise<void> {
  const jobs = await getAllJobs();
  sendSuccess(res, jobs);
}
