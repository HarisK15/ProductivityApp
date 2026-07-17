import type { AppState } from '../domain/types';

/**
 * The single boundary between the app and where its state lives. The entire UI
 * and domain talk only to this interface, so swapping localStorage for a real
 * backend (e.g. Supabase) later means writing one new adapter — no UI changes.
 *
 * Kept deliberately tiny: load the whole document, save the whole document.
 * Lumen's state is small (kilobytes), so document-level persistence is simplest
 * and avoids a premature per-entity API.
 */
export interface StorageAdapter {
  /** Load persisted state, or null if this is a first run. */
  load(): AppState | null;
  /** Persist the full state document. */
  save(state: AppState): void;
  /** Remove all persisted state (used by "reset" / import). */
  clear(): void;
}
