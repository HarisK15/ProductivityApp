import type { Friend, Star, ISODate, DayRecord } from '../domain/types';
import type { StageDef } from '../domain/growth';

export type LeaderboardScope = 'week' | 'all';

export interface FriendStanding {
  friend: Friend;
  currentStreak: number;
  bestStreak: number;
  totalStars: number;
  /** 0..1 — share of this week's elapsed days that were lit. */
  weekCompletionRate: number;
}

export interface FriendSky {
  friend: Friend;
  stars: Star[];
  stage: StageDef;
  history: Record<ISODate, DayRecord>;
}

/**
 * The boundary for all social features. The UI depends only on this interface,
 * so a Supabase-backed adapter can replace MockSocialAdapter without touching a
 * single component. Methods are synchronous here for the local-first mock; a
 * real adapter would return Promises (the UI already awaits via a thin hook).
 */
export interface SocialAdapter {
  listFriends(): Friend[];
  leaderboard(scope: LeaderboardScope, today?: ISODate): FriendStanding[];
  getFriendSky(friendId: string, today?: ISODate): FriendSky | null;
  /** Is the user allowed to send this friend a comet right now? (1/day cap.) */
  canSendComet(friendId: string, now?: number): boolean;
  /** Send a comet; returns false if rate-limited. */
  sendComet(friendId: string, now?: number): boolean;
}
