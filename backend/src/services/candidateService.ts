import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';
import * as XLSX from 'xlsx';
import { Candidate } from '../models/Candidate';
import { CandidateEvaluation } from '../models/CandidateEvaluation';
import { candidateRowSchema } from '../validators/candidateValidator';
import { normalizeRow, detectColumnNames } from '../utils/columnMapper';
import { PipelineStage } from 'mongoose';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface RawRow {
  [key: string]: string;
}

export interface ParseResult {
  total: number;
  imported: number;
  skipped: number;
  errors: Array<{ row: number; candidateName: string; reason: string }>;
}

// ─────────────────────────────────────────────────────────────────────────────
// File Parsers — both return the same RawRow[] shape
// ─────────────────────────────────────────────────────────────────────────────

/** Reads a CSV file and resolves with an array of raw rows. */
function parseCsvFile(filePath: string): Promise<RawRow[]> {
  return new Promise((resolve, reject) => {
    const rows: RawRow[] = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row: RawRow) => rows.push(row))
      .on('error', reject)
      .on('end', () => resolve(rows));
  });
}

/** Reads an XLSX file and returns rows from the first sheet as RawRow[]. */
function parseXlsxFile(filePath: string): RawRow[] {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('XLSX file contains no sheets');

  // defval: '' ensures empty cells become empty strings instead of undefined
  const rows = XLSX.utils.sheet_to_json<RawRow>(workbook.Sheets[sheetName], {
    defval: '',
    raw: false, // convert all values to strings
  });

  return rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Export — parse file, validate rows, upsert candidates
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reads an uploaded CSV or XLSX file, validates each row, and upserts valid
 * candidates into MongoDB. Returns a summary with total/imported/skipped counts
 * and per-row error details (including candidate name when available).
 */
export async function parseCsvAndSaveCandidates(
  filePath: string,
  jobId: string
): Promise<ParseResult> {
  const ext = path.extname(filePath).toLowerCase();
  const result: ParseResult = { total: 0, imported: 0, skipped: 0, errors: [] };

  // ── Step 1: Read raw rows based on file type ──────────────────────────────
  let rawRows: RawRow[];
  try {
    if (ext === '.xlsx') {
      console.log(`[Import] File type detected: XLSX`);
      rawRows = parseXlsxFile(filePath);
    } else {
      console.log(`[Import] File type detected: CSV`);
      rawRows = await parseCsvFile(filePath);
    }
  } finally {
    // Clean up the uploaded file regardless of parse success
    fs.unlink(filePath, () => {});
  }

  result.total = rawRows.length;
  console.log(`[Import] Total rows read: ${result.total}`);

  if (rawRows.length === 0) {
    console.warn('[Import] File is empty or has no data rows.');
    return result;
  }

  // ── Step 2: Log detected column mapping (from first row) ──────────────────
  const columnMap = detectColumnNames(rawRows[0]);
  console.log('[Import] Column mapping detected:');
  columnMap.forEach((m) => console.log(`  ${m}`));

  // ── Step 3: Validate each row and collect valid candidate documents ──────────
  type CandidateDoc = {
    name: string;
    email: string;
    college: string;
    branch: string;
    cgpa: number;
    bestAiProject: string;
    researchWork: string;
    githubProfile: string;
    resumeLink: string;
    resumeStatus: 'pending';
    jobId: string;
    logicalAptitudeScore: number | null;
    codingTestScore: number | null;
  };

  const candidateDocuments: CandidateDoc[] = [];

  for (let i = 0; i < rawRows.length; i++) {
    const normalized = normalizeRow(rawRows[i]);
    const candidateName = normalized.name || `Row ${i + 2}`;
    const parsed = candidateRowSchema.safeParse(normalized);

    if (!parsed.success) {
      result.skipped++;
      const reason = parsed.error.errors.map((e) => e.message).join(', ');
      result.errors.push({ row: i + 2, candidateName, reason });
      console.warn(`[Import] Row ${i + 2} skipped (${candidateName}): ${reason}`);
      continue;
    }

    const data = parsed.data;
    candidateDocuments.push({
      name: data.name,
      email: data.email,
      college: data.college,
      branch: data.branch,
      cgpa: parseFloat(data.cgpa),
      bestAiProject: data.bestAiProject,
      researchWork: data.researchWork,
      githubProfile: data.githubProfile,
      resumeLink: data.resumeLink ?? '',
      resumeStatus: 'pending',
      jobId,
      logicalAptitudeScore: data.logicalAptitudeScore ?? null,
      codingTestScore: data.codingTestScore ?? null,
    });
  }

  console.log(`[Import] Candidates parsed: ${candidateDocuments.length}`);

  // ── Step 4: Bulk insert — one document per row, no upsert ────────────────────
  // ordered:false means a document-level error (e.g. schema violation that slips
  // past Zod) does not abort the entire batch — the rest still get inserted.
  if (candidateDocuments.length > 0) {
    try {
      const inserted = await Candidate.insertMany(candidateDocuments, { ordered: false });
      result.imported = inserted.length;
      console.log(`[Import] Candidates inserted: ${inserted.length}`);

      const mongoCount = await Candidate.countDocuments({ jobId });
      console.log(`[Import] Mongo Count (jobId): ${mongoCount}`);
    } catch (dbErr) {
      // insertMany with ordered:false throws a BulkWriteError but still inserts
      // the successful documents. The error object carries an insertedDocs count.
      const bulkErr = dbErr as { insertedDocs?: unknown[]; message: string };
      const insertedCount = bulkErr.insertedDocs?.length ?? 0;
      result.imported = insertedCount;
      result.skipped += candidateDocuments.length - insertedCount;
      console.error(
        `[Import] Bulk insert partial failure — inserted ${insertedCount}/${candidateDocuments.length}: ${bulkErr.message}`
      );
    }
  }

  console.log(
    `[Import] Done — total: ${result.total}, imported: ${result.imported}, skipped: ${result.skipped}`
  );

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Candidate Queries
// ─────────────────────────────────────────────────────────────────────────────

export async function getCandidates(
  jobId: string,
  search: string,
  page: number,
  limit: number,
  recommendation?: string,
  minScore?: number
) {
  // Start from the Candidate collection so ALL imported candidates are visible,
  // even those not yet evaluated. Evaluations are joined via a LEFT join
  // (preserveNullAndEmptyArrays: true), so unevaluated candidates still appear
  // with null scores rather than being hidden entirely.

  const { Types } = await import('mongoose');

  // ── Debug logging ──────────────────────────────────────────────────────────
  console.log('[getCandidates] Incoming params:', { jobId, search, page, limit, recommendation, minScore });

  // Build pipeline starting from candidates
  const pipeline: PipelineStage[] = [];

  // Filter by jobId first (before the join, for performance)
  if (jobId) {
    pipeline.push({ $match: { jobId: new Types.ObjectId(jobId) } } as PipelineStage);
  }

  // Text search across candidate fields — done BEFORE the join for performance
  if (search) {
    pipeline.push({
      $match: {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { college: { $regex: search, $options: 'i' } },
          { branch: { $regex: search, $options: 'i' } },
        ],
      },
    } as PipelineStage);
  }

  // Left join: candidates without evaluations get evaluation: []
  pipeline.push({
    $lookup: {
      from: 'candidateevaluations',
      localField: '_id',
      foreignField: 'candidateId',
      as: 'evaluation',
    },
  } as PipelineStage);

  // Flatten the evaluation array — preserveNullAndEmptyArrays keeps unevaluated candidates
  pipeline.push({
    $unwind: {
      path: '$evaluation',
      preserveNullAndEmptyArrays: true,
    },
  } as PipelineStage);

  // Apply recommendation / minScore filters AFTER the join
  if (recommendation || minScore !== undefined) {
    const postJoinMatch: Record<string, unknown> = {};
    if (recommendation) {
      postJoinMatch['evaluation.recommendation'] = recommendation;
    }
    if (minScore !== undefined && !isNaN(minScore)) {
      postJoinMatch['evaluation.scores.overall'] = { $gte: minScore };
    }
    pipeline.push({ $match: postJoinMatch } as PipelineStage);
  }

  // Sort: evaluated candidates by score desc, unevaluated append at the end
  // NOTE: sort must happen BEFORE $project so 'evaluation.scores.overall' still exists
  pipeline.push({
    $sort: {
      'evaluation.scores.overall': -1,
      createdAt: -1,
    },
  } as PipelineStage);

  // Project into the RankedCandidate shape the frontend expects
  pipeline.push({
    $project: {
      candidate: {
        _id: '$_id',
        name: '$name',
        email: '$email',
        college: '$college',
        branch: '$branch',
        cgpa: '$cgpa',
        bestAiProject: '$bestAiProject',
        researchWork: '$researchWork',
        githubProfile: '$githubProfile',
        resumeLink: '$resumeLink',
        resumeText: '$resumeText',
        resumeStatus: '$resumeStatus',
        jobId: '$jobId',
        createdAt: '$createdAt',
        logicalAptitudeScore: '$logicalAptitudeScore',
        codingTestScore: '$codingTestScore',
      },
      scores: { $ifNull: ['$evaluation.scores', null] },
      matchingSkills: { $ifNull: ['$evaluation.matchingSkills', []] },
      missingSkills: { $ifNull: ['$evaluation.missingSkills', []] },
      strengths: { $ifNull: ['$evaluation.strengths', []] },
      weaknesses: { $ifNull: ['$evaluation.weaknesses', []] },
      summary: { $ifNull: ['$evaluation.summary', ''] },
      recommendation: { $ifNull: ['$evaluation.recommendation', 'Pending'] },
      // Contribution breakdown
      resumeContribution: { $ifNull: ['$evaluation.resumeContribution', null] },
      codingContribution: { $ifNull: ['$evaluation.codingContribution', null] },
      aptitudeContribution: { $ifNull: ['$evaluation.aptitudeContribution', null] },
      projectContribution: { $ifNull: ['$evaluation.projectContribution', null] },
      cgpaContribution: { $ifNull: ['$evaluation.cgpaContribution', null] },
      // GitHub analysis fields
      githubStatus: { $ifNull: ['$evaluation.githubStatus', 'pending'] },
      githubScore: { $ifNull: ['$evaluation.githubScore', null] },
    },
  } as PipelineStage);

  // Count pipeline forks before pagination
  const countPipeline: PipelineStage[] = [...pipeline, { $count: 'total' } as PipelineStage];
  const dataPipeline: PipelineStage[] = [
    ...pipeline,
    { $skip: (page - 1) * limit } as PipelineStage,
    { $limit: limit } as PipelineStage,
  ];

  const [countResult, data] = await Promise.all([
    Candidate.aggregate(countPipeline),
    Candidate.aggregate(dataPipeline),
  ]);

  const total = countResult[0]?.total ?? 0;

  // ── Debug logging ──────────────────────────────────────────────────────────
  console.log('[getCandidates] MongoDB filter result:', { total, returned: data.length, page, limit });

  return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function getCandidateById(candidateId: string) {
  const candidate = await Candidate.findById(candidateId).lean();
  if (!candidate) return null;

  const evaluation = await CandidateEvaluation.findOne({ candidateId }).lean();

  return { candidate, evaluation };
}
