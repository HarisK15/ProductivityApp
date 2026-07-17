import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../../state/store';
import { playCharge, playIgnite } from '../../audio/sounds';
import { hueForKind } from './kind';
import { IgniteOverlay } from './IgniteOverlay';

const HOLD_MS = 1500;
const R = 54;
const C = 2 * Math.PI * R;

interface RitualButtonProps {
  /** Called the instant a star ignites, so the sky can flash/celebrate. */
  onIgnite(big: boolean, milestone?: number): void;
}

export function RitualButton({ onIgnite }: RitualButtonProps): JSX.Element {
  const { state, canLightNow, light } = useStore();
  const reduceMotion = state.settings.reduceMotion;
  const litToday = state.history[state.activeDay]?.lit ?? false;

  const [progress, setProgress] = useState(0);
  const [burst, setBurst] = useState<{ big: boolean; hue: number } | null>(null);
  const holding = useRef(false);
  const raf = useRef(0);
  const lastCharge = useRef(0);

  const stop = useCallback(() => {
    holding.current = false;
    cancelAnimationFrame(raf.current);
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const ignite = useCallback(() => {
    stop();
    setProgress(0);
    const result = light();
    if (!result) return;
    const hue = hueForKind(result.record.kind);
    playIgnite(result.big);
    setBurst({ big: result.big, hue });
    onIgnite(result.big, result.record.milestone);
  }, [light, onIgnite, stop]);

  const tick = useCallback(
    (start: number) => {
      const loop = (now: number) => {
        if (!holding.current) return;
        const p = Math.min(1, (now - start) / HOLD_MS);
        setProgress(p);
        if (!reduceMotion && now - lastCharge.current > 90) {
          lastCharge.current = now;
          playCharge(p);
        }
        if (p >= 1) ignite();
        else raf.current = requestAnimationFrame(loop);
      };
      raf.current = requestAnimationFrame(loop);
    },
    [ignite, reduceMotion],
  );

  const onDown = useCallback(() => {
    if (!canLightNow) return;
    if (reduceMotion) {
      ignite();
      return;
    }
    holding.current = true;
    lastCharge.current = 0;
    tick(performance.now());
  }, [canLightNow, ignite, reduceMotion, tick]);

  const onUp = useCallback(() => {
    if (!holding.current) return;
    stop();
    // Ease the ring back down.
    const from = progress;
    const t0 = performance.now();
    const relax = (now: number) => {
      const k = Math.min(1, (now - t0) / 260);
      setProgress(from * (1 - k));
      if (k < 1) raf.current = requestAnimationFrame(relax);
    };
    raf.current = requestAnimationFrame(relax);
  }, [progress, stop]);

  // --- Serene "already lit" state ---
  if (litToday && !burst) {
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="glass flex h-32 w-32 items-center justify-center rounded-full">
          <div className="text-center">
            <div className="text-3xl">✦</div>
            <div className="mt-1 text-xs tracking-wide text-star-blue/80">tonight is lit</div>
          </div>
        </div>
        <p className="font-display text-lg text-star-white/90">Return tomorrow</p>
      </div>
    );
  }

  const ready = canLightNow;
  const label = ready ? 'Hold to light' : 'Finish your tasks';

  return (
    <div className="relative flex flex-col items-center gap-3 select-none">
      <AnimatePresence>
        {burst && (
          <IgniteOverlay
            big={burst.big}
            hue={burst.hue}
            reduceMotion={reduceMotion}
            onDone={() => setBurst(null)}
          />
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        aria-label={label}
        disabled={!ready}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerLeave={onUp}
        onPointerCancel={onUp}
        whileTap={ready ? { scale: 0.97 } : undefined}
        className="relative flex h-36 w-36 items-center justify-center rounded-full outline-none"
        style={{ touchAction: 'none' }}
      >
        <svg width="128" height="128" viewBox="0 0 128 128" className="absolute -rotate-90">
          <circle cx="64" cy="64" r={R} fill="none" stroke="rgba(168,200,255,0.12)" strokeWidth="4" />
          <circle
            cx="64"
            cy="64"
            r={R}
            fill="none"
            stroke="url(#ritualGrad)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
            style={{ filter: 'drop-shadow(0 0 10px rgba(255,220,140,0.6))' }}
          />
          <defs>
            <linearGradient id="ritualGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#a8c8ff" />
              <stop offset="100%" stopColor="#ffe9a8" />
            </linearGradient>
          </defs>
        </svg>
        <motion.div
          animate={
            ready && !reduceMotion
              ? { boxShadow: ['0 0 20px rgba(255,220,140,0.25)', '0 0 40px rgba(255,220,140,0.5)', '0 0 20px rgba(255,220,140,0.25)'] }
              : {}
          }
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className={`flex h-24 w-24 items-center justify-center rounded-full glass ${ready ? '' : 'opacity-50'}`}
          style={{ transform: `scale(${1 + progress * 0.08})` }}
        >
          <span className="text-3xl" style={{ opacity: 0.85 + progress * 0.15 }}>
            ✦
          </span>
        </motion.div>
      </motion.button>
      <p className="font-display text-lg text-star-white/90">{label}</p>
      {progress > 0 && progress < 1 && (
        <p className="text-xs text-star-blue/70">gathering light…</p>
      )}
    </div>
  );
}
