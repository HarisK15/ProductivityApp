import { motion } from 'framer-motion';
import { useMemo } from 'react';

interface IgniteOverlayProps {
  big: boolean;
  hue: number;
  reduceMotion: boolean;
  onDone(): void;
}

/** A one-shot particle burst + expanding shockwave for the ignite moment. */
export function IgniteOverlay({ big, hue, reduceMotion, onDone }: IgniteOverlayProps): JSX.Element {
  const count = reduceMotion ? 0 : big ? 34 : 20;
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const dist = (big ? 150 : 100) + Math.random() * (big ? 140 : 80);
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          size: 2 + Math.random() * (big ? 5 : 3),
          delay: Math.random() * 0.08,
          h: hue + (Math.random() * 40 - 20),
        };
      }),
    [count, big, hue],
  );

  const dur = reduceMotion ? 0.3 : 1.2;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
      {/* Shockwave ring */}
      <motion.div
        initial={{ scale: 0, opacity: 0.8 }}
        animate={{ scale: reduceMotion ? 1 : big ? 6 : 4, opacity: 0 }}
        transition={{ duration: dur, ease: 'easeOut' }}
        onAnimationComplete={onDone}
        className="absolute rounded-full"
        style={{
          width: 120,
          height: 120,
          border: `2px solid hsla(${hue}, 90%, 80%, 0.8)`,
          boxShadow: `0 0 60px hsla(${hue}, 90%, 70%, 0.6)`,
        }}
      />
      {/* Central flash */}
      <motion.div
        initial={{ scale: 0.2, opacity: 0.9 }}
        animate={{ scale: reduceMotion ? 1 : big ? 3 : 2, opacity: 0 }}
        transition={{ duration: dur * 0.8, ease: 'easeOut' }}
        className="absolute rounded-full"
        style={{
          width: 90,
          height: 90,
          background: `radial-gradient(circle, hsla(${hue},95%,92%,0.95), hsla(${hue},90%,70%,0) 70%)`,
        }}
      />
      {/* Particles */}
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.4 }}
          transition={{ duration: dur, delay: p.delay, ease: 'easeOut' }}
          className="absolute rounded-full"
          style={{
            width: p.size,
            height: p.size,
            background: `hsl(${p.h}, 90%, 85%)`,
            boxShadow: `0 0 8px hsl(${p.h}, 90%, 75%)`,
          }}
        />
      ))}
    </div>
  );
}
