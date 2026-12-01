import { FirstAidKit } from '@phosphor-icons/react';

export function Disclaimer() {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-surface-2 p-4 body-6 text-ink-2">
      <FirstAidKit size={20} weight="bold" className="mt-0.5 shrink-0" aria-hidden />
      Not a diagnosis. Please consult a healthcare professional.
    </p>
  );
}
