import type { AppState, DayRecord, Task } from './types';
import { addDays, fromISODate, todayISO } from './dates';
import { lightToday, makeTaskId } from './lifecycle';
import { seededRandom } from './random';

/**
 * Demo mode replays 40 real days through the same lightToday() path production
 * uses, so every seeded star's kind is authentic. It weaves in two misses (one
 * protected by a freeze token, one not) to demonstrate dimming, streak breaks
 * and stardust. TODAY is intentionally left unlit with a fresh task list so the
 * ritual can be performed the moment the app opens.
 */

const TITLES = [
  'Morning pages',
  'Deep work block',
  'Walk without a phone',
  'Read 20 pages',
  'Inbox to zero',
  'Stretch & breathe',
  'Ship the draft',
  'Call a friend',
  'Plan tomorrow',
  'Tidy one surface',
  'Practice guitar',
  'Cook something new',
];

const DEMO_DAYS = 40;

function demoTasks(userId: string, day: string, count: number, allDone: boolean): Task[] {
  const rng = seededRandom(userId, 'demo-tasks', day);
  const pool = [...TITLES];
  const tasks: Task[] = [];
  const focusIdx = Math.floor(rng() * count);
  for (let i = 0; i < count; i++) {
    const t = pool.splice(Math.floor(rng() * pool.length), 1)[0] ?? 'Focus';
    tasks.push({
      id: makeTaskId(),
      title: t,
      done: allDone,
      isFocus: i === focusIdx,
      day,
      completedAt: allDone ? fromISODate(day).getTime() + 20 * 3_600_000 : undefined,
    });
  }
  return tasks;
}

/** Build a fully-seeded demo AppState anchored to `today`. */
export function buildDemoState(base: AppState, today: string = todayISO()): AppState {
  const start = addDays(today, -(DEMO_DAYS - 1));
  const missDays = new Set([addDays(today, -32), addDays(today, -17)]);
  const freezeDays = new Set([addDays(today, -32)]); // this miss is protected

  let state: AppState = {
    ...base,
    demoMode: true,
    history: {},
    tasks: [],
    pendingCarryOver: [],
    activeDay: start,
  };

  for (let i = 0; i < DEMO_DAYS; i++) {
    const day = addDays(start, i);
    const isToday = day === today;
    state = { ...state, activeDay: day };

    if (missDays.has(day)) {
      const rec: DayRecord = {
        day,
        lit: false,
        kind: 'normal',
        tasksTotal: 0,
        tasksCompleted: 0,
        frozen: freezeDays.has(day),
      };
      state = { ...state, history: { ...state.history, [day]: rec } };
      continue;
    }

    const rng = seededRandom(base.userId, 'demo-day', day);
    const count = rng() < 0.45 ? 5 : rng() < 0.7 ? 4 : 3;

    if (isToday) {
      // Leave today unlit: a fresh, mostly-incomplete list to invite the ritual.
      const tasks = demoTasks(base.userId, day, 3, false);
      tasks[0] = { ...tasks[0], done: true, completedAt: Date.now() };
      state = { ...state, tasks, activeDay: today };
      break;
    }

    const golden = rng() < 0.4;
    const d = fromISODate(day);
    d.setHours(golden ? 8 : 21, Math.floor(rng() * 55), 0, 0);
    state = { ...state, tasks: demoTasks(base.userId, day, count, true) };
    state = lightToday(state, d);
  }

  // A comet waiting from a friend, revealed on first open.
  state = {
    ...state,
    incomingComets: [{ fromFriendId: 'orion', fromName: 'Orion', at: Date.now() }],
  };

  return state;
}
