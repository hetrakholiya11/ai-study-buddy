import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/authContext';
import { requestError } from '../services/api';
import { readPreference, writePreference } from '../services/session';
import Skeleton from './skeleton';

export default function AuthForm({ registering = false }) {
  const { user, login, register, loading } = useAuth();
  const { state } = useLocation();
  const navigate = useNavigate();
  const from = state?.from;
  const destination = typeof from === 'string' && /^\/dashboard(?:\/|\?|$)/.test(from) ? from : '/dashboard';
  const [savedEmail] = useState(() => registering ? '' : readPreference('remember_email'));
  const [remember, setRemember] = useState(Boolean(savedEmail));
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) return <Skeleton label="Restoring your session…" variant={registering ? 'register' : 'auth'} layout="wrap auth-page" />;
  if (user) return <Navigate to={destination} replace />;

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    const fields = new FormData(event.currentTarget);
    const name = (fields.get('name') || '').trim();
    const email = fields.get('email').trim();
    const password = fields.get('password');
    if (registering && !name) { setError('Enter your name.'); return; }
    if (registering && password !== fields.get('confirmation')) { setError('The passwords do not match.'); return; }
    if (registering && [...password].length < 12) { setError('Use at least 12 characters for your password.'); return; }
    if (registering && new TextEncoder().encode(password).length > 72) { setError('Use a password of 72 bytes or fewer. Some characters take more than one byte.'); return; }

    setError('');
    setSubmitting(true);
    try {
      if (registering) {
        await register(name, email, password);
      } else {
        await login(email, password);
        writePreference('remember_email', remember ? email : null);
      }
      navigate(destination, { replace: true });
    } catch (cause) {
      setError(requestError(cause, registering ? 'Could not create an account. Try again.' : 'Could not sign in. Try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  const VisibilityIcon = visible ? EyeOff : Eye;
  return (
    <div className="wrap auth-page">
      <div className="auth-intro">
        <h1>{registering ? 'Make room to learn.' : 'Back to the study desk.'}</h1>
        <p>{registering ? 'Keep your study tools and progress together in one workspace.' : 'Sign in to ask questions, review notes, or start a practice quiz.'}</p>
      </div>
      <form className="panel form-stack auth-form" onSubmit={submit}>
        <h2>{registering ? 'Create an account' : 'Sign in'}</h2>
        {registering && <label>Full name<input name="name" autoComplete="name" maxLength={100} required /></label>}
        <label>Email address<input type="text" inputMode="email" name="email" defaultValue={savedEmail} autoComplete="email" maxLength={254} required /></label>
        <div className="form-group">
          <label htmlFor="auth-password">Password</label>
          <div className="password-field">
            <input id="auth-password" type={visible ? 'text' : 'password'} name="password" minLength={registering ? 12 : undefined} aria-describedby={registering ? 'auth-password-hint' : undefined} autoComplete={registering ? 'new-password' : 'current-password'} required />
            <button className="icon-button" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}><VisibilityIcon size={19} /></button>
          </div>
          {registering && <p className="field-hint" id="auth-password-hint">Use at least 12 characters.</p>}
        </div>
        {registering
          ? <label>Confirm password<input type={visible ? 'text' : 'password'} name="confirmation" autoComplete="new-password" required /></label>
          : <label className="check-label"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Remember my email on this device</label>}
        {!registering && <Link className="text-link" to="/forgot-password">Forgot your password?</Link>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={submitting}>{submitting ? (registering ? 'Creating account…' : 'Signing in…') : (registering ? 'Create account' : 'Sign in')}</button>
        <p>{registering ? 'Have an account?' : 'New to StudyBuddy?'} <Link className="text-link" to={registering ? '/login' : '/register'} state={state}>{registering ? 'Sign in' : 'Create an account'}</Link></p>
      </form>
    </div>
  );
}
