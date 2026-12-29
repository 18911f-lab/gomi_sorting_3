import * as THREE from 'three';
import type { TrashCategory } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createCourtTextures(maxAnisotropy: number, wide = false) {
  const W = 1024;
  const H = 1024;
  const [albedoCanvas, ctx] = makeCanvas(W, H);
  const [roughCanvas, rCtx] = makeCanvas(W, H);

  // Base warm maple hardwood floor
  ctx.fillStyle = '#c88c4b';
  ctx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, W, H);

  // Draw staggered parquet planks
  const cols = 32;
  const plankW = W / cols;
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let c = 0; c < cols; c++) {
    let y = -Math.floor(rand() * 80);
    while (y < H) {
      const plankH = 70 + Math.floor(rand() * 90);
      const tone = rand();
      const r = Math.round(188 + tone * 34 - 14);
      const g = Math.round(132 + tone * 26 - 10);
      const b = Math.round(68 + tone * 20 - 8);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(c * plankW, y, plankW, plankH);

      // Subtle wood grain streaks
      ctx.fillStyle = `rgba(110, 62, 22, ${0.05 + rand() * 0.08})`;
      for (let s = 0; s < 3; s++) {
        const sx = c * plankW + 2 + rand() * (plankW - 4);
        ctx.fillRect(sx, y, 1.2, plankH);
      }

      // Plank seams
      ctx.strokeStyle = 'rgba(92, 52, 20, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(c * plankW + 0.5, y + 0.5, plankW - 1, plankH - 1);

      // Roughness variation per plank for realistic court light reflections
      const rv = Math.round(88 + rand() * 48);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(c * plankW, y, plankW, plankH);
      rCtx.strokeStyle = 'rgb(180,180,180)';
      rCtx.lineWidth = 1;
      rCtx.strokeRect(c * plankW + 0.5, y + 0.5, plankW - 1, plankH - 1);

      y += plankH;
    }
  }

  // Painted court aprons (subtle tinted zones for the two sorting hoops)
  // Left = 可燃 (warm crimson tint), Right = 資源 (emerald tint)
  ctx.save();
  ctx.globalAlpha = 0.28;
  if (wide) {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(156, 60, 152, 300);
    ctx.fillStyle = '#059669';
    ctx.fillRect(344, 60, 152, 300);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(530, 60, 152, 300);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(716, 60, 152, 300);
  } else {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(180, 60, 260, 300);
    ctx.fillStyle = '#059669';
    ctx.fillRect(584, 60, 260, 300);
  }
  ctx.restore();

  // Outer court border stain (dark navy hardwood apron)
  ctx.strokeStyle = '#1b3146';
  ctx.lineWidth = 68;
  ctx.strokeRect(0, 0, W, H);

  // Subtle glossy clearcoat over painted lines
  const drawLine = (fn: () => void, width = 8, color = '#f8fafc') => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    fn();
    ctx.stroke();

    rCtx.strokeStyle = 'rgb(65,65,65)';
    rCtx.lineWidth = width;
    rCtx.beginPath();
    fn();
    rCtx.stroke();
  };

  // Outer boundary
  drawLine(() => {
    ctx.rect(52, 52, W - 104, H - 104);
  }, 9);

  // Midcourt line
  drawLine(() => {
    ctx.moveTo(52, H * 0.56);
    ctx.lineTo(W - 52, H * 0.56);
  }, 8);

  // Center circle & stylized paw emblem
  ctx.save();
  ctx.fillStyle = '#163047';
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.56, 86, 0, Math.PI * 2);
  ctx.fill();
  // Cute court emblem paw
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.56 + 14, 24, 0, Math.PI * 2);
  ctx.fill();
  for (const [ox, oy] of [
    [-26, -12],
    [-9, -27],
    [9, -27],
    [26, -12],
  ]) {
    ctx.beginPath();
    ctx.ellipse(W / 2 + ox, H * 0.56 + oy, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawLine(() => {
    ctx.arc(W / 2, H * 0.56, 88, 0, Math.PI * 2);
  }, 8);

  // Sorting keys (lanes) & semicircles
  if (wide) {
    drawLine(() => {
      ctx.rect(156, 56, 152, 304);
      ctx.rect(344, 56, 152, 304);
      ctx.rect(530, 56, 152, 304);
      ctx.rect(716, 56, 152, 304);
    }, 6);
    for (const cx of [232, 420, 606, 792]) {
      drawLine(() => {
        ctx.arc(cx, 360, 44, 0, Math.PI);
      }, 5);
    }
    drawLine(() => {
      ctx.moveTo(52, 445);
      ctx.lineTo(W - 52, 445);
    }, 6, 'rgba(255,255,255,0.78)');

    ctx.save();
    ctx.font = '900 32px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillText('可燃', 232, 215);
    ctx.fillText('資源', 420, 215);
    ctx.fillText('不燃', 606, 215);
    ctx.fillText('粗大/他', 792, 215);
    ctx.restore();
  } else {
    drawLine(() => {
      ctx.rect(180, 56, 260, 304);
      ctx.rect(584, 56, 260, 304);
    }, 7);

    // Free throw semicircles
    drawLine(() => {
      ctx.arc(310, 360, 62, 0, Math.PI);
    }, 6);
    drawLine(() => {
      ctx.arc(714, 360, 62, 0, Math.PI);
    }, 6);

    // Wide sweeping 3-point arc covering the sorting end
    drawLine(() => {
      ctx.arc(W / 2, 130, 390, 0.14 * Math.PI, 0.86 * Math.PI);
    }, 7, 'rgba(255,255,255,0.82)');

    // Lane chevrons/arrows guiding player forward
    ctx.save();
    ctx.font = '900 44px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillText('可燃', 310, 215);
    ctx.fillText('資源', 714, 215);
    ctx.restore();
  }

  // Subtle floor vignette for arena depth
  const grad = ctx.createRadialGradient(W / 2, H * 0.48, 220, W / 2, H * 0.5, 680);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(8,18,28,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createBackboardTexture(category: TrashCategory, maxAnisotropy: number) {
  const W = 512;
  const H = 340;
  const [canvas, ctx] = makeCanvas(W, H);
  const accent =
    category === 'burn'
      ? '#ef4444'
      : category === 'res'
        ? '#10b981'
        : category === 'nonburn'
          ? '#3b82f6'
          : '#f59e0b';
  const softBg =
    category === 'burn'
      ? '#2a0d12'
      : category === 'res'
        ? '#09241c'
        : category === 'nonburn'
          ? '#0c1f3a'
          : '#2c1c07';

  // Translucent dark tinted glass interior
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, softBg);
  bgGrad.addColorStop(1, 'rgba(12, 22, 34, 0.92)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal glass reflection stripe
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(130, 0);
  ctx.lineTo(40, H);
  ctx.lineTo(-40, H);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(160, 0);
  ctx.lineTo(195, 0);
  ctx.lineTo(105, H);
  ctx.lineTo(70, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Outer frame stripe
  ctx.strokeStyle = accent;
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, W - 22, H - 22);

  // Inner crisp white hairline
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  // Shooter's square behind rim
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(W / 2 - 58, H - 118, 116, 86);

  // Category emblem on top-left & crisp Japanese label
  ctx.save();
  if (category === 'burn') {
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.moveTo(118, 165);
    ctx.bezierCurveTo(75, 130, 82, 72, 122, 52);
    ctx.bezierCurveTo(116, 82, 134, 92, 142, 74);
    ctx.bezierCurveTo(166, 98, 164, 140, 118, 165);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(119, 152);
    ctx.bezierCurveTo(98, 132, 102, 104, 120, 92);
    ctx.bezierCurveTo(138, 104, 140, 132, 119, 152);
    ctx.fill();
  } else if (category === 'res') {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(122, 62);
    ctx.lineTo(166, 142);
    ctx.lineTo(78, 142);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath();
    ctx.arc(122, 116, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (category === 'nonburn') {
    // Crisp blue lightning/bolt diamond for non-burnables & metals
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.moveTo(122, 54);
    ctx.lineTo(166, 112);
    ctx.lineTo(122, 168);
    ctx.lineTo(78, 112);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(122, 78);
    ctx.lineTo(144, 112);
    ctx.lineTo(122, 144);
    ctx.lineTo(100, 112);
    ctx.closePath();
    ctx.fill();
  } else {
    // Amber oversized box emblem for bulky / non-collected
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(80, 74, 84, 74);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(122, 74);
    ctx.lineTo(122, 148);
    ctx.moveTo(80, 106);
    ctx.lineTo(164, 106);
    ctx.stroke();
  }
  ctx.restore();

  // Bold label
  ctx.fillStyle = '#ffffff';
  ctx.font =
    category === 'other'
      ? '900 76px "M PLUS Rounded 1c", sans-serif'
      : '900 108px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const label =
    category === 'burn'
      ? '可燃'
      : category === 'res'
        ? '資源'
        : category === 'nonburn'
          ? '不燃'
          : '粗大/他';
  ctx.fillText(label, category === 'other' ? 182 : 188, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRibbonTexture(maxAnisotropy: number) {
  const W = 512;
  const H = 64;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#0c1d2e';
  ctx.fillRect(0, 0, W, H);

  // Diagonal eco-arena chevrons
  ctx.fillStyle = '#1e3a52';
  for (let x = -40; x < W + 40; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 20, H);
    ctx.closePath();
    ctx.fill();
  }

  ctx.font = '800 24px "Orbitron", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('SORT', 20, H / 2 + 1);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('·', 112, H / 2 + 1);
  ctx.fillStyle = '#34d399';
  ctx.fillText('DUNK', 138, H / 2 + 1);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('·', 238, H / 2 + 1);
  ctx.fillStyle = '#fb7185';
  ctx.fillText('ARENA', 266, H / 2 + 1);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('·', 392, H / 2 + 1);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('DX', 420, H / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWallTexture(maxAnisotropy: number) {
  const W = 512;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  // Upper slate wall panels
  ctx.fillStyle = '#1d3247';
  ctx.fillRect(0, 0, W, H * 0.62);

  // Acoustic vertical ribs
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let x = 0; x < W; x += 24) {
    ctx.fillRect(x, 0, 8, H * 0.62);
  }

  // Lower warm gym wood wainscoting
  ctx.fillStyle = '#734a28';
  ctx.fillRect(0, H * 0.62, W, H * 0.38);
  ctx.fillStyle = 'rgba(40,20,6,0.22)';
  for (let x = 0; x < W; x += 16) {
    ctx.fillRect(x, H * 0.62, 2, H * 0.38);
  }

  // Accent molding bar
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, H * 0.61, W, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createShadowTexture() {
  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(6, 12, 20, 0.56)');
  g.addColorStop(0.55, 'rgba(6, 12, 20, 0.24)');
  g.addColorStop(1, 'rgba(6, 12, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export class ScoreboardCanvas {
  public readonly texture: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private lastKey = '';

  constructor(maxAnisotropy: number) {
    [this.canvas, this.ctx] = makeCanvas(1024, 300);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
    this.draw(0, 90, 0, false, false, '');
  }

  public drawBlank() {
    if (this.lastKey === '__blank__') return;
    this.lastKey = '__blank__';

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    ctx.fillStyle = '#070e16';
    ctx.fillRect(0, 0, W, H);

    // Subtle LED scanline grid so the jumbotron still feels physical
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < H; y += 8) {
      ctx.fillRect(0, y, W, 2);
    }

    this.texture.needsUpdate = true;
  }

  public draw(
    score: number,
    timeLeft: number,
    combo: number,
    fever: boolean,
    urgentBlink: boolean,
    banner: string,
    slowMo = false,
    fx?: {
      animTime?: number;
      dunkFlash?: number;
      goldFlash?: boolean;
      hoopCount?: 2 | 4;
    },
  ) {
    const animStep = Math.floor((fx?.animTime ?? 0) * 18);
    const flash = Math.max(0, Math.min(1, fx?.dunkFlash ?? 0));
    const flashStep = Math.round(flash * 20);
    const gold = Boolean(fx?.goldFlash);
    const hc = fx?.hoopCount ?? 2;
    const isDynamic = fever || flashStep > 0 || slowMo;
    const key = `${score}|${timeLeft.toFixed(2)}|${combo}|${fever ? 1 : 0}|${urgentBlink ? 1 : 0}|${banner}|${slowMo ? 1 : 0}|${flashStep}|${gold ? 1 : 0}|${hc}|${isDynamic ? animStep : 0}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const t = fx?.animTime ?? 0;

    // 1. Animated Stadium Backdrop
    if (fever || (flash > 0.05 && gold)) {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      const pulse = 0.5 + 0.5 * Math.sin(t * 9);
      bg.addColorStop(0, gold && flash > 0.25 ? '#4a2600' : pulse > 0.5 ? '#2c1503' : '#1f0e06');
      bg.addColorStop(0.5, fever ? '#1e1008' : '#0f172a');
      bg.addColorStop(1, gold && flash > 0.25 ? '#3d1e00' : pulse > 0.5 ? '#1c0f24' : '#2b1605');
      ctx.fillStyle = bg;
    } else if (flash > 0.05) {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, `rgba(14, 52, 92, ${0.95})`);
      bg.addColorStop(0.5, '#071422');
      bg.addColorStop(1, `rgba(80, 42, 12, ${0.85})`);
      ctx.fillStyle = bg;
    } else {
      ctx.fillStyle = '#070e16';
    }
    ctx.fillRect(0, 0, W, H);

    // 2. Fever Rainbow Equalizer Bars on both sides
    if (fever || flash > 0.15) {
      const bars = 10;
      const barAlpha = fever ? 0.42 : flash * 0.24;
      const rainbow = ['#ff2e4c', '#ff9900', '#fde047', '#33ff66', '#38bdf8', '#a855f7'];
      for (let i = 0; i < bars; i++) {
        const bh = 28 + Math.abs(Math.sin(t * (fever ? 11 : 14) + i * 0.85)) * (fever ? 158 : 120 * Math.max(0.4, flash));
        const rIdx = (i + Math.floor(t * 9)) % rainbow.length;
        ctx.save();
        ctx.globalAlpha = barAlpha;
        ctx.fillStyle = fever ? rainbow[rIdx] : gold ? '#fbbf24' : '#38bdf8';
        ctx.fillRect(26 + i * 16, 198 - bh, 11, bh);
        ctx.fillRect(W - 37 - i * 16, 198 - bh, 11, bh);
        ctx.restore();
      }
    }

    // 3. Sweeping Diagonal Stadium Light Beams on Dunk Flash / Fever
    if (flash > 0.04 || fever) {
      const beamAlpha = Math.max(flash * 0.28, fever ? 0.16 : 0);
      const rainbow = ['rgba(255, 46, 76,', 'rgba(253, 224, 71,', 'rgba(56, 189, 248,', 'rgba(168, 85, 247,'];
      ctx.save();
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = fever
          ? `${rainbow[(b + Math.floor(t * 3)) % rainbow.length]} ${beamAlpha})`
          : gold
            ? `rgba(253, 224, 71, ${beamAlpha})`
            : `rgba(56, 189, 248, ${beamAlpha})`;
        const bx = ((t * (fever ? 260 : 460) + b * 360) % (W + 300)) - 150;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 90, 0);
        ctx.lineTo(bx - 40, H);
        ctx.lineTo(bx - 130, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Radial Burst behind Score during Dunk Flash
    if (flash > 0.04) {
      const grad = ctx.createRadialGradient(W * 0.25, 118, 12, W * 0.25, 118, 220);
      grad.addColorStop(0, gold ? `rgba(253, 224, 71, ${flash * 0.55})` : `rgba(56, 189, 248, ${flash * 0.45})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W * 0.55, 205);

      // Subtle white flash strobe on peak impact
      if (flash > 0.72) {
        ctx.fillStyle = `rgba(255, 250, 220, ${(flash - 0.72) * 0.65})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // Subtle LED scanline grid
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < H; y += 8) {
      ctx.fillRect(0, y, W, 2);
    }

    // 5. Animated Perimeter Marquee LED Bulbs
    if (fever || flash > 0.08) {
      const cols = 30;
      const rows = 9;
      const phase = Math.floor(t * (fever ? 16 : 22));
      const rainbowBulbs = ['#ff2e4c', '#ff9900', '#fde047', '#33ff66', '#38bdf8', '#a855f7'];
      const drawBulb = (bx: number, by: number, idx: number) => {
        const lit = (idx + phase) % 3 === 0;
        const color = fever
          ? rainbowBulbs[(idx + phase) % rainbowBulbs.length]
          : gold
            ? lit ? '#fef08a' : '#f59e0b'
            : lit ? '#38bdf8' : '#0f2942';
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(bx, by, fever ? (lit ? 5.8 : 4.2) : lit ? 5.2 : 3.4, 0, Math.PI * 2);
        ctx.fill();
      };
      for (let i = 0; i <= cols; i++) {
        const bx = 12 + (i / cols) * (W - 24);
        drawBulb(bx, 10, i);
        drawBulb(bx, H - 10, cols + rows + (cols - i));
      }
      for (let j = 1; j < rows; j++) {
        const by = 10 + (j / rows) * (H - 20);
        drawBulb(W - 12, by, cols + j);
        drawBulb(12, by, cols * 2 + rows + (rows - j));
      }
    }

    // Center divider
    ctx.fillStyle = fever ? 'rgba(253, 224, 71, 0.45)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(W / 2 - 2, 30, 4, 170);

    // Labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 28px "Orbitron", sans-serif';
    ctx.fillStyle = fever ? '#fde68a' : '#94a3b8';
    ctx.fillText(fever ? '★ FEVER SCORE ★' : 'SCORE', W * 0.25, 52);
    ctx.fillStyle = slowMo ? '#38bdf8' : fever ? '#fde68a' : '#94a3b8';
    ctx.fillText(slowMo ? 'SLOW TIME' : 'TIME', W * 0.75, 52);

    // Score digits (pops slightly larger on dunk flash!)
    ctx.save();
    ctx.translate(W * 0.25, 134);
    const scoreScale = 1 + flash * 0.14 + (fever ? Math.sin(t * 14) * 0.03 : 0);
    ctx.scale(scoreScale, scoreScale);
    ctx.font = '900 88px "Orbitron", sans-serif';
    ctx.shadowColor = fever || gold ? '#f59e0b' : flash > 0.1 ? '#38bdf8' : 'transparent';
    ctx.shadowBlur = fever || flash > 0.1 ? 26 : 0;
    ctx.fillStyle = flash > 0.35 ? '#fffbeb' : fever ? '#fde047' : '#fbbf24';
    ctx.fillText(String(score).padStart(5, '0'), 0, 0);
    ctx.restore();

    // Timer digits (to 0.01s)
    ctx.save();
    ctx.font = '900 78px "Orbitron", sans-serif';
    if (urgentBlink) {
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 20;
    } else if (slowMo) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 20;
    }
    ctx.fillStyle = urgentBlink ? '#fb7185' : slowMo ? '#7dd3fc' : '#f8fafc';
    ctx.fillText(timeLeft.toFixed(2), W * 0.75, 134);
    ctx.restore();

    // Bottom status bar with animated chevron marquee on Dunk / Fever!
    const barColor =
      gold && flash > 0.15
        ? '#b45309'
        : fever
          ? Math.floor(t * 8) % 2 === 0 ? '#b45309' : '#9a3412'
          : slowMo
            ? '#0c4a6e'
            : flash > 0.15
              ? '#0369a1'
              : banner
                ? '#0f3952'
                : '#0f2233';
    ctx.fillStyle = barColor;
    ctx.fillRect(28, 210, W - 56, 62);

    ctx.strokeStyle =
      fever || (gold && flash > 0.15)
        ? '#fde047'
        : flash > 0.15
          ? '#7dd3fc'
          : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = fever || flash > 0.15 ? 3 : 1.5;
    ctx.strokeRect(28, 210, W - 56, 62);

    ctx.font = '900 32px "M PLUS Rounded 1c", sans-serif';
    ctx.fillStyle = fever || (gold && flash > 0.15) ? '#fef08a' : slowMo ? '#7dd3fc' : banner || flash > 0.15 ? '#fbbf24' : '#38bdf8';
    const rawText = banner
      ? banner
      : slowMo
        ? 'BULLET TIME DUNK!'
        : fever
          ? `FEVER タイム！ COMBO ×${combo}`
          : combo > 1
            ? `COMBO ×${combo} 連続ダンク中`
            : hc === 4
              ? '可燃 / 資源 / 不燃 / 粗大・他'
              : '可燃 (左)  /  資源 (右)';
    const arrows = fever || flash > 0.2 ? (Math.floor(t * 10) % 2 === 0 ? '>>>  ' : ' >>> ') : '';
    const arrowsR = fever || flash > 0.2 ? (Math.floor(t * 10) % 2 === 0 ? '  <<<' : ' <<< ') : '';
    ctx.fillText(`${arrows}${rawText}${arrowsR}`, W / 2, 241);

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}

export function createJerseyTexture(maxAnisotropy: number) {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(0, 0, 256, 256);
  // Soft rounded-looking gold piping bands
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(0, 234, 256, 22);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 22, 256, 8);
  ctx.fillRect(0, 226, 256, 8);
  // Soft cream circular mascot patch
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(128, 128, 76, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 8;
  ctx.stroke();
  // Cute rounded 22 number
  ctx.font = '900 96px "M PLUS Rounded 1c", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f766e';
  ctx.fillText('22', 128, 134);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPenguinFaceTexture(maxAnisotropy: number) {
  const [canvas, ctx] = makeCanvas(256, 256);

  // Cream belly oval
  ctx.fillStyle = '#fff9ec';
  ctx.beginPath();
  ctx.ellipse(128, 174, 78, 86, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream face lobes
  ctx.beginPath();
  ctx.ellipse(98, 92, 42, 40, 0, 0, Math.PI * 2);
  ctx.ellipse(158, 92, 42, 40, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute dot eyes
  ctx.fillStyle = '#151c28';
  ctx.beginPath();
  ctx.arc(90, 92, 13, 0, Math.PI * 2);
  ctx.arc(166, 92, 13, 0, Math.PI * 2);
  ctx.fill();

  // Glossy eye specular dots
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(94, 86, 4.5, 0, Math.PI * 2);
  ctx.arc(170, 86, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Soft pink cheeks
  ctx.fillStyle = 'rgba(255, 148, 168, 0.78)';
  ctx.beginPath();
  ctx.ellipse(66, 115, 17, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(190, 115, 17, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
