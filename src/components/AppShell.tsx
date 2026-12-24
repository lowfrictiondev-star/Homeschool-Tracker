import type { LucideIcon } from 'lucide-react';
import { Home, BookOpen, FileText, Users, Settings as SettingsIcon } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { Avatar } from '@/components/Avatar';

export type TabId = 'home' | 'journal' | 'reports' | 'students' | 'settings';

const NAV: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

interface AppShellProps {
  tab: TabId;
  onTab: (t: TabId) => void;
  children: React.ReactNode;
}

export function AppShell({ tab, onTab, children }: AppShellProps) {
  const { family } = useApp();
  const displayName = family?.parent_name || family?.family_name || 'Welcome';

  return (
    <div className="flex min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-warmgray-100 bg-surface lg:flex no-print">
        <div className="flex items-center gap-2.5 px-6 pb-6 pt-7">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-700 text-white">
            <BookOpen size={18} />
          </div>
          <span className="text-[15px] font-bold tracking-tight text-charcoal">Homeschool Tracker</span>
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-700 ${
                tab === id
                  ? 'bg-sage-50 text-sage-800'
                  : 'text-warmgray-600 hover:bg-warmgray-50 hover:text-charcoal'
              }`}
            >
              <Icon size={19} strokeWidth={tab === id ? 2.2 : 1.75} />
              {id === 'journal' ? 'Daily Journal' : label}
            </button>
          ))}
        </nav>
        <div className="border-t border-warmgray-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <Avatar storagePath={family?.avatar_url ?? null} name={displayName} size={36} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-charcoal">{displayName}</p>
              <p className="truncate text-xs text-warmgray-500">{family?.family_name} Family</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 pb-24 lg:ml-64 lg:pb-10">{children}</main>

      {/* Mobile bottom nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-warmgray-100 bg-surface/95 backdrop-blur lg:hidden no-print"
        aria-label="Main"
      >
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onTab(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={`nav-item pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] ${
              tab === id ? 'text-sage-700' : ''
            }`}
          >
            <Icon size={21} strokeWidth={tab === id ? 2.2 : 1.75} />
            {id === 'journal' ? 'Journal' : label}
          </button>
        ))}
      </nav>
    </div>
  );
}
