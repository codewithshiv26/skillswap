import { formatDateTime } from '../../utils/swaps';
import { CheckIcon } from '../ui/Icons';

export default function SwapTimeline({ swap }) {
  const steps = [
    { key: 'requested', label: 'Requested', date: swap.createdAt, done: true },
    { key: 'accepted', label: 'Accepted', date: swap.acceptedAt, done: Boolean(swap.acceptedAt) },
    {
      key: 'scheduled',
      label: 'Scheduled',
      date: swap.scheduledAt,
      done: Boolean(swap.scheduledAt),
    },
    {
      key: 'completed',
      label: 'Completed',
      date: swap.completedAt,
      done: Boolean(swap.completedAt),
    },
  ];

  return (
    <ol className="space-y-0">
      {steps.map((step, index) => (
        <li key={step.key} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                step.done
                  ? 'bg-teal text-white dark:text-canvas'
                  : 'border border-line bg-surface text-muted'
              }`}
            >
              {step.done ? (
                <CheckIcon className="h-3.5 w-3.5" />
              ) : (
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
              )}
            </span>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`my-1 w-px flex-1 ${step.done ? 'bg-teal/50' : 'bg-line'}`}
              />
            )}
          </div>
          <div className={`pb-6 ${index === steps.length - 1 ? 'pb-0' : ''}`}>
            <p className={`text-sm font-semibold ${step.done ? 'text-ink' : 'text-muted'}`}>
              {step.label}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {step.date ? formatDateTime(step.date) : step.done ? 'Done' : 'Not yet'}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
