export const SWAP_STATUS_LABELS = {
  pending: 'Pending',
  accepted: 'Accepted',
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
  'no-show': 'No-show',
};

export const SWAP_STATUS_STYLES = {
  pending: 'border-highlighter bg-highlighter/40 text-ink',
  accepted: 'border-cobalt/30 bg-cobalt/10 text-cobalt',
  scheduled: 'border-riso/40 bg-riso/10 text-riso',
  completed: 'border-teal/40 bg-teal/10 text-teal',
  cancelled: 'border-line bg-canvas text-muted',
  'no-show': 'border-danger/40 bg-danger/10 text-danger',
};

function pad(value) {
  return String(value).padStart(2, '0');
}

function toInputValue(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function formatDateTime(value) {
  if (!value) {
    return 'Not set';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Not set';
  }
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  if (!value) {
    return 'Not set';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Not set';
  }
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getDefaultScheduleValue(days = 1) {
  return toInputValue(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

export function getMinScheduleValue() {
  return toInputValue(new Date(Date.now() + 5 * 60 * 1000));
}

export function toDateTimeLocal(value) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return toInputValue(date);
}

export function getClosureLabel(swap) {
  switch (swap.closureReason) {
    case 'rejected':
      return 'Declined by the recipient';
    case 'cancelled_by_requester':
      return 'Cancelled by the requester';
    case 'cancelled_by_recipient':
      return 'Cancelled by the recipient';
    default:
      return 'Cancelled';
  }
}
