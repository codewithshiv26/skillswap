import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMatches } from '../api/marketplace';
import MarketCard from '../components/market/MarketCard';
import MarketCardSkeleton from '../components/market/MarketCardSkeleton';
import SkillBadge from '../components/ui/SkillBadge';
import { ArrowRightIcon, CheckIcon, SparkIcon } from '../components/ui/Icons';
import { useAuth } from '../hooks/useAuth';
import { formatMemberSince } from '../utils/formatters';

function formatPoints(value) {
  return Number(value || 0)
    .toFixed(1)
    .replace(/\.0$/, '');
}

export default function DashboardPage() {
  const { user } = useAuth();
  const firstName = user.name.split(' ')[0];
  const breakdown = user.trustBreakdown || {};

  const [matches, setMatches] = useState([]);
  const [matchesLoading, setMatchesLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getMatches(3)
      .then((data) => {
        if (active) {
          setMatches(data.items);
        }
      })
      .catch(() => {
        if (active) {
          setMatches([]);
        }
      })
      .finally(() => {
        if (active) {
          setMatchesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const checklist = [
    { label: 'College email verified', done: Boolean(user.isVerified) },
    { label: 'Write a bio of 20+ characters', done: (user.bio || '').trim().length >= 20 },
    { label: 'Add an avatar URL', done: Boolean(user.avatarUrl) },
    { label: 'Offer at least one skill', done: user.skillsOffered.length > 0 },
    { label: 'List at least one skill to learn', done: user.skillsNeeded.length > 0 },
  ];
  const completed = checklist.filter((item) => item.done).length;
  const progress = Math.round((completed / checklist.length) * 100);

  const trustRows = [
    { label: 'College email verified', value: breakdown.email },
    { label: 'Profile completeness', value: breakdown.profile },
    { label: 'Proof links', value: breakdown.proofs },
    { label: 'Completed swaps', value: breakdown.swaps },
    {
      label: 'Rating quality',
      value: breakdown.rating,
      note: user.reviewCount > 0 ? `${user.averageRating} / 5` : 'New member',
    },
    { label: 'Review count', value: breakdown.reviewCount },
    { label: 'No-show penalty', value: breakdown.noShowPenalty, negative: true },
  ];

  return (
    <div className="ss-enter space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted">Your swap board</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Hi, {firstName}.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            Keep your board sharp: list what you can teach, show proof of your work, and add the
            skills you want a classmate to teach you.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="rounded-full border border-line bg-surface px-3 py-1 font-medium text-ink">
              {user.ratingLabel || `${user.averageRating} / 5 from ${user.reviewCount} reviews`}
            </span>
            <span>Member since {formatMemberSince(user.createdAt)}</span>
          </div>
        </div>
        <Link to="/profile" className="ss-btn-primary shrink-0">
          Edit profile
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </header>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
              <SparkIcon className="h-5 w-5 text-cobalt" />
              Suggested matches
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Two-way overlaps, with perfect matches first.
            </p>
          </div>
          <Link to="/matches" className="ss-link text-sm">
            See all matches
          </Link>
        </div>

        {matchesLoading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((item) => (
              <MarketCardSkeleton key={item} />
            ))}
            <span className="sr-only">Loading suggested matches…</span>
          </div>
        ) : matches.length === 0 ? (
          <div className="ss-card p-6">
            <p className="font-display text-xl font-semibold">No suggested matches yet</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Add at least one offered skill and one skill you want to learn, then check back here.
            </p>
            <Link to="/profile" className="ss-link mt-2 inline-block text-sm">
              Update skills
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {matches.map((item) => (
              <MarketCard key={item.user.id} user={item.user} match={item.match} />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="ss-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold">Make your board easy to match</h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
                These details feed your profile completeness and make two-way matches more likely.
              </p>
            </div>
            <span className="rounded-full bg-highlighter px-3 py-1 text-xs font-semibold text-ink">
              {completed}/{checklist.length} done
            </span>
          </div>

          <div
            className="mt-5 h-2 overflow-hidden rounded-full bg-line/60"
            role="progressbar"
            aria-label="Profile completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="h-full rounded-full bg-cobalt" style={{ width: `${progress}%` }} />
          </div>

          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {checklist.map((item) => (
              <li
                key={item.label}
                className="flex items-start gap-2.5 rounded-ticket border border-line bg-canvas/60 px-3 py-2.5 text-sm"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    item.done
                      ? 'bg-teal text-white dark:text-canvas'
                      : 'border border-line bg-surface'
                  }`}
                >
                  {item.done && <CheckIcon className="h-3 w-3" />}
                </span>
                <span className={item.done ? 'text-muted' : 'text-ink'}>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <aside className="ss-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold">Trust score</h2>
            <span className="rounded-full border border-line bg-canvas px-3 py-1 font-display text-lg font-semibold">
              {Math.round(user.trustScore)}
              <span className="text-xs font-medium text-muted"> / 100</span>
            </span>
          </div>

          <div
            className="mt-4 h-2.5 overflow-hidden rounded-full bg-line/60"
            role="progressbar"
            aria-label="Trust score"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(user.trustScore)}
          >
            <div
              className="h-full rounded-full bg-cobalt"
              style={{ width: `${Math.min(100, user.trustScore)}%` }}
            />
          </div>

          <dl className="mt-5 space-y-2.5 text-sm">
            {trustRows.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-3">
                <dt className="text-muted">
                  {row.label}
                  {row.note && <span className="ml-1 text-xs">· {row.note}</span>}
                </dt>
                <dd
                  className={`shrink-0 font-medium ${
                    row.negative && row.value > 0 ? 'text-danger' : 'text-ink'
                  }`}
                >
                  {row.negative && row.value > 0 ? '−' : '+'}
                  {formatPoints(row.value)}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-muted">
            Proofs and completed swaps are the fastest ways to raise trust. No-shows reduce it.
          </p>
        </aside>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="ss-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold">Can teach</h2>
            <span className="text-xs font-medium text-muted">
              {user.skillsOffered.length} listed
            </span>
          </div>

          {user.skillsOffered.length === 0 ? (
            <div className="mt-4 rounded-ticket border border-dashed border-line bg-canvas/60 p-5">
              <p className="text-sm leading-relaxed text-muted">
                Your teaching side is empty. Add a skill so classmates can find you.
              </p>
              <Link to="/profile" className="ss-link mt-2 inline-block text-sm">
                Add an offered skill
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {user.skillsOffered.map((entry) => (
                <li
                  key={entry.slug}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-ticket border border-line bg-canvas px-4 py-3"
                >
                  <div>
                    <p className="font-display text-lg font-semibold">{entry.name}</p>
                    <p className="text-xs text-muted">{entry.level}</p>
                  </div>
                  <SkillBadge badge={entry.badge} unreviewed={entry.unreviewed} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="ss-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold">Wants to learn</h2>
            <span className="text-xs font-medium text-muted">
              {user.skillsNeeded.length} listed
            </span>
          </div>

          {user.skillsNeeded.length === 0 ? (
            <div className="mt-4 rounded-ticket border border-dashed border-line bg-canvas/60 p-5">
              <p className="text-sm leading-relaxed text-muted">
                Add a learning goal so match suggestions know what you are looking for.
              </p>
              <Link to="/profile" className="ss-link mt-2 inline-block text-sm">
                Add a skill to learn
              </Link>
            </div>
          ) : (
            <ul className="mt-4 flex flex-wrap gap-2">
              {user.skillsNeeded.map((entry) => (
                <li
                  key={entry.slug}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1.5 text-sm"
                >
                  {entry.name}
                  {entry.unreviewed && (
                    <span className="rounded-full bg-highlighter px-1.5 py-0.5 text-[10px] font-semibold text-ink">
                      Unreviewed
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
