import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppState, Comet, DayRecord, Settings } from '../domain/types';
import { MAX_TASKS_PER_DAY } from '../domain/types';
import { canLight, tasksForDay } from '../domain/engine';
import {
  addTask,
  freezeDay,
  lightToday,
  openApp,
  withStreak,
} from '../domain/lifecycle';
import { buildDemoState } from '../domain/demo';
import { createInitialState } from '../storage/initialState';
import { LocalStorageAdapter } from '../storage/LocalStorageAdapter';
import type { StorageAdapter } from '../storage/StorageAdapter';
import { createLocalSocial, loadRemoteSocial } from '../social/createSocial';
import type { AsyncSocialAdapter } from '../social/AsyncSocialAdapter';
import { setMuted } from '../audio/sounds';

export interface IgniteResult {
  record: DayRecord;
  /** Bonus stars get a bigger, brighter ignite animation + chime. */
  big: boolean;
}

interface StoreValue {
  state: AppState;
  social: AsyncSocialAdapter;
  canLightNow: boolean;
  addTaskAction(title: string, isFocus?: boolean, day?: string): void;
  importTasks(titles: string[], day?: string): number;
  toggleTask(id: string): void;
  editTask(id: string, title: string): void;
  deleteTask(id: string): void;
  setFocus(id: string): void;
  carryOver(): void;
  dismissCarryOver(): void;
  light(now?: Date): IgniteResult | null;
  freeze(day: string): void;
  updateSettings(patch: Partial<Settings>): void;
  replaceState(next: AppState): void;
  enableDemo(): void;
  resetAll(): void;
  consumeComet(): Comet | null;
}

const StoreContext = createContext<StoreValue | null>(null);

const BIG_KINDS = new Set<DayRecord['kind']>(['milestone', 'golden', 'full']);

function boot(storage: StorageAdapter): AppState {
  const loaded = storage.load();
  const base = loaded ?? createInitialState();
  // Reconcile the calendar day (handles rollover since last open).
  return openApp(base);
}

export function StoreProvider({ children }: { children: ReactNode }): JSX.Element {
  const storage = useMemo<StorageAdapter>(() => new LocalStorageAdapter(), []);
  const [social, setSocial] = useState<AsyncSocialAdapter>(() => createLocalSocial());
  const [state, setState] = useState<AppState>(() => boot(storage));

  // Upgrade to the real backend if it's configured (lazily imported).
  useEffect(() => {
    let alive = true;
    void loadRemoteSocial().then((remote) => {
      if (alive && remote) setSocial(remote);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Persist on every change.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      storage.save(state);
      return;
    }
    storage.save(state);
  }, [state, storage]);

  // Keep the audio engine's mute gate in sync with settings.
  useEffect(() => {
    setMuted(!state.settings.soundEnabled);
  }, [state.settings.soundEnabled]);

  // When a real backend is configured and the user is signed in, publish their
  // sky so friends can see it. No-op for the offline mock.
  useEffect(() => {
    if (!social.publishSelf) return;
    let cancelled = false;
    void social.getAuth().then((auth) => {
      if (cancelled || auth.status !== 'signed-in') return;
      void social.publishSelf?.({ displayName: '', hue: 46, history: state.history });
    });
    return () => {
      cancelled = true;
    };
  }, [social, state.history]);

  const value = useMemo<StoreValue>(() => {
    const commit = (next: AppState) => setState(next);

    return {
      state,
      social,
      canLightNow: canLight(state),

      addTaskAction(title, isFocus = false, day) {
        setState((s) => {
          const target = day ?? s.activeDay;
          if (tasksForDay(s.tasks, target).length >= MAX_TASKS_PER_DAY) return s;
          return { ...s, tasks: addTask(s.tasks, title, target, isFocus) };
        });
      },
      importTasks(titles, day) {
        let added = 0;
        setState((s) => {
          const target = day ?? s.activeDay;
          let tasks = s.tasks;
          for (const raw of titles) {
            if (tasksForDay(tasks, target).length >= MAX_TASKS_PER_DAY) break;
            const before = tasks.length;
            tasks = addTask(tasks, raw, target, false);
            if (tasks.length > before) added++;
          }
          return added ? { ...s, tasks } : s;
        });
        return added;
      },
      toggleTask(id) {
        setState((s) => ({
          ...s,
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, done: !t.done, completedAt: !t.done ? Date.now() : undefined } : t,
          ),
        }));
      },
      editTask(id, title) {
        const clean = title.trim();
        if (!clean) return;
        setState((s) => ({
          ...s,
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, title: clean } : t)),
        }));
      },
      deleteTask(id) {
        setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
      },
      setFocus(id) {
        setState((s) => {
          const target = s.tasks.find((t) => t.id === id);
          if (!target) return s;
          return {
            ...s,
            tasks: s.tasks.map((t) =>
              t.day === target.day ? { ...t, isFocus: t.id === id ? !t.isFocus : false } : t,
            ),
          };
        });
      },
      carryOver() {
        setState((s) => {
          const room = Math.max(0, MAX_TASKS_PER_DAY - tasksForDay(s.tasks, s.activeDay).length);
          const take = s.pendingCarryOver.slice(0, room).map((t) => ({ ...t, day: s.activeDay }));
          return { ...s, tasks: [...s.tasks, ...take], pendingCarryOver: s.pendingCarryOver.slice(take.length) };
        });
      },
      dismissCarryOver() {
        setState((s) => ({ ...s, pendingCarryOver: [] }));
      },

      light(now = new Date()) {
        if (!canLight(state)) return null;
        const next = lightToday(state, now);
        const record = next.history[state.activeDay];
        if (!record?.lit) return null;
        commit(next);
        return { record, big: BIG_KINDS.has(record.kind) || record.focusDone === true };
      },

      freeze(day) {
        setState((s) => freezeDay(s, day));
      },

      updateSettings(patch) {
        setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
      },

      replaceState(next) {
        setState(withStreak(openApp(next)));
      },

      enableDemo() {
        setState((s) => buildDemoState(s));
      },

      resetAll() {
        storage.clear();
        setState(createInitialState());
      },

      consumeComet() {
        let taken: Comet | null = null;
        setState((s) => {
          if (s.incomingComets.length === 0) return s;
          const [head, ...rest] = s.incomingComets;
          taken = head;
          return { ...s, incomingComets: rest };
        });
        return taken;
      },
    };
  }, [state, social, storage]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used within StoreProvider');
  return v;
}
