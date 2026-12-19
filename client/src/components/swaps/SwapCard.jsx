import { Link } from 'react-router-dom';
import { formatDateTime, getClosureLabel } from '../../utils/swaps';
import Avatar from '../ui/Avatar';
import SwapStatusBadge from './SwapStatusBadge';

export default function SwapCard({ swap }) {
  const isRequester = swap.viewerRole === 'requester';
  const other = isRequester ? swap.recipient : swap.requester;
  const teach = isRequester ? swap.offeredSkill : swap.requestedSkill;
  const learn = isRequester ? swap.requestedSkill : swap.offeredSkill;

  return (
    <Link
      to={`/swaps/${swap.id}`}
      className="ss-card block p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={other?.name || 'Deleted member'} src={other?.avatarUrl} size="md" />
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-semibold">
              {other?.name || 'Deleted member'}
            </h2>
            <p className="text-xs text-muted">
              {isRequester ? 'You sent this request' : 'Sent to you'}
            </p>
          </div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>

      <div className="mt-4 grid gap-2 rounded-ticket border border-line bg-canvas/70 p-3 text-sm">
        <p>
          <span className="font-semibold text-ink">You teach: </span>
          <span className="text-muted">{teach.name}</span>
        </p>
        <p>
          <span className="font-semibold text-ink">You learn: </span>
          <span className="text-muted">{learn.name}</span>
        </p>
      </div>

      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">{swap.message}</p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-4 text-xs text-muted">
        <span>
          {swap.expectedSessions} session{swap.expectedSessions === 1 ? '' : 's'} ·{' '}
          {swap.sessionDurationMinutes} min
        </span>
        {swap.scheduledAt && <span>Scheduled {formatDateTime(swap.scheduledAt)}</span>}
        {swap.status === 'cancelled' && <span>{getClosureLabel(swap)}</span>}
      </div>
    </Link>
  );
}
