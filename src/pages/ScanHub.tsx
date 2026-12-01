import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ClipboardPen, Droplets, FlaskConical } from 'lucide-react';
import { PageHeader } from '../components/ui';

const options = [
  { to: '/scan/urine', title: 'Urine Test', body: 'Photo of a dipped strip. The camera reads glucose and ketone pads.', Icon: FlaskConical },
  { to: '/scan/ovulation', title: 'Ovulation Test', body: 'Photo of an LH test. Confirm the C and T lines to get a T/C ratio.', Icon: Droplets },
  { to: '/scan/manual', title: 'Manual Entry', body: 'Record what you read from your kit chart, for any pad.', Icon: ClipboardPen },
];

export default function ScanHub() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Scan" title="What would you like to check?" />
      <div className="grid gap-4 md:grid-cols-3">
        {options.map(({ to, title, body, Icon }, i) => (
          <motion.div key={to} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
            <Link to={to} className="card card-pad group flex h-full flex-col gap-4 transition-shadow duration-300 hover:shadow-lift">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-700">
                <Icon size={22} strokeWidth={1.75} aria-hidden />
              </span>
              <div className="flex-1">
                <p className="font-semibold">{title}</p>
                <p className="muted mt-1">{body}</p>
              </div>
              <span className="flex items-center gap-1 text-sm font-semibold text-lavender-700">
                Start <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
