import { motion } from 'motion/react';
import { Cpu, Database, FlaskConical, Layers, ShieldCheck, Target } from 'lucide-react';
import { Notice, PageHeader } from '../components/ui';

const ease = [0.22, 1, 0.36, 1] as const;

const STATS = [
  { label: 'mAP50 (test)', value: '98.1%' },
  { label: 'mAP50-95 (test)', value: '75.8%' },
  { label: 'mAP50 (valid)', value: '99.4%' },
  { label: 'Median latency', value: '4.4 ms' },
];

const CLASSES = [
  { name: 'Glucose pad', precision: 100, recall: 100, map50: 100 },
  { name: 'Ketone pad', precision: 100, recall: 96.3, map50: 97.9 },
  { name: 'Strip', precision: 94.0, recall: 90.4, map50: 96.5 },
];

const SPLITS = [
  { name: 'Train', images: 1083, note: '361 originals × 3 augmentation', share: 70, colour: 'bg-lavender-500' },
  { name: 'Valid', images: 99, note: 'used while training', share: 20, colour: 'bg-sage-600' },
  { name: 'Test', images: 53, note: 'never seen in training', share: 10, colour: 'bg-amber-700' },
];

const PIPELINE = [
  { Icon: Database, title: 'Collect', body: '513 real urine strip photos combined from public Roboflow and Kaggle datasets.' },
  { Icon: Layers, title: 'Clean and label', body: 'Duplicates removed; 20+ original labels reduced to 3 classes: strip, glucose, ketone.' },
  { Icon: FlaskConical, title: 'Augment', body: '3× copies with flip, small tilt (±15°), brightness ±25%, blur 1.5 px and small hue shifts. Images resized to 640 × 640.' },
  { Icon: Cpu, title: 'Train', body: 'YOLO26s object detection, transfer learning in Roboflow (project lumenova-strips, version 1).' },
  { Icon: Target, title: 'Evaluate', body: 'Scored on 53 held out test photos the model never saw.' },
];

function Card({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.section
      className={`card card-pad ${className}`}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay, ease }}
    >
      {children}
    </motion.section>
  );
}

export default function ModelInfo() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Our AI model" title="How Lumenova learned to find the pads">
        Our own YOLO26s model, trained and evaluated in Roboflow. It locates the strip and the glucose and ketone pads; colours are then read in the browser.
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map((s, i) => (
          <motion.div
            key={s.label}
            className="card p-5 text-center"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: i * 0.06, ease }}
          >
            <p className="text-3xl font-semibold tracking-tight text-lavender-700">{s.value}</p>
            <p className="mt-1 text-xs text-ink-3">{s.label}</p>
          </motion.div>
        ))}
      </div>

      <Card>
        <h2 className="h3">Training pipeline</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-5">
          {PIPELINE.map(({ Icon, title, body }, i) => (
            <li key={title} className="flex flex-col gap-2 rounded-2xl bg-lavender-50/70 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lavender-600 text-white">
                <Icon size={18} aria-hidden />
              </span>
              <p className="text-sm font-semibold">{i + 1}. {title}</p>
              <p className="text-xs leading-relaxed text-ink-2">{body}</p>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card delay={0.05}>
          <h2 className="h3">Dataset split</h2>
          <p className="muted mt-1">1,235 images in dataset version 1</p>
          <div className="mt-4 flex h-4 overflow-hidden rounded-full" aria-hidden>
            {SPLITS.map((s) => (
              <div key={s.name} className={s.colour} style={{ width: `${s.share}%` }} />
            ))}
          </div>
          <ul className="mt-4 flex flex-col gap-2">
            {SPLITS.map((s) => (
              <li key={s.name} className="flex items-center gap-3 text-sm">
                <span className={`h-3 w-3 rounded ${s.colour}`} aria-hidden />
                <span className="w-14 font-semibold">{s.name}</span>
                <span className="w-16 tabular-nums">{s.images.toLocaleString()}</span>
                <span className="text-ink-3">{s.note}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card delay={0.1}>
          <h2 className="h3">Results per class (test set)</h2>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-3">
                <th className="pb-2 font-semibold">Class</th>
                <th className="pb-2 font-semibold">Precision</th>
                <th className="pb-2 font-semibold">Recall</th>
                <th className="pb-2 font-semibold">mAP50</th>
              </tr>
            </thead>
            <tbody>
              {CLASSES.map((c) => (
                <tr key={c.name} className="border-t border-line">
                  <td className="py-2.5 font-semibold">{c.name}</td>
                  {[c.precision, c.recall, c.map50].map((v, i) => (
                    <td key={i} className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-lavender-100">
                          <motion.div className="h-full bg-lavender-600" initial={{ width: 0 }} whileInView={{ width: `${v}%` }} viewport={{ once: true }} transition={{ duration: 0.8, ease }} />
                        </div>
                        <span className="tabular-nums">{v}%</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card>
        <h2 className="h3">From detection to a reading</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
          <li>The model returns a box, a class and a confidence for the strip and each pad.</li>
          <li>Pads found with less than 50% confidence are not read; the app asks for a retake or manual entry.</li>
          <li>The centre of each pad is cropped, glare and shadows are removed, and the RGB is averaged.</li>
          <li>The colour is converted to CIELAB and matched to the chart with CIEDE2000.</li>
          <li>If our model fails, the public backup model urine-test-strips-main/24 is used and the result says so.</li>
        </ol>
      </Card>

      <Notice kind="safety" title="Limits we are honest about">
        These scores measure how well pads are located, not medical accuracy. Most photos come from one source dataset, so
        photos from other phones or lighting may score lower. The colour chart is illustrative and not validated against
        a specific kit. Lumenova is a screening prototype, not a diagnosis.
        <span className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
          <ShieldCheck size={14} aria-hidden /> Model id: sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1 · Roboflow evaluation 3SxfYc5WncvYDt72sPhZ
        </span>
      </Notice>
    </div>
  );
}
