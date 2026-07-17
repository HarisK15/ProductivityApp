import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppState, DayRecord, Friend, ISODate } from '../../domain/types';
import { todayISO, weekDays } from '../../domain/dates';
import { computeStreak } from '../../domain/lifecycle';
import { deriveStars } from '../../domain/engine';
import { resolveStage, totalStars } from '../../domain/growth';
import type { FriendSky, FriendStanding, LeaderboardScope } from '../SocialAdapter';
import type { AsyncSocialAdapter, AuthState, SelfSnapshot } from '../AsyncSocialAdapter';
import { getSupabase } from './supabaseClient';

/**
 * Supabase-backed social layer. Implements the exact same async interface as the
 * offline mock, so the Friends UI is identical either way. See supabase/schema.sql
 * for the tables + row-level-security policies this expects.
 *
 * Tables:
 *   profiles(id, display_name, hue, friend_code)
 *   snapshots(user_id, history jsonb, current_streak, best_streak, total_stars, week_rate)
 *   friendships(user_id, friend_id)
 *   comets(from_user, to_user, created_at, seen)
 * RPC:
 *   add_friend(target_code text) -> boolean   (security definer, inserts both directions)
 */
interface ProfileRow {
  id: string;
  display_name: string;
  hue: number;
  friend_code: string;
}
interface SnapshotRow {
  user_id: string;
  history: Record<ISODate, DayRecord>;
  current_streak: number;
  best_streak: number;
  total_stars: number;
  week_rate: number;
}

const toFriend = (p: ProfileRow): Friend => ({ id: p.id, name: p.display_name, seed: 0, hue: p.hue });

export class RemoteSocialAdapter implements AsyncSocialAdapter {
  readonly isRemote = true;
  private sb: SupabaseClient;

  constructor() {
    const sb = getSupabase();
    if (!sb) throw new Error('RemoteSocialAdapter requires Supabase configuration');
    this.sb = sb;
  }

  // --- Auth ---
  async getAuth(): Promise<AuthState> {
    const { data } = await this.sb.auth.getUser();
    const user = data.user;
    if (!user) return { status: 'anonymous' };
    const { data: profile } = await this.sb
      .from('profiles')
      .select('friend_code')
      .eq('id', user.id)
      .maybeSingle();
    return { status: 'signed-in', email: user.email ?? undefined, friendCode: profile?.friend_code };
  }

  onAuthChange(cb: (a: AuthState) => void): () => void {
    const { data } = this.sb.auth.onAuthStateChange(() => {
      void this.getAuth().then(cb);
    });
    return () => data.subscription.unsubscribe();
  }

  async signInWithEmail(email: string): Promise<void> {
    const { error } = await this.sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }

  // --- Publishing own sky ---
  async publishSelf(snapshot: SelfSnapshot): Promise<void> {
    const { data } = await this.sb.auth.getUser();
    const user = data.user;
    if (!user) return;

    // Ensure a profile row exists (with a generated friend code on first publish).
    const { data: existing } = await this.sb
      .from('profiles')
      .select('friend_code')
      .eq('id', user.id)
      .maybeSingle();
    const friend_code = existing?.friend_code ?? makeFriendCode();
    const display_name = snapshot.displayName.trim() || user.email?.split('@')[0] || 'Stargazer';
    await this.sb.from('profiles').upsert({
      id: user.id,
      display_name,
      hue: snapshot.hue,
      friend_code,
    });

    const today = todayISO();
    const streak = computeStreak(snapshot.history, today);
    const week = weekDays(today).filter((d) => d <= today);
    const litThisWeek = week.filter((d) => snapshot.history[d]?.lit).length;
    await this.sb.from('snapshots').upsert({
      user_id: user.id,
      history: snapshot.history,
      current_streak: streak.current,
      best_streak: streak.best,
      total_stars: totalStars(snapshot.history),
      week_rate: week.length ? litThisWeek / week.length : 0,
    });
  }

  // --- Friends ---
  async listFriends(): Promise<Friend[]> {
    const { data } = await this.sb.from('friendships').select('friend:profiles!friend_id(*)');
    const rows = (data ?? []) as unknown as { friend: ProfileRow }[];
    return rows.map((r) => toFriend(r.friend));
  }

  async leaderboard(scope: LeaderboardScope, _today: ISODate = todayISO()): Promise<FriendStanding[]> {
    const { data } = await this.sb
      .from('friendships')
      .select('friend:profiles!friend_id(*), snap:snapshots!friend_id(*)');
    const rows = (data ?? []) as unknown as { friend: ProfileRow; snap: SnapshotRow | null }[];
    const standings: FriendStanding[] = rows.map(({ friend, snap }) => ({
      friend: toFriend(friend),
      currentStreak: snap?.current_streak ?? 0,
      bestStreak: snap?.best_streak ?? 0,
      totalStars: snap?.total_stars ?? 0,
      weekCompletionRate: snap?.week_rate ?? 0,
    }));
    standings.sort((a, b) =>
      scope === 'week'
        ? b.weekCompletionRate - a.weekCompletionRate || b.currentStreak - a.currentStreak
        : b.currentStreak - a.currentStreak || b.totalStars - a.totalStars,
    );
    return standings;
  }

  async getFriendSky(friendId: string, today: ISODate = todayISO()): Promise<FriendSky | null> {
    const [{ data: profile }, { data: snap }] = await Promise.all([
      this.sb.from('profiles').select('*').eq('id', friendId).maybeSingle(),
      this.sb.from('snapshots').select('*').eq('user_id', friendId).maybeSingle(),
    ]);
    if (!profile) return null;
    const history = (snap?.history ?? {}) as Record<ISODate, DayRecord>;
    const streak = computeStreak(history, today);
    const stars = deriveStars({ userId: friendId, history } as AppState, today);
    const stage = resolveStage(stars.length, streak.best);
    return { friend: toFriend(profile as ProfileRow), stars, stage, history };
  }

  async addFriendByCode(code: string): Promise<boolean> {
    const { data, error } = await this.sb.rpc('add_friend', { target_code: code.trim().toUpperCase() });
    return !error && data === true;
  }

  // --- Comets ---
  async canSendComet(friendId: string): Promise<boolean> {
    const { data } = await this.sb.auth.getUser();
    const me = data.user?.id;
    if (!me) return false;
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await this.sb
      .from('comets')
      .select('*', { count: 'exact', head: true })
      .eq('from_user', me)
      .eq('to_user', friendId)
      .gte('created_at', since);
    return (count ?? 0) === 0;
  }

  async sendComet(friendId: string): Promise<boolean> {
    if (!(await this.canSendComet(friendId))) return false;
    const { error } = await this.sb.from('comets').insert({ to_user: friendId });
    return !error;
  }
}

function makeFriendCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
