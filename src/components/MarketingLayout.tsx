import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Logo } from './Logo';
import { Footer } from './Footer';

const links = [
  ['How it works', '/#how-it-works'],
  ['Technology', '/#technology'],
  ['Privacy', '/#privacy'],
];

export function MarketingLayout() {
  const [scrolled, setScrolled] = useState(false);
  const { hash } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    el?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="btn btn-primary btn-sm fixed left-3 top-3 z-[90] -translate-y-24 focus:translate-y-0">
        Skip to content
      </a>
      <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3">
        <motion.div
          initial={{ y: -16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className={`mx-auto flex max-w-6xl items-center justify-between rounded-full border px-4 py-2.5 transition-colors duration-300 sm:px-5 ${
            scrolled ? 'border-line/80 bg-white/75 shadow-soft backdrop-blur-xl' : 'border-transparent bg-transparent'
          }`}
        >
          <Logo />
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {links.map(([label, to]) => (
              <a key={to} href={to.slice(1)} className="btn btn-ghost btn-sm">
                {label}
              </a>
            ))}
          </nav>
          <Link to="/dashboard" className="btn btn-primary btn-sm">
            Open app <ArrowRight size={14} aria-hidden />
          </Link>
        </motion.div>
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
