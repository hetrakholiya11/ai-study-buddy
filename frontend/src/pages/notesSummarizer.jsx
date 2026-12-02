import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { aiService, noteTextBytes } from '../services/aiService';
import useStudyData, { studyError } from '../services/useStudyData';
import StudyText from '../components/studyText';
import Skeleton from '../components/skeleton';
import MaterialFiles from '../components/materialFiles';
import StudyHistory from '../components/studyHistory';
import PracticeScenarios from '../components/practiceScenarios';
import SummaryExport from '../components/summaryExport';

const pagePath = '/dashboard/summarizer';
const summaryPath = (id) => pagePath + '?summaryId=' + encodeURIComponent(id);

function NotesForm({ onCreated }) {
  const { refreshProfile } = useAuth();
  const request = useRef(null);
  const [source, setSource] = useState('text');
  const [files, setFiles] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => () => request.current?.abort(), []);

  async function summarize(event) {
    event.preventDefault();
    if (request.current || (source === 'files' ? !files.length : !text.trim())) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setBusy(true);
    try {
      const summary = await aiService.summarizeNotes(source === 'files' ? files : [], source === 'text' ? text.trim() : '', controller.signal);
      if (!controller.signal.aborted) {
        refreshProfile().catch(() => {});
        onCreated(summary._id);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(studyError(cause, 'Could not summarize these notes. Try again or use a different file.'));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <form className="panel form-stack" onSubmit={summarize}>
    <h2>Your notes</h2>
    <fieldset className="source-choice" disabled={busy}><legend>Choose a source</legend>
      <label className="check-label"><input type="radio" name="notes-source" checked={source === 'text'} onChange={() => setSource('text')} />Paste text</label>
      <label className="check-label"><input type="radio" name="notes-source" checked={source === 'files'} onChange={() => setSource('files')} />Upload files</label>
    </fieldset>
    {source === 'text'
      ? <label>Notes<textarea rows={9} maxLength={noteTextBytes} readOnly={busy} value={text} onChange={(event) => setText(event.target.value)} placeholder="Paste the notes you want to review." /></label>
      : <MaterialFiles files={files} onChange={setFiles} disabled={busy} />}
    <p className="field-hint">Google Gemini processes your notes. Remove names, grades, and other personal information before sharing.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="btn btn-primary" type="submit" disabled={busy || (source === 'files' ? !files.length : !text.trim())}>{busy ? 'Summarizing…' : 'Summarize notes'}</button>
    {busy && <Skeleton label="Summarizing your notes…" />}
  </form>;
}

function SavedSummary({ id, onChanged, onRemoved }) {
  const stored = useStudyData(aiService.getSummary, id, 'Could not load this summary.');
  const [replacement, setReplacement] = useState(null);
  const [view, setView] = useState('summary');
  const [operation, setOperation] = useState('');
  const [error, setError] = useState('');
  const [shareStatus, setShareStatus] = useState('');
  const request = useRef(null);
  const summary = replacement ?? stored.data;
  const sharePath = '/share/notes/' + encodeURIComponent(id);
  const shareUrl = new URL(sharePath, window.location.origin).href;
  useEffect(() => () => request.current?.abort(), []);

  async function generateScenarios() {
    if (operation || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setOperation('scenarios');
    setError('');
    setShareStatus('');
    try {
      const updated = await aiService.generateScenarios(id, controller.signal);
      if (!controller.signal.aborted) { setReplacement(updated); onChanged(); }
    } catch (cause) {
      if (!controller.signal.aborted) setError(studyError(cause, 'Could not generate practice scenarios.'));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setOperation('');
    }
  }

  async function share(shared) {
    if (operation || (shared && !window.confirm('Make this summary and its practice scenarios visible to anyone with the link?'))) return;
    setOperation('sharing');
    setError('');
    setShareStatus('');
    try {
      setReplacement(await aiService.shareSummary(id, shared));
      onChanged();
      setShareStatus(shared ? 'Sharing enabled. Copy the link below.' : 'Sharing disabled.');
    } catch (cause) {
      setError(studyError(cause, 'Could not change sharing settings.'));
    } finally {
      setOperation('');
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus('Link copied.');
    } catch {
      setShareStatus('Select and copy the link below.');
    }
  }

  async function remove() {
    if (operation || !window.confirm('Delete this summary and its linked chat?')) return;
    setError('');
    setOperation('deleting');
    try {
      await aiService.deleteSummary(id);
      onRemoved();
    } catch (cause) {
      setError(studyError(cause, 'Could not delete this summary.'));
      setOperation('');
    }
  }

  if (stored.loading) return <section className="panel summary-panel"><Skeleton label="Loading summary…" /></section>;
  if (stored.error) return <section className="panel form-stack"><p role="alert">{stored.error}</p><button className="btn btn-secondary" onClick={stored.reload} type="button">Retry</button></section>;
  if (!summary) return null;

  return <section className="panel form-stack summary-panel">
    <div>
      <h2>{summary.title}</h2>
      {summary.createdAt && <p className="field-hint">{new Date(summary.createdAt).toLocaleDateString()}</p>}
    </div>
    <div className="actions">
      {summary.chatId && <Link className="btn btn-secondary" to={'/dashboard/chat?chatId=' + encodeURIComponent(summary.chatId)}>Ask about these notes</Link>}
      <Link className="btn btn-secondary" to={'/dashboard/quiz?summaryId=' + encodeURIComponent(id)}>Practice with a quiz</Link>
      <button className="text-link" type="button" disabled={Boolean(operation)} onClick={remove}>Delete summary</button>
    </div>
    <div className="actions study-switch" role="group" aria-label="Summary views">
      <button className="btn btn-secondary" type="button" aria-pressed={view === 'summary'} onClick={() => setView('summary')}>Study summary</button>
      <button className="btn btn-secondary" type="button" aria-pressed={view === 'scenarios'} onClick={() => setView('scenarios')}>Exam scenarios</button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {view === 'summary' ? <StudyText content={summary.summaryText} /> : <div className="form-stack">
      {operation === 'scenarios'
        ? <Skeleton label="Generating exam scenarios…" variant="scenarios" />
        : <PracticeScenarios scenarios={summary.scenarios} />}
      <button className="btn btn-primary" type="button" disabled={Boolean(operation)} onClick={generateScenarios}>
        {operation === 'scenarios' ? 'Generating scenarios…' : summary.scenarios?.length ? 'Generate new scenarios' : 'Generate scenarios'}
      </button>
      {summary.shared && <p className="field-hint">Generating new scenarios turns off the existing public link until you share again.</p>}
    </div>}
    <div className="study-divider form-stack">
      <SummaryExport key={id} summary={summary} />
      <div className="actions">
        <button className="btn btn-secondary" type="button" disabled={Boolean(operation)} onClick={() => share(!summary.shared)}>{summary.shared ? 'Stop sharing' : 'Create share link'}</button>
        {summary.shared && <button className="btn btn-secondary" type="button" onClick={copyLink}>Copy link</button>}
      </div>
      {summary.shared && <label>Public link
        <input value={shareUrl} readOnly onFocus={(event) => event.target.select()} />
        <span className="field-hint">Anyone with the link can view the summary and its current scenarios.</span>
      </label>}
      <div role="status">{shareStatus && <p className="notice">{shareStatus}</p>}</div>
    </div>
  </section>;
}

export default function NotesSummarizer() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('summaryId');
  const history = useStudyData(aiService.getSummaries, '', 'Could not load your saved summaries.');
  function open(id) {
    setParams(id ? { summaryId: id } : {});
    history.reload();
  }

  return <>
    <header className="page-heading"><h1>Notes summarizer</h1><p>Turn study material into a guide, then practice with exam-style scenarios.</p></header>
    <div className="study-split">
      <StudyHistory title="Saved summaries" items={history.data} loading={history.loading} error={history.error} reload={history.reload}
        selected={selected} href={(item) => summaryPath(item._id)} details={(item) => new Date(item.createdAt).toLocaleDateString()}
        newAction={<Link className="btn btn-secondary" to={pagePath}>New summary</Link>} />
      {selected ? <SavedSummary key={selected} id={selected} onChanged={history.reload} onRemoved={() => open(null)} /> : <NotesForm onCreated={open} />}
    </div>
  </>;
}
