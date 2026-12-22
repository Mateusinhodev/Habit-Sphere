import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../store/theme';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const light = theme === 'light';
  return (
    <button type="button" onClick={toggle} aria-label={light ? 'Mudar para o tema escuro' : 'Mudar para o tema claro'} title={light ? 'Tema escuro' : 'Tema claro'} className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-panel text-muted hover:text-gold">
      {light ? <Moon size={17} aria-hidden /> : <Sun size={17} aria-hidden />}
    </button>
  );
}
