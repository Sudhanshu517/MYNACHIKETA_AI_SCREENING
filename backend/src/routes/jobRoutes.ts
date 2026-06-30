import { Router } from 'express';
import { createJobHandler, listJobs } from '../controllers/jobController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// POST /api/jobs
router.post('/', asyncHandler(createJobHandler));

// GET /api/jobs
router.get('/', asyncHandler(listJobs));

export default router;
