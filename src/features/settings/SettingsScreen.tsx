import { useRef, useState } from 'react';
import { useStore } from '../../state/store';
import { exportStateJSON, importStateJSON } from '../../storage/LocalStorageAdapter';
import { splitPastedTasks } from '../inbox/parseImport';

function Toggle({ on, onChange }: { on: boolean; onChange(v: boolean): void }): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 rounded-full transition-colors ${on ? 'bg-star-gold/60' : 'bg-white/10'}`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`}
      />
    </button>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div>
        <p className="text-sm text-star-white/90">{label}</p>
        {hint && <p className="text-xs text-star-blue/50">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function SettingsScreen(): JSX.Element {
  const { state, updateSettings, replaceState, enableDemo, resetAll, importTasks } = useStore();
  const s = state.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [paste, setPaste] = useState('');

  const shortcutUrl = `${window.location.origin}${window.location.pathname}?import=Task%20one%0ATask%20two&day=tomorrow`;

  const doPasteImport = () => {
    const titles = splitPastedTasks(paste);
    if (titles.length === 0) return;
    const n = importTasks(titles);
    setPaste('');
    flash(n > 0 ? `Added ${n} task${n === 1 ? '' : 's'} to today.` : 'Today is already full.');
  };

  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 2500);
  };

  const doExport = () => {
    const blob = new Blob([exportStateJSON(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lumen-${state.activeDay}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported your sky.');
  };

  const doImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        replaceState(importStateJSON(String(reader.result)));
        flash('Imported successfully.');
      } catch {
        flash('That file could not be read.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="mx-auto max-w-md px-4 pb-28 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <h1 className="mb-4 font-display text-2xl text-star-white text-glow">Settings</h1>

      <section className="glass mb-4 divide-y divide-white/[0.05] rounded-3xl">
        <Row label="Golden hour" hint="Finish before this for a golden star">
          <input
            type="time"
            value={s.goldenHour}
            onChange={(e) => updateSettings({ goldenHour: e.target.value })}
            className="rounded-xl bg-white/[0.06] px-3 py-1.5 text-sm text-star-white outline-none"
          />
        </Row>
        <Row label="Sound" hint="Chimes and comet whooshes">
          <Toggle on={s.soundEnabled} onChange={(v) => updateSettings({ soundEnabled: v })} />
        </Row>
        <Row label="Reduce motion" hint="Calmer, minimal animation">
          <Toggle on={s.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} />
        </Row>
      </section>

      <section className="glass mb-4 rounded-3xl p-4">
        <p className="text-sm text-star-white/90">Import tasks</p>
        <p className="mb-2 text-xs text-star-blue/50">Paste a list (one per line) to add to today.</p>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={3}
          placeholder={'Buy milk\nCall mum\nFinish report'}
          className="w-full resize-none rounded-2xl bg-white/[0.04] px-3 py-2.5 text-sm text-star-white placeholder:text-star-blue/40 outline-none focus:bg-white/[0.07]"
        />
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={doPasteImport}
            disabled={!paste.trim()}
            className="rounded-xl bg-star-gold/20 px-3 py-1.5 text-sm text-star-gold disabled:opacity-40"
          >
            Add to today
          </button>
        </div>

        <div className="mt-3 border-t border-white/[0.05] pt-3">
          <p className="text-sm text-star-white/90">Apple Shortcuts / Reminders</p>
          <p className="mb-2 text-xs text-star-blue/50">
            Build a Shortcut that reads your Reminders and opens this URL — Lumen imports them on launch.
            Use <code className="text-star-blue/70">day=today</code>, <code className="text-star-blue/70">tomorrow</code>, or a date.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-xl bg-black/30 px-3 py-2 text-[11px] text-star-blue/70">{shortcutUrl}</code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shortcutUrl).then(
                  () => flash('URL copied.'),
                  () => flash('Copy failed.'),
                );
              }}
              className="flex-none rounded-xl bg-star-blue/20 px-3 py-2 text-xs text-star-blue"
            >
              Copy
            </button>
          </div>
        </div>
      </section>

      <section className="glass mb-4 divide-y divide-white/[0.05] rounded-3xl">
        <Row label="Export data" hint="Download your sky as JSON">
          <button type="button" onClick={doExport} className="rounded-xl bg-star-blue/20 px-3 py-1.5 text-sm text-star-blue">
            Export
          </button>
        </Row>
        <Row label="Import data" hint="Restore from a JSON file">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-xl bg-star-blue/20 px-3 py-1.5 text-sm text-star-blue"
          >
            Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) doImport(f);
              e.target.value = '';
            }}
          />
        </Row>
      </section>

      <section className="glass mb-4 divide-y divide-white/[0.05] rounded-3xl">
        <Row label="Demo mode" hint="Pre-fill 40 days to explore every stage">
          <button
            type="button"
            onClick={() => {
              enableDemo();
              flash('Demo sky loaded.');
            }}
            className="rounded-xl bg-aurora-violet/20 px-3 py-1.5 text-sm text-aurora-violet"
          >
            Load demo
          </button>
        </Row>
        <Row label="Reset everything" hint="Start a fresh, empty sky">
          <button
            type="button"
            onClick={() => {
              if (confirm('Reset all data? This clears your sky.')) {
                resetAll();
                flash('Reset complete.');
              }
            }}
            className="rounded-xl bg-aurora-rose/20 px-3 py-1.5 text-sm text-aurora-rose"
          >
            Reset
          </button>
        </Row>
      </section>

      {msg && <p className="text-center text-sm text-aurora-teal">{msg}</p>}
      <p className="mt-6 text-center text-xs text-star-blue/40">
        Lumen · local-first · {state.userId}
      </p>
    </div>
  );
}
