import { Link } from 'react-router-dom';
import { Upload, Briefcase, Cpu, Users, ArrowRight, Zap } from 'lucide-react';

const features = [
  {
    icon: Upload,
    title: 'Upload Candidates',
    description: 'Import candidates from a CSV file with name, email, CGPA, GitHub, and resume link.',
    href: '/upload',
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
  },
  {
    icon: Briefcase,
    title: 'Define the Role',
    description: 'Create a job posting with a detailed description so AI knows exactly what to look for.',
    href: '/jobs/new',
    color: 'text-violet-400',
    bg: 'bg-violet-500/10',
    border: 'border-violet-500/20',
  },
  {
    icon: Cpu,
    title: 'Process with AI',
    description: 'Gemini AI downloads resumes, parses PDFs, and evaluates every candidate against the role.',
    href: '/process',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
  },
  {
    icon: Users,
    title: 'Review Rankings',
    description: 'Browse candidates ranked by overall fit with search, filters, and detailed AI summaries.',
    href: '/candidates',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
  },
];

const stats = [
  { label: 'Evaluation Dimensions', value: '6' },
  { label: 'Concurrent Processing', value: '3x' },
  { label: 'Resume Formats', value: 'PDF' },
  { label: 'Powered by', value: 'Gemini' },
];

export function LandingPage() {
  return (
    <div className="max-w-6xl mx-auto">
      {/* Hero */}
      <div className="text-center py-16">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass border border-primary/30 text-sm text-primary mb-8">
          <Zap className="w-3.5 h-3.5" />
          AI-Powered Candidate Screening
        </div>
        <h1 className="text-5xl font-bold leading-tight mb-6">
          <span className="gradient-text">Screen smarter.</span>
          <br />
          Hire faster.
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          ScreenWise AI automates technical resume screening using Gemini AI. Upload a CSV,
          define the role, and get every candidate evaluated and ranked in minutes.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link
            to="/upload"
            id="get-started-btn"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:opacity-90 transition-all duration-200 hover:translate-y-[-1px] shadow-lg shadow-primary/25"
          >
            Get Started
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/candidates"
            className="inline-flex items-center gap-2 px-6 py-3 glass border border-border rounded-lg font-semibold text-foreground hover:border-primary/50 transition-all duration-200"
          >
            View Rankings
          </Link>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="glass rounded-2xl border border-border p-6 mb-12 grid grid-cols-4 gap-6">
        {stats.map(({ label, value }) => (
          <div key={label} className="text-center">
            <p className="text-2xl font-bold gradient-text">{value}</p>
            <p className="text-sm text-muted-foreground mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-2 gap-6 mb-12">
        {features.map(({ icon: Icon, title, description, href, color, bg, border }) => (
          <Link
            key={href}
            to={href}
            id={`feature-${title.toLowerCase().replace(/\s+/g, '-')}`}
            className={`glass rounded-xl border ${border} p-6 group hover:border-opacity-50 hover:scale-[1.01] transition-all duration-200`}
          >
            <div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center mb-4`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <h3 className="font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
              {title}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
            <div className={`flex items-center gap-1 text-xs ${color} mt-4 opacity-0 group-hover:opacity-100 transition-opacity`}>
              Open <ArrowRight className="w-3 h-3" />
            </div>
          </Link>
        ))}
      </div>

      {/* Workflow */}
      <div className="glass rounded-2xl border border-border p-8">
        <h2 className="text-xl font-semibold text-center mb-8">How it works</h2>
        <div className="flex items-center justify-between">
          {['Upload CSV', 'Create Job', 'Process AI', 'Review Rankings'].map((step, i) => (
            <div key={step} className="flex items-center">
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-sm font-bold text-primary">
                  {i + 1}
                </div>
                <span className="text-sm text-muted-foreground whitespace-nowrap">{step}</span>
              </div>
              {i < 3 && (
                <div className="flex-1 h-px bg-gradient-to-r from-primary/30 to-primary/10 mx-4 mb-6" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
