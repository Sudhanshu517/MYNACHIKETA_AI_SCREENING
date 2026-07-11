import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Upload,
  Briefcase,
  Cpu,
  Users,
  Zap,
} from 'lucide-react';
import { cn } from '../utils/cn';

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Upload Candidates', href: '/upload', icon: Upload },
  { label: 'Create Job', href: '/jobs/new', icon: Briefcase },
  { label: 'Process', href: '/process', icon: Cpu },
  { label: 'Rankings', href: '/candidates', icon: Users },
];

export function Sidebar() {
  const { pathname } = useLocation();

  return (
    <aside className="fixed left-0 top-0 h-full w-64 glass border-r border-border flex flex-col z-30">
      {/* Logo */}
      <div className="p-6 border-b border-border">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Zap className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <p className="font-bold text-sm leading-tight">ScreenWise AI</p>
            <p className="text-xs text-muted-foreground leading-tight">AI Screening</p>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map(({ label, href, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              to={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200',
                active
                  ? 'bg-primary/15 text-primary font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border">
        <p className="text-xs text-muted-foreground text-center">
          Powered by Gemini AI
        </p>
      </div>
    </aside>
  );
}
