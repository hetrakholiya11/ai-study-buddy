import { useState } from 'react';
import API, { requestError } from '../services/api';

const messageLimit = 2000;

export default function Feedback() {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (sending || !message.trim()) return;

    setSending(true);
    setSent(false);
    setError('');
    try {
      const { status, data } = await API.post('/feedback', { message: message.trim() }, { skipAuth: true });
      if (status !== 201 || data?.success !== true) throw new Error('Feedback was not confirmed.');
      setMessage('');
      setSent(true);
    } catch (cause) {
      setError(requestError(cause, 'Could not send your feedback. Your message is still here.'));
    } finally {
      setSending(false);
    }
  }

  return <section className="wrap content-page">
    <header className="page-heading">
      <h1>Feedback</h1>
      <p>Tell us what works for you, what could be clearer, or what you’d like to see in StudyBuddy.</p>
    </header>
    <form className="panel reading-panel form-stack" onSubmit={submit}>
      <div className="form-group">
        <label htmlFor="feedback-message">Your thoughts</label>
        <textarea id="feedback-message" rows={6} maxLength={messageLimit} value={message} readOnly={sending}
          aria-describedby="feedback-hint" required onChange={(event) => { setMessage(event.target.value); setSent(false); setError(''); }} />
        <p id="feedback-hint" className="field-hint">No sign-in required. Up to {messageLimit.toLocaleString()} characters.</p>
      </div>
      {sent && <p className="notice" role="status">Thanks for sharing your feedback.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={sending || !message.trim()}>
        {sending ? 'Sending…' : 'Send feedback'}
      </button>
    </form>
  </section>;
}
