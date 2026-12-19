export default function StarRating({ value = 0, size = 'text-base', showValue = false }) {
  const numericValue = Number(value) || 0;
  const rounded = Math.round(numericValue);

  return (
    <span
      className={`inline-flex items-center gap-0.5 ${size}`}
      role="img"
      aria-label={`${numericValue.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          aria-hidden="true"
          className={star <= rounded ? 'text-cobalt' : 'text-line'}
        >
          ★
        </span>
      ))}
      {showValue && (
        <span className="ml-1 text-xs font-medium text-muted">{numericValue.toFixed(1)}</span>
      )}
    </span>
  );
}
