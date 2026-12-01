import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, ImageUp, X } from 'lucide-react';

type Props = {
  guide: 'urine' | 'ovulation';
  onCapture: (canvas: HTMLCanvasElement) => void;
  onClose: () => void;
  onUploadInstead: () => void;
};

/**
 * Live rear camera with a positioning guide drawn over the preview.
 * Falls back to an explanation when the camera is unavailable or blocked.
 */
export function CameraCapture({ guide, onCapture, onClose, onUploadInstead }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<'starting' | 'live' | 'error'>('starting');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Live camera is not available in this browser. You can take or upload a photo instead.');
        setState('error');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play().catch(() => undefined);
        setState('live');
      } catch (e) {
        const name = (e as DOMException).name;
        setError(
          name === 'NotAllowedError'
            ? 'Camera permission was not given. You can allow it in your browser settings, or upload a photo instead.'
            : 'We could not open the camera. You can upload a photo instead.',
        );
        setState('error');
      }
    }
    start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onCapture(c);
  }

  const frame =
    guide === 'urine'
      ? { w: '86%', h: '18%', label: 'Line up the strip inside the frame, pads facing up' }
      : { w: '80%', h: '24%', label: 'Fit the result window inside the frame so C and T are visible' };

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex flex-col bg-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Camera"
    >
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <p className="text-sm font-semibold">{guide === 'urine' ? 'Urine strip' : 'Ovulation strip'}</p>
        <button type="button" className="btn btn-icon text-white hover:bg-white/10" onClick={onClose} aria-label="Close camera">
          <X size={22} />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" aria-label="Camera preview" />
        {state === 'live' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4">
            <motion.div
              className="rounded-2xl border-2 border-white/90 shadow-[0_0_0_100vmax_rgba(40,51,47,0.45)]"
              style={{ width: frame.w, height: frame.h }}
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            />
            <p className="max-w-xs rounded-full bg-ink/60 px-4 py-2 text-center text-xs font-medium text-white backdrop-blur">
              {frame.label}
            </p>
          </div>
        )}
        {state === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="skeleton h-40 w-64 bg-white/10" aria-label="Starting camera" />
          </div>
        )}
        {state === 'error' && (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <div className="card max-w-sm p-6 text-center">
              <p className="font-semibold">Camera unavailable</p>
              <p className="muted mt-2">{error}</p>
              <button type="button" className="btn btn-primary mt-5" onClick={onUploadInstead}>
                <ImageUp size={18} aria-hidden /> Choose a photo
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-6 px-4 pb-8 pt-5">
        <button type="button" className="btn text-white hover:bg-white/10" onClick={onUploadInstead}>
          <ImageUp size={18} aria-hidden /> Upload
        </button>
        <button
          type="button"
          onClick={capture}
          disabled={state !== 'live'}
          aria-label="Take photo"
          className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-white/80 bg-white transition-transform active:scale-95 disabled:opacity-40"
        >
          <Camera size={26} className="text-lavender-700" aria-hidden />
        </button>
        <span className="w-[88px]" aria-hidden />
      </div>
    </motion.div>
  );
}
