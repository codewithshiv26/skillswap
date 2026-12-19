import { useEffect, useState } from 'react';
import { createReview, updateReview } from '../../api/reviews';
import { useToast } from '../../hooks/useToast';
import { getApiError } from '../../utils/validation';
import Spinner from '../ui/Spinner';

export default function ReviewDialog({
  swapId,
  targetUser,
  skillName,
  existingReview = null,
  onClose,
  onSaved,
}) {
  const { showToast } = useToast();
  const [rating, setRating] = useState(existingReview?.rating || 5);
  const [text, setText] = useState(existingReview?.text || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isEditing = Boolean(existingReview);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 5) {
      setError('Write at least 5 characters about the swap.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      if (isEditing) {
        await updateReview(existingReview.id, { rating, text: trimmed });
        showToast('Review updated.');
      } else {
        await createReview(swapId, { rating, text: trimmed });
        showToast('Review posted.');
      }
      await onSaved();
      onClose();
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not save your review. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#060B16]/60 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-dialog-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-card border border-line bg-surface p-6 shadow-ss"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="review-dialog-title" className="font-display text-2xl font-semibold">
              {isEditing ? 'Edit your review' : `Review ${targetUser?.name || 'your swap partner'}`}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {isEditing
                ? 'Reviews can only be edited within 24 hours of posting.'
                : `How were the ${skillName || 'skill'} sessions? Honest feedback helps the community.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ss-icon-btn"
            aria-label="Close review dialog"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {error}
            </div>
          )}

          <div>
            <p id="review-rating-label" className="ss-label text-xs">
              Rating
            </p>
            <div
              className="flex items-center gap-1.5"
              role="radiogroup"
              aria-labelledby="review-rating-label"
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                  onClick={() => {
                    setRating(value);
                    setError('');
                  }}
                  disabled={submitting}
                  className={`text-3xl leading-none transition ${
                    value <= rating ? 'text-cobalt' : 'text-line'
                  }`}
                >
                  ★
                </button>
              ))}
              <span className="ml-2 text-xs font-medium text-muted">{rating} / 5</span>
            </div>
          </div>

          <div>
            <label htmlFor="review-text" className="ss-label text-xs">
              Your review
            </label>
            <textarea
              id="review-text"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setError('');
              }}
              maxLength={1000}
              className="ss-textarea min-h-[120px]"
              placeholder="What went well? What could have been clearer?"
              disabled={submitting}
            />
            <p className="mt-1 text-right text-[11px] text-muted">{text.length}/1000</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="ss-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="ss-btn-primary">
              {submitting && <Spinner />}
              {submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Post review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
