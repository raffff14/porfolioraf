import { Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toggleTheme, useTheme } from '../theme';

export function Header() {
  const dark = useTheme() === 'dark';
  return (
    <header className="header">
      <div className="wrap header-row">
        <Link className="name" to="/">Rafhael Malabanan</Link>
        <nav aria-label="Main">
          <Link to="/#projects">Projects</Link>
          <Link to="/#books">Books</Link>
          <Link to="/#experience">Experience</Link>
          <Link to="/#contact">Contact</Link>
        </nav>
        <button className="wood pale" onClick={toggleTheme} aria-label={dark ? 'Switch to day' : 'Switch to night'}>
          {dark ? <Sun size={18} /> : <Moon size={18} />}
          <span>{dark ? 'Day' : 'Night'}</span>
        </button>
      </div>
    </header>
  );
}
