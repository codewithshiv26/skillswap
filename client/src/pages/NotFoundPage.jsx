import { Link } from 'react-router-dom';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useAuth } from '../hooks/useAuth';

export default function NotFoundPage() {
  const { user } = useAuth();

  return (
    <main className="flex min-h-screen flex-col bg-canvas px-5 py-6 text-ink sm:px-8">
      <header className="flex items-center justify-between">
        <span className="font-display text-2xl font-bold tracking-tight">
          SkillSwap<span className="text-cobalt">.</span>
        </span>
        <ThemeToggle />
      </header>

      <div className="mx-auto flex max-w-lg flex-1 flex-col justify-center py-16 text-center">
        <p className="font-display text-7xl font-bold tracking-tight text-cobalt">404</p>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight">
          This noticeboard slip is missing.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          The page you were looking for moved, or the link was typed incorrectly.
        </p>
        <div className="mt-8 flex justify-center">
          <Link to={user ? '/app' : '/login'} className="ss-btn-primary">
            {user ? 'Back to dashboard' : 'Go to sign in'}
          </Link>
        </div>
      </div>
    </main>
  );
}
