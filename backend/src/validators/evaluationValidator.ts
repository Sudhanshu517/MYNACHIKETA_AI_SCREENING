import { z } from 'zod';

// ─────────────────────────────────────────────────────────────────────────────
// Legacy single-candidate schema (kept for backwards compatibility)
// ─────────────────────────────────────────────────────────────────────────────

// Schema that validates the JSON response from Gemini AI
export const evaluationResultSchema = z.object({
  scores: z.object({
    overall: z.number().min(0).max(100),
    technicalMatch: z.number().min(0).max(100),
    educationMatch: z.number().min(0).max(100),
    projectStrength: z.number().min(0).max(100),
    experienceStrength: z.number().min(0).max(100),
    communicationEstimate: z.number().min(0).max(100),
  }),
  matchingSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  summary: z.string().min(1),
  recommendation: z.enum([
    'Strong Hire',
    'Hire',
    'Consider',
    'No Hire',
  ]),
});

export type EvaluationResultValidated = z.infer<typeof evaluationResultSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Batch evaluation schemas
// Gemini returns a flat JSON array — one object per candidate.
// Scores are flat fields (technicalMatch, etc.) on each item.
// The save layer maps them into the nested { scores: { ... } } DB shape.
//
// NOTE: overallScore is NOT in this schema — the backend computes it as:
//   overallScore = resumeContribution + codingContribution +
//                  aptitudeContribution + projectContribution + cgpaContribution
//
// NOTE: recommendation is NOT in this schema — the backend derives it from
//   overallScore using a deterministic score-to-label mapping.
// ─────────────────────────────────────────────────────────────────────────────

export const batchCandidateEvaluationSchema = z.object({
  candidateId: z.string().min(1),
  // Contribution breakdown — each has a category-specific maximum that sums to 100
  resumeContribution: z.number().min(0).max(40),   // Resume & Skills: max 40
  codingContribution: z.number().min(0).max(30),   // Coding Test:     max 30
  aptitudeContribution: z.number().min(0).max(15), // Logical Aptitude: max 15
  projectContribution: z.number().min(0).max(10),  // Projects:         max 10
  cgpaContribution: z.number().min(0).max(5),      // CGPA:             max 5
  // Dimension scores (0–100 each, used for breakdown display only)
  technicalMatch: z.number().min(0).max(100),
  educationMatch: z.number().min(0).max(100),
  projectStrength: z.number().min(0).max(100),
  experienceStrength: z.number().min(0).max(100),
  communicationEstimate: z.number().min(0).max(100),
  matchingSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  summary: z.string().min(1),
  // GitHub quality sub-score (0–5) within resumeContribution — optional because
  // Gemini may omit it when githubAnalysis is null/unavailable
  githubScore: z.number().min(0).max(5).optional(),
  githubJustification: z.string().optional(),
});

export const batchEvaluationResponseSchema = z.array(batchCandidateEvaluationSchema);

export type BatchCandidateEvaluationValidated = z.infer<typeof batchCandidateEvaluationSchema>;
export type BatchEvaluationResponse = z.infer<typeof batchEvaluationResponseSchema>;
