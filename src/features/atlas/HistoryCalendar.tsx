import { useMemo, useState } from 'react';
import { useStore } from '../../state/store';
import { addDays, daysBetween, fromISODate, startOfWeek } from '../../domain/dates';
import type { DayRecord } from '../../domain/types';

const BONUS = new Set<DayRecord['kind']>(['golden', 'full', 'milestone']);

function cellColor(rec: DayRecord | undefined, isToday: boolean): string {
  if (!rec) return isToday ? 'bg-white/5 ring-1 ring-star-blue/40' : 'bg-white/[0.03]';
  if (rec.lit) {
    if (rec.kind === 'milestone') return 'bg-star-gold shadow-[0_0_8px_rgba(255,220,140,0.8)]';
    if (BONUS.has(rec.kind)) return 'bg-star-warm';
    if (rec.focusDone || rec.kind === 'focus') return 'bg-aurora-violet';
    return 'bg-star-blue/70';
  }
  if (rec.frozen) return 'bg-transparent ring-2 ring-aurora-teal/70';
  return 'bg-aurora-rose/25';
}

export function HistoryCalendar(): JSX.Element {
  const { state, freeze } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const today = state.activeDay;

  const days = useMemo(() => {
    const keys = Object.keys(state.history).sort();
    const earliest = keys[0] ?? addDays(today, -27);
    const start = startOfWeek(earliest < addDays(today, -27) ? earliest : addDays(today, -27));
    const total = daysBetween(start, today) + 1;
    return Array.from({ length: Math.ceil(total / 7) * 7 }, (_, i) => addDays(start, i));
  }, [state.history, today]);

  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const selectedRec = selected ? state.history[selected] : undefined;
  const canFreeze =
    selected != null &&
    selected <= today &&
    !(selectedRec?.lit ?? false) &&
    !(selectedRec?.frozen ?? false) &&
    state.streak.stardust > 0;

  return (
    <div className="glass rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-lg text-star-white">History</h3>
        <span className="text-xs text-star-blue/60">tap a day</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {weeks.map((week) => (
          <div key={week[0]} className="flex justify-between gap-1.5">
            {week.map((d) => {
              const future = d > today;
              const rec = state.history[d];
              return (
                <button
                  key={d}
                  type="button"
                  disabled={future}
                  onClick={() => setSelected(d === selected ? null : d)}
                  aria-label={d}
                  className={`h-6 w-6 flex-1 rounded-md transition-transform ${future ? 'opacity-20' : ''} ${cellColor(rec, d === today)} ${selected === d ? 'scale-110 ring-2 ring-star-white/60' : ''}`}
                />
              );
            })}
          </div>
        ))}
      </div>

      {selected && (
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-white/[0.03] px-3 py-2 text-sm">
          <span className="text-star-white/80">
            {fromISODate(selected).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            {' · '}
            <span className="text-star-blue/70">
              {selectedRec?.lit
                ? `${selectedRec.kind}${selectedRec.milestone ? ` ${selectedRec.milestone}` : ''} star`
                : selectedRec?.frozen
                  ? 'frozen (protected)'
                  : 'unlit'}
            </span>
          </span>
          {canFreeze && (
            <button
              type="button"
              onClick={() => {
                freeze(selected);
                setSelected(null);
              }}
              className="rounded-xl bg-aurora-teal/20 px-3 py-1.5 text-xs text-aurora-teal"
            >
              Freeze (1 ✦)
            </button>
          )}
        </div>
      )}

      <Legend />
    </div>
  );
}

function Legend(): JSX.Element {
  const items: [string, string][] = [
    ['bg-star-blue/70', 'lit'],
    ['bg-star-warm', 'bonus'],
    ['bg-star-gold', 'milestone'],
    ['bg-aurora-violet', 'focus'],
    ['ring-2 ring-aurora-teal/70', 'frozen'],
    ['bg-aurora-rose/25', 'missed'],
  ];
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[10px] text-star-blue/60">
      {items.map(([cls, label]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded ${cls}`} />
          {label}
        </span>
      ))}
    </div>
  );
}
