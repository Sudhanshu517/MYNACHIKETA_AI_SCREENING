import { Schema, model, Document } from 'mongoose';

export interface IJob extends Document {
  title: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const JobSchema = new Schema<IJob>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
  },
  { timestamps: true }
);

export const Job = model<IJob>('Job', JobSchema);
