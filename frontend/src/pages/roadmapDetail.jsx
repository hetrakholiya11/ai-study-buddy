import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { aiService } from '../services/aiService';
import useStudyData, { studyError } from '../services/useStudyData';
import Skeleton from '../components/skeleton';

const roadmapsPath = '/dashboard/roadmaps';

function RoadmapPlan({ initial }) {
  const navigate = useNavigate();
  const request = useRef(null);
  const [roadmap, setRoadmap] = useState(initial);
  const [operation, setOperation] = useState('');
  const [error, setError] = useState('');
  const tasks = roadmap.modules.flatMap((module) => module.tasks);
  const finished = tasks.filter((task) => task.completed).length;
  const firstIncomplete = roadmap.modules.find((module) => !module.completed)?.id;
  useEffect(() => () => request.current?.abort(), []);

  async function toggle(moduleId, taskId, completed) {
    if (operation) return;
    setOperation('task');
    setError('');
    try {
      setRoadmap(await aiService.toggleRoadmapTask(roadmap._id, moduleId, taskId, completed));
    } catch (cause) {
      setError(studyError(cause, 'Could not save your progress.'));
    } finally {
      setOperation('');
    }
  }

  async function study(module, type) {
    if (operation || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setOperation(type + module.id);
    setError('');
    const context = [
      'Course: ' + roadmap.title,
      'Module: ' + module.title,
      module.description,
      'Study tasks:',
      ...module.tasks.map((task) => '- ' + task.name),
    ].join('\n');
    try {
      if (type === 'quiz') {
        const quiz = await aiService.generateQuiz({ text: context, subject: module.title, numQuestions: 5, difficulty: 'Medium' }, controller.signal);
        if (!controller.signal.aborted) navigate('/dashboard/quiz?quizId=' + encodeURIComponent(quiz._id));
      } else {
        const chat = await aiService.createChat({ title: module.title.slice(0, 150), notesContext: context, notesName: roadmap.title }, controller.signal);
        if (!controller.signal.aborted) navigate('/dashboard/chat?chatId=' + encodeURIComponent(chat._id));
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(studyError(cause, 'Could not open this study tool.'));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setOperation('');
    }
  }

  async function remove() {
    if (operation || !window.confirm('Delete this roadmap and its saved progress?')) return;
    setOperation('deleting');
    setError('');
    try {
      await aiService.deleteRoadmap(roadmap._id);
      navigate(roadmapsPath, { replace: true });
    } catch (cause) {
      setError(studyError(cause, 'Could not delete the roadmap.'));
      setOperation('');
    }
  }

  return <>
    <header className="page-heading">
      <Link className="text-link" to={roadmapsPath}>All roadmaps</Link>
      <h1>{roadmap.title}</h1><p>{roadmap.timeframe} · {roadmap.modules.length} modules</p>
    </header>
    <section className="panel form-stack roadmap-progress">
      <div className="panel-header"><h2>Study progress</h2><button className="text-link" type="button" disabled={Boolean(operation)} onClick={remove}>Delete roadmap</button></div>
      <label htmlFor="roadmap-progress">{finished} of {tasks.length} tasks complete · {roadmap.progress}%</label>
      <progress id="roadmap-progress" max={100} value={roadmap.progress} />
    </section>
    {error && <p className="form-error dashboard-section" role="alert">{error}</p>}
    <section className="dashboard-section form-stack"><h2>Modules</h2>
      {roadmap.modules.map((module) => (
        <details key={module._id ?? module.id} className="panel roadmap-module" open={module.id === (firstIncomplete ?? roadmap.modules[0].id) ? true : undefined}>
          <summary><strong>{module.title}</strong><span>{module.duration}{module.completed ? ' · Complete' : ''}</span></summary>
          <div className="form-stack study-divider">
            <p>{module.description}</p>
            <fieldset className="roadmap-tasks" disabled={Boolean(operation)}><legend>Study tasks</legend>
              {module.tasks.map((task) => (
                <label className="check-label" key={task._id ?? task.id}>
                  <input type="checkbox" checked={task.completed} onChange={(event) => toggle(module.id, task.id, event.target.checked)} />{task.name}
                </label>
              ))}
            </fieldset>
            <div className="actions">
              <button className="btn btn-primary" type="button" disabled={Boolean(operation)} onClick={() => study(module, 'quiz')}>{operation === 'quiz' + module.id ? 'Generating quiz…' : 'Practice this module'}</button>
              <button className="btn btn-secondary" type="button" disabled={Boolean(operation)} onClick={() => study(module, 'chat')}>{operation === 'chat' + module.id ? 'Opening chat…' : 'Ask about this module'}</button>
            </div>
            {operation === 'quiz' + module.id && <Skeleton label="Generating a module quiz…" variant="quiz" />}
            {operation === 'chat' + module.id && <Skeleton label="Opening a module chat…" variant="chat" />}
          </div>
        </details>
      ))}
    </section>
  </>;
}

export default function RoadmapDetail() {
  const { id } = useParams();
  const loaded = useStudyData(aiService.getRoadmap, id, 'Could not load this roadmap.');
  if (loaded.loading) return <section className="panel reading-panel"><Skeleton label="Loading roadmap…" variant="roadmap" /></section>;
  if (loaded.error) return <section className="panel reading-panel form-stack"><h1>Roadmap unavailable</h1><p role="alert">{loaded.error}</p>
    <div className="actions"><button className="btn btn-secondary" type="button" onClick={loaded.reload}>Retry</button><Link className="text-link" to={roadmapsPath}>All roadmaps</Link></div>
  </section>;
  return <RoadmapPlan key={id} initial={loaded.data} />;
}
