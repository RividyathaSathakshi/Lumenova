import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { auth, errorMessage } from '../../lib/api';
import { setSession } from '../../lib/session';
import { PasswordField } from '../../components/PasswordField';
import { Notice } from '../../components/ui';
import { AuthCard } from './AuthLayout';

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await auth.login({ email, password });
      setSession({ status: 'user', user });
      navigate(params.get('next') || '/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Sign in" subtitle="Keep your records in your account and see them on any device.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && <Notice kind="warning">{error}</Notice>}
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy || !email || !password}>
          <LogIn size={18} aria-hidden /> {busy ? 'Signing in' : 'Sign in'}
        </button>
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <Link to="/forgot-password" className="font-semibold text-lavender-700 hover:underline">Forgot password?</Link>
          <Link to="/register" className="font-semibold text-lavender-700 hover:underline">Create an account</Link>
        </div>
      </form>
    </AuthCard>
  );
}
