import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPublicUser } from '../api/users';
import RequestSwapDialog from '../components/swaps/RequestSwapDialog';
import Avatar from '../components/ui/Avatar';
import SkillBadge from '../components/ui/SkillBadge';
import { ArrowRightIcon } from '../components/ui/Icons';
import { useAuth } from '../hooks/useAuth';
import { formatMemberSince } from '../utils/formatters';
import { getApiError } from '../utils/validation';

export default function UserProfilePage() {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestOpen, setRequestOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getPublicUser(id)
      .then((data) => {
        if (active) {
          setProfile(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setProfile(null);
          setError(getApiError(requestError, 'Could not load this profile.'));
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
  }, [id]);

  if (loading) {
    return (
      <div
        className="mx-auto max-w-4xl animate-pulse space-y-5 motion-reduce:animate-none"
        aria-busy="true"
      >
        <div className="h-4 w-32 rounded-full bg-line/60" />
        <div className="ss-card p-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-line/70" />
            <div className="flex-1 space-y-2">
              <div className="h-6 w-1/2 rounded-full bg-line/70" />
              <div className="h-3 w-1/3 rounded-full bg-line/50" />
            </div>
          </div>
          <div className="mt-6 space-y-2">
            <div className="h-3 w-full rounded-full bg-line/50" />
            <div className="h-3 w-3/4 rounded-full bg-line/50" />
          </div>
        </div>
        <span className="sr-only">Loading profile…</span>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <p className="font-display text-3xl font-bold tracking-tight">Profile not available</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {error || 'This student profile could not be found.'}
        </p>
        <Link to="/marketplace" className="ss-btn-primary mt-6">
          Back to marketplace
        </Link>
      </div>
    );
  }

  const isOwnProfile = currentUser?.id === profile.id;

  return (
    <div className="ss-enter mx-auto max-w-4xl space-y-6">
      <Link to="/marketplace" className="inline-flex text-sm">
        <span className="ss-link">← Back to marketplace</span>
      </Link>

      <header className="ss-card p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar name={profile.name} src={profile.avatarUrl} size="lg" />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {profile.name}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {profile.branch} · Year {profile.year} · Member since{' '}
                {formatMemberSince(profile.createdAt)}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full border border-line bg-canvas px-2.5 py-1 font-medium text-ink">
                  Trust {Math.round(profile.trustScore)}
                </span>
                <span className="rounded-full border border-line bg-canvas px-2.5 py-1 text-muted">
                  {profile.ratingLabel ||
                    `${Number(profile.averageRating).toFixed(1)} / 5 · ${profile.reviewCount} reviews`}
                </span>
                <span className="rounded-full border border-line bg-canvas px-2.5 py-1 text-muted">
                  {profile.completedSwaps} completed swaps
                </span>
              </div>
            </div>
          </div>

          {isOwnProfile ? (
            <Link to="/profile" className="ss-btn-secondary shrink-0 self-start">
              Edit profile
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setRequestOpen(true)}
              className="ss-btn-primary shrink-0 self-start"
            >
              Request swap
            </button>
          )}
        </div>

        {profile.bio && (
          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted">{profile.bio}</p>
        )}
      </header>

      <section className="ss-card p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold">Can teach</h2>
          <span className="text-xs text-muted">{profile.skillsOffered.length} skills</span>
        </div>

        {profile.skillsOffered.length === 0 ? (
          <p className="mt-4 rounded-ticket border border-dashed border-line bg-canvas/60 px-4 py-5 text-sm text-muted">
            No offered skills listed yet.
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {profile.skillsOffered.map((skill) => (
              <li key={skill.slug} className="rounded-ticket border border-line bg-canvas p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-xl font-semibold">{skill.name}</p>
                  <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                    {skill.level}
                  </span>
                </div>
                <div className="mt-2">
                  <SkillBadge badge={skill.badge} unreviewed={skill.unreviewed} />
                </div>
                {skill.proofLinks.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {skill.proofLinks.map((link) => (
                      <li key={link.url} className="text-xs">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="ss-link break-all"
                        >
                          {link.label || link.url}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {skill.stats.completedSwaps > 0 && (
                  <p className="mt-3 text-[11px] text-muted">
                    {skill.stats.completedSwaps} completed swap
                    {skill.stats.completedSwaps === 1 ? '' : 's'} teaching this skill
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ss-card p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold">Wants to learn</h2>
          <span className="text-xs text-muted">{profile.skillsNeeded.length} skills</span>
        </div>

        {profile.skillsNeeded.length === 0 ? (
          <p className="mt-4 rounded-ticket border border-dashed border-line bg-canvas/60 px-4 py-5 text-sm text-muted">
            No learning goals listed yet.
          </p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {profile.skillsNeeded.map((skill) => (
              <li
                key={skill.slug}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1.5 text-sm"
              >
                {skill.name}
                {skill.unreviewed && (
                  <span className="rounded-full bg-highlighter px-1.5 py-0.5 text-[10px] font-semibold text-ink">
                    Unreviewed
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {requestOpen && (
        <RequestSwapDialog
          targetUser={profile}
          currentUser={currentUser}
          onClose={() => setRequestOpen(false)}
        />
      )}
    </div>
  );
}
