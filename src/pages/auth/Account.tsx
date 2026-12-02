import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CloudUpload, Download, LogOut, Save, Trash, UserRound } from 'lucide-react';
import { auth, errorMessage, profileApi } from '../../lib/api';
import { setSession, useSession } from '../../lib/session';
import { guestRecords, uploadGuestRecords, useSyncStatus } from '../../lib/records';
import { guestEntries, uploadGuestEntries } from '../../lib/journal';
import { ConfirmDialog, Notice, PageHeader, PageSkeleton } from '../../components/ui';

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Toggle({ checked, onChange, label, children }: { checked: boolean; onChange: (v: boolean) => void; label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-3 rounded-2xl border border-line p-4">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-lavender-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs leading-relaxed text-ink-3">{children}</span>
      </span>
    </label>
  );
}

export default function Account() {
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const sync = useSyncStatus();
  const [name, setName] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (session.status === 'loading') return <PageSkeleton />;
  if (session.status !== 'user') return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  const user = session.user;
  const localCount = guestRecords().length + guestEntries().length;

  async function run(fn: () => Promise<string | void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const m = await fn();
      if (m) setMessage(m);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const patch = (b: Parameters<typeof profileApi.update>[0], done: string) =>
    run(async () => {
      setSession({ status: 'user', user: await profileApi.update(b) });
      return done;
    });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Account" title={user.display_name ? `Hello, ${user.display_name}` : 'Your account'}>
        Signed in as {user.email}.
      </PageHeader>

      {params.get('welcome') && <Notice kind="safety" title="Account created">Your new results will be saved to this account.</Notice>}
      {message && <Notice kind="safety">{message}</Notice>}
      {error && <Notice kind="warning">{error}</Notice>}
      {sync.error && <Notice kind="warning">{sync.error}</Notice>}

      <section className="card card-pad flex flex-col gap-4" aria-labelledby="profile-h">
        <h2 id="profile-h" className="h3 flex items-center gap-2"><UserRound size={18} aria-hidden /> Profile</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="display-name">Name</label>
          <input id="display-name" className="input" maxLength={80} value={name ?? user.display_name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          <button type="button" className="btn btn-secondary" disabled={busy || name === null} onClick={() => patch({ display_name: name ?? '' }, 'Name saved.')}>
            <Save size={16} aria-hidden /> Save
          </button>
        </div>
      </section>

      <section className="card card-pad flex flex-col gap-3" aria-labelledby="consent-h">
        <h2 id="consent-h" className="h3">Consent</h2>
        <Toggle
          checked={user.consent_health_data}
          label="Store my health records in my account"
          onChange={(v) => patch({ consent_health_data: v }, v ? 'Records will be saved to your account.' : 'New records will stay in this browser only.')}
        >
          Test results, calendar and lifestyle entries are saved to your account so you can see them on other devices.
          Turning this off keeps new records in this browser only; it does not delete what is already stored.
        </Toggle>
        <Toggle
          checked={user.consent_images}
          label="Also store strip photos"
          onChange={(v) => patch({ consent_images: v }, v ? 'Strip photos will be stored with your results.' : 'Stored photos were removed from your account.')}
        >
          Off by default. Photos are otherwise kept only on this device (IndexedDB). Turning this off deletes photos
          already stored in your account. Photos are never used for model training.
        </Toggle>
      </section>

      {localCount > 0 && user.consent_health_data && (
        <section className="card card-pad flex flex-col gap-3" aria-labelledby="upload-h">
          <h2 id="upload-h" className="h3">Records on this device</h2>
          <p className="muted">
            This browser has {localCount} record{localCount === 1 ? '' : 's'} and entries saved before you signed in. They
            are not in your account until you upload them.
          </p>
          <button
            type="button"
            className="btn btn-soft self-start"
            disabled={busy}
            onClick={() => run(async () => `Uploaded ${(await uploadGuestRecords()) + (await uploadGuestEntries())} items to your account.`)}
          >
            <CloudUpload size={16} aria-hidden /> Upload to my account
          </button>
        </section>
      )}

      <section className="card card-pad flex flex-col gap-3" aria-labelledby="data-h">
        <h2 id="data-h" className="h3">Your data</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(async () => { download('lumenova-account.json', await profileApi.exportAll()); return 'Export downloaded.'; })}>
            <Download size={16} aria-hidden /> Export everything (JSON)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => run(async () => { await auth.logout(); setSession({ status: 'guest' }); navigate('/dashboard'); })}
          >
            <LogOut size={16} aria-hidden /> Sign out
          </button>
          <button type="button" className="btn btn-secondary text-rose-700" onClick={() => setConfirmDelete(true)}>
            <Trash size={16} aria-hidden /> Delete account
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete your account?"
        confirmLabel="Delete account and data"
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => run(async () => { await profileApi.remove(); setSession({ status: 'guest' }); navigate('/dashboard'); })}
      >
        Your account, results, calendar and lifestyle entries and stored photos are permanently deleted from the server.
        Records kept only in this browser are not affected.
      </ConfirmDialog>
    </div>
  );
}
