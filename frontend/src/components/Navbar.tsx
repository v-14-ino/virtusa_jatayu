import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Briefcase,
  ExternalLink,
  FileText,
  GraduationCap,
  LogOut,
  Menu,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Target,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLearner } from '../context/LearnerContext';
import type { UserRole } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: typeof User;
  end?: boolean;
  showGapBadge?: boolean;
}

const LEARNER_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Profile', icon: User, end: true },
  { to: '/gaps', label: 'Gap Analysis', icon: Target, showGapBadge: true },
  { to: '/recommendations', label: 'Recommendations', icon: Sparkles },
  { to: '/roadmap', label: 'Roadmap', icon: RouteIcon },
  { to: '/report', label: 'Report', icon: FileText },
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
];

const TRAINER_NAV_ITEMS: NavItem[] = [
  { to: '/trainer', label: 'Trainer Workspace', icon: Briefcase },
];

const ADMIN_NAV_ITEMS: NavItem[] = [
  { to: '/admin', label: 'Admin Workspace', icon: ShieldCheck },
];

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  learner: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  trainer: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  admin: 'border-violet-200 bg-violet-50 text-violet-700',
};

const ROLE_ACTIVE_NAV: Record<UserRole, string> = {
  learner: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/70',
  trainer: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70',
  admin: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200/70',
};

const ROLE_AVATAR_BG: Record<UserRole, string> = {
  learner: 'bg-gradient-to-br from-indigo-600 to-sky-500',
  trainer: 'bg-gradient-to-br from-emerald-600 to-teal-500',
  admin: 'bg-gradient-to-br from-violet-600 to-amber-500',
};

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Profile & Skills', subtitle: 'Manage your target role and current proficiency' },
  '/gaps': { title: 'Gap Analysis', subtitle: 'Compare your skills against role requirements' },
  '/recommendations': { title: 'Recommendations', subtitle: 'Courses matched to your open gaps and growth' },
  '/roadmap': { title: 'Learning Roadmap', subtitle: 'Prerequisite-ordered path to role readiness' },
  '/report': { title: 'Progress Report', subtitle: 'Executive summary and downloadable PDF report' },
  '/assistant': { title: 'AI Career Assistant', subtitle: 'Resume analyzer and grounded career coach' },
  '/trainer': { title: 'Trainer Workspace', subtitle: 'Learner progress, courses, and assignments' },
  '/admin': { title: 'Admin Workspace', subtitle: 'Users, course governance, and audit logs' },
};

const ANALYTICS_URL: string =
  import.meta.env.VITE_ANALYTICS_URL ?? 'http://localhost:8501';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Navbar({ children }: { children?: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { learner, gaps } = useLearner();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role: UserRole = user?.role ?? 'learner';
  const safeGapCount = Array.isArray(gaps) ? gaps.length : 0;
  const navItems =
    role === 'trainer'
      ? TRAINER_NAV_ITEMS
      : role === 'admin'
        ? ADMIN_NAV_ITEMS
        : LEARNER_NAV_ITEMS;
  const showAnalytics = role === 'trainer' || role === 'admin';
  const meta = PAGE_META[location.pathname] ?? {
    title: 'Smart LMS',
    subtitle: 'Enterprise Skill Platform',
  };

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-soft">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-slate-900">
              Smart LMS
            </p>
            <p className="text-[11px] font-medium text-slate-500">
              Enterprise Platform
            </p>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {role === 'admin'
            ? 'Governance'
            : role === 'trainer'
              ? 'Teaching'
              : 'Learning'}
        </p>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? ROLE_ACTIVE_NAV[role]
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.showGapBadge && safeGapCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-100 px-1.5 text-[11px] font-semibold text-rose-700 tabular-nums">
                  {safeGapCount}
                </span>
              )}
            </NavLink>
          );
        })}

        {showAnalytics && (
          <>
            <div className="my-3 border-t border-slate-100" />
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Insights
            </p>
            <a
              href={ANALYTICS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-slate-900"
            >
              <span className="flex items-center gap-2.5">
                <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Analytics</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            </a>
          </>
        )}
      </nav>

      <div className="shrink-0 border-t border-slate-100 p-3">
        {user && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ${ROLE_AVATAR_BG[role]}`}
              >
                {getInitials(user.full_name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user.full_name}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none ${ROLE_BADGE_CLASSES[role]}`}
                  >
                    {role}
                  </span>
                  {role === 'learner' && (
                    <span className="truncate text-[11px] text-slate-500">
                      {learner?.target_role ?? 'No target role'}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 bg-white lg:block">
        {renderSidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-slate-200 bg-white shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                {meta.title}
              </p>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {showAnalytics && (
              <a
                href={ANALYTICS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 sm:inline-flex"
              >
                <BarChart3 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Analytics</span>
                <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
              </a>
            )}
            {user && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${ROLE_BADGE_CLASSES[role]}`}
              >
                {role}
              </span>
            )}
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
