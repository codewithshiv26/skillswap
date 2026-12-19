import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import Avatar from '../ui/Avatar';
import ThemeToggle from '../ui/ThemeToggle';
import {
  BoardIcon,
  LogOutIcon,
  ShieldIcon,
  SparkIcon,
  SwapIcon,
  TagIcon,
  UserIcon,
} from '../ui/Icons';

const NAV_ITEMS = [
  { to: '/app', label: 'Dashboard', shortLabel: 'Home', icon: BoardIcon, end: true },
  { to: '/marketplace', label: 'Marketplace', shortLabel: 'Market', icon: TagIcon, end: false },
  { to: '/matches', label: 'Matches', shortLabel: 'Matches', icon: SparkIcon, end: false },
  { to: '/swaps', label: 'Swaps', shortLabel: 'Swaps', icon: SwapIcon, end: false },
  { to: '/profile', label: 'Profile', shortLabel: 'Profile', icon: UserIcon, end: false },
];

function navClass({ isActive }) {
  return `inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition ${
    isActive ? 'bg-highlighter text-ink' : 'text-muted'
  }`;
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const navItems =
    user.role === 'admin'
      ? [
          ...NAV_ITEMS,
          { to: '/admin', label: 'Admin', shortLabel: 'Admin', icon: ShieldIcon, end: false },
        ]
      : NAV_ITEMS;

  const handleLogout = async () => {
    await logout();
    showToast('Signed out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-6">
            <NavLink
              to="/app"
              className="font-display text-2xl font-bold tracking-tight text-ink"
              aria-label="SkillSwap dashboard"
            >
              SkillSwap<span className="text-cobalt">.</span>
            </NavLink>
            <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2.5 sm:flex">
              <Avatar name={user.name} src={user.avatarUrl} size="sm" />
              <div className="leading-tight">
                <p className="max-w-[10rem] truncate text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-muted">
                  {user.branch} · Year {user.year}
                </p>
              </div>
            </div>
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="ss-icon-btn"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOutIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-28 pt-8 sm:px-8 sm:pb-12">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-3 py-2 backdrop-blur lg:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-ticket px-1 py-1.5 text-[10px] font-medium ${
                    isActive ? 'bg-highlighter text-ink' : 'text-muted'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
