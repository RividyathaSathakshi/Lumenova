import { Suspense, useEffect, useState } from 'react';
import { NavLink, useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarDays,
  ChartLine,
  Cpu,
  ClipboardPen,
  Droplets,
  Leaf,
  FlaskConical,
  House,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageCircle,
  NotebookPen,
  ScanLine,
  Settings,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from './Logo';
import { useSession } from '../lib/session';
import { useSyncStatus } from '../lib/records';
import { PageSkeleton } from './ui';

type Item = { to: string; label: string; Icon: LucideIcon; end?: boolean };

export const NAV: { items: Item[]; scan: Item[]; rest: Item[] } = {
  items: [
    { to: '/', label: 'Home', Icon: House, end: true },
    { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  ],
  scan: [
    { to: '/scan/urine', label: 'Urine Test', Icon: FlaskConical },
    { to: '/scan/ovulation', label: 'Ovulation Test', Icon: Droplets },
    { to: '/scan/manual', label: 'Manual Entry', Icon: ClipboardPen },
  ],
  rest: [
    { to: '/insights', label: 'Insights & Trends', Icon: ChartLine },
    { to: '/model', label: 'Our AI model', Icon: Cpu },
    { to: '/calendar', label: 'Health Calendar', Icon: CalendarDays },
    { to: '/lifestyle', label: 'Lifestyle', Icon: Leaf },
    { to: '/records', label: 'My Records', Icon: NotebookPen },
    { to: '/nearby', label: 'Nearby Healthcare', Icon: MapPin },
    { to: '/ask', label: 'Ask Lumenova', Icon: MessageCircle },
    { to: '/settings', label: 'Settings & Privacy', Icon: Settings },
  ],
};

function NavItem({ item, onNavigate, nested = false }: { item: Item; onNavigate?: () => void; nested?: boolean }) {
  const { to, label, Icon, end } = item;
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors ${
          nested ? 'pl-4' : ''
        } ${isActive ? 'text-lavender-700' : 'text-ink-2 hover:bg-lavender-50 hover:text-ink'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active"
              className="absolute inset-0 rounded-2xl bg-lavender-100"
              transition={{ type: 'spring', stiffness: 450, damping: 38 }}
            />
          )}
          <Icon size={18} strokeWidth={1.75} className="relative shrink-0" aria-hidden />
          <span className="relative">{label}</span>
        </>
      )}
    </NavLink>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.items.map((i) => (
        <NavItem key={i.to} item={i} onNavigate={onNavigate} />
      ))}
      <div className="mt-3 flex items-center gap-2 px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-4">
        <ScanLine size={14} aria-hidden /> Scan
      </div>
      <div className="ml-3 flex flex-col gap-1 border-l border-line pl-2">
        {NAV.scan.map((i) => (
          <NavItem key={i.to} item={i} onNavigate={onNavigate} nested />
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-1">
        {NAV.rest.map((i) => (
          <NavItem key={i.to} item={i} onNavigate={onNavigate} />
        ))}
      </div>
    </nav>
  );
}

export function PageTransition() {
  const location = useLocation();
  const outlet = useOutlet();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <Suspense fallback={<PageSkeleton />}>{outlet}</Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

/** Sign in or account entry, plus where records are being saved. */
function AccountLink({ onNavigate }: { onNavigate?: () => void }) {
  const session = useSession();
  const sync = useSyncStatus();
  const where =
    session.status === 'user'
      ? session.user.consent_health_data
        ? 'Saving to your account'
        : 'Saving in this browser only'
      : 'Saving in this browser only';
  return (
    <div className="border-t border-line/70 px-1 pt-4">
      {session.status === 'user' ? (
        <NavItem item={{ to: '/account', label: session.user.display_name || 'Account', Icon: UserRound }} onNavigate={onNavigate} />
      ) : session.status === 'guest' ? (
        <NavItem item={{ to: '/login', label: 'Sign in', Icon: UserRound }} onNavigate={onNavigate} />
      ) : null}
      <p className="px-3 pt-2 text-[11px] leading-relaxed text-ink-3" aria-live="polite">
        {sync.error ? <span className="text-amber-700">{sync.error}</span> : `${where}. Not a diagnosis.`}
      </p>
    </div>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="btn btn-primary btn-sm fixed left-3 top-3 z-[90] -translate-y-24 focus:translate-y-0">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-line/70 bg-white/70 px-4 py-6 backdrop-blur-xl lg:flex">
        <div className="px-3">
          <Logo />
        </div>
        <div className="mt-8 flex-1 overflow-y-auto">
          <NavList />
        </div>
        <AccountLink />
      </aside>

      {/* Mobile and tablet top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line/70 bg-canvas/80 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Logo />
        <button
          type="button"
          className="btn btn-secondary btn-icon"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen(true)}
        >
          <Menu size={20} strokeWidth={1.75} />
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-50 bg-ink/25 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.div
              id="mobile-nav"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="fixed inset-y-0 right-0 z-50 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-white px-4 py-4 shadow-lift lg:hidden"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%', transition: { duration: 0.25, ease: [0.4, 0, 1, 1] } }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between px-2">
                <Logo />
                <button type="button" className="btn btn-ghost btn-icon" aria-label="Close menu" onClick={() => setOpen(false)}>
                  <X size={20} />
                </button>
              </div>
              <div className="mt-6">
                <NavList onNavigate={() => setOpen(false)} />
              </div>
              <div className="mt-4">
                <AccountLink onNavigate={() => setOpen(false)} />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main id="main" className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
          <PageTransition />
        </div>
      </main>
    </div>
  );
}
