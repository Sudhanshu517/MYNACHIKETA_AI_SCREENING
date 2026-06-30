import { Router } from 'express';
import { triggerProcessing, getStatus } from '../controllers/processController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// POST /api/process — Start batch processing for a job
router.post('/', asyncHandler(triggerProcessing));

// GET /api/process/status — Get current processing state
router.get('/status', asyncHandler(getStatus));

export default router;
