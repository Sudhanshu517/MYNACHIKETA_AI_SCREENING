import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  batchEvaluationResponseSchema,
  BatchEvaluationResponse,
} from '../validators/evaluationValidator';
import { GitHubAnalysis } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Gemini client
// ─────────────────────────────────────────────────────────────────────────────

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  return new GoogleGenerativeAI(apiKey);
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface BatchCandidateInput {
  candidateId: string;
  name: string;
  college: string;
  branch: string;
  cgpa: number;
  bestAiProject: string;
  researchWork: string;
  githubProfile: string;
  resumeText: string;
  // Official assessment scores from the company (null = not available for this candidate)
  logicalAptitudeScore: number | null;
  codingTestScore: number | null;
  // Structured GitHub analysis (null = fetch failed or URL was invalid/missing)
  githubAnalysis: GitHubAnalysis | null;
  githubStatus: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Token / prompt-size safety
// Gemini flash models have a ~1,000,000 token context window.
// We treat 1 token ≈ 4 chars (conservative) and use 75% as our safety ceiling.
// In practice we measure raw prompt character length against 750,000 chars.
// ─────────────────────────────────────────────────────────────────────────────

const CONTEXT_WINDOW_CHARS = 1_000_000; // ~1M token window × ~1 char/token estimate
const SAFETY_THRESHOLD = 0.75;          // 75%
const MAX_PROMPT_CHARS = Math.floor(CONTEXT_WINDOW_CHARS * SAFETY_THRESHOLD); // 750,000

function estimatePromptChars(candidates: BatchCandidateInput[], jobDescription: string): number {
  // Build the payload string and measure its length
  const payload = JSON.stringify({ jobDescription, candidates });
  return payload.length + 2000; // +2000 for the instruction text overhead
}

// ─────────────────────────────────────────────────────────────────────────────
// Prompt builder
// ─────────────────────────────────────────────────────────────────────────────

function buildBatchPrompt(
  candidates: BatchCandidateInput[],
  jobDescription: string
): string {
  const payload = JSON.stringify({ jobDescription, candidates }, null, 2);

  return `
You are an expert technical recruiter. You will receive a job description and a list of candidates.

Evaluate EACH candidate independently against the job description.
Do NOT compare candidates with each other.

## Input
${payload}

## Evaluation Criteria
Consider ALL of the following factors holistically. No single factor should dominate:
1. Resume Quality — clarity, depth, relevance to the job
2. Technical Skills — match between candidate skills and job requirements
3. Projects — quality and relevance of AI/technical projects
4. Education — degree, branch, CGPA
5. GitHub Analysis (githubAnalysis object provided per candidate):
   - If githubStatus is "success" and githubAnalysis is not null: evaluate the structured data.
   - If githubStatus is NOT "success" or githubAnalysis is null: do NOT penalise the candidate.
     Estimate GitHub quality from resume/project signals instead.
   - Score GitHub Quality as a sub-criterion out of 5 points (factored into resumeContribution).
   - Sub-criteria: Repository Quality, Repository Diversity, Recent Activity, Technical Stack, Open Source Presence.
   - Return githubScore (integer 0–5) and githubJustification (1-2 sentences) per candidate.
6. Logical Aptitude Score (logicalAptitudeScore) — official company assessment, 0–100
   - If null: the candidate was not assessed; do not penalise, estimate from profile data
7. Coding Test Score (codingTestScore) — official company coding assessment, 0–100
   - If null: the candidate was not assessed; do not penalise, estimate from resume/projects

IMPORTANT: Assessment scores are objective signals but should NOT override strong resume and project quality.
Evaluate holistically.

## Instructions
Return ONLY a valid JSON array (no markdown, no explanation, no code fences).
The array must contain exactly one object per candidate, in any order.

Each object must follow this EXACT structure:
[
  {
    "candidateId": "<same candidateId from input>",
    "resumeContribution": <0-40>,
    "codingContribution": <0-30>,
    "aptitudeContribution": <0-15>,
    "projectContribution": <0-10>,
    "cgpaContribution": <0-5>,
    "technicalMatch": <0-100>,
    "educationMatch": <0-100>,
    "projectStrength": <0-100>,
    "experienceStrength": <0-100>,
    "communicationEstimate": <0-100>,
    "matchingSkills": ["skill1", "skill2"],
    "missingSkills": ["skill1", "skill2"],
    "strengths": ["strength1", "strength2"],
    "weaknesses": ["weakness1", "weakness2"],
    "summary": "2-3 sentence summary of the candidate's fit for this role",
    "githubScore": <0-5>,
    "githubJustification": "1-2 sentence explanation of the GitHub quality score"
  }
]

Scoring rubric — contribution fields have FIXED maximums that sum to 100:
- resumeContribution (max 40): points earned for resume quality, clarity, skill relevance, AND GitHub quality
  - GitHub Quality sub-score (0-5 pts) is included within this 40-point budget.
    A perfect GitHub score contributes up to 5 of those 40 points.
- codingContribution (max 30): points earned from coding test performance or estimated coding ability
- aptitudeContribution (max 15): points earned from logical aptitude score or estimated reasoning
- projectContribution (max 10): points earned for quality and relevance of AI/technical projects
- cgpaContribution (max 5): points earned for CGPA and academic achievement

Dimension scores (0–100 each, for breakdown display only — do NOT treat as contributions):
- technicalMatch: how well technical skills match job requirements
- educationMatch: relevance of degree, branch, and CGPA
- projectStrength: quality and relevance of AI/technical projects
- experienceStrength: work experience and internships
- communicationEstimate: clarity and quality of resume writing

IMPORTANT:
- Do NOT include overallScore — the system computes it as the sum of the five contributions
- Do NOT include recommendation — the system derives it from overallScore
- Return ONLY the JSON array. No other text.
- Include every candidateId from the input in the response.
- Respect each contribution field's maximum strictly (e.g. resumeContribution must be 0–40)
- Always include githubScore and githubJustification (use 0 and "GitHub data unavailable" if githubAnalysis is null)
`.trim();
}

// ─────────────────────────────────────────────────────────────────────────────
// Core batch evaluation function
// Evaluates a batch of candidates in a single Gemini API call.
// Throws on Gemini error, invalid JSON, or Zod validation failure.
// Token overflow is handled by the caller (processingService) which splits
// batches before calling this function.
// ─────────────────────────────────────────────────────────────────────────────

export async function evaluateCandidateBatch(
  candidates: BatchCandidateInput[],
  jobDescription: string,
  batchLabel: string // e.g. "Batch 1/3" for logging
): Promise<BatchEvaluationResponse> {
  if (candidates.length === 0) return [];

  const genAI = getGeminiClient();
  const modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  const model = genAI.getGenerativeModel({ model: modelName });

  const prompt = buildBatchPrompt(candidates, jobDescription);
  const estimatedChars = prompt.length;

  console.log(`\n[Gemini] ── ${batchLabel} ──────────────────────────`);
  console.log(`[Gemini] Candidates: ${candidates.length}`);
  console.log(`[Gemini] Estimated prompt size: ${estimatedChars.toLocaleString()} chars (limit: ${MAX_PROMPT_CHARS.toLocaleString()})`);
  console.log(`[Gemini] Model: ${modelName}`);
  console.log(`[Gemini] Sending request…`);

  const result = await model.generateContent(prompt);
  const text = result.response.text();

  console.log(`[Gemini] Response received — raw length: ${text.length.toLocaleString()} chars`);

  // Strip markdown code fences if Gemini wraps the JSON
  const cleaned = text
    .replace(/```json\n?/g, '')
    .replace(/```\n?/g, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    console.error(`[Gemini] ✗ Invalid JSON returned:\n${cleaned.slice(0, 500)}`);
    throw new Error(`Gemini returned invalid JSON: ${cleaned.slice(0, 200)}`);
  }

  const validated = batchEvaluationResponseSchema.safeParse(parsed);
  if (!validated.success) {
    console.error(`[Gemini] ✗ Zod validation failed:`, validated.error.message);
    throw new Error(`Gemini batch response failed Zod validation: ${validated.error.message}`);
  }

  console.log(`[Gemini] ✓ Validation passed — ${validated.data.length} evaluations received`);

  return validated.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Token-safe batch splitter
// Checks if a candidate list exceeds the safe prompt size threshold.
// If it does, recursively splits into two halves until each fits.
// Returns an array of sub-batches, each guaranteed to be within the limit.
// ─────────────────────────────────────────────────────────────────────────────

export function splitIntoSafeBatches(
  candidates: BatchCandidateInput[],
  jobDescription: string
): BatchCandidateInput[][] {
  if (candidates.length === 0) return [];

  const estimatedChars = estimatePromptChars(candidates, jobDescription);

  if (estimatedChars <= MAX_PROMPT_CHARS || candidates.length === 1) {
    // Fits within the window (or is a single candidate — can't split further)
    return [candidates];
  }

  // Too large — split in half and recurse
  const mid = Math.ceil(candidates.length / 2);
  const left = candidates.slice(0, mid);
  const right = candidates.slice(mid);

  console.log(
    `[Gemini] ⚠ Batch too large (${estimatedChars.toLocaleString()} chars > ${MAX_PROMPT_CHARS.toLocaleString()}). ` +
    `Splitting ${candidates.length} → ${left.length} + ${right.length}`
  );

  return [
    ...splitIntoSafeBatches(left, jobDescription),
    ...splitIntoSafeBatches(right, jobDescription),
  ];
}
