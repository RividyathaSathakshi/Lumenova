import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Info, ShieldCheck, TriangleExclamationPoint, X } from 'lucide-react';
import type { Tone } from '../lib/urine';
import { TONE_LABEL } from '../lib/urine';

export function PageHeader({
  eyebrow,
  title,
  children,
  actions,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="h1 mt-2">{title}</h1>
        {children && <p className="lead mt-3">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

const toneStyles: Record<Tone, string> = {
  normal: 'bg-sage-100 text-sage-700',
  borderline: 'bg-amber-100 text-amber-700',
  flagged: 'bg-rose-100 text-rose-700',
  neutral: 'bg-lavender-100 text-lavender-700',
};
const toneDot: Record<Tone, string> = {
  normal: 'bg-sage-600',
  borderline: 'bg-amber-700',
  flagged: 'bg-rose-700',
  neutral: 'bg-lavender-500',
};

export function ToneBadge({ tone, label }: { tone: Tone; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${toneStyles[tone]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${toneDot[tone]}`} aria-hidden />
      {label ?? TONE_LABEL[tone]}
    </span>
  );
}

export function Pill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-lavender-50 px-2.5 py-1 text-xs font-semibold text-lavender-700 ${className}`}
    >
      {children}
    </span>
  );
}

export function Notice({
  kind = 'info',
  title,
  children,
  action,
}: {
  kind?: 'info' | 'warning' | 'safety';
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const styles = {
    info: 'bg-lavender-50 text-ink-2 border-lavender-100',
    warning: 'bg-amber-50 text-amber-700 border-amber-100',
    safety: 'bg-sage-50 text-ink-2 border-sage-100',
  }[kind];
  const Icon = kind === 'warning' ? TriangleExclamationPoint : kind === 'safety' ? ShieldCheck : Info;
  return (
    <div role={kind === 'warning' ? 'alert' : undefined} className={`flex gap-3 rounded-2xl border p-4 ${styles}`}>
      <Icon size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-sm leading-relaxed">
        {title && <p className="font-semibold text-ink">{title}</p>}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

export function SafetyNote({ compact = false }: { compact?: boolean }) {
  return (
    <Notice kind="safety" title={compact ? undefined : 'Not a diagnosis'}>
      {compact
        ? 'Not a diagnosis. Lumenova offers general information only. Please consult a healthcare professional about your health.'
        : 'Lumenova offers general information from test strip photos. It does not diagnose conditions or recommend treatment. Please consult a healthcare professional, and seek urgent care if you feel very unwell.'}
    </Notice>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-lavender-200 bg-white/60 px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-600">
        {icon}
      </span>
      <div className="max-w-sm">
        <p className="text-base font-semibold">{title}</p>
        {children && <p className="muted mt-1">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap gap-1 rounded-full border border-line bg-white p-1"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${active ? 'text-white' : 'text-ink-2 hover:text-ink'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-full bg-lavender-600"
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
  danger = true,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  danger?: boolean;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    // Return focus to whatever opened the dialog once it closes.
    const opener = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/30 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="card w-full max-w-md p-6"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="confirm-title" className="h3">
                {title}
              </h2>
              <button type="button" className="btn btn-ghost btn-icon -mr-2 -mt-2" onClick={onClose} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="muted mt-2">{children}</div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SectionTitle({ index, title, children }: { index?: number; title: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      {index !== undefined && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender-100 text-sm font-bold text-lavender-700">
          {index}
        </span>
      )}
      <div>
        <h2 className="h3">{title}</h2>
        {children && <p className="muted mt-0.5">{children}</p>}
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-4 w-24" />
      <div className="skeleton h-10 w-2/3" />
      <div className="skeleton mt-4 h-48 w-full rounded-3xl" />
    </div>
  );
}
