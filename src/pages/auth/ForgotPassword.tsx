import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { auth, errorMessage } from '../../lib/api';
import { Notice } from '../../components/ui';
import { AuthCard } from './AuthLayout';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setDone((await auth.forgot(email)).message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Reset your password" subtitle="We will email you a link to choose a new password.">
      {done ? (
        <Notice kind="safety" title="Check your email">{done} The link works for one hour.</Notice>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {error && <Notice kind="warning">{error}</Notice>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy || !email}>
            <Mail size={18} aria-hidden /> {busy ? 'Sending' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="mt-4 text-sm"><Link to="/login" className="font-semibold text-lavender-700 hover:underline">Back to sign in</Link></p>
    </AuthCard>
  );
}
