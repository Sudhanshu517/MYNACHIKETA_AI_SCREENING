import { Router } from 'express';
import { uploadMiddleware } from '../middleware/upload';
import {
  uploadCandidates,
  listCandidates,
  getCandidateDetail,
} from '../controllers/candidateController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// POST /api/candidates/upload — Upload CSV file + jobId
router.post('/upload', uploadMiddleware.single('file'), asyncHandler(uploadCandidates));

// GET /api/candidates?jobId=&search=&page=&limit=&recommendation=&minScore=
router.get('/', asyncHandler(listCandidates));

// GET /api/candidates/:id
router.get('/:id', asyncHandler(getCandidateDetail));

export default router;
