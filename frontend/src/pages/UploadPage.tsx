import React, { useState, useRef } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle, ChevronDown, Table2 } from 'lucide-react';
import { uploadCandidates } from '../services/api';
import { useJobs } from '../hooks/useJobs';
import { useToast } from '../context/ToastContext';
import type { UploadResult } from '../types';

// Both naming conventions are accepted — the backend maps them automatically.
const EXPECTED_COLUMNS = [
  { key: 'name', note: 'required' },
  { key: 'email', note: 'required' },
  { key: 'college', note: 'required' },
  { key: 'branch', note: 'required' },
  { key: 'cgpa', note: 'required, 0–10' },
  { key: 'best_ai_project / bestAiProject', note: 'optional' },
  { key: 'research_work / researchWork', note: 'optional' },
  { key: 'github / githubProfile', note: 'optional' },
  { key: 'resume / resumeLink', note: 'optional' },
];

const ACCEPTED_EXTENSIONS = ['.csv', '.xlsx'];

function isAcceptedFile(f: File): boolean {
  return ACCEPTED_EXTENSIONS.some((ext) => f.name.toLowerCase().endsWith(ext));
}

export function UploadPage() {
  const { jobs, loading: jobsLoading } = useJobs();
  const { toast } = useToast();

  const [selectedJobId, setSelectedJobId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileSelect(f: File) {
    if (!isAcceptedFile(f)) {
      toast('Please select a .csv or .xlsx file', 'error');
      return;
    }
    setFile(f);
    setResult(null);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFileSelect(f);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !selectedJobId) {
      toast('Please select a job and a dataset file', 'error');
      return;
    }

    try {
      setUploading(true);
      const data = await uploadCandidates(file, selectedJobId);
      setResult(data);
      if (data.imported > 0) {
        toast(`Imported ${data.imported} of ${data.total} candidates successfully`, 'success');
      } else {
        toast(`No candidates imported — check the error details below`, 'error');
      }
    } catch (err) {
      toast('Upload failed. Please check your file and try again.', 'error');
      console.error(err);
    } finally {
      setUploading(false);
    }
  }

  const fileExt = file?.name.toLowerCase().endsWith('.xlsx') ? 'XLSX' : 'CSV';

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Upload Candidates</h1>
        <p className="text-muted-foreground">
          Import candidates from a CSV or Excel file. Each row becomes a candidate record.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Job Selection */}
        <div className="space-y-2">
          <label htmlFor="job-select" className="text-sm font-medium">
            Select Job Position
          </label>
          <div className="relative">
            <select
              id="job-select"
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              disabled={jobsLoading}
              className="w-full appearance-none bg-secondary border border-border rounded-lg px-4 py-3 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            >
              <option value="">
                {jobsLoading ? 'Loading jobs...' : 'Select a job position'}
              </option>
              {jobs.map((job) => (
                <option key={job._id} value={job._id}>
                  {job.title}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>
          {jobs.length === 0 && !jobsLoading && (
            <p className="text-xs text-amber-400">
              No jobs found.{' '}
              <a href="/jobs/new" className="underline">
                Create one first.
              </a>
            </p>
          )}
        </div>

        {/* File Upload Zone */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Upload Candidate Dataset (.csv or .xlsx)</label>
          <div
            id="file-drop-zone"
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200 ${
              dragOver
                ? 'border-primary bg-primary/10'
                : file
                ? 'border-emerald-500/50 bg-emerald-500/5'
                : 'border-border hover:border-primary/50 hover:bg-accent'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            />

            {file ? (
              <div className="flex flex-col items-center gap-2">
                <FileText className="w-10 h-10 text-emerald-400" />
                <p className="font-medium text-emerald-400">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {fileExt} · {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="w-10 h-10 text-muted-foreground" />
                <p className="font-medium">Drop your dataset here or click to browse</p>
                <p className="text-xs text-muted-foreground">Supports .csv and .xlsx · Max 5 MB</p>
              </div>
            )}
          </div>
        </div>

        {/* Expected Columns Info */}
        <div className="glass rounded-lg border border-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <Table2 className="w-4 h-4 text-muted-foreground" />
            <p className="text-xs font-medium text-muted-foreground">Expected columns (any order, case-insensitive):</p>
          </div>
          <div className="space-y-1.5">
            {EXPECTED_COLUMNS.map((col) => (
              <div key={col.key} className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 bg-secondary rounded text-xs font-mono text-foreground">
                  {col.key}
                </span>
                <span className={`text-xs ${col.note === 'required' ? 'text-amber-400' : 'text-muted-foreground'}`}>
                  {col.note}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Extra columns like <code className="text-foreground">s_no</code>, <code className="text-foreground">test_la</code>, <code className="text-foreground">test_code</code> are automatically ignored.
          </p>
        </div>

        <button
          id="upload-submit-btn"
          type="submit"
          disabled={uploading || !file || !selectedJobId}
          className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {uploading ? 'Uploading...' : 'Upload Candidates'}
        </button>
      </form>

      {/* Import Summary */}
      {result && (
        <div className="mt-8 space-y-4">
          <div className="glass rounded-xl border border-border p-6">
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              <h3 className="font-semibold">Import Summary</h3>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-3 bg-secondary rounded-lg">
                <p className="text-2xl font-bold">{result.total}</p>
                <p className="text-xs text-muted-foreground">Total Rows</p>
              </div>
              <div className="text-center p-3 bg-emerald-500/10 rounded-lg">
                <p className="text-2xl font-bold text-emerald-400">{result.imported}</p>
                <p className="text-xs text-muted-foreground">Imported</p>
              </div>
              <div className="text-center p-3 bg-amber-500/10 rounded-lg">
                <p className="text-2xl font-bold text-amber-400">{result.skipped}</p>
                <p className="text-xs text-muted-foreground">Skipped</p>
              </div>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="glass rounded-xl border border-red-500/20 p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <h4 className="text-sm font-medium text-red-400">
                  Skipped Rows ({result.errors.length})
                </h4>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {result.errors.map((e, i) => (
                  <div key={i} className="text-xs bg-secondary/50 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-red-400 font-medium">Row {e.row}</span>
                      {e.candidateName && e.candidateName !== `Row ${e.row}` && (
                        <span className="text-muted-foreground">— {e.candidateName}</span>
                      )}
                    </div>
                    <p className="text-muted-foreground">{e.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
