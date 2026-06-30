import { useState, useEffect, useCallback } from 'react';
import { ChevronDown, Cpu, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import { startProcessing, fetchProcessingStatus } from '../services/api';
import { useJobs } from '../hooks/useJobs';
import { useToast } from '../context/ToastContext';
import type { ProcessingState } from '../types';

function StatusBadge({ status }: { status: ProcessingState['status'] }) {
  const config = {
    idle: { label: 'Idle', color: 'text-gray-400', bg: 'bg-gray-500/10 border-gray-500/20' },
    running: { label: 'Running', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
    completed: { label: 'Completed', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
    failed: { label: 'Failed', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
  };
  const { label, color, bg } = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm border ${bg} ${color}`}>
      {status === 'running' && <Loader className="w-3 h-3 animate-spin" />}
      {status === 'completed' && <CheckCircle className="w-3 h-3" />}
      {status === 'failed' && <AlertCircle className="w-3 h-3" />}
      {label}
    </span>
  );
}

export function ProcessPage() {
  const { jobs, loading: jobsLoading } = useJobs();
  const { toast } = useToast();

  const [selectedJobId, setSelectedJobId] = useState('');
  const [state, setState] = useState<ProcessingState | null>(null);
  const [starting, setStarting] = useState(false);

  const pollStatus = useCallback(async () => {
    try {
      const s = await fetchProcessingStatus();
      setState(s);
      return s;
    } catch {
      // Silent — don't spam errors during polling
    }
  }, []);

  // Poll every 2 seconds while running
  useEffect(() => {
    pollStatus();
    const interval = setInterval(async () => {
      const s = await pollStatus();
      if (s && s.status !== 'running') {
        clearInterval(interval);
        // Notify other pages that processing has finished so they can refetch
        if (s.status === 'completed') {
          window.dispatchEvent(new CustomEvent('processing:completed'));
        }
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [pollStatus]);

  async function handleStart() {
    if (!selectedJobId) {
      toast('Please select a job first', 'error');
      return;
    }

    try {
      setStarting(true);
      const s = await startProcessing(selectedJobId);
      setState(s);
      toast('Processing started! This may take a few minutes.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to start processing';
      toast(msg, 'error');
    } finally {
      setStarting(false);
    }
  }

  const progressPercent =
    state && state.total > 0
      ? Math.round(((state.completed + state.failed) / state.total) * 100)
      : 0;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Process Candidates</h1>
        <p className="text-muted-foreground">
          Trigger AI evaluation for all candidates in a job. Processing runs in the background
          with up to 3 concurrent workers.
        </p>
      </div>

      {/* Current Status */}
      {state && (
        <div className="glass rounded-xl border border-border p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Processing Status</h2>
            <StatusBadge status={state.status} />
          </div>

          {state.total > 0 && (
            <>
              <div className="h-2 bg-secondary rounded-full overflow-hidden mb-3">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-xl font-bold text-foreground">{state.total}</p>
                  <p className="text-xs text-muted-foreground">Total</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-emerald-400">{state.completed}</p>
                  <p className="text-xs text-muted-foreground">Completed</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-red-400">{state.failed}</p>
                  <p className="text-xs text-muted-foreground">Failed</p>
                </div>
              </div>
              {state.startedAt && (
                <p className="text-xs text-muted-foreground mt-4 text-center">
                  Started at {new Date(state.startedAt).toLocaleTimeString()}
                  {state.finishedAt &&
                    ` · Finished at ${new Date(state.finishedAt).toLocaleTimeString()}`}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* Trigger Form */}
      <div className="glass rounded-xl border border-border p-6 space-y-6">
        <div className="space-y-2">
          <label htmlFor="process-job-select" className="text-sm font-medium">
            Job Position
          </label>
          <div className="relative">
            <select
              id="process-job-select"
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              disabled={jobsLoading || state?.status === 'running'}
              className="w-full appearance-none bg-secondary border border-border rounded-lg px-4 py-3 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            >
              <option value="">Select a job position</option>
              {jobs.map((job) => (
                <option key={job._id} value={job._id}>
                  {job.title}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>
        </div>

        {/* Info box */}
        <div className="glass rounded-lg border border-border p-4">
          <div className="flex items-start gap-3">
            <Cpu className="w-4 h-4 text-primary mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-xs font-medium">What happens during processing</p>
              <ul className="text-xs text-muted-foreground space-y-0.5 list-disc list-inside">
                <li>Resumes are downloaded (PDF or Google Drive)</li>
                <li>PDF text is extracted</li>
                <li>Gemini AI evaluates each candidate against the job description</li>
                <li>Scores and analysis are saved for ranking</li>
                <li>Max 3 candidates processed simultaneously</li>
              </ul>
            </div>
          </div>
        </div>

        <button
          id="start-processing-btn"
          onClick={handleStart}
          disabled={starting || state?.status === 'running' || !selectedJobId}
          className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {state?.status === 'running' ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              Processing... {progressPercent}%
            </>
          ) : (
            <>
              <Cpu className="w-4 h-4" />
              Start AI Processing
            </>
          )}
        </button>
      </div>
    </div>
  );
}
