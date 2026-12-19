import { SWAP_STATUS_LABELS, SWAP_STATUS_STYLES } from '../../utils/swaps';

export default function SwapStatusBadge({ status }) {
  const label = SWAP_STATUS_LABELS[status] || status;
  const styles = SWAP_STATUS_STYLES[status] || SWAP_STATUS_STYLES.cancelled;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${styles}`}
    >
      {label}
    </span>
  );
}
