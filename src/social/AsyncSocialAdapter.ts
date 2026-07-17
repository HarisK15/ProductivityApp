import type { DayRecord, Friend, ISODate } from '../domain/types';
import type { FriendSky, FriendStanding, LeaderboardScope, SocialAdapter } from './SocialAdapter';

/**
 * The async boundary the social UI actually consumes. A real backend is
 * inherently asynchronous, so this is the interface every screen depends on —
 * the local mock is wrapped to satisfy it, and the Supabase adapter implements
 * it natively. Swapping backends never touches a component.
 */
export interface AuthState {
  status: 'anonymous' | 'signed-in';
  email?: string;
  /** A short code other users type to add you as a friend (remote only). */
  friendCode?: string;
}

/** A compact render of the user's own sky, published so friends can view it. */
export interface SelfSnapshot {
  displayName: string;
  hue: number;
  history: Record<ISODate, DayRecord>;
}

export interface AsyncSocialAdapter {
  /** True for a real backend; false for the offline mock. Drives auth UI. */
  readonly isRemote: boolean;

  listFriends(today?: ISODate): Promise<Friend[]>;
  leaderboard(scope: LeaderboardScope, today?: ISODate): Promise<FriendStanding[]>;
  getFriendSky(friendId: string, today?: ISODate): Promise<FriendSky | null>;
  canSendComet(friendId: string): Promise<boolean>;
  sendComet(friendId: string): Promise<boolean>;

  // --- Auth (no-ops on the mock) ---
  getAuth(): Promise<AuthState>;
  onAuthChange(cb: (a: AuthState) => void): () => void;
  signInWithEmail(email: string): Promise<void>;
  signOut(): Promise<void>;

  // --- Remote-only features (optional) ---
  addFriendByCode?(code: string): Promise<boolean>;
  /** Publish the user's own sky so friends can visit it. */
  publishSelf?(snapshot: SelfSnapshot): Promise<void>;
}

/** Wrap the synchronous, offline SocialAdapter so it satisfies the async interface. */
export function toAsyncSocial(sync: SocialAdapter): AsyncSocialAdapter {
  return {
    isRemote: false,
    listFriends: async () => sync.listFriends(),
    leaderboard: async (scope, today) => sync.leaderboard(scope, today),
    getFriendSky: async (friendId, today) => sync.getFriendSky(friendId, today),
    canSendComet: async (friendId) => sync.canSendComet(friendId),
    sendComet: async (friendId) => sync.sendComet(friendId),
    getAuth: async () => ({ status: 'anonymous' }),
    onAuthChange: () => () => {},
    signInWithEmail: async () => {},
    signOut: async () => {},
  };
}

/** Convenience re-export so callers import types from one place. */
export type { FriendSky, FriendStanding, LeaderboardScope };
