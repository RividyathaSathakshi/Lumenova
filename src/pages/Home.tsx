import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Camera,
  ChartLine,
  Cpu,
  Droplets,
  FlaskConical,
  HardDrive,
  Lock,
  MessageCircle,
  Palette,
  ScanSearch,
  ServerCog,
  Sparkles,
} from 'lucide-react';
import { StripExplorer } from '../components/StripExplorer';
import { Reveal } from '../components/Reveal';

const ease = [0.22, 1, 0.36, 1] as const;

function Hero() {
  return (
    <section className="relative overflow-hidden px-4 pb-16 pt-28 sm:px-6 sm:pt-36 lg:pb-24">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,#EAE5F7,rgba(248,247,252,0))]"
        aria-hidden
      />
      <div className="relative mx-auto max-w-6xl">
        <div className="mx-auto max-w-hero text-center">
          <motion.p
            className="inline-flex items-center gap-2 rounded-full border border-lavender-200 bg-white/70 px-3.5 py-1.5 text-xs font-bold tracking-[0.24em] text-lavender-700"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
          >
            <Sparkles size={14} aria-hidden /> LUMENOVA
          </motion.p>
          <motion.h1
            className="display mt-6"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08, ease }}
          >
            A clearer way to <span className="text-gradient">understand your health.</span>
          </motion.h1>
          <motion.p
            className="lead mx-auto mt-6 max-w-lg"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.16, ease }}
          >
            Explore simple, AI assisted insights from urine and ovulation test strips.
          </motion.p>
          <motion.div
            className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.24, ease }}
          >
            <Link to="/dashboard" className="btn btn-primary btn-lg">
              Explore Lumenova <ArrowRight size={18} aria-hidden />
            </Link>
            <a href="#how-it-works" className="btn btn-secondary btn-lg">
              How it works
            </a>
          </motion.div>
        </div>
        <motion.div
          id="explore"
          className="mt-14 scroll-mt-24 sm:mt-16"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.32, ease }}
        >
          <StripExplorer />
        </motion.div>
      </div>
    </section>
  );
}

