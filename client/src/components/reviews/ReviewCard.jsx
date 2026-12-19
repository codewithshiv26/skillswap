import { formatDate } from '../../utils/swaps';
import Avatar from '../ui/Avatar';
import StarRating from './StarRating';

export default function ReviewCard({ review }) {
  return (
    <article className="rounded-ticket border border-line bg-canvas p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar
            name={review.reviewer?.name || 'Deleted member'}
            src={review.reviewer?.avatarUrl}
            size="sm"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {review.reviewer?.name || 'Deleted member'}
            </p>
            <p className="text-xs text-muted">
              {formatDate(review.createdAt)}
              {review.isEdited ? ' · edited' : ''}
            </p>
          </div>
        </div>
        <StarRating value={review.rating} size="text-sm" />
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
        {review.text}
      </p>
    </article>
  );
}
