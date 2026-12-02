import { Link } from 'react-router-dom';
import { Brand } from './navbar';

export default function Footer() {
  return <footer className="site-footer"><div className="wrap footer-inner"><Brand /><nav aria-label="Footer"><Link to="/about">About</Link><Link to="/feedback">Feedback</Link></nav></div></footer>;
}
