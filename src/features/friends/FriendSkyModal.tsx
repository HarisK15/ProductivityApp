import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { SkyCanvas, type SkyHandle } from '../sky/SkyCanvas';
import { playComet } from '../../audio/sounds';
import type { FriendSky } from '../../social/SocialAdapter';

export function FriendSkyModal({ friendId, onClose }: { friendId: string; onClose(): void }): JSX.Element {
  const { state, social } = useStore();
  const sky = useRef<SkyHandle>(null);
  const [data, setData] = useState<FriendSky | null>(null);
  const [loading, setLoading] = useState(true);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void social.getFriendSky(friendId, state.activeDay).then((d) => {
      if (alive) {
        setData(d);
        setLoading(false);
      }
    });
    void social.canSendComet(friendId).then((can) => alive && setSent(!can));
    return () => {
      alive = false;
    };
  }, [social, friendId, state.activeDay]);

  const send = async () => {
    if (!(await social.sendComet(friendId))) return;
    setSent(true);
    sky.current?.spawnComet();
    if (state.settings.soundEnabled) playComet();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-t-3xl sm:rounded-3xl"
      >
        <div className="relative h-80">
          {data ? (
            <SkyCanvas
              ref={sky}
              seed={data.friend.id}
              stars={data.stars}
              features={data.stage.features}
              reduceMotion={state.settings.reduceMotion}
              hue={data.friend.hue}
              dayIndex={data.stars.length}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-black text-sm text-star-blue/50">
              {loading ? 'Opening their sky…' : 'This sky is private.'}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full glass text-star-blue/80"
          >
            ×
          </button>
          {data && (
            <div className="pointer-events-none absolute left-4 top-4">
              <p className="font-display text-2xl text-star-white text-glow">{data.friend.name}</p>
              <p className="text-xs text-star-blue/70">
                {data.stage.name} · {data.stars.length} stars
              </p>
            </div>
          )}
        </div>

        <div className="glass flex items-center justify-between px-5 py-4">
          <span className="text-sm text-star-white/70">Read-only sky</span>
          <button
            type="button"
            onClick={send}
            disabled={sent || !data}
            className={`rounded-full px-4 py-2 text-sm ${
              sent || !data ? 'bg-white/5 text-star-blue/40' : 'bg-aurora-teal/20 text-aurora-teal active:scale-95'
            }`}
          >
            {sent ? 'Comet sent ☄' : 'Send a comet ☄'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
