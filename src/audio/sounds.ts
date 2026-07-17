/**
 * Tiny procedural sound engine built on the Web Audio API — no asset files.
 * Every sound is synthesised on the fly so the whole app stays a few hundred KB.
 * A single shared AudioContext is created lazily on first (user-gesture) play,
 * satisfying browser autoplay policies. Global mute is a hard gate.
 */

let ctx: AudioContext | null = null;
let muted = false;

function ac(): AudioContext | null {
  if (muted) return null;
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function setMuted(value: boolean): void {
  muted = value;
}

interface ToneOpts {
  freq: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  detune?: number;
  delay?: number;
}

function tone(a: AudioContext, o: ToneOpts): void {
  const t0 = a.currentTime + (o.delay ?? 0);
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.detune) osc.detune.setValueAtTime(o.detune, t0);
  const peak = o.gain ?? 0.2;
  const atk = o.attack ?? 0.01;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.duration);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + o.duration + 0.05);
}

/** A rising shimmer while the ritual button is held. `progress` is 0..1. */
export function playCharge(progress: number): void {
  const a = ac();
  if (!a) return;
  const base = 220 + progress * 440;
  tone(a, { freq: base, duration: 0.12, type: 'triangle', gain: 0.05 + progress * 0.08, attack: 0.02 });
}

/** The payoff chime when a star ignites — a warm major arpeggio with sparkle. */
export function playIgnite(big = false): void {
  const a = ac();
  if (!a) return;
  const root = 523.25; // C5
  const notes = big ? [root, 659.25, 783.99, 1046.5, 1318.5] : [root, 659.25, 783.99];
  notes.forEach((f, i) => {
    tone(a, { freq: f, duration: 1.1 - i * 0.08, type: 'sine', gain: 0.16, attack: 0.008, delay: i * 0.07 });
    tone(a, { freq: f * 2, duration: 0.5, type: 'sine', gain: 0.04, delay: i * 0.07 });
  });
  if (big) tone(a, { freq: 130.81, duration: 1.4, type: 'sine', gain: 0.12, delay: 0.05 });
}

/** A downward whoosh as a comet streaks across the sky. */
export function playComet(): void {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(1200, t0);
  osc.frequency.exponentialRampToValueAtTime(180, t0 + 0.9);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2400, t0);
  filter.frequency.exponentialRampToValueAtTime(400, t0 + 0.9);
  osc.connect(filter).connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + 1.05);
}

/** A soft tick for task completion. */
export function playTick(): void {
  const a = ac();
  if (!a) return;
  tone(a, { freq: 880, duration: 0.14, type: 'sine', gain: 0.08, attack: 0.005 });
}
