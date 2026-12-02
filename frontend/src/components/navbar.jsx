import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/authContext';
import ThemeToggle from './themeToggle';

export function Brand({ onClick }) {
  return <Link className="brand" to="/" onClick={onClick}><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>Study<span>Buddy</span></Link>;
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const close = () => setOpen(false);

  return (
    <header className="topbar" onKeyDown={(event) => {
      if (event.key === 'Escape' && open) {
        close();
        document.getElementById('menu-toggle')?.focus();
      }
    }}>
      <div className="wrap topbar-inner">
        <Brand onClick={close} />
        <nav id="public-menu" className={'topnav' + (open ? ' is-open' : '')} aria-label="Main navigation">
          <NavLink to="/" end onClick={close}>Home</NavLink>
          <NavLink to="/about" onClick={close}>About</NavLink>
          <NavLink to="/feedback" onClick={close}>Feedback</NavLink>
          {!user && <NavLink to="/login" className="mobile-signin" onClick={close}>Sign in</NavLink>}
          <NavLink to={user ? '/dashboard' : '/register'} className="mobile-cta" onClick={close}>{user ? 'Workspace' : 'Get started'}</NavLink>
        </nav>
        <div className="nav-actions">
          <ThemeToggle />
          {!user && <Link className="desktop-signin" to="/login">Sign in</Link>}
          <Link className="btn btn-primary nav-cta" to={user ? '/dashboard' : '/register'} onClick={close}>{user ? 'Workspace' : 'Get started'}</Link>
          <button id="menu-toggle" type="button" className="icon-button menu-toggle" aria-controls="public-menu" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
    </header>
  );
}
