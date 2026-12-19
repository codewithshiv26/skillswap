export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-line bg-surface px-4 py-2.5"
      aria-label="Pagination"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="ss-btn-secondary px-3.5 py-1.5 text-xs"
      >
        Previous
      </button>
      <span className="text-xs font-medium text-muted">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="ss-btn-secondary px-3.5 py-1.5 text-xs"
      >
        Next
      </button>
    </nav>
  );
}
