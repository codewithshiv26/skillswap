import { useState } from 'react';
import { getInitials } from '../../utils/formatters';

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-lg',
};

export default function Avatar({ name, src, size = 'md' }) {
  const [failed, setFailed] = useState(false);
  const sizeClass = SIZES[size] || SIZES.md;

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${name} avatar`}
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-line object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-highlighter font-display font-bold text-ink`}
    >
      {getInitials(name)}
    </span>
  );
}
