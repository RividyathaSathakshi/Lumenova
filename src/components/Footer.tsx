import { Link } from 'react-router-dom';
import { LogoMark } from './Logo';

const cols = [
  {
    title: 'Product',
    links: [
      ['Dashboard', '/dashboard'],
      ['Urine test', '/scan/urine'],
      ['Ovulation test', '/scan/ovulation'],
      ['Insights & Trends', '/insights'],
    ],
  },
  {
    title: 'Support',
    links: [
      ['Ask Lumenova', '/ask'],
      ['Nearby healthcare', '/nearby'],
      ['My records', '/records'],
      ['Settings & Privacy', '/settings'],
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line/70 bg-white/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-10">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <LogoMark size={28} />
            <span className="text-sm font-bold tracking-[0.2em]">LUMENOVA</span>
          </div>
          <p className="muted mt-4">
            A student health technology project exploring AI assisted reading of urine and ovulation test strips with
            a phone camera.
          </p>
          <p className="mt-4 text-xs leading-relaxed text-ink-3">
            <span className="font-semibold text-ink-2">Privacy.</span> Your records are stored only in this browser.
            Strip photos are sent to our detection model when you analyse them, and questions go to Gemini when you
            use Ask Lumenova.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="text-sm font-semibold">{c.title}</p>
            <ul className="mt-4 flex flex-col gap-2.5">
              {c.links.map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="text-sm text-ink-3 transition-colors hover:text-lavender-700">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs leading-relaxed text-ink-3 sm:px-6 lg:px-10">
          <p>
            <span className="font-semibold text-ink-2">Safety.</span> Lumenova is not a medical device and does not
            provide a diagnosis or treatment advice. Always follow your test kit instructions and consult a healthcare
            professional. In an emergency, contact your local emergency services.
          </p>
          <p>© {new Date().getFullYear()} Lumenova</p>
        </div>
      </div>
    </footer>
  );
}
