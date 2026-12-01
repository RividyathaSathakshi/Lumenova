import { Link, NavLink } from 'react-router-dom';
import { ClockCounterClockwise, Drop, Camera } from '@phosphor-icons/react';
import { Logo } from './Logo';

const links = [
  { to: '/ovulation', label: 'Ovulation', Icon: Drop },
  { to: '/history', label: 'History', Icon: ClockCounterClockwise },
];

export function Nav() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3">
      <nav
        aria-label="Main"
        className="pointer-events-auto mx-auto flex max-w-3xl items-center justify-between gap-2 rounded-full border border-line/80 bg-surface/70 py-2 pl-4 pr-2 backdrop-blur-xl backdrop-saturate-150"
      >
        <Link
          to="/"
          className="flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          aria-label="Lumenova home"
        >
          <Logo />
          <span className="title-4">Lumenova</span>
        </Link>
        <div className="flex items-center gap-1">
          {links.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              className={({ isActive }) =>
                `btn btn-ghost btn-sm px-3 ${isActive ? 'bg-surface-3' : ''}`
              }
            >
              <Icon size={18} weight="bold" aria-hidden />
              <span className="hidden sm:inline">{label}</span>
            </NavLink>
          ))}
          <Link to="/scan" className="btn btn-primary btn-sm">
            <Camera size={18} weight="bold" aria-hidden />
            Scan
          </Link>
        </div>
      </nav>
    </header>
  );
}
