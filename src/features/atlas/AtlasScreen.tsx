import { useState } from 'react';
import { useStore } from '../../state/store';
import { useSky } from '../sky/useSky';
import { SkyCanvas } from '../sky/SkyCanvas';
import { ZoomPan } from './ZoomPan';
import { HistoryCalendar } from './HistoryCalendar';
import { STAGES, type StageDef } from '../../domain/growth';

export function AtlasScreen(): JSX.Element {
  const { state } = useStore();
  const { stars, progress, dayIndex } = useSky();
  const [preview, setPreview] = useState<StageDef | null>(null);

  const shown = preview ?? progress.stage;

  return (
    <div className="mx-auto max-w-md px-4 pb-28 pt-[calc(env(safe-area-inset-top)+1rem)]">
      <h1 className="mb-1 font-display text-2xl text-star-white text-glow">Sky Atlas</h1>
      <p className="mb-4 text-sm text-star-blue/60">
        Your constellation grows with stars and streak quality. Pinch or scroll to zoom.
      </p>

      {/* Zoomable sky */}
      <div className="relative mb-2 h-72 overflow-hidden rounded-3xl border border-star-blue/10">
        <ZoomPan className="absolute inset-0">
          <SkyCanvas
            seed={state.userId}
            stars={stars}
            features={shown.features}
            reduceMotion={state.settings.reduceMotion}
            dayIndex={dayIndex}
            className="h-full w-full"
          />
        </ZoomPan>
        <div className="pointer-events-none absolute bottom-3 left-4">
          <p className="font-display text-lg text-star-white">{shown.name}</p>
          <p className="text-xs text-star-blue/70">{shown.blurb}</p>
        </div>
        {preview && (
          <button
            type="button"
            onClick={() => setPreview(null)}
            className="absolute left-3 top-3 rounded-full glass px-3 py-1 text-xs text-aurora-teal"
          >
            ← back to yours
          </button>
        )}
      </div>

      {/* Progress toward next stage */}
      {progress.next && !preview && (
        <div className="glass mb-5 rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-star-white/80">Next: {progress.next.name}</span>
            <span className="text-star-blue/60">{Math.round(progress.toNext * 100)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-star-blue to-star-gold transition-[width] duration-500"
              style={{ width: `${progress.toNext * 100}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-star-blue/60">
            Needs {progress.next.minStars} stars · best streak {progress.next.minBestStreak}
            {'  '}(you: {progress.totalStars} · {progress.bestStreak})
          </p>
        </div>
      )}

      {/* Stage ladder — the growth rules, made legible */}
      <h3 className="mb-2 font-display text-lg text-star-white">Evolution stages</h3>
      <div className="mb-6 flex flex-col gap-2">
        {STAGES.map((s) => {
          const unlocked = progress.totalStars >= s.minStars && progress.bestStreak >= s.minBestStreak;
          const current = s.key === progress.stage.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setPreview(s)}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors ${
                current ? 'glass ring-1 ring-star-gold/40' : 'bg-white/[0.03]'
              }`}
            >
              <span className={`text-lg ${unlocked ? 'text-star-gold' : 'text-star-blue/30'}`}>
                {unlocked ? '✦' : '○'}
              </span>
              <span className="flex-1">
                <span className="flex items-center gap-2">
                  <span className={`text-sm ${unlocked ? 'text-star-white' : 'text-star-blue/50'}`}>{s.name}</span>
                  {current && <span className="text-[10px] uppercase tracking-wide text-star-gold">current</span>}
                </span>
                <span className="text-xs text-star-blue/50">{s.blurb}</span>
              </span>
              <span className="text-right text-[10px] text-star-blue/50">
                {s.minStars}★<br />
                {s.minBestStreak}🔥
              </span>
            </button>
          );
        })}
      </div>

      <HistoryCalendar />
    </div>
  );
}
