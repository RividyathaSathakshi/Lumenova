import type { Status } from '../lib/colour';

const styles: Record<Status, string> = {
  Normal: 'bg-good-soft text-good',
  Borderline: 'bg-warn-soft text-warn',
  Flagged: 'bg-bad-soft text-bad',
};
const dots: Record<Status, string> = {
  Normal: 'bg-good',
  Borderline: 'bg-warn',
  Flagged: 'bg-bad',
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 caption-5 ${styles[status]}`}>
      <span className={`h-2 w-2 rounded-full ${dots[status]}`} aria-hidden />
      {status}
    </span>
  );
}
