import type { ReactNode } from 'react';

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="animate-fade-up">
      <p className="caption-2 text-ink-3">{eyebrow}</p>
      <h1 className="heading-3 mt-2 text-gradient">{title}</h1>
      {children && <p className="body-3 mt-3 text-ink-2">{children}</p>}
    </header>
  );
}
