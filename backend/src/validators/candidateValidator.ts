import { z } from 'zod';

// Helper: parse an optional score string (empty string → null, valid number → number 0–100)
const optionalScore = z
  .string()
  .optional()
  .default('')
  .transform((val) => {
    if (!val || val.trim() === '') return null;
    const n = parseFloat(val.trim());
    return isNaN(n) ? null : n;
  })
  .refine((val) => val === null || (val >= 0 && val <= 100), {
    message: 'Score must be between 0 and 100',
  });

// Validates a single row parsed from the uploaded CSV
export const candidateRowSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  college: z.string().min(1, 'College is required'),
  branch: z.string().min(1, 'Branch is required'),
  cgpa: z
    .string()
    .refine((val) => !isNaN(parseFloat(val)), { message: 'CGPA must be a number' })
    .refine((val) => parseFloat(val) >= 0 && parseFloat(val) <= 10, {
      message: 'CGPA must be between 0 and 10',
    }),
  bestAiProject: z.string().default(''),
  researchWork: z.string().default(''),
  githubProfile: z.string().default(''),
  resumeLink: z
    .string()
    .optional()
    .default('')
    .refine((val) => val === '' || /^https?:\/\//i.test(val), {
      message: 'Resume link must be a valid URL (http/https) or left empty',
    }),
  // Assessment scores — optional; absent columns produce null without failing import
  logicalAptitudeScore: optionalScore,
  codingTestScore: optionalScore,
});

export type CandidateRowInput = z.infer<typeof candidateRowSchema>;

// Validates the job creation payload
export const createJobSchema = z.object({
  title: z.string().min(1, 'Job title is required').max(200),
  description: z.string().min(10, 'Job description must be at least 10 characters').max(5000),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;

// Validates the process trigger payload
export const startProcessSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
});

export type StartProcessInput = z.infer<typeof startProcessSchema>;
