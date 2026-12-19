import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMatches } from '../api/marketplace';
import MarketCard from '../components/market/MarketCard';
import MarketCardSkeleton from '../components/market/MarketCardSkeleton';
import { ArrowRightIcon, SparkIcon } from '../components/ui/Icons';
import { useAuth } from '../hooks/useAuth';
import { getApiError } from '../utils/validation';

export default function MatchesPage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getMatches(24)
      .then((data) => {
        if (active) {
          setMatches(data.items);
          setTotal(data.total);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load your matches. Please try again.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const needsBoardHelp = user.skillsOffered.length === 0 || user.skillsNeeded.length === 0;

  return (
    <div className="ss-enter space-y-7">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-sm font-medium text-muted">
            <SparkIcon className="h-4 w-4 text-cobalt" />
            Suggested matches
          </p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Two-way swaps, picked for you
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            These students either teach something on your learning list, want to learn something you
            offer, or both. Both sides filled means a perfect match.
          </p>
        </div>
        <Link to="/marketplace" className="ss-btn-secondary shrink-0">
          Browse marketplace
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </header>

      {needsBoardHelp && (
        <div className="flex flex-col gap-3 rounded-card border border-highlighter bg-highlighter/20 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold">Complete your board first</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Add at least one skill you can teach and one you want to learn so we can find
              overlaps.
            </p>
          </div>
          <Link to="/profile" className="ss-btn-primary shrink-0">
            Edit profile
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="ss-btn-secondary px-3.5 py-1.5 text-xs"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <MarketCardSkeleton key={item} />
          ))}
          <span className="sr-only">Finding your matches…</span>
        </div>
      ) : matches.length === 0 && !error ? (
        <div className="ss-card p-8 text-center">
          <p className="font-display text-2xl font-semibold">No overlaps yet</p>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
            As more classmates list skills, your two-way matches will appear here. You can also
            explore the full marketplace in the meantime.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/marketplace" className="ss-btn-primary">
              Browse marketplace
            </Link>
            <Link to="/profile" className="ss-btn-secondary">
              Update skills
            </Link>
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">
            Showing {matches.length} of {total} suggestion{total === 1 ? '' : 's'}, perfect matches
            first.
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            {matches.map((item) => (
              <MarketCard key={item.user.id} user={item.user} match={item.match} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
