import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, CheckCircle } from 'lucide-react';
import { createJob } from '../services/api';
import { useToast } from '../context/ToastContext';

export function CreateJobPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || description.trim().length < 10) {
      toast('Please fill in all fields (description min 10 chars)', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const job = await createJob(title.trim(), description.trim());
      setCreated(true);
      toast(`Job "${job.title}" created successfully`, 'success');
      setTimeout(() => navigate('/upload'), 1500);
    } catch {
      toast('Failed to create job. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Create Job Position</h1>
        <p className="text-muted-foreground">
          Define the role so AI knows what skills and experience to evaluate candidates against.
        </p>
      </div>

      {created ? (
        <div className="glass rounded-xl border border-emerald-500/30 p-10 text-center">
          <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Job Created!</h2>
          <p className="text-muted-foreground">Redirecting to upload candidates...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass rounded-xl border border-border p-6 space-y-6">
          <div className="space-y-2">
            <label htmlFor="job-title" className="text-sm font-medium">
              Job Title <span className="text-red-400">*</span>
            </label>
            <input
              id="job-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Senior Machine Learning Engineer"
              className="w-full bg-secondary border border-border rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-muted-foreground"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="job-description" className="text-sm font-medium">
              Job Description <span className="text-red-400">*</span>
            </label>
            <p className="text-xs text-muted-foreground">
              Be specific about required skills, experience, and tech stack. AI uses this verbatim
              to evaluate candidates.
            </p>
            <textarea
              id="job-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={14}
              placeholder={`We are looking for a Senior ML Engineer who:

• Has 3+ years of experience with Python and PyTorch/TensorFlow
• Has built and deployed production ML models at scale
• Understands LLMs, fine-tuning, and prompt engineering
• Has experience with MLOps, Docker, and cloud platforms (AWS/GCP)
• Has strong mathematical foundations (linear algebra, statistics)

Bonus: Published research, open-source contributions, Kaggle competitions`}
              className="w-full bg-secondary border border-border rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-muted-foreground resize-none font-mono"
            />
            <p className="text-xs text-muted-foreground text-right">
              {description.length}/5000
            </p>
          </div>

          {/* Tips */}
          <div className="glass rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <Briefcase className="w-4 h-4 text-primary" />
              <p className="text-xs font-medium">Tips for better AI evaluation</p>
            </div>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li>List specific technologies (Python, PyTorch, React, etc.)</li>
              <li>Mention years of experience required</li>
              <li>Include domain knowledge expectations</li>
              <li>Add nice-to-have skills separately from must-haves</li>
            </ul>
          </div>

          <button
            id="create-job-btn"
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {submitting ? 'Creating...' : 'Create Job'}
          </button>
        </form>
      )}
    </div>
  );
}
