import StudyText from './studyText';

export default function PracticeScenarios({ scenarios }) {
  if (!scenarios?.length) return <p className="empty-state">Practice questions will appear here.</p>;
  return <ol className="scenario-list">{scenarios.map((item, index) => (
    <li className="scenario-item" key={index}>
      <h3>Practice question {index + 1}</h3>
      <StudyText content={item.scenario ?? ''} />
      <p><strong>{item.question}</strong></p>
      <details><summary>Show solution</summary><StudyText content={item.answer ?? ''} /><StudyText content={item.explanation ?? ''} /></details>
    </li>
  ))}</ol>;
}
