import type { AppState } from '../domain/types';
import type { StorageAdapter } from './StorageAdapter';
import { migrate } from './initialState';

const KEY = 'lumen.state.v1';

/** Persists the whole AppState document as JSON in localStorage. */
export class LocalStorageAdapter implements StorageAdapter {
  constructor(private readonly key: string = KEY) {}

  load(): AppState | null {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      return migrate(JSON.parse(raw) as Partial<AppState>);
    } catch {
      return null;
    }
  }

  save(state: AppState): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(state));
    } catch {
      // Quota or private-mode failures are non-fatal; the app stays usable in-memory.
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(this.key);
    } catch {
      /* ignore */
    }
  }
}

/** Serialise state for the Settings export button. */
export function exportStateJSON(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

/** Parse + migrate an imported JSON document. Throws on malformed input. */
export function importStateJSON(json: string): AppState {
  const parsed = JSON.parse(json) as Partial<AppState>;
  if (typeof parsed !== 'object' || parsed === null) throw new Error('Invalid file');
  return migrate(parsed);
}
