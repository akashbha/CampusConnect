import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const preference = 'campus-theme';

export function ThemeSwitch() {
  const [dark, setDark] = useState(() => localStorage.getItem(preference) === 'dark');

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const sync = (event: StorageEvent) => {
      if (event.key === preference) setDark(event.newValue === 'dark');
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [dark]);

  return (
    <button type="button" className="theme-switch" aria-label="Dark mode" aria-pressed={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => {
        localStorage.setItem(preference, dark ? 'light' : 'dark');
        setDark(!dark);
      }}>
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
