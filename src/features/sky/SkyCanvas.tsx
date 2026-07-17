import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import type { Star } from '../../domain/types';
import type { StageFeatures } from '../../domain/growth';
import { seededRandom } from '../../domain/random';
import {
  hsla,
  makeAmbient,
  makeGalaxy,
  makeNebula,
  moonPhase,
  neighbourLinks,
} from './skyMath';

export interface SkyHandle {
  /** Fire a comet across the sky (used for friend reactions + arrivals). */
  spawnComet(): void;
  /** A constellation-wide glow pulse (milestone celebration). */
  flash(): void;
}

interface SkyCanvasProps {
  seed: string;
  stars: Star[];
  features: StageFeatures;
  reduceMotion: boolean;
  hue?: number;
  interactive?: boolean;
  dayIndex?: number;
  className?: string;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  len: number;
  hue: number;
  big: boolean;
}

const KIND_LIGHT: Record<string, number> = {
  normal: 72,
  full: 80,
  golden: 82,
  focus: 78,
  milestone: 88,
};

export const SkyCanvas = forwardRef<SkyHandle, SkyCanvasProps>(function SkyCanvas(
  { seed, stars, features, reduceMotion, hue = 220, interactive = false, dayIndex = 0, className },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const meteorsRef = useRef<Meteor[]>([]);
  const flashRef = useRef(0);
  const pointer = useRef({ x: 0.5, y: 0.5, cx: 0.5, cy: 0.5 });

  const layers = useMemo(
    () => ({
      ambient: makeAmbient(seed, 220),
      nebula: makeNebula(seed, hue),
      galaxy: makeGalaxy(seed),
      links: neighbourLinks(stars),
    }),
    [seed, hue, stars],
  );

  useImperativeHandle(ref, () => ({
    spawnComet() {
      const fromLeft = Math.random() < 0.5;
      meteorsRef.current.push({
        x: fromLeft ? -0.05 : 1.05,
        y: Math.random() * 0.35,
        vx: (fromLeft ? 1 : -1) * (0.6 + Math.random() * 0.3),
        vy: 0.28 + Math.random() * 0.12,
        life: 0,
        max: 1.6,
        len: 0.16,
        hue: 200,
        big: true,
      });
    },
    flash() {
      flashRef.current = 1;
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let W = 0;
    let H = 0;
    let dpr = 1;

    const grain = document.createElement('canvas');
    grain.width = grain.height = 140;
    const gctx = grain.getContext('2d');
    if (gctx) {
      const img = gctx.createImageData(140, 140);
      const rng = seededRandom(seed, 'grain');
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 120 + Math.floor(rng() * 135);
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      gctx.putImageData(img, 0, 0);
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      canvas.width = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let autoMeteorAt = 2 + Math.random() * 4;

    const draw = (timeMs: number) => {
      const t = timeMs / 1000;
      // Parallax easing.
      pointer.current.cx += (pointer.current.x - pointer.current.cx) * 0.06;
      pointer.current.cy += (pointer.current.y - pointer.current.cy) * 0.06;
      const px = interactive && !reduceMotion ? (pointer.current.cx - 0.5) : 0;
      const py = interactive && !reduceMotion ? (pointer.current.cy - 0.5) : 0;

      // Background radial gradient.
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.32, 0, W * 0.5, H * 0.4, Math.max(W, H) * 0.95);
      bg.addColorStop(0, '#0a1024');
      bg.addColorStop(0.5, '#060a18');
      bg.addColorStop(1, '#02030a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Nebula.
      if (features.nebula) {
        ctx.globalCompositeOperation = 'screen';
        for (const b of layers.nebula) {
          const cx = (b.x + px * 0.4 * 0.4) * W;
          const cy = (b.y + py * 0.4 * 0.4) * H;
          const rr = b.r * Math.max(W, H);
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
          const pulse = reduceMotion ? 1 : 0.85 + 0.15 * Math.sin(t * 0.3 + b.x * 6);
          g.addColorStop(0, hsla(b.hue, 70, 60, b.alpha * pulse));
          g.addColorStop(1, hsla(b.hue, 70, 40, 0));
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      // Galaxy spiral.
      if (features.galaxy) {
        ctx.save();
        ctx.translate(W * 0.5, H * 0.5);
        if (!reduceMotion) ctx.rotate(t * 0.008);
        ctx.translate(-W * 0.5, -H * 0.5);
        ctx.globalCompositeOperation = 'screen';
        for (const p of layers.galaxy) {
          ctx.fillStyle = hsla((hue + 20) % 360, 60, 78, p.alpha);
          ctx.fillRect(p.x * W, p.y * H, p.size, p.size);
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.restore();
      }

      // Ambient parallax star field with twinkle.
      for (const s of layers.ambient) {
        const sx = (s.x + px * 0.06 * s.depth) * W;
        const sy = (s.y + py * 0.06 * s.depth) * H;
        const tw = reduceMotion ? 1 : 0.55 + 0.45 * Math.sin(t * s.twinkle * 1.6 + s.phase);
        ctx.globalAlpha = s.baseAlpha * tw;
        ctx.fillStyle = '#eaf0ff';
        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Aurora ribbons near the horizon.
      if (features.aurora) {
        ctx.globalCompositeOperation = 'screen';
        for (let band = 0; band < 3; band++) {
          const baseY = H * (0.68 + band * 0.07);
          const amp = H * 0.05;
          const g = ctx.createLinearGradient(0, baseY - amp, 0, baseY + amp * 2);
          const ah = (hue + 120 + band * 40) % 360;
          g.addColorStop(0, hsla(ah, 80, 60, 0));
          g.addColorStop(0.5, hsla(ah, 80, 62, 0.16));
          g.addColorStop(1, hsla(ah, 80, 60, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 24) {
            const phase = reduceMotion ? 0 : t * 0.35;
            const y = baseY + Math.sin(x * 0.006 + phase + band) * amp + Math.sin(x * 0.013 - phase) * amp * 0.5;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      // Moon with phase shadow.
      if (features.moon) {
        const mx = W * 0.8 + px * 8;
        const my = H * 0.2 + py * 8;
        const mr = Math.min(W, H) * 0.07;
        const glow = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 3);
        glow.addColorStop(0, 'rgba(230,238,255,0.25)');
        glow.addColorStop(1, 'rgba(230,238,255,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fillStyle = '#eef2ff';
        ctx.fill();
        const illum = moonPhase(dayIndex);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(6,10,24,0.92)';
        ctx.beginPath();
        const offset = (1 - illum * 2) * mr;
        ctx.ellipse(mx + offset, my, mr, mr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Constellation connection lines (animated shimmer).
      if (features.connections && stars.length > 1) {
        const sp = (s: Star) => ({ x: (s.x + px * 0.02) * W, y: (s.y + py * 0.02) * H });
        ctx.lineCap = 'round';
        ctx.strokeStyle = hsla(hue, 60, 80, 0.18 + 0.06 * (reduceMotion ? 1 : Math.sin(t * 0.6)));
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 1; i < stars.length; i++) {
          const a = sp(stars[i - 1]);
          const b = sp(stars[i]);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
        if (features.richConnections) {
          ctx.strokeStyle = hsla(hue, 60, 80, 0.08);
          ctx.beginPath();
          for (const [i, j] of layers.links) {
            const a = sp(stars[i]);
            const b = sp(stars[j]);
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
          }
          ctx.stroke();
        }
      }

      // The user's stars, with bloom + pulse.
      const flash = flashRef.current;
      if (flash > 0 && !reduceMotion) flashRef.current = Math.max(0, flash - 0.012);
      for (const s of stars) {
        const sx = (s.x + px * 0.02) * W;
        const sy = (s.y + py * 0.02) * H;
        const pulse = s.pulse && !reduceMotion ? 0.8 + 0.35 * Math.sin(t * 2.4 + s.index) : 1;
        const bright = Math.min(1, s.brightness * pulse + flash * 0.4);
        const light = KIND_LIGHT[s.kind] ?? 72;
        const r = s.radius * (1 + flash * 0.5);
        const bloom = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 6);
        bloom.addColorStop(0, hsla(s.hue, 90, light, 0.9 * bright));
        bloom.addColorStop(0.25, hsla(s.hue, 90, light, 0.35 * bright));
        bloom.addColorStop(1, hsla(s.hue, 90, light, 0));
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hsla(s.hue, 60, 96, bright);
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      // Auto shooting stars.
      if (features.shootingStars && !reduceMotion) {
        autoMeteorAt -= 1 / 60;
        if (autoMeteorAt <= 0) {
          autoMeteorAt = 4 + Math.random() * 6;
          meteorsRef.current.push({
            x: Math.random() * 0.6,
            y: Math.random() * 0.3,
            vx: 0.5 + Math.random() * 0.3,
            vy: 0.22 + Math.random() * 0.1,
            life: 0,
            max: 1.1,
            len: 0.1,
            hue: 210,
            big: false,
          });
        }
      }

      // Meteors + comets.
      const dt = 1 / 60;
      const alive: Meteor[] = [];
      for (const m of meteorsRef.current) {
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const k = 1 - m.life / m.max;
        if (k > 0 && m.x > -0.2 && m.x < 1.2) {
          const hx = m.x * W;
          const hy = m.y * H;
          const tx = (m.x - m.vx * m.len) * W;
          const ty = (m.y - m.vy * m.len) * H;
          const grad = ctx.createLinearGradient(hx, hy, tx, ty);
          grad.addColorStop(0, hsla(m.hue, 80, 92, 0.95 * k));
          grad.addColorStop(1, hsla(m.hue, 80, 80, 0));
          ctx.strokeStyle = grad;
          ctx.lineWidth = m.big ? 3 : 1.6;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.fillStyle = hsla(m.hue, 80, 96, k);
          ctx.beginPath();
          ctx.arc(hx, hy, m.big ? 3 : 1.6, 0, Math.PI * 2);
          ctx.fill();
          alive.push(m);
        }
      }
      meteorsRef.current = alive;

      // Film grain.
      if (gctx) {
        ctx.globalAlpha = 0.035;
        ctx.globalCompositeOperation = 'overlay';
        const ox = reduceMotion ? 0 : (Math.sin(t * 20) * 6) | 0;
        for (let x = -140; x < W; x += 140) for (let y = -140; y < H; y += 140) ctx.drawImage(grain, x + ox, y);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [seed, stars, features, reduceMotion, hue, interactive, dayIndex, layers]);

  const onPointer = (e: React.PointerEvent) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current.x = (e.clientX - rect.left) / rect.width;
    pointer.current.y = (e.clientY - rect.top) / rect.height;
  };

  return <canvas ref={canvasRef} className={className} onPointerMove={onPointer} />;
});
