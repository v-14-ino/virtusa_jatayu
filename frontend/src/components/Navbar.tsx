import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLearner } from '../context/LearnerContext';
import type { UserRole } from '../types';

const LEARNER_NAV_ITEMS = [
  { to: '/', label: 'Profile' },
  { to: '/gaps', label: 'Gap Analysis' },
  { to: '/recommendations', label: 'Recommendations' },
  { to: '/roadmap', label: 'Roadmap' },
  { to: '/report', label: 'Report' },
];

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  learner: 'bg-indigo-100 text-indigo-800',
  trainer: 'bg-amber-100 text-amber-800',
  admin: 'bg-purple-100 text-purple-800',
};

const ANALYTICS_URL: string =
  import.meta.env.VITE_ANALYTICS_URL ?? 'http://localhost:8501';

export function Navbar() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { learner, gaps } = useLearner();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 10 12 5 2 10l10 5 10-5Z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight text-slate-900">
              Smart LMS
            </p>
            <p className="text-xs text-slate-500">Skill Recommendation Platform</p>
          </div>
        </div>

        <nav className="flex items-center gap-1" aria-label="Primary">
          {user?.role === 'trainer' ? (
            <>
              <NavLink to="/trainer" className={navLinkClass}>
                <span>Trainer Workspace</span>
              </NavLink>
              <a
                href={ANALYTICS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <span>Analytics</span>
                <span aria-hidden="true" className="text-xs">
                  &#8599;
                </span>
              </a>
            </>
          ) : user?.role === 'admin' ? (
            <>
              <NavLink to="/admin" className={navLinkClass}>
                <span>Admin Workspace</span>
              </NavLink>
              <a
                href={ANALYTICS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <span>Analytics</span>
                <span aria-hidden="true" className="text-xs">
                  &#8599;
                </span>
              </a>
            </>
          ) : (
            LEARNER_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={navLinkClass}
              >
                <span>{item.label}</span>
                {item.to === '/gaps' && gaps.length > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-100 px-1.5 text-[11px] font-semibold text-rose-700 tabular-nums">
                    {gaps.length}
                  </span>
                )}
              </NavLink>
            ))
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          {user && (
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                {user.full_name.charAt(0).toUpperCase()}
              </span>
              <div className="text-xs leading-tight">
                <div className="flex items-center gap-1.5">
                  <p className="font-medium text-slate-800">{user.full_name}</p>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase ${ROLE_BADGE_CLASSES[user.role]}`}
                  >
                    {user.role}
                  </span>
                </div>
                {user.role === 'learner' && (
                  <p className="text-slate-500">
                    {learner?.target_role ?? 'No target role'}
                  </p>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
