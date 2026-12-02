import { useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutGrid, MessagesSquare, Notebook, ListChecks, UserRound, LogOut, Route, Menu, X } from 'lucide-react';
import { useAuth } from '../context/authContext';
import { Brand } from './navbar';
import ThemeToggle from './themeToggle';

const links = [
  ['', 'Overview', LayoutGrid],
  ['/chat', 'Chat', MessagesSquare],
  ['/summarizer', 'Notes', Notebook],
  ['/quiz', 'Quizzes', ListChecks],
  ['/roadmaps', 'Roadmaps', Route],
  ['/profile', 'Profile', UserRound],
];

export default function Sidebar() {
  const { user, logout, discardSession } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const menu = useRef(null);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setSigningOut(false);
      setSignOutFailed(true);
    }
  }
  return (
    <aside className="workspace-nav" onKeyDown={(event) => {
      if (open && event.key === 'Escape') { setOpen(false); menu.current?.focus(); }
    }}>
      <div className="workspace-brand"><Brand onClick={() => setOpen(false)} /><ThemeToggle /></div>
      <nav id="workspace-links" className={open ? 'is-open' : ''} aria-label="Workspace navigation">{links.map(([path, label, Icon]) => (
        <NavLink end={!path} key={label} to={'/dashboard' + path} onClick={() => setOpen(false)}>
          <Icon size={19} aria-hidden="true" /><span>{label}</span>
        </NavLink>
      ))}</nav>
      <div className="workspace-account">
        <span title={user.name}>{user.name}</span>
        <button className="icon-button workspace-menu" ref={menu} type="button" aria-controls="workspace-links" aria-expanded={open} aria-label={open ? 'Close workspace menu' : 'Open workspace menu'} onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}</button>
        <button className="icon-button" type="button" aria-label={signingOut ? 'Signing out' : 'Sign out'} title="Sign out" disabled={signingOut} onClick={signOut}><LogOut size={18} /></button>
      </div>
      {signOutFailed && <div className="workspace-signout-error form-error">
        <p role="alert">Could not end the server session. Try signing out again or clear this browser’s session.</p>
        <button className="text-link" type="button" onClick={() => { discardSession(); navigate('/login', { replace: true }); }}>Clear browser session</button>
      </div>}
    </aside>
  );
}
