import { useEffect, useRef } from 'react';
import { drawBlendedFrame, loadClipImages } from '../game/highlightVideo';
import type { HighlightClip } from '../game/types';

interface SlowMoHighlightBgProps {
  highlights: HighlightClip[];
  hideCard: boolean;
  onActiveIndexChange?: (index: number) => void;
  slowMoFactor?: number;
}

/**
 * Full-bleed background canvas that plays captured gameplay highlight sequences
 * in smooth slow motion with crossfade interpolation between frames.
 */
export function SlowMoHighlightBg({
  highlights,
  hideCard,
  onActiveIndexChange,
  slowMoFactor = 0.35,
}: SlowMoHighlightBgProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeIdxRef = useRef(-1);
  const onActiveIndexChangeRef = useRef(onActiveIndexChange);
  onActiveIndexChangeRef.current = onActiveIndexChange;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || highlights.length === 0) return;

    let cancelled = false;
    let rafId = 0;
    const loaded: Array<{ imgs: HTMLImageElement[]; durationMs: number }> = [];

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    (async () => {
      for (const clip of highlights) {
        if (cancelled) return;
        const imgs = await loadClipImages(clip);
        if (imgs.length === 0) continue;
        const rawInterval = clip.frameIntervalMs ?? 83;
        const durationMs =
          imgs.length <= 1
            ? 3200
            : Math.max(2400, Math.min(6000, ((imgs.length - 1) * rawInterval) / slowMoFactor));
        loaded.push({ imgs, durationMs });
      }
      if (cancelled || loaded.length === 0) return;

      const totalMs = loaded.reduce((sum, entry) => sum + entry.durationMs, 0);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const t0 = performance.now();
      const render = () => {
        if (cancelled) return;
        const loopMs = (performance.now() - t0) % totalMs;

        let cursor = 0;
        let idx = 0;
        let localMs = 0;
        for (let i = 0; i < loaded.length; i++) {
          const entry = loaded[i];
          if (loopMs < cursor + entry.durationMs) {
            idx = i;
            localMs = loopMs - cursor;
            break;
          }
          cursor += entry.durationMs;
        }

        if (activeIdxRef.current !== idx) {
          activeIdxRef.current = idx;
          onActiveIndexChangeRef.current?.(idx);
        }

        const active = loaded[idx];
        const progress = Math.max(0, Math.min(1, localMs / active.durationMs));
        const pos = active.imgs.length <= 1 ? 0 : progress * (active.imgs.length - 1);
        const zoom = 1.0 + progress * 0.06;

        const fadeIn = Math.min(1, localMs / 260);
        const fadeOut = Math.min(1, (active.durationMs - localMs) / 260);
        const alpha = loaded.length > 1 ? Math.min(fadeIn, fadeOut) : 1;

        const cw = canvas.width;
        const ch = canvas.height;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#060f19';
        ctx.fillRect(0, 0, cw, ch);
        drawBlendedFrame(ctx, active.imgs, pos, cw, ch, zoom, alpha);

        rafId = requestAnimationFrame(render);
      };
      rafId = requestAnimationFrame(render);
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [highlights, slowMoFactor]);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />
      <div
        className={`absolute inset-0 transition-colors duration-300 ${
          hideCard
            ? 'bg-[radial-gradient(ellipse_at_50%_50%,transparent_48%,rgba(5,10,18,0.5)_100%)]'
            : 'bg-[radial-gradient(ellipse_at_50%_50%,rgba(6,15,25,0.42)_0%,rgba(6,15,25,0.74)_100%)]'
        }`}
      />
    </div>
  );
}
