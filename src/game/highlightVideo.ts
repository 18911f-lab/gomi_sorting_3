import type { HighlightClip } from './types';

export interface HighlightExportMeta {
  title?: string;
  score?: number;
  rank?: string;
  modeLabel?: string;
}

export interface ExportedVideoResult {
  blob: Blob;
  ext: 'webm' | 'mp4';
  mimeType: string;
}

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

export function pickSupportedVideoMimeType(): { mimeType: string; ext: 'webm' | 'mp4' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: Array<{ mimeType: string; ext: 'webm' | 'mp4' }> = [
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
    { mimeType: 'video/mp4', ext: 'mp4' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return null;
}

function drawExportOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: HighlightClip,
  meta: HighlightExportMeta,
  clipProgress: number,
): void {
  // Subtle cinematic edge vignette + bottom legibility scrim
  const grad = ctx.createLinearGradient(0, h * 0.62, 0, h);
  grad.addColorStop(0, 'rgba(5, 11, 20, 0)');
  grad.addColorStop(1, 'rgba(5, 11, 20, 0.76)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.22);
  topGrad.addColorStop(0, 'rgba(5, 11, 20, 0.58)');
  topGrad.addColorStop(1, 'rgba(5, 11, 20, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h * 0.22);

  // Top-left SLOW-MO badge
  ctx.save();
  ctx.fillStyle = 'rgba(8, 19, 31, 0.78)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(28, 24, 174, 40, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = clip.color || '#fde047';
  ctx.beginPath();
  ctx.arc(52, 44, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 18px "Orbitron", "M PLUS Rounded 1c", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('SLOW-MO', 68, 45);
  ctx.restore();

  // Top-right game brand mark
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '900 30px "M PLUS Rounded 1c", sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(meta.title ?? '分別ダンク DX', w - 32, 45);
  ctx.restore();

  // Bottom-left highlight caption
  ctx.save();
  const slideOffset = (1 - Math.min(1, clipProgress * 4)) * 16;
  ctx.globalAlpha = Math.min(1, clipProgress * 5);
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 10;

  ctx.fillStyle = clip.color || '#fde047';
  ctx.font = '900 44px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(clip.label, 36, h - 68 + slideOffset);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 24px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(clip.sub, 36, h - 32 + slideOffset);
  ctx.restore();

  // Bottom-right score / rank badge when available
  if (typeof meta.score === 'number' && meta.rank) {
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 40px "Orbitron", "M PLUS Rounded 1c", sans-serif';
    ctx.fillText(`${meta.score}点`, w - 36, h - 64);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 20px "M PLUS Rounded 1c", sans-serif';
    ctx.fillText(`${meta.modeLabel ? `${meta.modeLabel} · ` : ''}RANK ${meta.rank}`, w - 36, h - 32);
    ctx.restore();
  }
}

export async function exportHighlightSlowMoVideo(
  clips: HighlightClip[],
  meta: HighlightExportMeta,
  onProgress?: (ratio: number) => void,
  slowMoFactor = 0.36,
): Promise<ExportedVideoResult> {
  if (clips.length === 0) {
    throw new Error('エクスポートするハイライトがありません');
  }
  const format = pickSupportedVideoMimeType();
  if (!format) {
    throw new Error('お使いのブラウザは動画録画エクスポートに非対応です');
  }

  const loadedClips: Array<{ clip: HighlightClip; imgs: HTMLImageElement[]; durationMs: number }> = [];
  for (const clip of clips) {
    const imgs = await loadClipImages(clip);
    if (imgs.length === 0) continue;
    const rawInterval = clip.frameIntervalMs ?? 83;
    const durationMs =
      imgs.length <= 1
        ? 2400
        : Math.max(1800, Math.min(5200, ((imgs.length - 1) * rawInterval) / slowMoFactor));
    loadedClips.push({ clip, imgs, durationMs });
  }
  if (loadedClips.length === 0) {
    throw new Error('映像フレームを読み込めませんでした');
  }

  const w = 1280;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function') {
    throw new Error('動画生成に必要なCanvas機能が利用できません');
  }

  const totalDurationMs = loadedClips.reduce((acc, c) => acc + c.durationMs, 0);
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: format.mimeType,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: BlobPart[] = [];
  const blobPromise = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = () => reject(new Error('動画エンコード中にエラーが発生しました'));
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: format.mimeType }));
    };
  });

  // Draw the initial frame before starting MediaRecorder so frame 0 is never black
  const first = loadedClips[0];
  ctx.fillStyle = '#060f19';
  ctx.fillRect(0, 0, w, h);
  drawBlendedFrame(ctx, first.imgs, 0, w, h, 1.0, 1);
  drawExportOverlay(ctx, w, h, first.clip, meta, 0.25);

  recorder.start(200);
  const startTime = performance.now();

  await new Promise<void>((resolve) => {
    const step = () => {
      const elapsed = performance.now() - startTime;
      const ratio = Math.min(1, elapsed / totalDurationMs);
      onProgress?.(ratio);

      let cursor = 0;
      let active = loadedClips[loadedClips.length - 1];
      let localElapsed = active.durationMs;
      for (const entry of loadedClips) {
        if (elapsed < cursor + entry.durationMs) {
          active = entry;
          localElapsed = elapsed - cursor;
          break;
        }
        cursor += entry.durationMs;
      }

      const clipProgress = Math.max(0, Math.min(1, localElapsed / active.durationMs));
      const pos =
        active.imgs.length <= 1 ? 0 : clipProgress * (active.imgs.length - 1);
      const zoom = 1.0 + clipProgress * 0.055;

      // Subtle fade-in / fade-out between stitched clips
      const fadeIn = Math.min(1, localElapsed / 220);
      const fadeOut = Math.min(1, (active.durationMs - localElapsed) / 220);
      const clipAlpha = loadedClips.length > 1 ? Math.min(fadeIn, fadeOut) : 1;

      ctx.fillStyle = '#060f19';
      ctx.fillRect(0, 0, w, h);
      drawBlendedFrame(ctx, active.imgs, pos, w, h, zoom, clipAlpha);
      drawExportOverlay(ctx, w, h, active.clip, meta, clipProgress);

      if (elapsed >= totalDurationMs) {
        resolve();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }
  const blob = await blobPromise;
  stream.getTracks().forEach((t) => t.stop());
  onProgress?.(1);

  return { blob, ext: format.ext, mimeType: format.mimeType };
}

/**
 * Exports the peak frame of a highlight as a 1200x630 PNG ideal for static OGP meta tags.
 */
export async function exportHighlightOgpPng(
  clip: HighlightClip,
  meta: HighlightExportMeta,
): Promise<Blob> {
  const imgs = await loadClipImages({ ...clip, frames: [clip.dataUrl] });
  if (imgs.length === 0) {
    throw new Error('画像フレームを読み込めませんでした');
  }
  const w = 1200;
  const h = 630;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvasが利用できません');
  }
  ctx.fillStyle = '#060f19';
  ctx.fillRect(0, 0, w, h);
  drawImageCover(ctx, imgs[0], w, h, 1.03, 1);
  drawExportOverlay(ctx, w, h, clip, meta, 1);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!blob) {
    throw new Error('PNG画像の書き出しに失敗しました');
  }
  return blob;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1800);
}
