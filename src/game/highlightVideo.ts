import type { HighlightClip } from './types';

/**
 * Loads image elements for all frames of a highlight clip.
 * Falls back to the single peak `dataUrl` when `frames` is absent.
 */
export async function loadClipImages(clip: HighlightClip): Promise<HTMLImageElement[]> {
  const sources = clip.frames && clip.frames.length > 0 ? clip.frames : [clip.dataUrl];
  const results = await Promise.all(
    sources.map(
      (src) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        }),
    ),
  );
  return results.filter((img): img is HTMLImageElement => img !== null);
}

/**
 * Draws an image covering the target canvas rectangle with a subtle zoom drift.
 */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  zoom = 1,
  alpha = 1,
): void {
  if (!img.naturalWidth || !img.naturalHeight || alpha <= 0.005) return;
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = targetW / targetH;
  let drawW = targetW;
  let drawH = targetH;
  if (srcRatio > dstRatio) {
    drawH = targetH * zoom;
    drawW = drawH * srcRatio;
  } else {
    drawW = targetW * zoom;
    drawH = drawW / srcRatio;
  }
  const dx = (targetW - drawW) * 0.5;
  const dy = (targetH - drawH) * 0.5;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

/**
 * Draws a blended frame between two adjacent images for silky slow-motion playback.
 */
export function drawBlendedFrame(
  ctx: CanvasRenderingContext2D,
  imgs: HTMLImageElement[],
  position: number,
  targetW: number,
  targetH: number,
  zoom = 1,
  clipAlpha = 1,
): void {
  if (imgs.length === 0) return;
  const clamped = Math.max(0, Math.min(imgs.length - 1, position));
  const i0 = Math.floor(clamped);
  const i1 = Math.min(imgs.length - 1, i0 + 1);
  const frac = clamped - i0;

  drawImageCover(ctx, imgs[i0], targetW, targetH, zoom, clipAlpha);
  if (i1 !== i0 && frac > 0.01) {
    // Smoothstep blend eliminates harsh frame snapping in slow motion
    const smoothFrac = frac * frac * (3 - 2 * frac);
    drawImageCover(ctx, imgs[i1], targetW, targetH, zoom, clipAlpha * smoothFrac);
  }
}
