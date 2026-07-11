import { Schema, model, Document } from 'mongoose';
import { ResumeStatus } from '../types';

export interface ICandidate extends Document {
  name: string;
  email: string;
  college: string;
  branch: string;
  cgpa: number;
  bestAiProject: string;
  researchWork: string;
  githubProfile: string;
  resumeLink: string;
  resumeText: string;
  resumeStatus: ResumeStatus;
  jobId: Schema.Types.ObjectId;
  // Assessment scores from the ScreenWise AI dataset (test_la, test_code)
  logicalAptitudeScore: number | null;
  codingTestScore: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const CandidateSchema = new Schema<ICandidate>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    college: { type: String, required: true, trim: true },
    branch: { type: String, required: true, trim: true },
    cgpa: { type: Number, required: true, min: 0, max: 10 },
    bestAiProject: { type: String, default: '' },
    researchWork: { type: String, default: '' },
    githubProfile: { type: String, default: '' },
    resumeLink: { type: String, default: '' },
    resumeText: { type: String, default: '' },
    resumeStatus: {
      type: String,
      enum: ['pending', 'downloaded', 'failed', 'parsed'],
      default: 'pending',
    },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    // Assessment scores — null when the column was absent in the imported dataset
    logicalAptitudeScore: { type: Number, default: null, min: 0, max: 100 },
    codingTestScore: { type: Number, default: null, min: 0, max: 100 },
  },
  { timestamps: true }
);

export const Candidate = model<ICandidate>('Candidate', CandidateSchema);
