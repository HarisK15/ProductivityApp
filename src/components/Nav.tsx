export type Tab = 'today' | 'atlas' | 'friends' | 'settings';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: '✦' },
  { key: 'atlas', label: 'Atlas', icon: '❋' },
  { key: 'friends', label: 'Friends', icon: '❂' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

export function Nav({ tab, onChange }: { tab: Tab; onChange(t: Tab): void }): JSX.Element {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[env(safe-area-inset-bottom)]">
      <div className="glass mx-4 mb-3 flex w-full max-w-md justify-around rounded-full px-2 py-1.5">
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onChange(t.key)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-xs transition-colors ${
                active ? 'text-star-gold' : 'text-star-blue/50'
              }`}
            >
              <span className={`text-lg ${active ? 'text-glow' : ''}`}>{t.icon}</span>
              {t.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
