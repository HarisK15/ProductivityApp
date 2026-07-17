import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { playTick } from '../../audio/sounds';
import { MAX_TASKS_PER_DAY } from '../../domain/types';
import { addDays, fromISODate } from '../../domain/dates';
import { tasksForDay } from '../../domain/engine';

/** How many days ahead you can plan from the task list. */
const DAY_SPAN = 7;

function chipLabel(day: string, activeDay: string): { top: string; bottom: string } {
  if (day === activeDay) return { top: 'Today', bottom: fromISODate(day).toLocaleDateString(undefined, { day: 'numeric' }) };
  if (day === addDays(activeDay, 1)) return { top: 'Tmrw', bottom: fromISODate(day).toLocaleDateString(undefined, { day: 'numeric' }) };
  const d = fromISODate(day);
  return {
    top: d.toLocaleDateString(undefined, { weekday: 'short' }),
    bottom: d.toLocaleDateString(undefined, { day: 'numeric' }),
  };
}

export function TaskList(): JSX.Element {
  const { state, addTaskAction, toggleTask, deleteTask, editTask, setFocus } = useStore();
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const days = Array.from({ length: DAY_SPAN }, (_, i) => addDays(state.activeDay, i));
  // Fall back to today if a previously-picked day slipped into the past on rollover.
  const day = picked && days.includes(picked) ? picked : state.activeDay;
  const isToday = day === state.activeDay;

  const tasks = tasksForDay(state.tasks, day);
  const done = tasks.filter((t) => t.done).length;
  const full = tasks.length >= MAX_TASKS_PER_DAY;

  const submit = () => {
    if (!draft.trim() || full) return;
    addTaskAction(draft, tasks.length === 0, day);
    setDraft('');
  };

  const heading = isToday ? 'Today' : fromISODate(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className="glass rounded-3xl p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-xl text-star-white">{heading}</h2>
        <span className="text-xs text-star-blue/70">
          {done}/{tasks.length || 0} complete
        </span>
      </div>

      {/* Day picker — plan tasks up to a week in advance. */}
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {days.map((d) => {
          const label = chipLabel(d, state.activeDay);
          const count = tasksForDay(state.tasks, d).length;
          const active = d === day;
          const dayDone = count > 0 && tasksForDay(state.tasks, d).every((t) => t.done);
          return (
            <button
              key={d}
              type="button"
              onClick={() => setPicked(d)}
              className={`flex flex-none flex-col items-center rounded-2xl px-3 py-1.5 text-center transition-colors ${
                active ? 'bg-star-gold/20 text-star-gold' : 'bg-white/[0.03] text-star-blue/60'
              }`}
            >
              <span className="text-[10px] uppercase tracking-wide">{label.top}</span>
              <span className="font-display text-base leading-none">{label.bottom}</span>
              <span className={`mt-0.5 h-1 w-1 rounded-full ${count === 0 ? 'bg-transparent' : dayDone ? 'bg-star-gold' : 'bg-aurora-teal/70'}`} />
            </button>
          );
        })}
      </div>

      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {tasks.map((t) => (
            <motion.li
              key={t.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3 py-2.5"
            >
              <button
                type="button"
                aria-label={t.done ? 'Mark incomplete' : 'Mark complete'}
                onClick={() => {
                  if (!t.done) playTick();
                  toggleTask(t.id);
                }}
                className={`flex h-6 w-6 flex-none items-center justify-center rounded-full border transition-colors ${
                  t.done ? 'border-star-gold bg-star-gold/20 text-star-gold' : 'border-star-blue/40 text-transparent'
                }`}
              >
                ✓
              </button>

              {editing === t.id ? (
                <input
                  autoFocus
                  defaultValue={t.title}
                  onBlur={(e) => {
                    editTask(t.id, e.target.value);
                    setEditing(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                  className="flex-1 bg-transparent text-sm text-star-white outline-none"
                />
              ) : (
                <button
                  type="button"
                  onDoubleClick={() => setEditing(t.id)}
                  className={`flex-1 text-left text-sm ${t.done ? 'text-star-white/40 line-through' : 'text-star-white/90'}`}
                >
                  {t.title}
                  {t.carriedOver && <span className="ml-2 text-[10px] text-aurora-teal/70">carried</span>}
                </button>
              )}

              <button
                type="button"
                aria-label="Toggle focus task"
                onClick={() => setFocus(t.id)}
                className={`flex-none text-sm ${t.isFocus ? 'text-aurora-violet' : 'text-star-blue/30'}`}
                title="Focus task — the hard one"
              >
                ✦
              </button>
              <button
                type="button"
                aria-label="Delete task"
                onClick={() => deleteTask(t.id)}
                className="flex-none text-star-blue/30 hover:text-aurora-rose"
              >
                ×
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {tasks.length === 0 && (
        <p className="px-1 py-3 text-sm text-star-blue/50">
          {isToday ? 'Add 1–5 things you want to do today.' : 'Plan ahead — add tasks for this day.'}
        </p>
      )}

      {!full && (
        <div className="mt-3 flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder={isToday ? 'Add a task…' : 'Add a task for this day…'}
            className="flex-1 rounded-2xl bg-white/[0.04] px-3 py-2.5 text-sm text-star-white placeholder:text-star-blue/40 outline-none focus:bg-white/[0.07]"
          />
          <button
            type="button"
            onClick={submit}
            disabled={!draft.trim()}
            className="rounded-2xl bg-star-gold/20 px-4 py-2.5 text-sm text-star-gold disabled:opacity-40"
          >
            Add
          </button>
        </div>
      )}
      {full && <p className="mt-3 text-center text-xs text-star-blue/50">Five tasks — a full day awaits.</p>}
    </div>
  );
}
