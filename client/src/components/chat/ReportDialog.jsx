import { useEffect, useState } from 'react';
import { createReport } from '../../api/chat';
import { useToast } from '../../hooks/useToast';
import { getApiError } from '../../utils/validation';
import Spinner from '../ui/Spinner';

const CATEGORIES = [
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'spam', label: 'Spam or unwanted messages' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'no_show', label: 'No-show or safety concern' },
  { value: 'other', label: 'Something else' },
];

export default function ReportDialog({ targetUser, swapId, onClose }) {
  const { showToast } = useToast();
  const [category, setCategory] = useState('harassment');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setError('Describe what happened in at least 10 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await createReport({
        reportedUser: targetUser.id,
        swapId,
        category,
        description: trimmed,
      });
      showToast('Report submitted. An admin will review it.');
      onClose();
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not submit that report. Please try again.'));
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
        aria-labelledby="report-dialog-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-card border border-line bg-surface p-6 shadow-ss"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="report-dialog-title" className="font-display text-2xl font-semibold">
              Report {targetUser?.name || 'student'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Reports go to the SkillSwap admin team with the swap context attached.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ss-icon-btn"
            aria-label="Close report dialog"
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
            <label htmlFor="report-category" className="ss-label text-xs">
              Category
            </label>
            <select
              id="report-category"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setError('');
              }}
              className="ss-select"
              disabled={submitting}
            >
              {CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-description" className="ss-label text-xs">
              What happened?
            </label>
            <textarea
              id="report-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setError('');
              }}
              maxLength={1000}
              className="ss-textarea min-h-[110px]"
              placeholder="Share enough detail for an admin to understand the issue."
              disabled={submitting}
            />
            <p className="mt-1 text-right text-[11px] text-muted">{description.length}/1000</p>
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
            <button type="submit" disabled={submitting} className="ss-btn-danger">
              {submitting && <Spinner />}
              {submitting ? 'Submitting…' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
