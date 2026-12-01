import { useEffect, useState } from 'react';
import { CircleCheck, CircleDashed, CircleX } from 'lucide-react';
import { getHealth, NotConnectedError, type Health } from '../lib/api';

type State = { kind: 'loading' } | { kind: 'ok'; h: Health } | { kind: 'none' } | { kind: 'offline' };

function Row({ ok, label, detail }: { ok: boolean | null; label: string; detail: string }) {
  const Icon = ok === null ? CircleDashed : ok ? CircleCheck : CircleX;
  return (
    <li className="flex items-start gap-2">
      <Icon size={16} className={`mt-0.5 shrink-0 ${ok ? 'text-sage-600' : ok === null ? 'text-ink-4' : 'text-amber-700'}`} aria-hidden />
      <span>
        <span className="font-semibold text-ink">{label}:</span> {detail}
      </span>
    </li>
  );
}

/** Live status of the backend and its integrations, read from /api/health. */
export function ServerStatus() {
  const [s, setS] = useState<State>({ kind: 'loading' });
  useEffect(() => {
    getHealth()
      .then((h) => setS({ kind: 'ok', h }))
      .catch((e) => setS({ kind: e instanceof NotConnectedError ? 'none' : 'offline' }));
  }, []);

  if (s.kind === 'loading') return <div className="skeleton h-20 w-full" aria-label="Checking server" />;
  if (s.kind !== 'ok')
    return (
      <ul className="flex flex-col gap-1.5 text-sm text-ink-2">
        <Row
          ok={false}
          label="Lumenova server"
          detail={s.kind === 'none' ? 'not part of this site. Everything stays in this browser; strip detection and AI features are unavailable.' : 'could not be reached right now.'}
        />
      </ul>
    );
  const { h } = s;
  return (
    <ul className="flex flex-col gap-1.5 text-sm text-ink-2">
      <Row ok={h.database === 'ok'} label="Server and database" detail={h.database === 'ok' ? 'connected' : 'database unavailable'} />
      <Row ok={h.model.configured} label="Strip detection" detail={`${h.model.id}${h.model.configured ? '' : ' (no Roboflow API key set)'}`} />
      <Row ok={h.gemini.configured} label="AI explanations and chat" detail={`${h.gemini.model}${h.gemini.configured ? '' : ' (no Gemini API key set)'}`} />
      <Row ok={h.email.configured} label="Password reset email" detail={h.email.configured ? 'configured' : 'not configured'} />
    </ul>
  );
}
