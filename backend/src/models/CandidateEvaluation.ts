import { Schema, model, Document } from 'mongoose';
import { EvaluationScores, GitHubAnalysis, GitHubStatus } from '../types';

export interface ICandidateEvaluation extends Document {
  candidateId: Schema.Types.ObjectId;
  jobId: Schema.Types.ObjectId;
  scores: EvaluationScores;
  // Contribution breakdown — how much each factor influenced the overall score
  resumeContribution: number;
  codingContribution: number;
  aptitudeContribution: number;
  projectContribution: number;
  cgpaContribution: number;
  matchingSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  summary: string;
  recommendation: string;
  evaluatedAt: Date;
  // GitHub analysis fields
  githubAnalysis: GitHubAnalysis | null;
  githubFetchedAt: Date | null;
  githubStatus: GitHubStatus;
  githubScore: number | null;       // 0-5, scored by Gemini within resumeContribution
  githubJustification: string;      // Gemini's text rationale for githubScore
}

const EvaluationScoresSchema = new Schema<EvaluationScores>(
  {
    overall: { type: Number, required: true, min: 0, max: 100 },
    technicalMatch: { type: Number, required: true, min: 0, max: 100 },
    educationMatch: { type: Number, required: true, min: 0, max: 100 },
    projectStrength: { type: Number, required: true, min: 0, max: 100 },
    experienceStrength: { type: Number, required: true, min: 0, max: 100 },
    communicationEstimate: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false }
);

const CandidateEvaluationSchema = new Schema<ICandidateEvaluation>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'Candidate', required: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    scores: { type: EvaluationScoresSchema, required: true },
    // Contribution breakdown — capped at category-specific maximums that sum to 100
    resumeContribution: { type: Number, default: 0, min: 0, max: 40 },   // Resume & Skills
    codingContribution: { type: Number, default: 0, min: 0, max: 30 },   // Coding Test
    aptitudeContribution: { type: Number, default: 0, min: 0, max: 15 }, // Logical Aptitude
    projectContribution: { type: Number, default: 0, min: 0, max: 10 },  // Projects
    cgpaContribution: { type: Number, default: 0, min: 0, max: 5 },      // CGPA
    matchingSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    summary: { type: String, required: true },
    recommendation: {
      type: String,
      enum: ['Strong Hire', 'Hire', 'Consider', 'No Hire'],
      required: true,
    },
    evaluatedAt: { type: Date, default: Date.now },
    // GitHub analysis — stored as a rich Mixed document for flexibility
    githubAnalysis: { type: Schema.Types.Mixed, default: null },
    githubFetchedAt: { type: Date, default: null },
    githubStatus: {
      type: String,
      enum: ['pending', 'success', 'failed', 'invalid'],
      default: 'pending',
    },
    githubScore: { type: Number, default: null, min: 0, max: 5 },
    githubJustification: { type: String, default: '' },
  },
  { timestamps: true }
);

export const CandidateEvaluation = model<ICandidateEvaluation>(
  'CandidateEvaluation',
  CandidateEvaluationSchema
);
