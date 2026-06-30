import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Used by shadcn/ui pattern for combining class names safely
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Returns the color class for a score value
export function scoreColor(score: number): string {
  if (score >= 70) return 'text-emerald-400';
  if (score >= 50) return 'text-amber-400';
  return 'text-red-400';
}

// Returns the bar color class for a score value
export function scoreBarColor(score: number): string {
  if (score >= 70) return 'bg-emerald-500';
  if (score >= 50) return 'bg-amber-500';
  return 'bg-red-500';
}

// Returns badge classes for a recommendation value
export function recommendationBadge(rec: string): string {
  switch (rec) {
    case 'Strong Hire':
      return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
    case 'Hire':
      return 'bg-blue-500/20 text-blue-400 border border-blue-500/30';
    case 'Consider':
      return 'bg-amber-500/20 text-amber-400 border border-amber-500/30';
    default:
      return 'bg-red-500/20 text-red-400 border border-red-500/30';
  }
}

export function resumeStatusBadge(status: string): string {
  switch (status) {
    case 'parsed':
      return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
    case 'downloaded':
      return 'bg-blue-500/20 text-blue-400 border border-blue-500/30';
    case 'failed':
      return 'bg-red-500/20 text-red-400 border border-red-500/30';
    default:
      return 'bg-gray-500/20 text-gray-400 border border-gray-500/30';
  }
}
