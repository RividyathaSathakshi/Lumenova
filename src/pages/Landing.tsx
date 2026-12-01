import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CaretDown,
  Drop,
  Lightning,
  LockSimple,
  Gift,
  Sparkle,
  Target,
  Quotes,
} from '@phosphor-icons/react';
import { Reveal } from '../components/Reveal';

function ScanCta({ className = '' }: { className?: string }) {
  return (
    <Link to="/scan" className={`btn btn-primary ${className}`}>
      <Camera size={20} weight="bold" aria-hidden />
      Scan your strip
    </Link>
  );
}

function Hero() {
  return (
    <section className="px-4 pb-20 pt-24 sm:pb-24">
      <div className="mx-auto max-w-hero pt-8 text-center sm:pt-16">
        <p className="caption-2 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-ink-2 animate-fade-up">
          <Sparkle size={14} weight="bold" aria-hidden />
          Free, private, instant
        </p>
        <h1
          className="heading-1 mt-6 text-gradient animate-fade-up"
          style={{ animationDelay: '60ms' }}
        >
          Read your urine test strip with just your phone camera
        </h1>
        <p
          className="body-2 mx-auto mt-6 max-w-xl text-ink-2 animate-fade-up"
          style={{ animationDelay: '120ms' }}
        >
          AI checks glucose and ketones in seconds. Free, no signup, and your data stays on your
          phone.
        </p>
        <div className="mt-8 animate-fade-up" style={{ animationDelay: '180ms' }}>
          <ScanCta />
        </div>
        <StripIllustration />
      </div>
    </section>
  );
}

