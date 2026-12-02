import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/themeContext';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  return <button className="icon-button" type="button" onClick={toggleTheme} aria-label={label} title={label}><Icon size={19} /></button>;
}
