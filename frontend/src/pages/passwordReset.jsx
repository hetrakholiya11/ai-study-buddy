import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { authService } from '../services/authService';
import { requestError } from '../services/api';

export default function PasswordReset({ confirming = false }) {
  const { hash } = useLocation();
  const { refreshProfile } = useAuth();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const hasToken = typeof token === 'string' && /^[a-z0-9_-]{43}$/i.test(token);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    const fields = new FormData(event.currentTarget);
    const password = fields.get('password');
    if (confirming && password !== fields.get('confirmPassword')) {
      setError('The passwords do not match.');
      return;
    }
    if (confirming && ([...password].length < 12 || new TextEncoder().encode(password).length > 72)) {
      setError('Use a password with at least 12 characters and at most 72 bytes.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      if (confirming) {
        await authService.resetPassword(token, password);
        refreshProfile().catch(() => {});
        window.history.replaceState(window.history.state, '', window.location.pathname);
      } else {
        await authService.requestPasswordReset(fields.get('email').trim());
      }
      setSent(true);
    } catch (cause) {
      setError(requestError(cause, 'Could not complete the password reset. Try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  const title = confirming ? 'Choose a new password' : 'Reset your password';
  return <div className="wrap auth-page">
    <div className="auth-intro"><h1>{title}</h1>
      <p>{confirming ? 'Use a password you haven’t used before.' : 'Enter your account email to request a password reset link.'}</p>
    </div>
    <section className="panel form-stack">
      {sent ? <>
        <p role="status">{confirming ? 'Your password was changed. Sign in with your new password.' : 'If an account matches that address, you’ll receive a reset link. Check your spam folder if you don’t see it.'}</p>
        <Link className="text-link" to="/login">Back to sign in</Link>
      </> : confirming && !hasToken ? <>
        <p className="form-error" role="alert">This reset link is invalid. Request a new one.</p>
        <Link className="text-link" to="/forgot-password">Request a new link</Link>
      </> : <form className="form-stack" onSubmit={submit}>
        {confirming ? <>
          <label>New password<input type="password" name="password" autoComplete="new-password" minLength={12} required /></label>
          <label>Confirm new password<input type="password" name="confirmPassword" autoComplete="new-password" minLength={12} required /></label>
          <p className="field-hint">Use at least 12 characters.</p>
        </> : <label>Email address<input type="text" inputMode="email" name="email" autoComplete="email" maxLength={254} required /></label>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={submitting}>{submitting ? 'Working…' : confirming ? 'Change password' : 'Send reset link'}</button>
        <Link className="text-link" to={confirming ? '/forgot-password' : '/login'}>{confirming ? 'Request a new link' : 'Back to sign in'}</Link>
      </form>}
    </section>
  </div>;
}