function StripIllustration() {
  const pads = ['#F2F0E6', '#E9E3C8', '#7FCBC4', '#D98C93', '#F0E7D2', '#E4E4DF', '#EDE7D9'];
  return (
    <div
      className="mx-auto mt-16 flex max-w-sm items-center justify-center animate-fade-up"
      style={{ animationDelay: '240ms' }}
      aria-hidden
    >
      <div className="flex w-full items-center gap-2 rounded-2xl border border-line bg-surface-2 p-3">
        <div className="h-8 w-16 shrink-0 rounded-lg bg-surface-3" />
        {pads.map((c, i) => (
          <div
            key={i}
            className={`h-8 flex-1 rounded-md ${i === 2 || i === 3 ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface-2' : ''}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </div>
  );
}

function ProblemSolution() {
  return (
    <section className="bg-surface-2 px-4 py-20 sm:py-24">
      <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
        <Reveal className="card p-8">
          <p className="caption-2 text-bad">The problem</p>
          <h2 className="heading-5 mt-3">Squinting at a colour chart is guesswork</h2>
          <p className="body-3 mt-3 text-ink-2">
            Strip colours shift with light, the chart is tiny, and the shades between Trace and 1+
            look almost the same. Most people end up unsure what they are looking at.
          </p>
        </Reveal>
        <Reveal className="card p-8" delay={100}>
          <p className="caption-2 text-good">The solution</p>
          <h2 className="heading-5 mt-3">Let your camera do the reading</h2>
          <p className="body-3 mt-3 text-ink-2">
            Lumenova finds the glucose and ketone pads in your photo, measures their exact colour,
            and matches it to the chart the way a lab reader would. You get a clear answer in
            seconds.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

const benefits = [
  {
    Icon: Lightning,
    title: 'Results in seconds',
    body: 'Snap a photo and get your glucose and ketone levels before the strip dries.',
  },
  {
    Icon: LockSimple,
    title: 'Private by design',
    body: 'No account, no tracking. Your history is saved only on this phone.',
  },
  {
    Icon: Gift,
    title: 'Completely free',
    body: 'Use it as often as you need. No subscription, no paywall, no signup.',
  },
];

function Benefits() {
  return (
    <section className="px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-5xl">
        <Reveal className="mx-auto max-w-hero text-center">
          <p className="caption-2 text-ink-3">Why Lumenova</p>
          <h2 className="heading-2 mt-3 text-gradient">Clear answers, zero hassle</h2>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {benefits.map(({ Icon, title, body }, i) => (
            <Reveal key={title} delay={i * 100} className="card h-full p-6">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-2">
                <Icon size={24} weight="bold" aria-hidden />
              </span>
              <h3 className="title-2 mt-6">{title}</h3>
              <p className="body-5 mt-2 text-ink-2">{body}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
  {
    Icon: Drop,
    title: 'Dip',
    body: 'Dip the strip in a fresh urine sample and wait the time printed on the bottle.',
  },
  {
    Icon: Camera,
    title: 'Photo',
    body: 'Lay it flat on white paper in good light and take a photo with Lumenova.',
  },
  {
    Icon: Target,
    title: 'Result',
    body: 'See your glucose and ketone levels, what they mean, and how sure we are.',
  },
];

function HowItWorks() {
  return (
    <section className="bg-surface-2 px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-5xl">
        <Reveal className="mx-auto max-w-hero text-center">
          <p className="caption-2 text-ink-3">How it works</p>
          <h2 className="heading-2 mt-3 text-gradient">Dip, photo, result</h2>
        </Reveal>
        <ol className="mt-12 grid gap-4 sm:grid-cols-3">
          {steps.map(({ Icon, title, body }, i) => (
            <li key={title}>
              <Reveal delay={i * 100} className="card h-full p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-surface">
                    <Icon size={24} weight="bold" aria-hidden />
                  </span>
                  <span className="caption-5 text-ink-4">Step {i + 1}</span>
                </div>
                <h3 className="title-2 mt-6">{title}</h3>
                <p className="body-5 mt-2 text-ink-2">{body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const TAGLINE = ['Your strip already knows.', 'Now your phone can read it.'];

function Word({ word }: { word: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setLit(true);
      return;
    }
    // A word lights up once it passes 60% of the viewport height, and dims again
    // if the reader scrolls back up past it.
    const io = new IntersectionObserver(
      ([entry]) => {
        setLit(entry.isIntersecting || entry.boundingClientRect.top < 0);
      },
      { rootMargin: '0px 0px -40% 0px', threshold: 1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <span
      ref={ref}
      className="inline-block ease-motion"
      style={{ opacity: lit ? 1 : 0.15 }}
    >
      {word}
    </span>
  );
}

function Tagline() {
  return (
    <section className="px-4 py-24 sm:py-24" aria-label="Tagline">
      <p className="heading-2 mx-auto max-w-hero text-center">
        {TAGLINE.map((line, li) => (
          <span key={li} className="block">
            {line.split(' ').map((w, wi) => (
              <span key={wi}>
                <Word word={w} />{' '}
              </span>
            ))}
          </span>
        ))}
      </p>
    </section>
  );
}

function Proof() {
  return (
    <section className="px-4 pb-20 sm:pb-24">
      <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-5">
        <Reveal className="card p-8 md:col-span-3">
          <p className="caption-2 text-ink-3">Proof</p>
          <p className="mt-4 text-6xl font-bold tracking-tight text-gradient sm:text-7xl">99.3%</p>
          <p className="caption-1 mt-1 text-ink-3">mAP50 on held out test photos</p>
          <p className="body-3 mt-6 text-ink-2">
            Our YOLO26 model finds the glucose and ketone pads with 99.3% mAP50 on test photos.
          </p>
        </Reveal>
        <Reveal className="card flex flex-col justify-between p-8 md:col-span-2" delay={100}>
          <Quotes size={32} weight="fill" className="text-ink-4" aria-hidden />
          <blockquote className="body-2 mt-4 text-ink">{'{{testimonial}}'}</blockquote>
        </Reveal>
      </div>
    </section>
  );
}

const faqs = [
  {
    q: 'Is this a diagnosis?',
    a: 'No. Lumenova reads the colour of your strip to help you keep track, but it is not a medical device and cannot diagnose any condition. If a result is flagged, or you feel unwell, please talk to a healthcare professional.',
  },
  {
    q: 'Which strips does it work with?',
    a: 'Standard urine reagent strips that include glucose and ketone pads. Our model works best with common multi pad strips sold in pharmacies.',
  },
  {
    q: 'Do I need to create an account?',
    a: 'No. There is no signup and no login. Open the app, take a photo, and get your result.',
  },
  {
    q: 'Where does my data go?',
    a: 'Your photo is sent securely to our detection model only to find the pads, and Lumenova does not keep it. Your results and history are saved in your browser on this phone, and nowhere else.',
  },
  {
    q: 'How accurate is it?',
    a: 'Our model finds the pads with 99.3% mAP50 on test photos. The colour reading then depends on your photo, so good, even light and a white background matter most.',
  },
  {
    q: 'How do I get the best photo?',
    a: 'Read the strip at the time printed on the bottle. Lay it flat on white paper, use daylight or a bright room, avoid shadows and flash glare, and hold the phone steady above the strip.',
  },
  {
    q: 'Does it cost anything?',
    a: 'No. Lumenova is free to use, as often as you like.',
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const id = `faq-${q.replace(/\W+/g, '')}`;
  return (
    <div className="border-b border-line">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-4 rounded-lg py-6 text-left title-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          {q}
          <CaretDown
            size={20}
            weight="bold"
            aria-hidden
            className="shrink-0 ease-motion"
            style={{ transform: open ? 'rotate(180deg)' : 'none' }}
          />
        </button>
      </h3>
      <div id={id} hidden={!open} className="pb-6">
        <p className="body-3 text-ink-2 animate-fade-up">{a}</p>
      </div>
    </div>
  );
}

function Faq() {
  return (
    <section className="bg-surface-2 px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-hero">
        <Reveal className="text-center">
          <p className="caption-2 text-ink-3">FAQ</p>
          <h2 className="heading-2 mt-3 text-gradient">Questions, answered</h2>
        </Reveal>
        <Reveal className="mt-12 rounded-3xl border border-line bg-surface px-6">
          {faqs.map((f) => (
            <FaqItem key={f.q} {...f} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="px-4 py-20 sm:py-24">
      <Reveal className="mx-auto max-w-hero rounded-3xl bg-ink px-6 py-16 text-center text-surface sm:px-12">
        <h2 className="heading-3">Ready when your strip is</h2>
        <p className="body-3 mx-auto mt-4 max-w-md text-surface/70">
          It takes less than a minute. No signup, no cost.
        </p>
        <Link
          to="/scan"
          className="btn mt-8 bg-surface text-ink focus-visible:ring-surface focus-visible:ring-offset-ink"
        >
          Scan your strip
          <ArrowRight size={20} weight="bold" aria-hidden />
        </Link>
      </Reveal>
    </section>
  );
}

export default function Landing() {
  return (
    <>
      <Hero />
      <ProblemSolution />
      <Benefits />
      <HowItWorks />
      <Tagline />
      <Proof />
      <Faq />
      <FinalCta />
    </>
  );
}
