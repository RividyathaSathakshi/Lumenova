import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Camera, ClipboardPen, FlaskConical, ImageUp, RefreshCw, ScanSearch } from 'lucide-react';
import { Notice, PageHeader, Pill } from '../components/ui';
import { UrineStripArt } from '../components/illustrations';
import { CameraCapture } from '../components/scan/CameraCapture';
import {
  GuideStep,
  PhotoInputs,
  PositioningGuide,
  QualityList,
  ScanningOverlay,
  StepIndicator,
  type PhotoInputsHandle,
} from '../components/scan/ScanParts';
import { assessQuality, loadImage, photoQuality, QUALITY_MESSAGES, snapshot, toCanvas, type QualityIssue } from '../lib/image';
import { analyseUrine, ApiError, NotConnectedError, type UrineDetection } from '../lib/api';
import { analyseDetections } from '../lib/analyse';
import { newId, saveRecord, type UrineRecord } from '../lib/records';
import { findRecorded, SAMPLE_DETECTION, SAMPLE_IMAGE } from '../lib/sample';

type Step = 'guide' | 'review' | 'analysing';
const MAX_SIDE = 1280;
const NOT_FOUND = 'We could not find the glucose and ketone pads. Retake the photo in good light, on a plain white background, with the whole strip in the frame.';
const ANALYSE_STEPS = ['Finding the strip', 'Locating glucose and ketone pads', 'Reading colours in CIELAB'];

