import { Menu, Moon, RefreshCw, Sun, TerminalSquare } from 'lucide-react';
import type { NavSection } from '../../types/mysql';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activeSection: NavSection;
  onOpenMobileMenu: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  darkMode: boolean;
  onToggleTheme: () => void;
  onOpenSqlEditor: () => void;
}

export function TopBar({
  activeSection,
  onOpenMobileMenu,
  onRefresh,
  refreshing,
  darkMode,
  onToggleTheme,
  onOpenSqlEditor,
}: TopBarProps) {
  const currentItem = NAV_ITEMS.find((item) => item.id === activeSection);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm lg:px-6 dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"
          aria-label="Бүйірлік мәзірді ашу"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav className="flex items-center gap-2 text-sm min-w-0" aria-label="Жол сілтегіш">
          <span className="hidden sm:inline font-medium text-slate-500 dark:text-zinc-400 whitespace-nowrap">
            MySQL AdminPro
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-zinc-700" aria-hidden="true">
            /
          </span>
          <h1 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-zinc-100">
            {currentItem?.label || 'Шолу'}
          </h1>
        </nav>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          title="Деректерді жаңарту"
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Жаңарту</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={darkMode ? 'Ашық тақырыпқа ауысу' : 'Қараңғы тақырыпқа ауысу'}
          aria-label={darkMode ? 'Ашық тақырыпқа ауысу' : 'Қараңғы тақырыпқа ауысу'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {activeSection !== 'sql-editor' && (
          <button
            type="button"
            onClick={onOpenSqlEditor}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <TerminalSquare className="h-3.5 w-3.5" />
            <span>SQL редакторы</span>
          </button>
        )}
      </div>
    </header>
  );
}
