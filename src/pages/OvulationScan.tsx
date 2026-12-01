import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Calculator, Camera, ClipboardPen, Hand, ImageUp, RotateCcw } from 'lucide-react';
import { Notice, PageHeader } from '../components/ui';
import { OvulationStripArt } from '../components/illustrations';
import { CameraCapture } from '../components/scan/CameraCapture';
import { GuideStep, PhotoInputs, PositioningGuide, QualityList, StepIndicator, type PhotoInputsHandle } from '../components/scan/ScanParts';
import { LinePicker, type Marks } from '../components/scan/LinePicker';
import { assessQuality, darknessAt, QUALITY_MESSAGES, snapshot, toCanvas, type QualityIssue } from '../lib/image';
import { categoryFor, PEAK_AT, RISING_AT } from '../lib/ovulation';
import { newId, saveRecord, type OvulationRecord } from '../lib/records';

type Step = 'guide' | 'mark';
const MAX_SIDE = 1600;

export default function OvulationScan() {
  const navigate = useNavigate();
  const inputs = useRef<PhotoInputsHandle>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [step, setStep] = useState<Step>('guide');
  const [camera, setCamera] = useState(false);
  const [preview, setPreview] = useState('');
  const [issues, setIssues] = useState<QualityIssue[]>([]);
  const [marks, setMarks] = useState<Marks>({});
  const [error, setError] = useState('');

  function acceptPhoto(canvas: HTMLCanvasElement) {
    const c = canvas.width > MAX_SIDE || canvas.height > MAX_SIDE ? toCanvas(canvas, MAX_SIDE) : canvas;
    canvasRef.current = c;
    setPreview(c.toDataURL('image/jpeg', 0.9));
    setIssues(assessQuality(c));
    setMarks({});
    setError('');
    setCamera(false);
    setStep('mark');
  }

  const reading = useMemo(() => {
    const canvas = canvasRef.current;
    if (!canvas || !marks.c || !marks.t) return null;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const r = Math.max(3, Math.round(Math.max(canvas.width, canvas.height) * 0.008));
    const c = darknessAt(ctx, marks.c.x * canvas.width, marks.c.y * canvas.height, r);
    const t = darknessAt(ctx, marks.t.x * canvas.width, marks.t.y * canvas.height, r);
    return { c, t, ratio: c > 0 ? t / c : 0 };
  }, [marks]);

  const tooFaint = reading !== null && reading.c < 0.04;

  function save() {
    const canvas = canvasRef.current;
    if (!canvas || !reading || !marks.c || !marks.t) return;
    if (tooFaint) {
      setError('The C marker looks like it is on a blank area. Drag it onto the control line, or retake the photo in better light.');
      return;
    }
    const record: OvulationRecord = {
      id: newId(),
      type: 'ovulation',
      method: 'camera',
      createdAt: new Date().toISOString(),
      c: reading.c,
      t: reading.t,
      ratio: reading.ratio,
      category: categoryFor(reading.ratio),
      image: snapshot(canvas, 640, 0.75),
      marks: { c: marks.c, t: marks.t },
    };
    const stored = saveRecord(record);
    navigate(`/results/${record.id}`, { state: { fresh: true, storageFailed: !stored } });
  }

  const instruction = !marks.c
    ? 'Tap the centre of the C (control) line.'
    : !marks.t
      ? 'Now tap the centre of the T (test) line.'
      : 'Drag either marker to fine tune it, then calculate.';

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Scan · Ovulation test" title="Ovulation strip analysis">
        Compare how dark the test line is with the control line.
      </PageHeader>
      <StepIndicator steps={['Prepare', 'Mark lines', 'Result']} current={step === 'guide' ? 0 : 1} />
      <PhotoInputs ref={inputs} onPicked={acceptPhoto} onError={setError} maxSide={MAX_SIDE} />

      <AnimatePresence mode="wait">
        {step === 'guide' && (
          <motion.section
            key="guide"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid gap-8 lg:grid-cols-[1.2fr_1fr]"
          >
            <div className="card card-pad flex flex-col gap-6">
              <ol className="flex flex-col gap-5">
                <GuideStep index={1} title="Read at the time your kit states">
                  LH tests differ between brands. Check the reading window in your kit leaflet, often 3 to 10 minutes,
                  and do not read it after that time.
                </GuideStep>
                <GuideStep index={2} title="Place it flat and straight">
                  Lay the strip or cassette on white paper in bright, even light, with no shadow across the window.
                </GuideStep>
                <GuideStep index={3} title="Make both lines visible">
                  Fill the frame with the result window so the C (control) and T (test) lines are both clearly visible.
                </GuideStep>
                <GuideStep index={4} title="Confirm the lines">
                  After the photo, you tap each line and can drag the markers to adjust them.
                </GuideStep>
              </ol>
              {error && <Notice kind="warning">{error}</Notice>}
              <div className="flex flex-col gap-3 sm:flex-row">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setCamera(true)}>
                  <Camera size={18} aria-hidden /> Open camera
                </button>
                <button type="button" className="btn btn-secondary btn-lg" onClick={() => inputs.current?.openUpload()}>
                  <ImageUp size={18} aria-hidden /> Upload a photo
                </button>
              </div>
              <Link to="/scan/manual?type=ovulation" className="btn btn-ghost btn-sm self-start">
                <ClipboardPen size={16} aria-hidden /> Enter your result manually instead
              </Link>
              <p className="text-xs leading-relaxed text-ink-3">Ovulation photos are analysed entirely on your phone and are never uploaded.</p>
            </div>
            <PositioningGuide caption="Hold the phone close enough that the result window fills the dashed frame.">
              <OvulationStripArt className="w-full" title="Ovulation strip placed inside the frame" />
            </PositioningGuide>
          </motion.section>
        )}

        {step === 'mark' && (
          <motion.section
            key="mark"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid gap-6 lg:grid-cols-[1.3fr_1fr]"
          >
            <div className="flex flex-col gap-3">
              <p className="flex items-center gap-2 rounded-2xl bg-lavender-50 px-4 py-3 text-sm font-medium text-lavender-700" aria-live="polite">
                <Hand size={18} aria-hidden /> {instruction}
              </p>
              <LinePicker src={preview} marks={marks} onChange={(m) => { setMarks(m); setError(''); }} />
            </div>
            <div className="flex flex-col gap-5">
              <QualityList issues={issues} />
              {issues.length > 0 && <Notice kind="warning">{issues.map((i) => QUALITY_MESSAGES[i]).join(' ')}</Notice>}

              <div className="card card-pad">
                <p className="text-sm font-semibold">Live reading</p>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[
                    ['C darkness', reading?.c.toFixed(2)],
                    ['T darkness', reading?.t.toFixed(2)],
                    ['T/C ratio', reading ? reading.ratio.toFixed(2) : undefined],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-lavender-50 px-2 py-3">
                      <dt className="text-[11px] text-ink-3">{k}</dt>
                      <dd className="mt-1 text-lg font-semibold tabular-nums">{v ?? '·'}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-ink-3">
                  Darkness is the average of one minus luminance in a small square at each marker. Low is below{' '}
                  {RISING_AT}, Rising is {RISING_AT} to {PEAK_AT}, Peak is {PEAK_AT} or above. These cut offs are not
                  clinically validated.
                </p>
              </div>

              {error && <Notice kind="warning">{error}</Notice>}
              <button type="button" className="btn btn-primary btn-lg" disabled={!reading} onClick={save}>
                <Calculator size={18} aria-hidden /> Calculate and save
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" className="btn btn-secondary" disabled={!marks.c} onClick={() => setMarks({})}>
                  <RotateCcw size={16} aria-hidden /> Reset markers
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setCamera(true)}>
                  <Camera size={16} aria-hidden /> Retake
                </button>
              </div>
              <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setStep('guide')}>
                <ArrowLeft size={14} aria-hidden /> Back to guide
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {camera && (
          <CameraCapture
            guide="ovulation"
            onCapture={acceptPhoto}
            onClose={() => setCamera(false)}
            onUploadInstead={() => {
              setCamera(false);
              inputs.current?.openUpload();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
