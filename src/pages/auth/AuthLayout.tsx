import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useSession } from '../../lib/session';
import { Notice } from '../../components/ui';

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const session = useSession();
  return (
    <motion.div
      className="mx-auto w-full max-w-md"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="card p-6 sm:p-8">
        <h1 className="h2">{title}</h1>
        {subtitle && <p className="muted mt-2">{subtitle}</p>}
        <div className="mt-6">
          {session.status === 'unavailable' ? (
            <Notice kind="warning" title="Accounts are not available here">
              This copy of Lumenova has no server, so accounts cannot be used. Your records stay in this browser.
            </Notice>
          ) : (
            children
          )}
        </div>
      </div>
    </motion.div>
  );
}
