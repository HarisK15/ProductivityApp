import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { totalStars } from '../../domain/growth';
import { weekDays } from '../../domain/dates';
import type { LeaderboardScope, FriendStanding } from '../../social/SocialAdapter';
import type { AuthState } from '../../social/AsyncSocialAdapter';
import { FriendSkyModal } from './FriendSkyModal';
import { FriendsAuthPanel } from './FriendsAuthPanel';

interface Row extends FriendStanding {
  isUser: boolean;
}

export function FriendsScreen(): JSX.Element {
  const { state, social } = useStore();
  const [scope, setScope] = useState<LeaderboardScope>('all');
  const [openFriend, setOpenFriend] = useState<string | null>(null);
  const [standings, setStandings] = useState<FriendStanding[]>([]);
  const [loading, setLoading] = useState(true);
  const [auth, setAuth] = useState<AuthState>({ status: 'anonymous' });

  // Track auth (remote only; the mock always reports anonymous).
  useEffect(() => {
    let alive = true;
    void social.getAuth().then((a) => alive && setAuth(a));
    return social.onAuthChange((a) => setAuth(a));
  }, [social]);

  const reload = useCallback(() => {
    let alive = true;
    setLoading(true);
    void social.leaderboard(scope, state.activeDay).then((rows) => {
      if (alive) {
        setStandings(rows);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [social, scope, state.activeDay]);

  useEffect(() => reload(), [reload, auth.status]);

  const rows = useMemo<Row[]>(() => {
    const friends = standings.map((s) => ({ ...s, isUser: false }));
    const week = weekDays(state.activeDay).filter((d) => d <= state.activeDay);
    const litThisWeek = week.filter((d) => state.history[d]?.lit).length;
    const me: Row = {
      isUser: true,
      friend: { id: 'me', name: 'You', seed: 0, hue: 46 },
      currentStreak: state.streak.current,
      bestStreak: state.streak.best,
      totalStars: totalStars(state.history),
      weekCompletionRate: week.length ? litThisWeek / week.length : 0,
    };
    const all = [...friends, me];
    all.sort((a, b) =>
      scope === 'week'
        ? b.weekCompletionRate - a.weekCompletionRate || b.currentStreak - a.currentStreak
        : b.currentStreak - a.currentStreak || b.totalStars - a.totalStars,
    );
    return all;
  }, [standings, scope, state.activeDay, state.history, state.streak]);

  // Remote backend but not signed in → show the auth gate.
  const needsAuth = social.isRemote && auth.status === 'anonymous';

  return (
    <div className="mx-auto max-w-md px-4 pb-28 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <h1 className="mb-3 font-display text-2xl text-star-white text-glow">Friends</h1>

      {needsAuth ? (
        <FriendsAuthPanel social={social} />
      ) : (
        <>
          {social.isRemote && auth.status === 'signed-in' && (
            <FriendsAuthPanel social={social} auth={auth} compact onChanged={reload} />
          )}

          <div className="mb-4 flex gap-1 rounded-full bg-white/[0.04] p-1 text-sm">
            {(['all', 'week'] as LeaderboardScope[]).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setScope(sc)}
                className={`flex-1 rounded-full py-1.5 capitalize transition-colors ${
                  scope === sc ? 'bg-star-gold/20 text-star-gold' : 'text-star-blue/60'
                }`}
              >
                {sc === 'all' ? 'All-time' : 'This week'}
              </button>
            ))}
          </div>

          <div className="mb-2 flex px-3 text-[10px] uppercase tracking-wider text-star-blue/40">
            <span className="w-7">#</span>
            <span className="flex-1">Sky</span>
            <span className="w-14 text-right">Streak</span>
            <span className="w-12 text-right">Stars</span>
            <span className="w-12 text-right">Week</span>
          </div>

          {loading && standings.length === 0 ? (
            <p className="py-8 text-center text-sm text-star-blue/50">Loading the leaderboard…</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {rows.map((r, i) => (
                <motion.button
                  key={r.friend.id}
                  layout
                  type="button"
                  disabled={r.isUser}
                  onClick={() => !r.isUser && setOpenFriend(r.friend.id)}
                  className={`flex items-center rounded-2xl px-3 py-2.5 text-left ${
                    r.isUser ? 'glass ring-1 ring-star-gold/40' : 'bg-white/[0.03] active:bg-white/[0.06]'
                  }`}
                >
                  <span className={`w-7 font-display text-lg ${i === 0 ? 'text-star-gold' : 'text-star-blue/50'}`}>{i + 1}</span>
                  <span className="flex flex-1 items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full text-sm"
                      style={{ background: `hsla(${r.friend.hue},70%,60%,0.25)`, color: `hsl(${r.friend.hue},80%,80%)` }}
                    >
                      ✦
                    </span>
                    <span className="text-sm text-star-white/90">{r.friend.name}</span>
                  </span>
                  <span className="w-14 text-right font-display text-star-gold">{r.currentStreak}🔥</span>
                  <span className="w-12 text-right text-sm text-star-white/70">{r.totalStars}</span>
                  <span className="w-12 text-right text-sm text-star-blue/70">{Math.round(r.weekCompletionRate * 100)}%</span>
                </motion.button>
              ))}
            </div>
          )}

          {rows.length <= 1 && !loading && (
            <p className="mt-4 text-center text-xs text-star-blue/40">
              {social.isRemote ? 'Add a friend by their code to see them here.' : 'No friends yet.'}
            </p>
          )}
          <p className="mt-4 text-center text-xs text-star-blue/40">Tap a friend to visit their sky.</p>
        </>
      )}

      <AnimatePresence>
        {openFriend && <FriendSkyModal friendId={openFriend} onClose={() => setOpenFriend(null)} />}
      </AnimatePresence>
    </div>
  );
}
