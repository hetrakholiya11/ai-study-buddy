import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { aiService, noteTextBytes } from '../services/aiService';
import { readPreference, writePreference } from '../services/session';
import useStudyData, { studyError } from '../services/useStudyData';
import Skeleton from '../components/skeleton';
import QuizCard from '../components/quizCard';
import MaterialFiles from '../components/materialFiles';
import StudyHistory from '../components/studyHistory';

const pagePath = '/dashboard/quiz';
const quizPath = (id) => pagePath + '?quizId=' + encodeURIComponent(id);
const sources = [
  ['subject', 'Topic'], ['summary', 'Saved summary'], ['text', 'Paste notes'], ['files', 'Upload files'],
];

function QuizForm({ initialSummary, initialSubject, onCreated }) {
  const [source, setSource] = useState(initialSummary ? 'summary' : 'subject');
  const [subject, setSubject] = useState(initialSubject ?? '');
  const [summaryId, setSummaryId] = useState(initialSummary ?? '');
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState('Medium');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const summaries = useStudyData(aiService.getSummaries, source === 'summary' ? '' : null, 'Could not load your summaries.');
  const hasMaterial = { subject: subject.trim(), text: text.trim(), files: files.length, summary: summaries.data?.some((item) => item._id === summaryId) }[source];
  useEffect(() => () => request.current?.abort(), []);

  async function generate(event) {
    event.preventDefault();
    if (!hasMaterial || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setBusy(true);
    const fields = { numQuestions: count, difficulty };
    if (source === 'subject') fields.subject = subject.trim();
    if (source === 'text') fields.text = text.trim();
    if (source === 'files') fields.files = files;
    if (source === 'summary') fields.summaryId = summaryId;
    try {
      const quiz = await aiService.generateQuiz(fields, controller.signal);
      if (!controller.signal.aborted) onCreated(quiz._id);
    } catch (cause) {
      if (!controller.signal.aborted) setError(studyError(cause, 'Could not generate a quiz.'));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <form className="panel form-stack" onSubmit={generate}>
    <h2>Set up a quiz</h2>
    <fieldset className="source-choice" disabled={busy}><legend>Build questions from</legend>
      {sources.map(([value, label]) => <label className="check-label" key={value}><input type="radio" name="quiz-source" checked={source === value} onChange={() => { setSource(value); setError(''); }} />{label}</label>)}
    </fieldset>
    {source === 'subject' && <label>Topic<input value={subject} maxLength={300} readOnly={busy} required onChange={(event) => setSubject(event.target.value)} placeholder="e.g. Cellular respiration" /></label>}
    {source === 'text' && <label>Notes<textarea value={text} rows={7} maxLength={noteTextBytes} readOnly={busy} required onChange={(event) => setText(event.target.value)} /></label>}
    {source === 'files' && <MaterialFiles files={files} onChange={setFiles} disabled={busy} />}
    {source === 'summary' && <div className="form-group">
      {summaries.loading ? <strong>Saved summary</strong> : <label htmlFor="quiz-summary">Saved summary</label>}
      {summaries.loading ? <Skeleton label="Loading summaries…" variant="field" /> : <select id="quiz-summary" value={summaryId} onChange={(event) => setSummaryId(event.target.value)} disabled={busy}>
        <option value="">Choose a summary</option>
        {summaries.data?.map((summary) => <option value={summary._id} key={summary._id}>{summary.title}</option>)}
      </select>}
      {summaries.error && <div><p className="form-error" role="alert">{summaries.error}</p><button type="button" className="text-link" onClick={summaries.reload}>Retry</button></div>}
      {summaries.data?.length === 0 && <Link className="text-link" to="/dashboard/summarizer">Create a summary</Link>}
    </div>}
    <div className="form-columns">
      <div className="form-group"><label htmlFor="quiz-count">Number of questions</label><select id="quiz-count" value={count} disabled={busy} onChange={(event) => setCount(Number(event.target.value))}>{[3, 5, 10].map((value) => <option key={value} value={value}>{value} questions</option>)}</select></div>
      <div className="form-group"><label htmlFor="quiz-difficulty">Difficulty</label><select id="quiz-difficulty" value={difficulty} disabled={busy} onChange={(event) => setDifficulty(event.target.value)}>{['Easy', 'Medium', 'Hard'].map((value) => <option key={value}>{value}</option>)}</select></div>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="btn btn-primary" type="submit" disabled={busy || !hasMaterial}>{busy ? 'Writing questions…' : 'Generate quiz'}</button>
    {busy && <Skeleton label="Writing practice questions…" variant="quiz" />}
  </form>;
}

function loadAnswers(key) {
  try {
    const answers = JSON.parse(readPreference(key));
    return answers && typeof answers === 'object' && !Array.isArray(answers) ? answers : {};
  } catch {
    return {};
  }
}

function QuizAttempt({ quiz, onSubmit, onDelete }) {
  const { user, refreshProfile } = useAuth();
  const key = 'studybuddy.quiz.' + user.id + ':' + quiz._id;
  const [answers, setAnswers] = useState(() => loadAnswers(key));
  const [step, setStep] = useState(0);
  const [replacement, setReplacement] = useState(null);
  const [review, setReview] = useState(false);
  const [operation, setOperation] = useState('');
  const [error, setError] = useState('');
  const focusTarget = useRef(null);
  const current = replacement ?? quiz;
  const { questions } = current;
  const responseSet = Object.fromEntries(Object.entries(answers).filter(([index, answer]) =>
    Number.isInteger(answer) && answer >= 0 && questions[Number(index)]?.options.length > answer,
  ));
  const answered = Object.keys(responseSet).length;
  useEffect(() => { focusTarget.current?.focus({ preventScroll: true }); }, [step, current.completed, review]);

  function choose(value) {
    const next = { ...responseSet, [step]: value };
    setAnswers(next);
    writePreference(key, JSON.stringify(next));
  }

  async function finish() {
    if (operation || (answered < questions.length && !window.confirm('Finish with unanswered questions?'))) return;
    setOperation('submitting');
    setError('');
    try {
      setReplacement(await aiService.submitQuiz(quiz._id, responseSet));
      writePreference(key, null);
      onSubmit();
      refreshProfile().catch(() => {});
    } catch (cause) {
      setError(studyError(cause, 'Could not save your answers. Try submitting again.'));
    } finally {
      setOperation('');
    }
  }

  async function remove() {
    if (operation || !window.confirm('Delete this quiz and any saved result?')) return;
    setOperation('deleting');
    setError('');
    try {
      await aiService.deleteQuiz(quiz._id);
      writePreference(key, null);
      onDelete();
    } catch (cause) {
      setError(studyError(cause, 'Could not delete this quiz.'));
      setOperation('');
    }
  }

  return <section className="panel form-stack" tabIndex={-1} ref={focusTarget} aria-label="Practice quiz">
    <div className="panel-header"><div><h2>{quiz.title}</h2><p className="field-hint">{quiz.difficulty} · {questions.length} questions</p></div>
      <button className="text-link" type="button" disabled={Boolean(operation)} onClick={remove}>Delete quiz</button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {current.completed ? <>
      <p className="quiz-score">{current.score} of {questions.length} correct</p>
      <div className="actions">
        <button className="btn btn-secondary" type="button" onClick={() => setReview(!review)}>{review ? 'Hide answers' : 'Review answers'}</button>
        <Link className="btn btn-secondary" to={pagePath}>New quiz</Link>
      </div>
      {review && questions.map((question, index) => <QuizCard key={question._id ?? index} question={question} position={index + 1} total={questions.length} selected={current.selectedAnswers?.[index]} review />)}
    </> : questions.length > 0 ? <>
      <QuizCard question={questions[step]} position={step + 1} total={questions.length} selected={responseSet[step]} onSelect={choose} disabled={Boolean(operation)} />
      <p className="field-hint">{answered} of {questions.length} answered</p>
      <div className="actions">
        <button className="btn btn-secondary" type="button" onClick={() => setStep(step - 1)} disabled={Boolean(operation) || step === 0}>Previous</button>
        {step < questions.length - 1
          ? <button className="btn btn-primary" type="button" disabled={Boolean(operation)} onClick={() => setStep(step + 1)}>Next question</button>
          : <button className="btn btn-primary" type="button" disabled={Boolean(operation)} onClick={finish}>{operation === 'submitting' ? 'Saving answers…' : 'Finish quiz'}</button>}
        <Link className="text-link" to={pagePath}>Leave quiz</Link>
      </div>
    </> : <p className="form-error" role="alert">This saved quiz has no questions.</p>}
  </section>;
}

function SavedQuiz({ id, onSubmit, onDelete }) {
  const result = useStudyData(aiService.getQuiz, id, 'Could not load this quiz.');
  if (result.loading) return <section className="panel"><Skeleton label="Loading quiz…" variant="quiz" /></section>;
  if (result.error) return <section className="panel form-stack"><p role="alert">{result.error}</p><button className="btn btn-secondary" type="button" onClick={result.reload}>Retry</button></section>;
  return <QuizAttempt quiz={result.data} onSubmit={onSubmit} onDelete={onDelete} />;
}

export default function QuizGenerator() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('quizId');
  const summary = params.get('summaryId');
  const subject = params.get('subject');
  const history = useStudyData(aiService.getQuizzes, '', 'Could not load your quiz history.');
  function open(id) {
    setParams(id ? { quizId: id } : {});
    history.reload();
  }

  return <>
    <header className="page-heading"><h1>Practice quizzes</h1><p>Test what you remember from a topic, saved summary, or set of study notes.</p></header>
    <div className="study-split">
      <StudyHistory title="Quiz history" items={history.data} loading={history.loading} error={history.error} reload={history.reload}
        selected={selected} href={(item) => quizPath(item._id)} details={(item) => item.completed ? item.score + ' of ' + item.questionCount + ' correct' : 'In progress'}
        newAction={<Link className="btn btn-secondary" to={pagePath}>New quiz</Link>} />
      {selected ? <SavedQuiz key={selected} id={selected} onSubmit={history.reload} onDelete={() => open(null)} />
        : <QuizForm key={summary ?? subject ?? 'new'} initialSummary={summary} initialSubject={subject} onCreated={open} />}
    </div>
  </>;
}
