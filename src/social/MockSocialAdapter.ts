import type { AppState, DayRecord, Friend, ISODate } from '../domain/types';
import { MILESTONES } from '../domain/types';
import { addDays, daysBetween, todayISO, weekDays } from '../domain/dates';
import { seededRandom } from '../domain/random';
import { computeStreak } from '../domain/lifecycle';
import { deriveStars } from '../domain/engine';
import { resolveStage, totalStars } from '../domain/growth';
import type {
  FriendSky,
  FriendStanding,
  LeaderboardScope,
  SocialAdapter,
} from './SocialAdapter';

interface FriendSpec extends Friend {
  /** Probability of lighting on any given day (drives streak quality). */
  reliability: number;
  /** How many days ago this friend joined. */
  ageDays: number;
}

const FRIENDS: FriendSpec[] = [
  { id: 'orion', name: 'Orion', seed: 101, hue: 210, reliability: 0.95, ageDays: 96 },
  { id: 'lyra', name: 'Lyra', seed: 202, hue: 285, reliability: 0.88, ageDays: 72 },
  { id: 'vega', name: 'Vega', seed: 303, hue: 46, reliability: 0.8, ageDays: 60 },
  { id: 'cassia', name: 'Cassia', seed: 404, hue: 330, reliability: 0.7, ageDays: 48 },
  { id: 'atlas', name: 'Atlas', seed: 505, hue: 160, reliability: 0.6, ageDays: 40 },
  { id: 'nova', name: 'Nova', seed: 606, hue: 12, reliability: 0.5, ageDays: 30 },
];

const COMET_KEY = 'lumen.comets.sent.v1';

/**
 * Fully offline social layer. Each friend's entire history is a pure function of
 * their seed and the current date, so their skies and streaks "evolve" every day
 * without any backend. Deterministic per (friend, day): re-opening the app shows
 * a stable, believable world.
 */
export class MockSocialAdapter implements SocialAdapter {
  private sent: Record<string, number> = this.loadSent();

  listFriends(): Friend[] {
    return FRIENDS.map(({ reliability: _r, ageDays: _a, ...f }) => f);
  }

  private buildHistory(spec: FriendSpec, today: ISODate): Record<ISODate, DayRecord> {
    const history: Record<ISODate, DayRecord> = {};
    const start = addDays(today, -spec.ageDays);
    let run = 0;
    let prevLit: ISODate | undefined;
    for (let i = 0; i <= spec.ageDays; i++) {
      const day = addDays(start, i);
      const isToday = day === today;
      const rng = seededRandom(spec.seed, 'day', day);
      // Friends grow steadier over time: reliability ramps with tenure.
      const tenureBoost = Math.min(0.12, i * 0.001);
      const lit = !isToday && rng() < spec.reliability + tenureBoost;

      if (!lit) {
        run = 0;
        history[day] = { day, lit: false, kind: 'normal', tasksTotal: 0, tasksCompleted: 0 };
        continue;
      }
      run = prevLit && daysBetween(prevLit, day) === 1 ? run + 1 : 1;
      prevLit = day;

      const milestone = MILESTONES.find((m) => m === run);
      const roll = rng();
      const kind = milestone
        ? 'milestone'
        : roll < 0.28
          ? 'golden'
          : roll < 0.48
            ? 'full'
            : roll < 0.62
              ? 'focus'
              : 'normal';
      history[day] = {
        day,
        lit: true,
        kind,
        milestone,
        focusDone: kind === 'focus',
        tasksTotal: kind === 'full' ? 5 : 3 + Math.floor(rng() * 2),
        tasksCompleted: kind === 'full' ? 5 : 3 + Math.floor(rng() * 2),
        litAt: 0,
      };
    }
    return history;
  }

  private standing(spec: FriendSpec, today: ISODate): FriendStanding {
    const history = this.buildHistory(spec, today);
    const streak = computeStreak(history, today);
    const stars = totalStars(history);
    const week = weekDays(today).filter((d) => d <= today);
    const litThisWeek = week.filter((d) => history[d]?.lit).length;
    const weekCompletionRate = week.length ? litThisWeek / week.length : 0;
    const { reliability: _r, ageDays: _a, ...friend } = spec;
    return { friend, currentStreak: streak.current, bestStreak: streak.best, totalStars: stars, weekCompletionRate };
  }

  leaderboard(scope: LeaderboardScope, today: ISODate = todayISO()): FriendStanding[] {
    const rows = FRIENDS.map((f) => this.standing(f, today));
    rows.sort((a, b) =>
      scope === 'week'
        ? b.weekCompletionRate - a.weekCompletionRate || b.currentStreak - a.currentStreak
        : b.currentStreak - a.currentStreak || b.totalStars - a.totalStars,
    );
    return rows;
  }

  getFriendSky(friendId: string, today: ISODate = todayISO()): FriendSky | null {
    const spec = FRIENDS.find((f) => f.id === friendId);
    if (!spec) return null;
    const history = this.buildHistory(spec, today);
    const streak = computeStreak(history, today);
    const stars = deriveStars({ userId: spec.id, history } as AppState, today);
    const stage = resolveStage(stars.length, streak.best);
    const { reliability: _r, ageDays: _a, ...friend } = spec;
    return { friend, stars, stage, history };
  }

  canSendComet(friendId: string, now: number = Date.now()): boolean {
    const last = this.sent[friendId];
    if (!last) return true;
    return daysBetween(todayISO(new Date(last)), todayISO(new Date(now))) >= 1;
  }

  sendComet(friendId: string, now: number = Date.now()): boolean {
    if (!this.canSendComet(friendId, now)) return false;
    this.sent[friendId] = now;
    this.saveSent();
    return true;
  }

  private loadSent(): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(COMET_KEY) ?? '{}') as Record<string, number>;
    } catch {
      return {};
    }
  }

  private saveSent(): void {
    try {
      localStorage.setItem(COMET_KEY, JSON.stringify(this.sent));
    } catch {
      /* ignore */
    }
  }
}
