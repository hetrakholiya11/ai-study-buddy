import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { aiService, noteTextBytes } from '../services/aiService';
import useStudyData, { studyError } from '../services/useStudyData';
import Skeleton from '../components/skeleton';
import MaterialFiles from '../components/materialFiles';
import StudyHistory from '../components/studyHistory';

const roadmapsPath = '/dashboard/roadmaps';

export default function Roadmaps() {
  const navigate = useNavigate();
  const history = useStudyData(aiService.getRoadmaps, '', 'Could not load your roadmaps.');
  const [files, setFiles] = useState([]);
  const [text, setText] = useState('');
  const [source, setSource] = useState('text');
  const [timeframe, setTimeframe] = useState('4 Weeks');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const ready = source === 'text' ? Boolean(text.trim()) : files.length > 0;

  async function generate(event) {
    event.preventDefault();
    if (request.current || !ready) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const roadmap = await aiService.generateRoadmap({
        timeframe,
        ...(source === 'text' ? { text: text.trim() } : { files }),
      }, controller.signal);
      if (!controller.signal.aborted) navigate(roadmapsPath + '/' + encodeURIComponent(roadmap._id));
    } catch (cause) {
      if (!controller.signal.aborted) setError(studyError(cause, 'Could not generate a roadmap.'));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <>
    <header className="page-heading"><h1>Study roadmaps</h1><p>Break a syllabus into modules and work through the tasks at your own pace.</p></header>
    <div className="study-split">
      <StudyHistory title="Saved roadmaps" items={history.data} loading={history.loading} error={history.error} reload={history.reload}
        href={(item) => roadmapsPath + '/' + encodeURIComponent(item._id)} details={(item) => item.timeframe + ' · ' + item.progress + '% complete'} />
      <form className="panel form-stack" onSubmit={generate}>
        <h2>Build a study plan</h2>
        <fieldset className="source-choice" disabled={busy}><legend>Syllabus source</legend>
          <label className="check-label"><input type="radio" name="syllabus-source" checked={source === 'text'} onChange={() => setSource('text')} />Paste syllabus</label>
          <label className="check-label"><input type="radio" name="syllabus-source" checked={source === 'file'} onChange={() => setSource('file')} />Upload a file</label>
        </fieldset>
        {source === 'text'
          ? <label>Syllabus<textarea rows={9} maxLength={noteTextBytes} readOnly={busy} value={text} onChange={(event) => setText(event.target.value)} required /></label>
          : <MaterialFiles files={files} onChange={setFiles} maxFiles={1} disabled={busy} />}
        <div className="form-group"><label htmlFor="roadmap-timeframe">Study timeframe</label>
          <select id="roadmap-timeframe" value={timeframe} disabled={busy} onChange={(event) => setTimeframe(event.target.value)}>
            {['4 Weeks', '8 Weeks', '12 Weeks', 'Self-Paced'].map((value) => <option key={value}>{value}</option>)}
          </select>
        </div>
        <p className="field-hint">Google Gemini processes your syllabus. Remove personal information before sharing it.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy || !ready}>{busy ? 'Organizing your plan…' : 'Generate roadmap'}</button>
        <Link className="text-link" to="/dashboard">Back to workspace</Link>
        {busy && <Skeleton label="Organizing your study plan…" variant="roadmap" />}
      </form>
    </div>
  </>;
}
