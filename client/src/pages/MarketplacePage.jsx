import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getInsights, getMarketplace } from '../api/marketplace';
import { listSkills } from '../api/skills';
import InsightsPanel from '../components/market/InsightsPanel';
import MarketCard from '../components/market/MarketCard';
import MarketCardSkeleton from '../components/market/MarketCardSkeleton';
import MarketplaceFilters from '../components/market/MarketplaceFilters';
import { ArrowRightIcon } from '../components/ui/Icons';
import Pagination from '../components/ui/Pagination';
import { useDebounce } from '../hooks/useDebounce';
import { getApiError } from '../utils/validation';

const INITIAL_FILTERS = {
  q: '',
  skill: '',
  branch: '',
  year: '',
  level: '',
  verifiedOnly: false,
  sort: 'trust',
};

export default function MarketplacePage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], pagination: null });
  const [skills, setSkills] = useState([]);
  const [insights, setInsights] = useState({ popularSkills: [], mostWantedSkills: [] });
  const [loading, setLoading] = useState(true);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const debouncedQ = useDebounce(filters.q, 300);

  useEffect(() => {
    let active = true;
    setInsightsLoading(true);

    Promise.allSettled([listSkills({ limit: 100 }), getInsights()]).then(
      ([skillsResult, insightsResult]) => {
        if (!active) {
          return;
        }
        if (skillsResult.status === 'fulfilled') {
          setSkills(skillsResult.value.filter((skill) => skill.isApproved));
        }
        if (insightsResult.status === 'fulfilled') {
          setInsights(insightsResult.value);
        }
        setInsightsLoading(false);
      },
    );

    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const params = { page, limit: 8, sort: filters.sort };
    const query = debouncedQ.trim();
    if (query) params.q = query;
    if (filters.skill) params.skill = filters.skill;
    if (filters.branch) params.branch = filters.branch;
    if (filters.year) params.year = filters.year;
    if (filters.level) params.level = filters.level;
    if (filters.verifiedOnly) params.verifiedOnly = true;

    getMarketplace(params)
      .then((data) => {
        if (active) {
          setResult(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load the marketplace. Please try again.'));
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
  }, [
    debouncedQ,
    filters.skill,
    filters.branch,
    filters.year,
    filters.level,
    filters.verifiedOnly,
    filters.sort,
    page,
    reloadKey,
  ]);

  const handleFilterChange = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  return (
    <div className="ss-enter space-y-7">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted">Marketplace</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Find your next swap
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            Search classmates by skill, branch, year, and proof. Results are ranked by trust score
            so reliable peers surface first.
          </p>
        </div>
        <Link to="/matches" className="ss-btn-primary shrink-0">
          Suggested matches
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <MarketplaceFilters
            filters={filters}
            skills={skills}
            onFilterChange={handleFilterChange}
            onReset={handleReset}
          />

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
              <span className="sr-only">Loading marketplace results…</span>
            </div>
          ) : result.items.length === 0 && !error ? (
            <div className="ss-card p-8 text-center">
              <p className="font-display text-2xl font-semibold">
                No students match these filters yet
              </p>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
                Try clearing a filter, widening the year or branch, or searching for a different
                skill.
              </p>
              <button type="button" onClick={handleReset} className="ss-btn-primary mt-5">
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {result.items.map((user) => (
                <MarketCard key={user.id} user={user} />
              ))}
            </div>
          )}

          <Pagination
            page={result.pagination?.page || page}
            totalPages={result.pagination?.totalPages || 0}
            onChange={setPage}
          />
        </div>

        <aside className="space-y-5">
          <InsightsPanel insights={insights} loading={insightsLoading} />
          <div className="rounded-card border border-dashed border-line bg-canvas/60 p-5">
            <h2 className="font-display text-lg font-semibold">Get better matches</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Add proof links to your offered skills and list what you want to learn. Two-way
              overlaps are what power the suggested matches page.
            </p>
            <Link to="/profile" className="ss-link mt-2.5 inline-block text-sm">
              Update your profile
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
