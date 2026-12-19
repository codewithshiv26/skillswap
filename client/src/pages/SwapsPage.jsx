import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listSwaps } from '../api/swaps';
import SwapCard from '../components/swaps/SwapCard';
import { ArrowRightIcon } from '../components/ui/Icons';
import Pagination from '../components/ui/Pagination';
import { SWAP_STATUS_LABELS } from '../utils/swaps';
import { getApiError } from '../utils/validation';

const ROLE_TABS = [
  { value: 'all', label: 'All' },
  { value: 'received', label: 'Received' },
  { value: 'sent', label: 'Sent' },
];

const STATUS_OPTIONS = Object.entries(SWAP_STATUS_LABELS);

function SwapCardSkeleton() {
  return (
    <div className="ss-card animate-pulse p-5 motion-reduce:animate-none" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-line/70" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/2 rounded-full bg-line/70" />
          <div className="h-3 w-1/3 rounded-full bg-line/50" />
        </div>
        <div className="h-6 w-20 rounded-full bg-line/60" />
      </div>
      <div className="mt-4 h-16 rounded-ticket bg-line/40" />
      <div className="mt-3 space-y-2">
        <div className="h-3 w-full rounded-full bg-line/50" />
        <div className="h-3 w-3/4 rounded-full bg-line/50" />
      </div>
      <div className="mt-4 border-t border-line pt-4">
        <div className="h-3 w-2/3 rounded-full bg-line/50" />
      </div>
    </div>
  );
}

export default function SwapsPage() {
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const params = { role, page, limit: 8 };
    if (status) {
      params.status = status;
    }

    listSwaps(params)
      .then((data) => {
        if (active) {
          setResult(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load swap requests. Please try again.'));
          setResult({ items: [], pagination: null });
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
  }, [role, status, page, reloadKey]);

  const handleRoleChange = (nextRole) => {
    setRole(nextRole);
    setPage(1);
  };

  const handleStatusChange = (event) => {
    setStatus(event.target.value);
    setPage(1);
  };

  const clearFilters = () => {
    setRole('all');
    setStatus('');
    setPage(1);
  };

  return (
    <div className="ss-enter space-y-7">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted">Swaps</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Swap requests
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            Track requests you sent and received. Accept, schedule, and complete swaps together.
          </p>
        </div>
        <Link to="/marketplace" className="ss-btn-primary shrink-0">
          Find a swap
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </header>

      <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 shadow-ss sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">Show</p>
          <div
            className="inline-flex rounded-full border border-line bg-canvas p-1"
            role="group"
            aria-label="Swap role filter"
          >
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleRoleChange(tab.value)}
                aria-pressed={role === tab.value}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  role === tab.value ? 'bg-highlighter text-ink' : 'text-muted'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:w-56">
          <label htmlFor="swap-status-filter" className="ss-label text-xs">
            Status
          </label>
          <select
            id="swap-status-filter"
            value={status}
            onChange={handleStatusChange}
            className="ss-select"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </section>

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
        <div className="grid gap-5 lg:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <SwapCardSkeleton key={item} />
          ))}
          <span className="sr-only">Loading swap requests…</span>
        </div>
      ) : result.items.length === 0 && !error ? (
        <div className="ss-card p-8 text-center">
          <p className="font-display text-2xl font-semibold">No swap requests here yet</p>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
            Find a classmate in the marketplace and send a request with the skills you want to
            trade.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/marketplace" className="ss-btn-primary">
              Browse marketplace
            </Link>
            {(role !== 'all' || status) && (
              <button type="button" onClick={clearFilters} className="ss-btn-secondary">
                Clear filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {result.items.map((swap) => (
            <SwapCard key={swap.id} swap={swap} />
          ))}
        </div>
      )}

      <Pagination
        page={result.pagination?.page || page}
        totalPages={result.pagination?.totalPages || 0}
        onChange={setPage}
      />
    </div>
  );
}
