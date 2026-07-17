import { useRef, useState, type ReactNode } from 'react';

interface Transform {
  scale: number;
  x: number;
  y: number;
}

/** Lightweight pinch/scroll zoom + drag pan for the Atlas sky. */
export function ZoomPan({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  const [t, setT] = useState<Transform>({ scale: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<number | null>(null);

  const clamp = (s: number) => Math.min(4, Math.max(1, s));

  const onWheel = (e: React.WheelEvent) => {
    const next = clamp(t.scale * (e.deltaY < 0 ? 1.12 : 0.89));
    setT((p) => ({ ...p, scale: next, x: next === 1 ? 0 : p.x, y: next === 1 ? 0 : p.y }));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX - t.x, y: e.clientY - t.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || t.scale === 1) return;
    setT((p) => ({ ...p, x: e.clientX - drag.current!.x, y: e.clientY - drag.current!.y }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const dist = (ts: React.TouchList) =>
    Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const d = dist(e.touches);
      if (pinch.current != null) {
        setT((p) => ({ ...p, scale: clamp(p.scale * (d / pinch.current!)) }));
      }
      pinch.current = d;
    }
  };
  const onTouchEnd = () => {
    pinch.current = null;
  };

  return (
    <div
      className={className}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      style={{ overflow: 'hidden', touchAction: 'none' }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          transform: `translate(${t.x}px, ${t.y}px) scale(${t.scale})`,
          transformOrigin: 'center',
          transition: drag.current || pinch.current ? 'none' : 'transform 0.12s ease-out',
        }}
      >
        {children}
      </div>
      {t.scale > 1 && (
        <button
          type="button"
          onClick={() => setT({ scale: 1, x: 0, y: 0 })}
          className="absolute right-3 top-3 rounded-full glass px-3 py-1 text-xs text-star-blue/80"
        >
          reset zoom
        </button>
      )}
    </div>
  );
}
