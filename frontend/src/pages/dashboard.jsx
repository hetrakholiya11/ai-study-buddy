import { CalendarDays, Clock, ListChecks, Notebook } from 'lucide-react';
import { useAuth } from '../context/authContext';
import FeatureCards from '../components/featureCard';

export default function Dashboard() {
  const { user } = useAuth();
  const stats = [
    ['Quizzes finished', user.quizzesCompleted ?? 0, ListChecks],
    ['Summaries created', user.summariesGenerated ?? 0, Notebook],
    ['Study streak (days)', user.studyStreak ?? 0, CalendarDays],
    ['Study time (minutes)', user.studyMinutes ?? 0, Clock],
  ];
  return <>
    <header className="dashboard-banner">
      <p className="eyebrow">{new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date())}</p>
      <h1>Hello, {user.name.trim().split(/\s+/)[0]}.</h1>
      <p>What would you like to study today?</p>
    </header>
    <section className="dashboard-section">
      <h2>Study tools</h2>
      <FeatureCards />
    </section>
    <section className="dashboard-section"><h2>Your progress</h2><dl className="stats-grid">{stats.map(([label, value, Icon]) => <div key={label}><dt><Icon size={18} aria-hidden="true" />{label}</dt><dd>{value}</dd></div>)}</dl></section>
  </>;
}
