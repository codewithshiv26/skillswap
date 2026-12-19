import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createSwap } from '../../api/swaps';
import { useToast } from '../../hooks/useToast';
import { getApiError } from '../../utils/validation';
import Spinner from '../ui/Spinner';

const DURATIONS = [30, 45, 60, 90, 120];

export default function RequestSwapDialog({ targetUser, currentUser, onClose }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    requestedSkill: targetUser.skillsOffered[0]?.slug || '',
    offeredSkill: currentUser?.skillsOffered?.[0]?.slug || '',
    message: '',
    expectedSessions: '3',
    sessionDurationMinutes: '60',
  });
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

  const canRequest =
    Boolean(currentUser) &&
    currentUser.skillsOffered.length > 0 &&
    targetUser.skillsOffered.length > 0;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const message = form.message.trim();
    if (message.length < 10) {
      setError('Write a short message of at least 10 characters.');
      return;
    }
    if (!form.requestedSkill || !form.offeredSkill) {
      setError('Choose one skill to learn and one skill to teach.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const swap = await createSwap({
        recipientId: targetUser.id,
        requestedSkill: form.requestedSkill,
        offeredSkill: form.offeredSkill,
        message,
        expectedSessions: Number(form.expectedSessions),
        sessionDurationMinutes: Number(form.sessionDurationMinutes),
      });
      showToast('Swap request sent.');
      onClose();
      navigate(`/swaps/${swap.id}`);
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not send that request. Please try again.'));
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
        aria-labelledby="swap-dialog-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-card border border-line bg-surface p-6 shadow-ss"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="swap-dialog-title" className="font-display text-2xl font-semibold">
              Request a swap
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Send {targetUser.name} a clear request with what you want to learn and what you can
              teach in return.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ss-icon-btn"
            aria-label="Close swap request dialog"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {!canRequest ? (
          <div className="mt-5 rounded-ticket border border-highlighter bg-highlighter/20 p-4 text-sm leading-relaxed text-ink">
            {currentUser?.skillsOffered?.length === 0 ? (
              <>
                Add at least one skill you can teach before sending a swap request.{' '}
                <Link to="/profile" className="ss-link" onClick={onClose}>
                  Update your profile
                </Link>
              </>
            ) : (
              'This student has no offered skills available to request right now.'
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
              >
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="swap-requested-skill" className="ss-label text-xs">
                  Skill you want to learn
                </label>
                <select
                  id="swap-requested-skill"
                  name="requestedSkill"
                  value={form.requestedSkill}
                  onChange={handleChange}
                  className="ss-select"
                  disabled={submitting}
                >
                  {targetUser.skillsOffered.map((skill) => (
                    <option key={skill.slug} value={skill.slug}>
                      {skill.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="swap-offered-skill" className="ss-label text-xs">
                  Skill you will teach
                </label>
                <select
                  id="swap-offered-skill"
                  name="offeredSkill"
                  value={form.offeredSkill}
                  onChange={handleChange}
                  className="ss-select"
                  disabled={submitting}
                >
                  {currentUser.skillsOffered.map((skill) => (
                    <option key={skill.slug} value={skill.slug}>
                      {skill.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="swap-message" className="ss-label text-xs">
                Message
              </label>
              <textarea
                id="swap-message"
                name="message"
                value={form.message}
                onChange={handleChange}
                maxLength={500}
                className="ss-textarea"
                placeholder="Share what you want to cover, your current level, and when you are free."
                disabled={submitting}
              />
              <p className="mt-1 text-right text-[11px] text-muted">{form.message.length}/500</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="swap-sessions" className="ss-label text-xs">
                  Expected sessions
                </label>
                <input
                  id="swap-sessions"
                  name="expectedSessions"
                  type="number"
                  min="1"
                  max="20"
                  value={form.expectedSessions}
                  onChange={handleChange}
                  className="ss-input"
                  disabled={submitting}
                />
              </div>

              <div>
                <label htmlFor="swap-duration" className="ss-label text-xs">
                  Session length
                </label>
                <select
                  id="swap-duration"
                  name="sessionDurationMinutes"
                  value={form.sessionDurationMinutes}
                  onChange={handleChange}
                  className="ss-select"
                  disabled={submitting}
                >
                  {DURATIONS.map((duration) => (
                    <option key={duration} value={duration}>
                      {duration} minutes
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-end">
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
                {submitting ? 'Sending request…' : 'Send swap request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
