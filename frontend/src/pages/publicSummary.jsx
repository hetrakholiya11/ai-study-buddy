import { useParams } from 'react-router-dom';
import { aiService } from '../services/aiService';
import useStudyData from '../services/useStudyData';
import Skeleton from '../components/skeleton';
import StudyText from '../components/studyText';
import PracticeScenarios from '../components/practiceScenarios';
import SummaryExport from '../components/summaryExport';

export default function PublicSummary() {
  const { id } = useParams();
  const result = useStudyData(aiService.getPublicSummary, id, 'Could not load this shared summary.');
  const summary = result.data;
  return <div className="wrap content-page">
    {result.loading && <section className="panel reading-panel summary-panel"><Skeleton label="Loading shared summary…" /></section>}
    {result.error && <section className="panel reading-panel form-stack"><h1>Shared summary unavailable</h1><p role="alert">{result.error}</p><button className="btn btn-secondary" type="button" onClick={result.reload}>Retry</button></section>}
    {summary && <>
      <header className="page-heading"><h1>{summary.title}</h1><p>Shared study summary</p></header>
      <article className="panel reading-panel form-stack">
        <SummaryExport summary={summary} publicLink />
        <StudyText content={summary.summaryText} />
        {summary.scenarios?.length > 0 && <section className="form-stack study-divider"><h2>Exam scenarios</h2><PracticeScenarios scenarios={summary.scenarios} /></section>}
      </article>
    </>}
  </div>;
}
