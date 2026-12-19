import { Link } from 'react-router-dom';
import Avatar from '../ui/Avatar';
import SkillBadge from '../ui/SkillBadge';

export default function MarketCard({ user, match }) {
  const offered = user.skillsOffered.slice(0, 3);
  const extraOffered = user.skillsOffered.length - offered.length;

  return (
    <article
      className={`ss-card flex h-full flex-col p-5 ${
        match?.isPerfect ? 'border-highlighter ring-1 ring-highlighter' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={user.name} src={user.avatarUrl} size="md" />
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-semibold">{user.name}</h2>
            <p className="text-xs text-muted">
              {user.branch} · Year {user.year}
            </p>
          </div>
        </div>
        {match?.isPerfect && (
          <span className="shrink-0 rounded-full bg-highlighter px-2.5 py-1 text-[11px] font-bold text-ink">
            Perfect match
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-line bg-canvas px-2.5 py-1 font-medium text-ink">
          Trust {Math.round(user.trustScore)}
        </span>
        <span className="rounded-full border border-line bg-canvas px-2.5 py-1 text-muted">
          {user.ratingLabel ||
            `${Number(user.averageRating).toFixed(1)} / 5 · ${user.reviewCount} reviews`}
        </span>
      </div>

      {user.bio && (
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">{user.bio}</p>
      )}

      {match && (
        <div className="mt-4 grid gap-2 rounded-ticket border border-line bg-canvas/70 p-3 text-xs">
          <p>
            <span className="font-semibold text-ink">They can teach you: </span>
            <span className="text-muted">
              {match.theyTeachYou.length > 0
                ? match.theyTeachYou.map((skill) => skill.name).join(', ')
                : 'Not yet'}
            </span>
          </p>
          <p>
            <span className="font-semibold text-ink">You can teach them: </span>
            <span className="text-muted">
              {match.youTeachThem.length > 0
                ? match.youTeachThem.map((skill) => skill.name).join(', ')
                : 'Not yet'}
            </span>
          </p>
        </div>
      )}

      <div className="mt-4 space-y-4">
        <div>
          <p className="text-xs font-semibold text-muted">Can teach</p>
          {offered.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No offered skills listed yet.</p>
          ) : (
            <ul className="mt-2 grid gap-2">
              {offered.map((skill) => (
                <li
                  key={skill.slug}
                  className="rounded-ticket border border-line bg-canvas px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-ink">{skill.name}</span>
                    <span className="shrink-0 text-[11px] text-muted">{skill.level}</span>
                  </div>
                  <div className="mt-1.5">
                    <SkillBadge badge={skill.badge} unreviewed={skill.unreviewed} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {extraOffered > 0 && (
            <p className="mt-1.5 text-[11px] text-muted">+{extraOffered} more offered skills</p>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold text-muted">Wants to learn</p>
          {user.skillsNeeded.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No learning goals listed yet.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {user.skillsNeeded.slice(0, 4).map((skill) => (
                <li
                  key={skill.slug}
                  className="rounded-full bg-cobalt/10 px-2.5 py-1 text-xs text-cobalt"
                >
                  {skill.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-xs text-muted">{user.completedSwaps} completed swaps</span>
        <Link to={`/users/${user.id}`} className="ss-btn-secondary px-3.5 py-2 text-xs">
          View profile
        </Link>
      </div>
    </article>
  );
}