export default function UrineScan() {
  const navigate = useNavigate();
  const inputs = useRef<PhotoInputsHandle>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [step, setStep] = useState<Step>('guide');
  const [camera, setCamera] = useState(false);
  const [preview, setPreview] = useState('');
  const [issues, setIssues] = useState<QualityIssue[]>([]);
  const [error, setError] = useState<{ text: string; notConnected?: boolean; manual?: boolean } | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [progress, setProgress] = useState(0);

  function acceptPhoto(canvas: HTMLCanvasElement, sample = false) {
    const scaled = canvas.width > MAX_SIDE || canvas.height > MAX_SIDE ? toCanvas(canvas, MAX_SIDE) : canvas;
    canvasRef.current = scaled;
    setPreview(scaled.toDataURL('image/jpeg', 0.9));
    setIssues(sample ? [] : assessQuality(scaled));
    setIsSample(sample);
    setError(null);
    setCamera(false);
    setStep('review');
  }

  async function trySample() {
    try {
      const blob = await fetch(SAMPLE_IMAGE).then((r) => {
        if (!r.ok) throw new Error();
        return r.blob();
      });
      const img = await loadImage(blob);
      const c = toCanvas(img, MAX_SIDE);
      URL.revokeObjectURL(img.src);
      acceptPhoto(c, true);
    } catch {
      setError({ text: 'We could not load the sample strip. Please try again.' });
    }
  }

  async function analyse() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setError(null);
    setStep('analysing');
    setProgress(0);
    const timer = window.setInterval(() => setProgress((p) => Math.min(p + 1, ANALYSE_STEPS.length - 1)), 900);

    let data: UrineDetection;
    try {
      if (isSample) {
        await new Promise((r) => setTimeout(r, 2200));
        data = SAMPLE_DETECTION;
      } else {
        // Keep the progress animation readable even when the reply is fast.
        const blob = await (await fetch(preview)).blob();
        [data] = await Promise.all([analyseUrine(blob), new Promise((r) => setTimeout(r, 1200))]);
      }
    } catch (e) {
      window.clearInterval(timer);
      setStep('review');
      const known = e instanceof NotConnectedError ? await findRecorded(canvas) : null;
      if (known) {
        window.clearInterval(timer);
        setProgress(ANALYSE_STEPS.length);
        return finish(known, true);
      }
      if (e instanceof NotConnectedError) {
        setError({
          text: 'Live strip analysis is not connected on this site yet, so new photos cannot be read here. You can still try the sample strip or enter your reading manually.',
          notConnected: true,
        });
      } else if (e instanceof ApiError && e.code === 'roboflow_not_configured') {
        setError({
          text: 'The Lumenova server is running, but strip detection is not configured yet (no Roboflow API key). You can try the sample strip or enter your reading manually.',
          notConnected: true,
        });
      } else {
        setError({ text: e instanceof ApiError ? e.message : 'We could not reach the analysis service. Check your connection and try again.' });
      }
      return;
    }
    window.clearInterval(timer);
    setProgress(ANALYSE_STEPS.length);
    finish(data, false);
  }

  function finish(data: UrineDetection, preAnalysed: boolean) {
    const canvas = canvasRef.current!;
    const result = analyseDetections(canvas, data);
    if (result.readings.length === 0) {
      setStep('review');
      const low = Object.values(data.low_confidence_pads ?? {});
      setError({
        text: low.length
          ? `The model was not sure it found the pads (best detection confidence ${Math.round(Math.max(...low) * 100)}%, needed ${Math.round((data.min_pad_confidence ?? 0.5) * 100)}%). Retake the photo in good light on a plain white background, or enter your reading manually.`
          : `${NOT_FOUND} You can also enter your reading manually.`,
        manual: true,
      });
      return;
    }
    const q = photoQuality(canvas);

    const record: UrineRecord = {
      id: isSample ? 'sample' : newId(),
      type: 'urine',
      method: 'camera',
      createdAt: new Date().toISOString(),
      model: (data.model.fallback_used ? `${data.model.used} (backup model)` : data.model.used ?? data.model.id) + (preAnalysed ? ' · pre-analysed demo photo' : ''),
      quality: isSample
        ? undefined
        : data.quality ?? { width: canvas.width, height: canvas.height, brightness: Math.round(q.brightness * 10) / 10, sharpness: Math.round(q.sharpness * 10) / 10, clipped_share: Math.round(q.clippedShare * 1000) / 1000, issues },
      image: snapshot(canvas, 640, 0.75),
      boxes: result.boxes,
      readings: result.readings,
    };

    if (isSample) {
      navigate('/results/sample', { state: { record } });
      return;
    }
    const stored = saveRecord(record);
    navigate(`/results/${record.id}`, { state: { fresh: true, storageFailed: !stored } });
  }

  const stepIndex = step === 'guide' ? 0 : step === 'review' ? 1 : 2;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Scan · Urine test" title="Urine strip analysis">
        A short guide first, then your photo.
      </PageHeader>
      <StepIndicator steps={['Prepare', 'Photo check', 'Analyse']} current={stepIndex} />

      <PhotoInputs ref={inputs} onPicked={(c) => acceptPhoto(c)} onError={(t) => setError({ text: t })} maxSide={MAX_SIDE} />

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
                <GuideStep index={1} title="Follow your kit instructions">
                  Dip and read the strip exactly as your kit describes. Timing differs between brands, often between
                  30 seconds and 2 minutes for different pads.
                </GuideStep>
                <GuideStep index={2} title="Lay it flat on white paper">
                  Place the strip pads up on plain white paper. Blot extra urine on the edge first.
                </GuideStep>
                <GuideStep index={3} title="Use bright, even light">
                  Daylight or a bright room works best. Avoid shadows, coloured light and flash glare.
                </GuideStep>
                <GuideStep index={4} title="Show the whole strip">
                  Hold the phone directly above, so every pad is visible inside the guide frame.
                </GuideStep>
              </ol>
              <Notice title="What the camera reads">
                Camera detection currently supports the <strong>glucose</strong> and <strong>ketone</strong> pads
                only. You can add other pads, like protein or pH, by hand on the result page.
              </Notice>
              {error && <Notice kind="warning">{error.text}</Notice>}
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setCamera(true)}>
                  <Camera size={18} aria-hidden /> Open camera
                </button>
                <button type="button" className="btn btn-secondary btn-lg" onClick={() => inputs.current?.openUpload()}>
                  <ImageUp size={18} aria-hidden /> Upload a photo
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                <Link to="/scan/manual" className="btn btn-ghost btn-sm">
                  <ClipboardPen size={16} aria-hidden /> Enter results manually instead
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={trySample}>
                  <FlaskConical size={16} aria-hidden /> Try a sample photo (not saved)
                </button>
              </div>
            </div>
            <PositioningGuide caption="Keep the strip straight and fully inside the dashed frame, with the pads facing the camera.">
              <UrineStripArt className="w-full" title="Strip placed inside the frame" />
            </PositioningGuide>
          </motion.section>
        )}

        {step === 'review' && (
          <motion.section
            key="review"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid gap-6 lg:grid-cols-[1.3fr_1fr]"
          >
            <div className="overflow-hidden rounded-3xl bg-white shadow-soft">
              <img src={preview} alt="Your strip photo" className="max-h-[65vh] w-full object-contain" />
            </div>
            <div className="flex flex-col gap-5">
              <div>
                <h2 className="h3">Photo check</h2>
                <p className="muted mt-1">
                  {isSample
                    ? 'This is a real strip photo from the Lumenova dataset. Sample results are not saved.'
                    : 'We check light and sharpness on your phone before anything is sent.'}
                </p>
                {isSample && <Pill className="mt-3">Sample photo</Pill>}
              </div>
              {!isSample && <QualityList issues={issues} />}
              {issues.length > 0 && (
                <Notice kind="warning" title="This photo may not read well">
                  {issues.map((i) => QUALITY_MESSAGES[i]).join(' ')}
                </Notice>
              )}
              {error && (
                <Notice
                  kind="warning"
                  action={
                    error.notConnected || error.manual ? (
                      <div className="flex flex-wrap gap-2">
                        {error.notConnected && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={trySample}>
                            Try the sample
                          </button>
                        )}
                        <Link to="/scan/manual" className="btn btn-secondary btn-sm">
                          Enter manually
                        </Link>
                      </div>
                    ) : undefined
                  }
                >
                  {error.text}
                </Notice>
              )}
              <div className="flex flex-col gap-3">
                <button type="button" className="btn btn-primary btn-lg" onClick={analyse}>
                  <ScanSearch size={18} aria-hidden /> {issues.length ? 'Analyse anyway' : 'Analyse'}
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" className="btn btn-secondary" onClick={() => setCamera(true)}>
                    <RefreshCw size={16} aria-hidden /> Retake
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => inputs.current?.openUpload()}>
                    <ImageUp size={16} aria-hidden /> Upload
                  </button>
                </div>
                <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setStep('guide')}>
                  <ArrowLeft size={14} aria-hidden /> Back to guide
                </button>
              </div>
            </div>
          </motion.section>
        )}

        {step === 'analysing' && (
          <motion.section
            key="analysing"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="mx-auto w-full max-w-xl"
          >
            <ScanningOverlay src={preview} steps={ANALYSE_STEPS} current={progress} />
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {camera && (
          <CameraCapture
            guide="urine"
            onCapture={(c) => acceptPhoto(c)}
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

