import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/sidebar';
import { useAuth } from '../context/authContext';
import { readPreference, writePreference } from '../services/session';

export default function DashboardLayout() {
  const { user, updateStats } = useAuth();
  const accountId = user.id;

  useEffect(() => {
    const key = 'studybuddy.lastStudyDate.' + accountId;
    let updatingStreak = false;
    let running = true;
    let activeMilliseconds = 0;
    let activeSince = document.hidden ? null : performance.now();

    function updateStreak() {
      const now = new Date();
      const today = now.toDateString();
      const previous = readPreference(key);
      if (updatingStreak || previous === today) return;
      now.setDate(now.getDate() - 1);
      updatingStreak = true;
      updateStats((profile) => ({
        studyStreak: previous === now.toDateString() ? (profile.studyStreak || 0) + 1 : 1,
      })).then((saved) => { if (saved) writePreference(key, today); })
        .catch(() => {}).finally(() => { updatingStreak = false; });
    }

    function accountForTime() {
      const now = performance.now();
      if (activeSince !== null) activeMilliseconds += now - activeSince;
      activeSince = document.hidden ? null : now;
      const minutes = Math.floor(activeMilliseconds / 60_000);
      if (!minutes) return;
      activeMilliseconds -= minutes * 60_000;
      updateStats((profile) => ({ studyMinutes: (profile.studyMinutes || 0) + minutes }))
        .catch(() => { if (running) activeMilliseconds += minutes * 60_000; });
    }

    function tick() {
      accountForTime();
      if (!document.hidden) updateStreak();
    }

    // Wait until the effect is mounted, including React's development remount.
    const initial = setTimeout(tick, 0);
    const interval = setInterval(tick, 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      running = false;
      clearTimeout(initial);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [accountId, updateStats]);

  return <div className="workspace"><a className="skip-link" href="#main-content">Skip to content</a><Sidebar /><main id="main-content" className="workspace-main" tabIndex={-1}><Outlet /></main></div>;
}
