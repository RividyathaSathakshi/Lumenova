import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { auth, errorMessage } from '../../lib/api';
import { setSession } from '../../lib/session';
import { PasswordField } from '../../components/PasswordField';
import { Notice } from '../../components/ui';
import { AuthCard } from './AuthLayout';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 10) return setError('Use a password of at least 10 characters.');
    setError('');
    try {
      await auth.reset(token, password);
      setSession({ status: 'guest' });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <AuthCard title="Choose a new password">
      {!token ? (
        <Notice kind="warning">This page needs the link from your reset email.</Notice>
      ) : done ? (
        <Notice kind="safety" title="Password changed">You have been signed out everywhere. <Link to="/login" className="font-semibold underline">Sign in</Link> with your new password.</Notice>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 10 characters." />
          {error && <Notice kind="warning">{error}</Notice>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={!password}>
            <KeyRound size={18} aria-hidden /> Save new password
          </button>
        </form>
      )}
    </AuthCard>
  );
}
