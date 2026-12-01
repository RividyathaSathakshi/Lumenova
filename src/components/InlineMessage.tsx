import type { ReactNode } from 'react';
import { WarningCircle } from '@phosphor-icons/react';

export function InlineMessage({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl border border-bad/20 bg-bad-soft p-4 text-bad animate-fade-up"
    >
      <WarningCircle size={22} weight="bold" className="mt-0.5 shrink-0" aria-hidden />
      <p className="body-6">{children}</p>
    </div>
  );
}
