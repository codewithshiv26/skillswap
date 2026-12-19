import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  acceptSwap,
  cancelSwap,
  confirmCompletion,
  getSwap,
  rejectSwap,
  reportNoShow,
  scheduleSwap,
} from '../api/swaps';
import ChatPanel from '../components/chat/ChatPanel';
import ReviewCard from '../components/reviews/ReviewCard';
import ReviewDialog from '../components/reviews/ReviewDialog';
import SwapStatusBadge from '../components/swaps/SwapStatusBadge';
import SwapTimeline from '../components/swaps/SwapTimeline';
import Avatar from '../components/ui/Avatar';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import {
  formatDateTime,
  getClosureLabel,
  getDefaultScheduleValue,
  getMinScheduleValue,
  toDateTimeLocal,
} from '../utils/swaps';
import { getApiError } from '../utils/validation';

export default function SwapDetailPage() {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [swap, setSwap] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewDialog, setReviewDialog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState('');
  const [scheduleValue, setScheduleValue] = useState(getDefaultScheduleValue(1));
  const [noShowReason, setNoShowReason] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    getSwap(id)
      .then((data) => {
        if (active) {
          setSwap(data.swap);
          setReviews(data.reviews);
          setScheduleValue(
            data.swap.scheduledAt
              ? toDateTimeLocal(data.swap.scheduledAt)
              : getDefaultScheduleValue(1),
          );
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getApiError(error, 'Could not load this swap request.'));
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

  const runAction = async (actionKey, request, successMessage) => {
    setBusy(actionKey);
    setActionError('');
    try {
      const updated = await request();
      setSwap(updated);
      setNoShowReason('');
      showToast(successMessage);
    } catch (error) {
      setActionError(getApiError(error, 'Could not update this swap. Please try again.'));
    } finally {
      setBusy('');
    }
  };

  const handleAccept = () =>
    runAction('accept', () => acceptSwap(swap.id), 'Swap request accepted.');
  const handleReject = () =>
    runAction('reject', () => rejectSwap(swap.id), 'Swap request declined.');
  const handleCancel = () => runAction('cancel', () => cancelSwap(swap.id), 'Swap cancelled.');

  const handleSchedule = (event) => {
    event.preventDefault();
    if (!scheduleValue) {
      setActionError('Choose a date and time first.');
      return;
    }
    const date = new Date(scheduleValue);
    if (Number.isNaN(date.getTime())) {
      setActionError('Choose a valid date and time.');
      return;
    }
    if (date.getTime() <= Date.now()) {
      setActionError('Choose a time in the future.');
      return;
    }
    runAction(
      'schedule',
      () => scheduleSwap(swap.id, date.toISOString()),
      swap.status === 'scheduled' ? 'Schedule updated.' : 'Swap scheduled.',
    );
  };

  const handleConfirm = () => {
    const willComplete = swap.completion.confirmedByOther && !swap.completion.confirmedByMe;
    runAction(
      'confirm',
      () => confirmCompletion(swap.id),
      willComplete ? 'Swap completed.' : 'Completion confirmed. Waiting for the other student.',
    );
  };

  const handleNoShow = (event) => {
    event.preventDefault();
    runAction('noshow', () => reportNoShow(swap.id, noShowReason.trim()), 'No-show reported.');
  };

  if (loading) {
    return (
      <div
        className="mx-auto max-w-5xl animate-pulse space-y-6 motion-reduce:animate-none"
        aria-busy="true"
      >
        <div className="h-4 w-32 rounded-full bg-line/60" />
        <div className="ss-card h-36 p-6" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="ss-card h-72 p-6" />
          <div className="ss-card h-72 p-6" />
        </div>
        <span className="sr-only">Loading swap request…</span>
      </div>
    );
  }

  if (loadError || !swap) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <p className="font-display text-3xl font-bold tracking-tight">Swap not available</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {loadError || 'This swap request could not be found.'}
        </p>
        <Link to="/swaps" className="ss-btn-primary mt-6">
          Back to swaps
        </Link>
      </div>
    );
  }

  const isRequester = swap.viewerRole === 'requester';
  const other = isRequester ? swap.recipient : swap.requester;
  const myTeach = isRequester ? swap.offeredSkill : swap.requestedSkill;
  const myLearn = isRequester ? swap.requestedSkill : swap.offeredSkill;
  const confirmationsCount = swap.completion.confirmations.length;
  const scheduledStarted =
    Boolean(swap.scheduledAt) && new Date(swap.scheduledAt).getTime() <= Date.now();
  const canReportNoShow =
    swap.status === 'scheduled' && confirmationsCount === 0 && scheduledStarted;
  const showNoShowLocked =
    swap.status === 'scheduled' && confirmationsCount === 0 && !scheduledStarted;
  const myReview = reviews.find((review) => review.reviewer?.id === currentUser?.id);
  const otherReview = reviews.find((review) => review.reviewer?.id === other?.id);
  const otherTaughtSkill = isRequester ? swap.requestedSkill : swap.offeredSkill;
  const canEditMyReview = myReview && new Date(myReview.editableUntil).getTime() > Date.now();

  const handleReviewSaved = async () => {
    try {
      const data = await getSwap(swap.id);
      setSwap(data.swap);
      setReviews(data.reviews);
    } catch (error) {
      showToast(getApiError(error, 'Could not refresh reviews.'), 'error');
    }
  };

  return (
    <div className="ss-enter mx-auto max-w-5xl space-y-6">
      <Link to="/swaps" className="inline-flex text-sm">
        <span className="ss-link">← Back to swaps</span>
      </Link>

      <header className="ss-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted">Swap request</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {swap.offeredSkill.name} <span className="text-muted">for</span>{' '}
              {swap.requestedSkill.name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              You teach {myTeach.name} and learn {myLearn.name} with{' '}
              {other?.name || 'Deleted member'}.
            </p>
          </div>
          <SwapStatusBadge status={swap.status} />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <section className="ss-card p-6">
            <h2 className="font-display text-2xl font-semibold">Progress</h2>
            <div className="mt-5">
              <SwapTimeline swap={swap} />
            </div>

            {swap.status === 'cancelled' && (
              <div className="mt-5 rounded-ticket border border-line bg-canvas p-4 text-sm">
                <p className="font-semibold text-ink">{getClosureLabel(swap)}</p>
                <p className="mt-1 text-muted">
                  Closed {formatDateTime(swap.cancelledAt || swap.rejectedAt)}
                </p>
              </div>
            )}

            {swap.status === 'no-show' && (
              <div className="mt-5 rounded-ticket border border-danger/30 bg-danger/5 p-4 text-sm">
                <p className="font-semibold text-danger">No-show reported</p>
                <p className="mt-1 text-muted">
                  Reported by{' '}
                  {swap.noShow?.reportedBy === currentUser?.id
                    ? 'you'
                    : other?.name || 'the other student'}{' '}
                  on {formatDateTime(swap.noShowReportedAt)}.
                </p>
                {swap.noShow?.reason && <p className="mt-2 text-muted">“{swap.noShow.reason}”</p>}
              </div>
            )}

            {swap.status === 'completed' && (
              <div className="mt-5 rounded-ticket border border-teal/30 bg-teal/10 p-4 text-sm">
                <p className="font-semibold text-ink">Swap completed</p>
                <p className="mt-1 text-muted">
                  Finished {formatDateTime(swap.completedAt)}
                  {swap.completion.autoResolved
                    ? ' · auto-resolved after one-sided confirmation and flagged for admin review'
                    : ''}
                </p>
              </div>
            )}
          </section>

          <section className="ss-card p-6">
            <h2 className="font-display text-2xl font-semibold">Next step</h2>

            {actionError && (
              <div
                role="alert"
                className="mt-4 rounded-ticket border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
              >
                {actionError}
              </div>
            )}

            {swap.status === 'pending' && swap.viewerRole === 'recipient' && (
              <div className="mt-4">
                <p className="text-sm leading-relaxed text-muted">
                  {swap.requester?.name || 'This student'} wants to swap skills with you. Accept to
                  open scheduling, or decline if it is not a fit.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleAccept}
                    disabled={Boolean(busy)}
                    className="ss-btn-primary"
                  >
                    {busy === 'accept' && <Spinner />}
                    Accept request
                  </button>
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={Boolean(busy)}
                    className="ss-btn-secondary"
                  >
                    {busy === 'reject' && <Spinner />}
                    Decline request
                  </button>
                </div>
              </div>
            )}

            {swap.status === 'pending' && swap.viewerRole === 'requester' && (
              <div className="mt-4">
                <p className="text-sm leading-relaxed text-muted">
                  Waiting for {other?.name || 'the recipient'} to respond.
                </p>
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={Boolean(busy)}
                  className="ss-btn-secondary mt-4"
                >
                  {busy === 'cancel' && <Spinner />}
                  Cancel request
                </button>
              </div>
            )}

            {swap.status === 'accepted' && (
              <div className="mt-4 space-y-4">
                <p className="text-sm leading-relaxed text-muted">
                  Agree on a first session time with {other?.name || 'your swap partner'} and set
                  the schedule.
                </p>
                <form
                  onSubmit={handleSchedule}
                  noValidate
                  className="flex flex-col gap-3 sm:flex-row sm:items-end"
                >
                  <div className="flex-1">
                    <label htmlFor="swap-schedule" className="ss-label text-xs">
                      Session date and time
                    </label>
                    <input
                      id="swap-schedule"
                      type="datetime-local"
                      value={scheduleValue}
                      min={getMinScheduleValue()}
                      onChange={(event) => {
                        setScheduleValue(event.target.value);
                        setActionError('');
                      }}
                      className="ss-input"
                      disabled={Boolean(busy)}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={Boolean(busy)}
                    className="ss-btn-primary shrink-0"
                  >
                    {busy === 'schedule' && <Spinner />}
                    Set schedule
                  </button>
                </form>
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={Boolean(busy)}
                  className="ss-btn-ghost"
                >
                  {busy === 'cancel' && <Spinner />}
                  Cancel swap
                </button>
              </div>
            )}

            {swap.status === 'scheduled' && (
              <div className="mt-4 space-y-5">
                <div className="rounded-ticket border border-line bg-canvas p-4">
                  <p className="text-xs font-medium text-muted">Scheduled for</p>
                  <p className="mt-1 font-display text-xl font-semibold">
                    {formatDateTime(swap.scheduledAt)}
                  </p>
                </div>

                {confirmationsCount === 0 && (
                  <div className="space-y-4">
                    <p className="text-sm leading-relaxed text-muted">
                      Both students must confirm completion. Once one side confirms, the other has 7
                      days to respond before the swap auto-completes and is flagged for admin
                      review.
                    </p>
                    <button
                      type="button"
                      onClick={handleConfirm}
                      disabled={Boolean(busy)}
                      className="ss-btn-primary"
                    >
                      {busy === 'confirm' && <Spinner />}
                      {swap.completion.confirmedByOther
                        ? 'Confirm completion too'
                        : 'Confirm completion'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={Boolean(busy)}
                      className="ss-btn-ghost"
                    >
                      {busy === 'cancel' && <Spinner />}
                      Cancel swap
                    </button>
                  </div>
                )}

                {confirmationsCount === 1 && swap.completion.confirmedByMe && (
                  <div className="rounded-ticket border border-highlighter bg-highlighter/20 p-4 text-sm leading-relaxed">
                    <p className="font-semibold text-ink">You confirmed completion.</p>
                    <p className="mt-1 text-muted">
                      Waiting for {other?.name || 'the other student'}. If they do not respond by{' '}
                      {formatDateTime(swap.completion.autoResolveAt)}, this swap will auto-complete
                      and be flagged for admin review.
                    </p>
                  </div>
                )}

                {confirmationsCount === 1 && !swap.completion.confirmedByMe && (
                  <div className="space-y-4">
                    <div className="rounded-ticket border border-cobalt/30 bg-cobalt/10 p-4 text-sm leading-relaxed">
                      <p className="font-semibold text-ink">
                        {other?.name || 'The other student'} confirmed completion.
                      </p>
                      <p className="mt-1 text-muted">
                        Confirm once you have finished the swap to mark it complete.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirm}
                      disabled={Boolean(busy)}
                      className="ss-btn-primary"
                    >
                      {busy === 'confirm' && <Spinner />}
                      Confirm completion
                    </button>
                  </div>
                )}

                {canReportNoShow && (
                  <details className="rounded-ticket border border-danger/30 bg-danger/5 p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-danger">
                      Report a no-show
                    </summary>
                    <form onSubmit={handleNoShow} className="mt-3 space-y-3">
                      <label htmlFor="noshow-reason" className="ss-label text-xs">
                        What happened? (optional)
                      </label>
                      <textarea
                        id="noshow-reason"
                        value={noShowReason}
                        onChange={(event) => setNoShowReason(event.target.value)}
                        maxLength={500}
                        className="ss-textarea min-h-[80px]"
                        placeholder="Example: The other student did not join after 15 minutes."
                        disabled={Boolean(busy)}
                      />
                      <button type="submit" disabled={Boolean(busy)} className="ss-btn-danger">
                        {busy === 'noshow' && <Spinner />}
                        Report no-show
                      </button>
                    </form>
                  </details>
                )}

                {showNoShowLocked && (
                  <p className="text-xs text-muted">
                    No-show reporting opens after the scheduled start time.
                  </p>
                )}

                {confirmationsCount === 0 && (
                  <details className="rounded-ticket border border-line bg-canvas p-4">
                    <summary className="cursor-pointer text-sm font-semibold">Reschedule</summary>
                    <form
                      onSubmit={handleSchedule}
                      noValidate
                      className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
                    >
                      <div className="flex-1">
                        <label htmlFor="swap-reschedule" className="ss-label text-xs">
                          New date and time
                        </label>
                        <input
                          id="swap-reschedule"
                          type="datetime-local"
                          value={scheduleValue}
                          min={getMinScheduleValue()}
                          onChange={(event) => {
                            setScheduleValue(event.target.value);
                            setActionError('');
                          }}
                          className="ss-input"
                          disabled={Boolean(busy)}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={Boolean(busy)}
                        className="ss-btn-secondary shrink-0"
                      >
                        {busy === 'schedule' && <Spinner />}
                        Update schedule
                      </button>
                    </form>
                  </details>
                )}
              </div>
            )}

            {(swap.status === 'completed' ||
              swap.status === 'cancelled' ||
              swap.status === 'no-show') && (
              <p className="mt-4 text-sm leading-relaxed text-muted">
                This swap is closed. No further actions are needed.
              </p>
            )}
          </section>

          {swap.status === 'completed' && (
            <section className="ss-card p-6">
              <h2 className="font-display text-2xl font-semibold">Reviews</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Share how the swap went. Reviews can be edited for 24 hours after posting.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">Your review</h3>
                    {myReview &&
                      (canEditMyReview ? (
                        <button
                          type="button"
                          onClick={() => setReviewDialog({ mode: 'edit', review: myReview })}
                          className="ss-link text-xs"
                        >
                          Edit review
                        </button>
                      ) : (
                        <span className="text-[11px] text-muted">Edit window closed</span>
                      ))}
                  </div>
                  {myReview ? (
                    <div className="mt-2">
                      <ReviewCard review={myReview} />
                    </div>
                  ) : (
                    <div className="mt-2 rounded-ticket border border-dashed border-line bg-canvas/60 p-4">
                      <p className="text-sm leading-relaxed text-muted">
                        How did {other?.name || 'your partner'} do teaching {otherTaughtSkill.name}?
                      </p>
                      <button
                        type="button"
                        onClick={() => setReviewDialog({ mode: 'create' })}
                        className="ss-btn-primary mt-3"
                      >
                        Leave a review
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-ink">Their review</h3>
                  {otherReview ? (
                    <div className="mt-2">
                      <ReviewCard review={otherReview} />
                    </div>
                  ) : (
                    <p className="mt-2 rounded-ticket border border-dashed border-line bg-canvas/60 p-4 text-sm text-muted">
                      No review from {other?.name || 'the other student'} yet.
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <ChatPanel swap={swap} />

          <section className="ss-card p-5">
            <h2 className="font-display text-xl font-semibold">People</h2>
            <ul className="mt-4 space-y-4">
              <li className="flex items-center gap-3">
                <Avatar
                  name={swap.requester?.name || 'Deleted member'}
                  src={swap.requester?.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {swap.requester?.name || 'Deleted member'}
                    {swap.requester?.id === currentUser?.id ? ' (you)' : ''}
                  </p>
                  <p className="text-xs text-muted">Requester</p>
                </div>
              </li>
              <li className="flex items-center gap-3">
                <Avatar
                  name={swap.recipient?.name || 'Deleted member'}
                  src={swap.recipient?.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {swap.recipient?.name || 'Deleted member'}
                    {swap.recipient?.id === currentUser?.id ? ' (you)' : ''}
                  </p>
                  <p className="text-xs text-muted">Recipient</p>
                </div>
              </li>
            </ul>
          </section>

          <section className="ss-card p-5">
            <h2 className="font-display text-xl font-semibold">Request details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-muted">Message</dt>
                <dd className="mt-1 leading-relaxed text-ink">{swap.message}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Expected sessions</dt>
                <dd className="font-medium text-ink">{swap.expectedSessions}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Session length</dt>
                <dd className="font-medium text-ink">{swap.sessionDurationMinutes} minutes</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Requested</dt>
                <dd className="font-medium text-ink">{formatDateTime(swap.createdAt)}</dd>
              </div>
              {swap.scheduledAt && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Scheduled</dt>
                  <dd className="text-right font-medium text-ink">
                    {formatDateTime(swap.scheduledAt)}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </aside>
      </div>

      {reviewDialog && (
        <ReviewDialog
          swapId={swap.id}
          targetUser={other}
          skillName={otherTaughtSkill.name}
          existingReview={reviewDialog.mode === 'edit' ? reviewDialog.review : null}
          onClose={() => setReviewDialog(null)}
          onSaved={handleReviewSaved}
        />
      )}
    </div>
  );
}