function Products() {
  const products = [
    {
      title: 'Urine Strip Analysis',
      body: 'Photograph a dipped strip. Lumenova finds the glucose and ketone pads and reads their colour against a reference chart.',
      to: '/scan/urine',
      cta: 'Start urine test',
      Icon: FlaskConical,
      tint: 'bg-sage-100 text-sage-700',
    },
    {
      title: 'Ovulation Strip Analysis',
      body: 'Photograph an LH test, confirm the control and test lines, and see how dark the test line is compared with the control.',
      to: '/scan/ovulation',
      cta: 'Start ovulation test',
      Icon: Droplets,
      tint: 'bg-lavender-100 text-lavender-700',
    },
  ];
  return (
    <section className="px-4 py-16 sm:px-6 lg:py-24" aria-labelledby="products-title">
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Two simple tools</p>
          <h2 id="products-title" className="h2 mt-3">
            Made for the strips you already use
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {products.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.08}>
              <motion.article
                whileHover={{ y: -4 }}
                transition={{ duration: 0.3, ease }}
                className="card group flex h-full flex-col overflow-hidden"
              >
                <div className="flex flex-1 flex-col p-6 sm:p-8">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${p.tint}`}>
                    <p.Icon size={22} strokeWidth={1.75} aria-hidden />
                  </span>
                  <h3 className="h3 mt-5">{p.title}</h3>
                  <p className="muted mt-2 flex-1">{p.body}</p>
                  <Link to={p.to} className="btn btn-soft mt-6 self-start">
                    {p.cta}
                    <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </div>
              </motion.article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { Icon: Camera, title: 'Capture your test strip', body: 'Follow your kit instructions, then take or upload a clear photo.' },
    { Icon: ScanSearch, title: 'Analyse the visible results', body: 'Lumenova locates the pads or lines and measures their colour.' },
    { Icon: ChartLine, title: 'Understand and track', body: 'Read a plain explanation and follow your readings over time.' },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24" aria-labelledby="how-title">
      <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-white px-6 py-14 shadow-soft sm:px-12">
        <Reveal className="mx-auto max-w-xl text-center">
          <p className="eyebrow">How it works</p>
          <h2 id="how-title" className="h2 mt-3">
            Three calm steps
          </h2>
        </Reveal>
        <ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
          <div className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-gradient-to-r from-lavender-100 via-lavender-300 to-lavender-100 md:block" aria-hidden />
          {steps.map(({ Icon, title, body }, i) => (
            <li key={title} className="relative">
              <Reveal delay={i * 0.1} className="flex flex-col items-center text-center">
                <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-700 ring-8 ring-white">
                  <Icon size={24} strokeWidth={1.75} aria-hidden />
                  <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-lavender-600 text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                </span>
                <h3 className="mt-5 text-base font-semibold">{title}</h3>
                <p className="muted mt-1.5 max-w-xs">{body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Technology() {
  const tech = [
    {
      Icon: Cpu,
      name: 'YOLO26s object detection',
      body: 'A detection model trained on strip photos finds where the glucose and ketone pads are, even on busy backgrounds.',
      tint: 'bg-lavender-100 text-lavender-700',
    },
    {
      Icon: Palette,
      name: 'CIELAB colour analysis',
      body: 'Each pad colour is compared with a reference chart in CIELAB space, which matches how people perceive colour differences.',
      tint: 'bg-sage-100 text-sage-700',
    },
    {
      Icon: MessageCircle,
      name: 'Gemini assisted explanations',
      body: 'Ask questions in English, Kannada or Hindi and get general, easy to read explanations. Never a diagnosis.',
      tint: 'bg-amber-100 text-amber-700',
    },
  ];
  return (
    <section id="technology" className="scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24" aria-labelledby="tech-title">
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Technology</p>
          <h2 id="tech-title" className="h2 mt-3">
            Careful technology, explained simply
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {tech.map(({ Icon, name, body, tint }, i) => (
            <Reveal key={name} delay={i * 0.08}>
              <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.3, ease }} className="card card-pad h-full">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tint}`}>
                  <Icon size={22} strokeWidth={1.75} aria-hidden />
                </span>
                <h3 className="mt-5 text-base font-semibold">{name}</h3>
                <p className="muted mt-2">{body}</p>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  const points = [
    { Icon: HardDrive, title: 'Records stay in your browser', body: 'Results and notes are saved on this device only. No account, and nothing syncs between devices.' },
    { Icon: ServerCog, title: 'Photos are processed, not kept', body: 'When you analyse a urine strip, the photo is sent to our detection model on Roboflow. Questions you ask are sent to Gemini.' },
    { Icon: Lock, title: 'You stay in control', body: 'Export your records or clear everything at any time from Settings & Privacy.' },
  ];
  return (
    <section id="privacy" className="scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24" aria-labelledby="privacy-title">
      <div className="mx-auto grid max-w-6xl gap-10 rounded-[2.5rem] bg-sage-50 px-6 py-14 sm:px-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="eyebrow text-sage-700">Privacy</p>
          <h2 id="privacy-title" className="h2 mt-3">
            Private by default
          </h2>
          <p className="muted mt-4 max-w-sm">
            Lumenova is designed so your health records never leave your device unless you choose to send something.
          </p>
          <Link to="/settings" className="btn btn-secondary mt-6">
            Read the details
          </Link>
        </Reveal>
        <div className="grid gap-4">
          {points.map(({ Icon, title, body }, i) => (
            <Reveal key={title} delay={i * 0.08} className="flex gap-4 rounded-3xl bg-white/80 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
                <Icon size={20} strokeWidth={1.75} aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="muted mt-1">{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="px-4 pb-20 pt-4 sm:px-6">
      <Reveal className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-[2.5rem] bg-gradient-to-br from-lavender-600 to-lavender-700 px-6 py-14 text-center text-white sm:px-12">
        <h2 className="h2 max-w-xl text-white">Ready when your strip is</h2>
        <p className="max-w-md text-sm leading-relaxed text-white/80">
          No signup. Your records stay on this device.
        </p>
        <Link to="/dashboard" className="btn btn-lg bg-white text-lavender-700 hover:bg-lavender-50">
          Explore Lumenova <ArrowRight size={18} aria-hidden />
        </Link>
      </Reveal>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <Products />
      <HowItWorks />
      <Technology />
      <Privacy />
      <FinalCta />
    </>
  );
}
