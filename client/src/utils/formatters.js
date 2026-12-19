export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) {
    return 'SS';
  }

  return parts.map((part) => part[0].toUpperCase()).join('');
}

export function formatMemberSince(value) {
  if (!value) {
    return 'Recently joined';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Recently joined';
  }

  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}
