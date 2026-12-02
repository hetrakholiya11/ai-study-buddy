import { useEffect } from 'react';
import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import PublicLayout from './layouts/publicLayout';
import DashboardLayout from './layouts/dashboardLayout';
import ProtectedRoute from './components/protectedRoute';
import Home from './pages/home';
import About from './pages/about';
import Feedback from './pages/feedback';
import Login from './pages/login';
import Register from './pages/register';
import Dashboard from './pages/dashboard';
import AIChat from './pages/aiChat';
import NotesSummarizer from './pages/notesSummarizer';
import QuizGenerator from './pages/quizGenerator';
import Profile from './pages/profile';
import PublicSummary from './pages/publicSummary';
import Roadmaps from './pages/roadmaps';
import RoadmapDetail from './pages/roadmapDetail';
import PasswordReset from './pages/passwordReset';
import { wakeBackend } from './services/api';

const titles = {
  '/': 'Your AI study workspace',
  '/about': 'About',
  '/feedback': 'Feedback',
  '/login': 'Sign in',
  '/register': 'Create an account',
  '/forgot-password': 'Reset your password',
  '/reset-password': 'Choose a new password',
  '/dashboard': 'Workspace',
  '/dashboard/chat': 'AI chat',
  '/dashboard/summarizer': 'Notes summarizer',
  '/dashboard/quiz': 'Practice quizzes',
  '/dashboard/profile': 'Profile',
  '/dashboard/roadmaps': 'Study roadmaps',
};

function MissingPage() {
  return <div className="wrap content-page page-heading"><h1>Page not found</h1><p>Check the address or return to the home page.</p><Link className="btn btn-primary" to="/">Go home</Link></div>;
}

export default function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    void wakeBackend();
  }, []);

  useEffect(() => {
    const route = pathname.replace(/\/$/, '') || '/';
    const detailTitle = route.startsWith('/dashboard/roadmaps/') ? 'Study roadmap' :
      route.startsWith('/share/notes/') ? 'Shared summary' : 'Page not found';
    document.title = (titles[route] || detailTitle) + ' | StudyBuddy';
    window.scrollTo(0, 0);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <Routes>
      <Route path="/" element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="feedback" element={<Feedback />} />
        <Route path="contact" element={<Navigate to="/feedback" replace />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<PasswordReset key="request" />} />
        <Route path="reset-password" element={<PasswordReset key="confirm" confirming />} />
        <Route path="share/notes/:id" element={<PublicSummary />} />
        <Route path="*" element={<MissingPage />} />
      </Route>
      <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="chat" element={<AIChat />} />
        <Route path="summarizer" element={<NotesSummarizer />} />
        <Route path="quiz" element={<QuizGenerator />} />
        <Route path="profile" element={<Profile />} />
        <Route path="roadmaps" element={<Roadmaps />} />
        <Route path="roadmaps/:id" element={<RoadmapDetail />} />
        <Route path="*" element={<MissingPage />} />
      </Route>
    </Routes>
  );
}
