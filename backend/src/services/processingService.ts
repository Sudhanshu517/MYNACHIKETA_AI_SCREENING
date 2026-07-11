import { Candidate } from '../models/Candidate';
import { CandidateEvaluation } from '../models/CandidateEvaluation';
import { Job } from '../models/Job';
import { downloadAndParseResume } from './resumeService';
import { evaluateCandidateBatch, splitIntoSafeBatches, BatchCandidateInput } from './geminiService';
import { fetchGitHubAnalysis } from './githubService';
import { runWithConcurrency } from '../utils/concurrency';
import { ProcessingState } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// In-memory processing state (for a production system, use Redis or DB)
// ─────────────────────────────────────────────────────────────────────────────

const state: ProcessingState = {
  status: 'idle',
  total: 0,
  completed: 0,
  failed: 0,
  startedAt: null,
  finishedAt: null,
};

export function getProcessingState(): ProcessingState {
  return { ...state };
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 1: Download + Parse resume for a single candidate
// Returns the candidate data ready to be sent to Gemini, or null if the
// candidate document cannot be found.
// Invalid/missing resumes are NOT fatal — we continue with empty resumeText.
// ─────────────────────────────────────────────────────────────────────────────

async function downloadAndPrepareCandidate(
  candidateId: string
): Promise<BatchCandidateInput | null> {
  const candidate = await Candidate.findById(candidateId);
  if (!candidate) {
    console.warn(`[Process] Candidate not found: ${candidateId}`);
    return null;
  }

  let resumeText = '';

  if (candidate.resumeLink) {
    try {
      resumeText = await downloadAndParseResume(candidate.resumeLink);
      candidate.resumeStatus = resumeText.length > 0 ? 'parsed' : 'failed';
      candidate.resumeText = resumeText;

      if (resumeText.length > 0) {
        console.log(`[Process] ✓ Resume parsed for ${candidate.name} — ${resumeText.length} chars`);
        // ── Audit Step 1: log first 200 chars of every resume ──────────────
        console.log(`[Process]   Resume preview: "${resumeText.slice(0, 200).replace(/\n/g, ' ')}"`);
      } else {
        console.warn(`[Process] ⚠ Resume downloaded but 0 chars extracted for ${candidate.name} (image-based?)`);
      }
    } catch (err) {
      console.warn(`[Process] ✗ Resume failed for ${candidate.name}: ${(err as Error).message} — continuing without resume`);
      candidate.resumeStatus = 'failed';
    }
  } else {
    console.log(`[Process] No resume link for ${candidate.name} — will evaluate on profile data only`);
    candidate.resumeStatus = 'failed';
  }

  // Persist resume status and text to DB
  await candidate.save();

  // ── GitHub Analysis ───────────────────────────────────────────────────────
  // Look up any existing evaluation for this candidate to check the cache
  const { Types } = await import('mongoose');
  const existingEval = await CandidateEvaluation.findOne({
    candidateId: new Types.ObjectId(candidate._id.toString()),
  }).lean();

  const githubResult = await fetchGitHubAnalysis(
    candidate.githubProfile,
    existingEval
      ? {
          status: existingEval.githubStatus ?? 'pending',
          analysis: existingEval.githubAnalysis ?? null,
          fetchedAt: existingEval.githubFetchedAt ?? null,
        }
      : undefined
  );

  console.log(
    `[Process] GitHub for ${candidate.name}: status=${githubResult.status}` +
      (githubResult.analysis ? ` | ${githubResult.analysis.publicRepos} repos` : '')
  );

  return {
    candidateId: candidate._id.toString(),
    name: candidate.name,
    college: candidate.college,
    branch: candidate.branch,
    cgpa: candidate.cgpa,
    bestAiProject: candidate.bestAiProject,
    researchWork: candidate.researchWork,
    githubProfile: candidate.githubProfile,
    resumeText,
    logicalAptitudeScore: candidate.logicalAptitudeScore ?? null,
    codingTestScore: candidate.codingTestScore ?? null,
    githubAnalysis: githubResult.analysis,
    githubStatus: githubResult.status,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 2: Process a single batch with one Gemini API call.
// Retries once on failure. Saves evaluations matched by candidateId (not index).
// ─────────────────────────────────────────────────────────────────────────────

async function processBatch(
  batch: BatchCandidateInput[],
  jobId: string,
  batchLabel: string
): Promise<{ saved: number; failed: number }> {
  console.log(`\n[Process] ═══ ${batchLabel} started ═══`);
  console.log(`[Process] Candidates in batch: ${batch.map((c) => c.name).join(', ')}`);

  let evaluations;

  // Attempt with one retry
  try {
    evaluations = await evaluateCandidateBatch(batch, '', batchLabel);
    // Note: jobDescription is passed in via the outer closure below
  } catch (firstErr) {
    console.warn(`[Process] ${batchLabel} — first attempt failed: ${(firstErr as Error).message}`);
    console.log(`[Process] ${batchLabel} — retrying…`);

    try {
      evaluations = await evaluateCandidateBatch(batch, '', batchLabel + ' (retry)');
    } catch (retryErr) {
      console.error(`[Process] ${batchLabel} — retry also failed: ${(retryErr as Error).message}`);
      return { saved: 0, failed: batch.length };
    }
  }

  // Save each evaluation matched by candidateId (not array order)
  const { Types } = await import('mongoose');
  let saved = 0;
  let failed = 0;

  for (const evaluation of evaluations) {
    try {
      // Find the matching candidate input to get the MongoDB ObjectId
      const matched = batch.find((c) => c.candidateId === evaluation.candidateId);
      if (!matched) {
        console.warn(`[Process] ${batchLabel} — Gemini returned unknown candidateId: ${evaluation.candidateId}`);
        failed++;
        continue;
      }

      // Look up the candidate's jobId from DB (since we have it available in the outer scope)
      // We use the jobId passed from the outer call
      const mongoId = new Types.ObjectId(evaluation.candidateId);

      // Compute overallScore deterministically (never trust Gemini)
      const overallScore = Math.round(
        evaluation.resumeContribution +
        evaluation.codingContribution +
        evaluation.aptitudeContribution +
        evaluation.projectContribution +
        evaluation.cgpaContribution
      );

      // Derive recommendation from overallScore
      let recommendation: string;
      if (overallScore >= 90) {
        recommendation = 'Strong Hire';
      } else if (overallScore >= 80) {
        recommendation = 'Hire';
      } else if (overallScore >= 65) {
        recommendation = 'Consider';
      } else {
        recommendation = 'No Hire';
      }

      await CandidateEvaluation.findOneAndUpdate(
        { candidateId: mongoId, jobId: new Types.ObjectId(jobId) },
        {
          candidateId: mongoId,
          jobId: new Types.ObjectId(jobId),
          scores: {
            overall: overallScore,
            technicalMatch: evaluation.technicalMatch,
            educationMatch: evaluation.educationMatch,
            projectStrength: evaluation.projectStrength,
            experienceStrength: evaluation.experienceStrength,
            communicationEstimate: evaluation.communicationEstimate,
          },
          matchingSkills: evaluation.matchingSkills,
          missingSkills: evaluation.missingSkills,
          strengths: evaluation.strengths,
          weaknesses: evaluation.weaknesses,
          summary: evaluation.summary,
          recommendation,
          evaluatedAt: new Date(),
        },
        { upsert: true, new: true }
      );

      saved++;
      state.completed++;
      console.log(`[Process] ✓ Saved evaluation for candidateId: ${evaluation.candidateId} (score: ${overallScore}, ${recommendation})`);
    } catch (dbErr) {
      failed++;
      console.error(`[Process] ✗ Failed to save evaluation for candidateId ${evaluation.candidateId}: ${(dbErr as Error).message}`);
    }
  }

  // Account for candidates Gemini didn't return
  const missingCount = batch.length - evaluations.length;
  if (missingCount > 0) {
    console.warn(`[Process] ${batchLabel} — Gemini returned ${evaluations.length} evaluations but batch had ${batch.length}. ${missingCount} missing.`);
    failed += missingCount;
    state.failed += missingCount;
  }

  state.failed += failed;

  console.log(`[Process] ${batchLabel} completed — ${saved} evaluations saved, ${failed} failed`);
  return { saved, failed };
}

// ─────────────────────────────────────────────────────────────────────────────
// Main orchestrator
//
// New pipeline:
//   Phase 1 — Download all resumes concurrently (max 3 at a time)
//   Phase 2 — Split parsed candidates into batches of BATCH_SIZE
//   Phase 3 — Send batches to Gemini sequentially (avoid rate-limit)
//   Phase 4 — Save evaluations matched by candidateId
// ─────────────────────────────────────────────────────────────────────────────

export async function startProcessing(jobId: string): Promise<void> {
  if (state.status === 'running') {
    throw new Error('Processing is already in progress');
  }

  const job = await Job.findById(jobId);
  if (!job) throw new Error('Job not found');

  const candidates = await Candidate.find({ jobId }).select('_id').lean();
  if (candidates.length === 0) {
    throw new Error('No candidates found for this job');
  }

  // Read configurable batch size from environment (default: 5)
  const BATCH_SIZE = Math.max(1, parseInt(process.env.BATCH_SIZE ?? '5', 10));

  // Reset state
  state.status = 'running';
  state.total = candidates.length;
  state.completed = 0;
  state.failed = 0;
  state.startedAt = new Date();
  state.finishedAt = null;

  const candidateIds = candidates.map((c) => c._id.toString());

  console.log(`\n[Process] ════════════════════════════════════════`);
  console.log(`[Process] Starting batch evaluation pipeline`);
  console.log(`[Process] Total candidates: ${candidateIds.length}`);
  console.log(`[Process] Batch size (BATCH_SIZE): ${BATCH_SIZE}`);
  console.log(`[Process] Job: ${job.title ?? jobId}`);
  console.log(`[Process] ════════════════════════════════════════`);

  // ── Run pipeline in background so HTTP response returns immediately ─────────
  (async () => {
    try {
      // ── Phase 1: Download + parse all resumes concurrently (max 3) ─────────
      console.log(`\n[Process] Phase 1 — Downloading resumes (max 3 concurrent)…`);

      const preparedCandidates: BatchCandidateInput[] = [];
      const preparedLock: (BatchCandidateInput | null)[] = new Array(candidateIds.length).fill(null);

      // Use concurrency helper with index tracking to preserve order
      await runWithConcurrency(
        candidateIds.map((id, idx) => ({ id, idx })),
        3,
        async ({ id, idx }) => {
          const prepared = await downloadAndPrepareCandidate(id);
          preparedLock[idx] = prepared;
        }
      );

      // Collect non-null results (preserving order)
      for (const item of preparedLock) {
        if (item !== null) preparedCandidates.push(item);
      }

      console.log(`\n[Process] Phase 1 complete — ${preparedCandidates.length}/${candidateIds.length} candidates ready for evaluation`);

      if (preparedCandidates.length === 0) {
        console.error('[Process] No candidates could be prepared. Aborting evaluation phase.');
        state.status = 'failed';
        state.finishedAt = new Date();
        return;
      }

      // ── Phase 2: Split into configured batches ──────────────────────────────
      console.log(`\n[Process] Phase 2 — Splitting into batches of ${BATCH_SIZE}…`);

      // First split by configured BATCH_SIZE
      const configuredBatches: BatchCandidateInput[][] = [];
      for (let i = 0; i < preparedCandidates.length; i += BATCH_SIZE) {
        configuredBatches.push(preparedCandidates.slice(i, i + BATCH_SIZE));
      }

      // Then apply token-safety check — splits any batch that's too large
      const safeBatches: BatchCandidateInput[][] = [];
      for (const batch of configuredBatches) {
        const tokenSafe = splitIntoSafeBatches(batch, job.description);
        safeBatches.push(...tokenSafe);
      }

      const totalBatches = safeBatches.length;
      console.log(`[Process] ${configuredBatches.length} configured batch(es) → ${totalBatches} safe batch(es) after token-size check`);

      // ── Phase 3: Sequential Gemini requests ────────────────────────────────
      console.log(`\n[Process] Phase 3 — Sending ${totalBatches} Gemini request(s) sequentially…`);

      // We need to inject jobDescription into each batch call.
      // Patch evaluateCandidateBatch calls to include job.description.
      for (let batchIdx = 0; batchIdx < safeBatches.length; batchIdx++) {
        const batch = safeBatches[batchIdx];
        const batchLabel = `Batch ${batchIdx + 1}/${totalBatches}`;

        // Inline call since processBatch needs jobDescription — pass it directly
        console.log(`\n[Process] ═══ ${batchLabel} started ═══`);
        console.log(`[Process] Candidates in batch: ${batch.map((c) => c.name).join(', ')}`);

        // ── Audit Step 6: log what Gemini receives for each candidate ─────────
        for (const c of batch) {
          console.log(`[Process][Audit] ── ${c.name} ──────────────────────`);
          console.log(`[Process][Audit]   Resume length  : ${c.resumeText.length} chars`);
          console.log(`[Process][Audit]   Resume preview : "${c.resumeText.slice(0, 200).replace(/\n/g, ' ')}"`);
          console.log(`[Process][Audit]   CGPA           : ${c.cgpa}`);
          console.log(`[Process][Audit]   Coding score   : ${c.codingTestScore ?? 'null (not tested)'}`);
          console.log(`[Process][Audit]   Aptitude score : ${c.logicalAptitudeScore ?? 'null (not tested)'}`);
          console.log(`[Process][Audit]   Best AI project: ${c.bestAiProject || '(none)'}`);
          console.log(`[Process][Audit]   GitHub status  : ${c.githubStatus}`);
          if (c.githubAnalysis) {
            console.log(`[Process][Audit]   GitHub repos   : ${c.githubAnalysis.publicRepos} | AI/ML: ${c.githubAnalysis.aiMlRepoCount} | Stars: ${c.githubAnalysis.totalStars}`);
          }
        }

        const { Types } = await import('mongoose');
        let evaluations;

        try {
          evaluations = await evaluateCandidateBatch(batch, job.description, batchLabel);
        } catch (firstErr) {
          console.warn(`[Process] ${batchLabel} — first attempt failed: ${(firstErr as Error).message}`);
          console.log(`[Process] ${batchLabel} — retrying in 5 seconds…`);
          await new Promise((res) => setTimeout(res, 5000));

          try {
            evaluations = await evaluateCandidateBatch(batch, job.description, batchLabel + ' (retry)');
          } catch (retryErr) {
            console.error(`[Process] ${batchLabel} — retry also failed: ${(retryErr as Error).message}`);
            state.failed += batch.length;
            console.log(`[Process] ${batchLabel} — skipping. ${batch.length} candidates marked as failed.`);
            continue; // Move to next batch — do NOT abort completed ones
          }
        }

        // ── Phase 4: Save evaluations by candidateId (not array index) ────────
        // ── Audit Step 7: log raw Gemini response contributions ───────────────
        console.log(`[Process][Audit] Gemini raw contributions for ${batchLabel}:`);
        for (const ev of evaluations) {
          const matched = batch.find((c) => c.candidateId === ev.candidateId);
          const name = matched?.name ?? ev.candidateId;
          const total = ev.resumeContribution + ev.codingContribution + ev.aptitudeContribution + ev.projectContribution + ev.cgpaContribution;
          console.log(
            `[Process][Audit]   ${name}: resume=${ev.resumeContribution} coding=${ev.codingContribution} aptitude=${ev.aptitudeContribution} project=${ev.projectContribution} cgpa=${ev.cgpaContribution} → sum=${total}`
          );
        }

        let batchSaved = 0;
        let batchFailed = 0;

        for (const evaluation of evaluations) {
          try {
            const matched = batch.find((c) => c.candidateId === evaluation.candidateId);
            if (!matched) {
              console.warn(`[Process] ${batchLabel} — Gemini returned unknown candidateId: ${evaluation.candidateId}`);
              batchFailed++;
              continue;
            }

            const mongoId = new Types.ObjectId(evaluation.candidateId);

            // ── Compute overallScore deterministically (never trust Gemini) ──
            const overallScore = Math.round(
              evaluation.resumeContribution +
              evaluation.codingContribution +
              evaluation.aptitudeContribution +
              evaluation.projectContribution +
              evaluation.cgpaContribution
            );

            // ── Derive recommendation from overallScore ────────────────────
            let recommendation: string;
            if (overallScore >= 90) {
              recommendation = 'Strong Hire';
            } else if (overallScore >= 80) {
              recommendation = 'Hire';
            } else if (overallScore >= 65) {
              recommendation = 'Consider';
            } else {
              recommendation = 'No Hire';
            }

            await CandidateEvaluation.findOneAndUpdate(
              { candidateId: mongoId, jobId: new Types.ObjectId(jobId) },
              {
                candidateId: mongoId,
                jobId: new Types.ObjectId(jobId),
                scores: {
                  overall: overallScore,
                  technicalMatch: evaluation.technicalMatch,
                  educationMatch: evaluation.educationMatch,
                  projectStrength: evaluation.projectStrength,
                  experienceStrength: evaluation.experienceStrength,
                  communicationEstimate: evaluation.communicationEstimate,
                },
                // Contribution breakdown from Gemini (validated against category maximums)
                resumeContribution: evaluation.resumeContribution,
                codingContribution: evaluation.codingContribution,
                aptitudeContribution: evaluation.aptitudeContribution,
                projectContribution: evaluation.projectContribution,
                cgpaContribution: evaluation.cgpaContribution,
                matchingSkills: evaluation.matchingSkills,
                missingSkills: evaluation.missingSkills,
                strengths: evaluation.strengths,
                weaknesses: evaluation.weaknesses,
                summary: evaluation.summary,
                recommendation,
                evaluatedAt: new Date(),
                // GitHub fields — from the pre-fetched analysis and Gemini scoring
                githubAnalysis: matched.githubAnalysis ?? null,
                githubFetchedAt: matched.githubAnalysis ? new Date() : null,
                githubStatus: matched.githubStatus ?? 'pending',
                githubScore: evaluation.githubScore ?? null,
                githubJustification: evaluation.githubJustification ?? '',
              },
              { upsert: true, new: true }
            );

            batchSaved++;
            state.completed++;
            console.log(
              `[Process] ✓ Saved: ${matched.name} — score: ${overallScore} (${evaluation.resumeContribution}+${evaluation.codingContribution}+${evaluation.aptitudeContribution}+${evaluation.projectContribution}+${evaluation.cgpaContribution}), ${recommendation}`
            );
          } catch (dbErr) {
            batchFailed++;
            state.failed++;
            console.error(
              `[Process] ✗ DB save failed for candidateId ${evaluation.candidateId}: ${(dbErr as Error).message}`
            );
          }
        }

        // Count candidates Gemini didn't return at all
        const missingCount = batch.length - evaluations.length;
        if (missingCount > 0) {
          console.warn(
            `[Process] ${batchLabel} — Gemini returned ${evaluations.length} evaluations, expected ${batch.length}. ${missingCount} missing.`
          );
          state.failed += missingCount;
          batchFailed += missingCount;
        }

        console.log(
          `[Process] ${batchLabel} completed — ${batchSaved} evaluations saved, ${batchFailed} failed`
        );
      }

      // ── Done ───────────────────────────────────────────────────────────────
      state.status = 'completed';
      state.finishedAt = new Date();
      const elapsed = ((state.finishedAt.getTime() - state.startedAt!.getTime()) / 1000).toFixed(1);
      console.log(`\n[Process] ════════════════════════════════════════`);
      console.log(`[Process] Pipeline complete in ${elapsed}s`);
      console.log(`[Process] Total candidates: ${state.total}`);
      console.log(`[Process] Evaluated successfully: ${state.completed}`);
      console.log(`[Process] Failed: ${state.failed}`);
      console.log(`[Process] Gemini API calls made: ${safeBatches.length} (vs ${state.total} in old pipeline)`);
      console.log(`[Process] ════════════════════════════════════════\n`);
    } catch (err) {
      state.status = 'failed';
      state.finishedAt = new Date();
      console.error('[Process] Fatal pipeline error:', err);
    }
  })();
}
