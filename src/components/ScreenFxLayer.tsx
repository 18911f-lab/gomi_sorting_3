import { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../game/types';

interface ScreenParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  rot: number;
  vrot: number;
  kind: 'spark' | 'star' | 'confetti' | 'ribbon' | 'ember';
}

interface ScreenRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

const NEON_PALETTE = [
  '#fde047', // solar gold
  '#ff2e97', // hot magenta
  '#00e5ff', // electric cyan
  '#39ff14', // neon lime
  '#ff6b35', // vivid orange
  '#b56bff', // violet
  '#ffffff', // white flash
];

const GOLD_PALETTE = ['#fff7b0', '#fde047', '#fbbf24', '#f59e0b', '#ff8c00', '#ffffff'];

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

interface ScreenFxLayerProps {
  comboEvent: HudSnapshot['comboEvent'];
  fever: boolean;
  feverIntensity: number;
  active: boolean;
  celebrateKey?: string | null;
}

export function ScreenFxLayer({
  comboEvent,
  fever,
  feverIntensity,
  active,
  celebrateKey = null,
}: ScreenFxLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<ScreenParticle[]>([]);
  const ringsRef = useRef<ScreenRing[]>([]);
  const lastEventIdRef = useRef<number>(0);
  const lastCelebrateRef = useRef<string | null>(null);
  const feverRef = useRef({ fever: false, intensity: 0, active: false });
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    feverRef.current = { fever, intensity: feverIntensity, active };
  }, [fever, feverIntensity, active]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  }, []);

  // Spawn vivid particle bursts when a combo event fires
  useEffect(() => {
    if (!comboEvent || comboEvent.id === lastEventIdRef.current) return;
    lastEventIdRef.current = comboEvent.id;
    if (!active || reducedMotionRef.current) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const ox = comboEvent.x > 0 && comboEvent.x < w ? comboEvent.x : w * 0.5;
    const oy = comboEvent.y > 0 && comboEvent.y < h ? comboEvent.y : h * 0.34;
    const particles = particlesRef.current;
    const rings = ringsRef.current;

    const palette = comboEvent.isGold
      ? GOLD_PALETTE
      : comboEvent.isFeverStart || comboEvent.combo >= 5
        ? NEON_PALETTE
        : [comboEvent.color, '#fde047', '#ffffff', '#38bdf8', '#ff4fa3'];

    const intensity = Math.min(2.2, 0.8 + comboEvent.combo * 0.14 + (comboEvent.isPowerSlam ? 0.35 : 0));

    // Shockwave rings at impact point
    rings.push({
      x: ox,
      y: oy,
      r: 18,
      maxR: (comboEvent.isFeverStart ? 360 : 190) * Math.min(1.5, intensity),
      color: comboEvent.isFeverStart ? '#ff4fa3' : comboEvent.color,
      life: 0,
      maxLife: comboEvent.isFeverStart ? 0.62 : 0.44,
      lineWidth: comboEvent.isFeverStart ? 10 : 6,
    });
    if (comboEvent.combo >= 3 || comboEvent.isGold || comboEvent.isFeverStart) {
      rings.push({
        x: ox,
        y: oy,
        r: 10,
        maxR: (comboEvent.isFeverStart ? 520 : 280) * Math.min(1.4, intensity),
        color: '#fde047',
        life: 0,
        maxLife: comboEvent.isFeverStart ? 0.78 : 0.55,
        lineWidth: comboEvent.isFeverStart ? 7 : 4,
      });
    }
    if (comboEvent.isFeverStart) {
      rings.push({
        x: w * 0.5,
        y: h * 0.5,
        r: 40,
        maxR: Math.hypot(w, h) * 0.62,
        color: '#00e5ff',
        life: 0,
        maxLife: 0.82,
        lineWidth: 12,
      });
    }

    // Center impact explosion (sparks, stars, ribbons, confetti)
    const burstCount = Math.min(
      110,
      Math.round((comboEvent.isFeverStart ? 82 : 24 + comboEvent.combo * 5) * (comboEvent.isGold ? 1.3 : 1)),
    );
    for (let i = 0; i < burstCount; i++) {
      const angle = (Math.PI * 2 * i) / burstCount + (Math.random() - 0.5) * 0.25;
      const spd = (170 + Math.random() * 440) * Math.min(1.45, intensity * 0.85);
      const roll = Math.random();
      const kind: ScreenParticle['kind'] =
        roll < 0.34 ? 'spark' : roll < 0.56 ? 'star' : roll < 0.78 ? 'ribbon' : 'confetti';
      particles.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - (kind === 'confetti' ? 85 : 30),
        size:
          kind === 'spark'
            ? 8 + Math.random() * 14
            : kind === 'star'
              ? 6 + Math.random() * 10
              : kind === 'ribbon'
                ? 5 + Math.random() * 5
                : 5 + Math.random() * 6,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0,
        maxLife: kind === 'spark' ? 0.38 + Math.random() * 0.3 : 0.72 + Math.random() * 0.68,
        gravity: kind === 'spark' ? 220 : kind === 'confetti' ? 380 : 280,
        drag: kind === 'spark' ? 0.92 : 0.96,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        kind,
      });
    }

    // Dual corner confetti & streamer fountains on combo >= 3, gold, milestone, or FEVER start!
    if (comboEvent.combo >= 3 || comboEvent.isGold || comboEvent.isFeverStart || comboEvent.isMilestone) {
      const sideCount = comboEvent.isFeverStart ? 36 : comboEvent.isGold || comboEvent.isMilestone ? 26 : 16;
      for (const side of [-1, 1]) {
        const sx = side < 0 ? 12 : w - 12;
        const sy = h * 0.78;
        for (let i = 0; i < sideCount; i++) {
          const aimAngle = side < 0 ? -Math.PI * (0.18 + Math.random() * 0.26) : -Math.PI * (0.56 + Math.random() * 0.26);
          const spd = 480 + Math.random() * 460;
          const kind: ScreenParticle['kind'] = i % 3 === 0 ? 'star' : i % 3 === 1 ? 'ribbon' : 'confetti';
          particles.push({
            x: sx,
            y: sy,
            vx: Math.cos(aimAngle) * spd,
            vy: Math.sin(aimAngle) * spd,
            size: kind === 'star' ? 7 + Math.random() * 8 : 5 + Math.random() * 6,
            color: palette[(i + (side > 0 ? 2 : 0)) % palette.length],
            alpha: 1,
            life: 0,
            maxLife: 0.95 + Math.random() * 0.75,
            gravity: 540,
            drag: 0.978,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 16,
            kind,
          });
        }
      }
    }

    // Cap particle pool to stay silky smooth
    if (particles.length > 360) {
      particles.splice(0, particles.length - 360);
    }
  }, [comboEvent, active]);

  // Spawn celebratory confetti eruption when result screen opens on a high-note finish
  useEffect(() => {
    if (!celebrateKey) {
      lastCelebrateRef.current = null;
      return;
    }
    if (celebrateKey === lastCelebrateRef.current || reducedMotionRef.current) return;
    lastCelebrateRef.current = celebrateKey;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const particles = particlesRef.current;
    const rings = ringsRef.current;
    const palette = [...GOLD_PALETTE, ...NEON_PALETTE];

    rings.push({
      x: w * 0.5,
      y: h * 0.36,
      r: 24,
      maxR: Math.max(w, h) * 0.48,
      color: '#fde047',
      life: 0,
      maxLife: 0.72,
      lineWidth: 9,
    });

    for (const side of [-1, 1]) {
      const sx = side < 0 ? 18 : w - 18;
      const sy = h * 0.82;
      for (let i = 0; i < 42; i++) {
        const aimAngle =
          side < 0
            ? -Math.PI * (0.2 + Math.random() * 0.24)
            : -Math.PI * (0.56 + Math.random() * 0.24);
        const spd = 520 + Math.random() * 500;
        const kind: ScreenParticle['kind'] = i % 3 === 0 ? 'star' : i % 3 === 1 ? 'ribbon' : 'confetti';
        particles.push({
          x: sx,
          y: sy,
          vx: Math.cos(aimAngle) * spd,
          vy: Math.sin(aimAngle) * spd,
          size: kind === 'star' ? 8 + Math.random() * 9 : 6 + Math.random() * 6,
          color: palette[(i + (side > 0 ? 3 : 0)) % palette.length],
          alpha: 1,
          life: 0,
          maxLife: 1.35 + Math.random() * 0.9,
          gravity: 480,
          drag: 0.98,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 16,
          kind,
        });
      }
    }

    if (particles.length > 380) {
      particles.splice(0, particles.length - 380);
    }
  }, [celebrateKey]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    let emberAccum = 0;
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const particles = particlesRef.current;
      const rings = ringsRef.current;
      const { fever: isFever, intensity: fInt, active: isActive } = feverRef.current;

      // Ambient rising neon edge embers & stars during active FEVER
      if (isActive && isFever && !reducedMotionRef.current) {
        emberAccum += dt;
        const interval = Math.max(0.025, 0.068 - fInt * 0.025);
        while (emberAccum >= interval) {
          emberAccum -= interval;
          const onLeft = Math.random() < 0.5;
          const edgeBand = 0.02 + Math.random() * 0.14;
          const sx = onLeft ? width * edgeBand : width * (1 - edgeBand);
          const sy = height + 10;
          const isStar = Math.random() < 0.4;
          particles.push({
            x: sx,
            y: sy,
            vx: (onLeft ? 1 : -1) * (15 + Math.random() * 55) + (Math.random() - 0.5) * 35,
            vy: -(180 + Math.random() * 240 + fInt * 90),
            size: isStar ? 5 + Math.random() * 6 : 3 + Math.random() * 4.5,
            color: NEON_PALETTE[Math.floor(Math.random() * NEON_PALETTE.length)],
            alpha: 0.92,
            life: 0,
            maxLife: 1.05 + Math.random() * 0.85,
            gravity: -20,
            drag: 0.99,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 7,
            kind: isStar ? 'star' : 'ember',
          });
        }
        if (particles.length > 360) {
          particles.splice(0, particles.length - 360);
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Draw expanding shockwave rings with additive glow
      if (rings.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          r.life += dt;
          if (r.life >= r.maxLife) {
            rings.splice(i, 1);
            continue;
          }
          const t = r.life / r.maxLife;
          const easeOut = 1 - Math.pow(1 - t, 3);
          const radius = r.r + (r.maxR - r.r) * easeOut;
          ctx.globalAlpha = (1 - t) * 0.88;
          ctx.strokeStyle = r.color;
          ctx.lineWidth = Math.max(1, r.lineWidth * (1 - t));
          ctx.beginPath();
          ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw particles
      if (particles.length > 0) {
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          const t = p.life / p.maxLife;
          const dragPow = Math.pow(p.drag, dt * 60);
          p.vx *= dragPow;
          p.vy = p.vy * dragPow + p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;

          const alpha = Math.max(0, (1 - Math.pow(t, 1.5)) * p.alpha);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.fillStyle = p.color;

          if (p.kind === 'spark') {
            ctx.globalCompositeOperation = 'lighter';
            const angle = Math.atan2(p.vy, p.vx);
            ctx.rotate(angle);
            const len = p.size * (1.2 - t * 0.5);
            ctx.fillRect(-len, -1.8, len * 2, 3.6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-len * 0.5, -0.8, len, 1.6);
          } else if (p.kind === 'star') {
            ctx.globalCompositeOperation = 'lighter';
            ctx.rotate(p.rot);
            const s = p.size * (t < 0.15 ? 0.5 + (t / 0.15) * 0.85 : 1.35 - t * 0.7);
            drawStar(ctx, 0, 0, s, s * 0.4, 4);
          } else if (p.kind === 'ribbon') {
            ctx.rotate(p.rot);
            const wobble = Math.sin(p.life * 22 + p.rot) * 0.6;
            ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(p.life * 14))));
            ctx.fillRect(-p.size * 0.45, -p.size * 1.9 + wobble, p.size * 0.9, p.size * 3.8);
          } else if (p.kind === 'ember') {
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.arc(0, 0, p.size * (1 - t * 0.35), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.rotate(p.rot);
            ctx.scale(Math.max(0.2, Math.abs(Math.cos(p.life * 10))), 1);
            ctx.fillRect(-p.size * 0.6, -p.size * 0.6, p.size * 1.2, p.size * 1.2);
          }
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 pointer-events-none ${celebrateKey ? 'z-[34]' : 'z-[15]'}`}
    />
  );
}
