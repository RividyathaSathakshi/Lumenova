import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Logo size={24} />
          <span className="title-5">Lumenova</span>
        </div>
        <nav aria-label="Legal" className="flex flex-wrap gap-6">
          <Link className="body-5 text-ink-3 hover:text-ink" to="/privacy">Privacy</Link>
          <Link className="body-5 text-ink-3 hover:text-ink" to="/terms">Terms</Link>
          <Link className="body-5 text-ink-3 hover:text-ink" to="/history">History</Link>
        </nav>
        <p className="caption-4 text-ink-3">
          © {new Date().getFullYear()} Lumenova. Not a medical device. Not a diagnosis.
        </p>
      </div>
    </footer>
  );
}
