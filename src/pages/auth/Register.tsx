import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { ApiError, auth, errorMessage } from '../../lib/api';
import { setSession } from '../../lib/session';
import { PasswordField } from '../../components/PasswordField';
import { Notice } from '../../components/ui';
import { AuthCard } from './AuthLayout';

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 10) return setError('Use a password of at least 10 characters.');
    if (!consent) return setError('Please agree to Lumenova storing your health records to create an account.');
    setBusy(true);
    setError('');
    try {
      const user = await auth.register({ email, password, display_name: name, consent_health_data: consent });
      setSession({ status: 'user', user });
      navigate('/account?welcome=1', { replace: true });
    } catch (err) {
      const details = err instanceof ApiError && Array.isArray(err.details) ? (err.details as { message: string }[]).map((d) => d.message).join(' ') : '';
      setError(details || errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Create your account" subtitle="Optional. Without an account, Lumenova keeps everything in this browser.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div>
          <label htmlFor="name" className="label">Name <span className="font-normal text-ink-4">(optional)</span></label>
          <input id="name" className="input" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 10 characters." />
        <label className="flex items-start gap-3 rounded-2xl bg-lavender-50 p-4 text-sm text-ink-2">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-lavender-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            I agree to Lumenova storing my test results, calendar and lifestyle entries in my account. I can export or
            delete them at any time. Photos are only stored if I turn that on separately.
          </span>
        </label>
        {error && <Notice kind="warning">{error}</Notice>}
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy || !email || !password}>
          <UserPlus size={18} aria-hidden /> {busy ? 'Creating account' : 'Create account'}
        </button>
        <p className="text-sm text-ink-3">
          Already have an account? <Link to="/login" className="font-semibold text-lavender-700 hover:underline">Sign in</Link>
        </p>
      </form>
    </AuthCard>
  );
}
