import { Link } from 'react-router-dom';
import { MessagesSquare, Notebook, ListChecks, Route } from 'lucide-react';

const tools = [
  { title: 'AI chat', description: 'Ask a question, untangle a concept, or work through an example at your own pace.', link: '/dashboard/chat', icon: MessagesSquare, tone: 'blue' },
  { title: 'Notes summarizer', description: 'Turn lecture notes or a PDF into a shorter guide you can revisit before class.', link: '/dashboard/summarizer', icon: Notebook, tone: 'coral' },
  { title: 'Practice quizzes', description: 'Choose a topic, test your recall, and read the reasoning behind each answer.', link: '/dashboard/quiz', icon: ListChecks, tone: 'gold' },
  { title: 'Study roadmaps', description: 'Turn a syllabus into a plan and track your progress one task at a time.', link: '/dashboard/roadmaps', icon: Route, tone: 'blue' },
];

export default function FeatureCards() {
  return <div className="tool-grid">{tools.map(({ title, description, link, icon: Icon, tone }) => (
    <Link className={'tool-card tone-' + tone} to={link} key={link}>
      <span className="tool-icon"><Icon size={23} aria-hidden="true" /></span>
      <h3>{title}</h3><p>{description}</p>
    </Link>
  ))}</div>;
}
