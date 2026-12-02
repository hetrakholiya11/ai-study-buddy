import { useState } from 'react';
import { useAuth } from '../context/authContext';
import { requestError } from '../services/api';

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const name = fields.get('name').trim();
    if (!name) { setError('Enter your name.'); return; }

    setError('');
    setSaving(true);
    try {
      if (await updateProfile({ name, studyGoals: fields.get('studyGoals').trim() })) {
        setSaved(true);
        setEditing(false);
      }
    } catch (cause) {
      setError(requestError(cause, 'Could not save your profile. Your edits are still here.'));
    } finally {
      setSaving(false);
    }
  }

  return <>
    <header className="page-heading"><h1>Profile</h1><p>Manage your name and study goals.</p></header>
    <section className="panel reading-panel">
      {editing ? (
        <form className="form-stack" onSubmit={submit}>
          <h2>Edit profile</h2>
          <label>Full name<input name="name" defaultValue={user.name} autoComplete="name" maxLength={100} required /></label>
          <label>Study goals<textarea name="studyGoals" maxLength={2000} rows={5} defaultValue={user.studyGoals ?? ''} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="actions"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button><button className="btn btn-secondary" type="button" disabled={saving} onClick={() => setEditing(false)}>Cancel</button></div>
        </form>
      ) : (
        <>
          <h2>Account details</h2>
          {saved && <p className="notice" role="status">Profile saved.</p>}
          <dl className="profile-fields">
            <div><dt>Full name</dt><dd>{user.name}</dd></div>
            <div><dt>Email address</dt><dd>{user.email}</dd></div>
            <div><dt>Study goals</dt><dd>{user.studyGoals || 'No goals added yet.'}</dd></div>
            {user.joinedDate && <div><dt>Joined</dt><dd>{user.joinedDate}</dd></div>}
          </dl>
          <button className="btn btn-primary" type="button" onClick={() => { setEditing(true); setError(''); setSaved(false); }}>Edit profile</button>
        </>
      )}
    </section>
  </>;
}
