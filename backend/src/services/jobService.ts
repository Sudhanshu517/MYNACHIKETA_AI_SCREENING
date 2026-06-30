import { Job } from '../models/Job';
import { CreateJobInput } from '../validators/candidateValidator';

export async function createJob(data: CreateJobInput) {
  const job = new Job({
    title: data.title,
    description: data.description,
  });
  return job.save();
}

export async function getAllJobs() {
  return Job.find().sort({ createdAt: -1 }).lean();
}

export async function getJobById(jobId: string) {
  return Job.findById(jobId).lean();
}
