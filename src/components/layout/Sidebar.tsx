import {
  Database,
  Gauge,
  KeyRound,
  LayoutDashboard,
  Settings,
  Shield,
  SlidersHorizontal,
  Terminal,
  TerminalSquare,
  Users,
  X,
} from 'lucide-react';
import type { NavSection } from '../../types/mysql';

export interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Шолу', icon: LayoutDashboard },
  { id: 'users', label: 'Пайдаланушылар', icon: Users },
  { id: 'privileges', label: 'Қол жеткізу құқықтары', icon: KeyRound },
  { id: 'roles', label: 'Рөлдер', icon: Shield },
  { id: 'limits', label: 'Ресурстарды шектеу', icon: Gauge },
  { id: 'variables', label: 'Жүйелік айнымалылар', icon: SlidersHorizontal },
  { id: 'sql-editor', label: 'SQL редакторы', icon: TerminalSquare },
  { id: 'utilities', label: 'Әкімшілік утилиталар', icon: Terminal },
  { id: 'settings', label: 'Жүйе параметрлері', icon: Settings },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  hostLabel: string;
  userCount: number;
}

export function Sidebar({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  hostLabel,
  userCount,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-zinc-950 border-r border-slate-200 dark:border-zinc-800">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => {
            onSelect('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white">
            <Database className="h-4 w-4" />
          </div>
          <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap">
            MySQL AdminPro
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
          aria-label="Мәзірді жабу"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-200 px-4 py-3 dark:border-zinc-800">
        <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
          Белсенді түйін
        </p>
        <p className="mt-0.5 truncate font-mono text-xs font-medium text-slate-800 dark:text-zinc-200">
          {hostLabel}
        </p>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Негізгі навигация">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-400 group-hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'users' && (
                <span className="ml-2 font-mono text-[11px] tabular-nums text-slate-400 dark:text-zinc-500">
                  {userCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 px-4 py-3 dark:border-zinc-800">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
          <span>Тіл</span>
          <span className="font-medium text-slate-700 dark:text-zinc-300">Қазақша</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] shrink-0">{navContent}</aside>
        </div>
      )}
    </>
  );
}
