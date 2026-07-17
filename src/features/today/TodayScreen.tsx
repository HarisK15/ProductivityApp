import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { useSky } from '../sky/useSky';
import { SkyCanvas, type SkyHandle } from '../sky/SkyCanvas';
import { RitualButton } from '../ritual/RitualButton';
import { TaskList } from './TaskList';
import { playComet } from '../../audio/sounds';
import { tasksForDay } from '../../domain/engine';

export function TodayScreen(): JSX.Element {
  const { state, canLightNow, carryOver, dismissCarryOver, consumeComet } = useStore();
  const { stars, progress, dayIndex } = useSky();
  const sky = useRef<SkyHandle>(null);
  const litToday = state.history[state.activeDay]?.lit ?? false;

  // Reveal any waiting comets on open.
  useEffect(() => {
    let comet = consumeComet();
    let delay = 900;
    while (comet) {
      window.setTimeout(() => {
        sky.current?.spawnComet();
        playComet();
      }, delay);
      delay += 1400;
      comet = consumeComet();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onIgnite = (big: boolean) => {
    if (big) sky.current?.flash();
  };

  const carry = state.pendingCarryOver;

  return (
    <div className="relative min-h-full">
      <SkyCanvas
        ref={sky}
        seed={state.userId}
        stars={stars}
        features={progress.stage.features}
        reduceMotion={state.settings.reduceMotion}
        interactive
        dayIndex={dayIndex}
        className="fixed inset-0 -z-10 h-full w-full"
      />

      <div className="mx-auto flex min-h-full max-w-md flex-col px-4 pb-28 pt-[calc(env(safe-area-inset-top)+1rem)]">
        {/* Streak header */}
        <header className="animate-fade-in flex items-center justify-between">
          <div>
            <p className="font-display text-2xl text-star-white text-glow">Lumen</p>
            <p className="text-xs tracking-wider text-star-blue/60 uppercase">{progress.stage.name}</p>
          </div>
          <div className="flex gap-4 text-center">
            <Stat label="streak" value={state.streak.current} accent />
            <Stat label="best" value={state.streak.best} />
            <Stat label="stardust" value={state.streak.stardust} dust />
          </div>
        </header>

        {/* Ritual — the hero moment */}
        <section className="flex flex-1 flex-col items-center justify-center py-10">
          <motion.div
            key={litToday ? 'lit' : 'unlit'}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <RitualButton onIgnite={onIgnite} />
          </motion.div>
          {!litToday && !canLightNow && tasksForDay(state.tasks, state.activeDay).length > 0 && (
            <p className="mt-4 text-center text-sm text-star-blue/60">
              Complete every task to light tonight&apos;s star.
            </p>
          )}
        </section>

        {/* Carry-over prompt */}
        {carry.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass mb-3 flex items-center justify-between rounded-2xl px-4 py-3"
          >
            <span className="text-sm text-star-white/80">
              {carry.length} unfinished from yesterday
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={carryOver}
                className="rounded-xl bg-aurora-teal/20 px-3 py-1.5 text-xs text-aurora-teal"
              >
                Carry over
              </button>
              <button
                type="button"
                onClick={dismissCarryOver}
                className="rounded-xl px-3 py-1.5 text-xs text-star-blue/60"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}

        <TaskList />
      </div>
    </div>
  );
}

function Stat({ label, value, accent, dust }: { label: string; value: number; accent?: boolean; dust?: boolean }): JSX.Element {
  return (
    <div>
      <p className={`font-display text-2xl ${accent ? 'text-star-gold text-glow' : dust ? 'text-aurora-teal' : 'text-star-white/90'}`}>
        {value}
      </p>
      <p className="text-[10px] uppercase tracking-wider text-star-blue/50">{label}</p>
    </div>
  );
}
