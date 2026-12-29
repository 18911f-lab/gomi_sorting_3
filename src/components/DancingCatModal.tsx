import { useEffect, useRef, useState } from 'react';
import { Music2, RefreshCw, Sparkles, Volume2, VolumeX, X, Zap } from 'lucide-react';
import * as THREE from 'three';
import {
  type CatConfig,
  getCatDisplayName,
  loadPlayerProgress,
  recordCatWatchSeconds,
} from '../game/catConfig';
import { type CatExpression, createCatModel } from '../game/models';

type DanceId = 'bounce' | 'spin' | 'waddle' | 'slide' | 'bon';

const DANCES: Array<{ id: DanceId; label: string; expr: CatExpression }> = [
  { id: 'bounce', label: 'バゲット縦ノリ', expr: 'happy' },
  { id: 'spin', label: '竜巻スピン', expr: 'dash' },
  { id: 'waddle', label: 'ペンギン揺れ', expr: 'happy' },
  { id: 'slide', label: 'ムーンウォーク', expr: 'dash' },
  { id: 'bon', label: '浮遊盆踊り', expr: 'blink' },
];

const BPM_OPTIONS = [
  { bpm: 95, label: 'まったり' },
  { bpm: 132, label: 'ノリノリ' },
  { bpm: 185, label: '爆速' },
] as const;

function getDeadpanCaption(seconds: number): string {
  if (seconds < 5) return '…ただ、ネコが踊っています。';
  if (seconds < 12) return '分別はいったん忘れましょう。';
  if (seconds < 22) return 'だんだん目が離せなくなってくる。';
  if (seconds < 40) return 'この機能に深い意味はありません。';
  if (seconds < 60) return '素晴らしい時間の使い方です。';
  if (seconds < 120) return '完全に悟りを開きました。';
  return '富豪はゆとりのある時間を貴ぶ';
}

function formatWatchTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface DancingCatModalProps {
  catConfig: CatConfig;
  playerName?: string;
  onClose: () => void;
  onEquipFugou?: () => void;
}

export function DancingCatModal({ catConfig, playerName, onClose, onEquipFugou }: DancingCatModalProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [danceIdx, setDanceIdx] = useState(0);
  const [bpmIdx, setBpmIdx] = useState(1);
  const [rainbowGear, setRainbowGear] = useState(true);
  const [beatOn, setBeatOn] = useState(false);
  const [watchSec, setWatchSec] = useState(0);
  const [totalWatchSec, setTotalWatchSec] = useState(() => loadPlayerProgress().catWatchSec);
  const [fugouJustUnlocked, setFugouJustUnlocked] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const danceRef = useRef<DanceId>(DANCES[0].id);
  const bpmRef = useRef<number>(BPM_OPTIONS[1].bpm);
  const rainbowRef = useRef<boolean>(true);
  const jumpVelRef = useRef<number>(0);
  const jumpYRef = useRef<number>(0);
  const jumpSpinRef = useRef<number>(0);
  const orbitYawRef = useRef<number>(0.38);
  const dragRef = useRef<{ id: number; lastX: number; moved: boolean } | null>(null);

  const dance = DANCES[danceIdx];
  const bpmOpt = BPM_OPTIONS[bpmIdx];

  useEffect(() => {
    danceRef.current = dance.id;
  }, [dance.id]);

  useEffect(() => {
    bpmRef.current = bpmOpt.bpm;
  }, [bpmOpt.bpm]);

  useEffect(() => {
    rainbowRef.current = rainbowGear;
  }, [rainbowGear]);

  // Watch timer (persists cumulatively to unlock the 富豪 costume at 120s)
  useEffect(() => {
    const id = window.setInterval(() => {
      setWatchSec((s) => s + 1);
      const { progress, newlyUnlocked } = recordCatWatchSeconds(1);
      setTotalWatchSec(progress.catWatchSec);
      if (newlyUnlocked.includes('fugou')) {
        setFugouJustUnlocked(true);
        jumpVelRef.current = Math.max(jumpVelRef.current, 7.2);
        jumpSpinRef.current = Math.PI * 4;
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Optional silly synth disco beat (defaults OFF)
  useEffect(() => {
    if (!beatOn) return;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    let ctx: AudioContext | null = null;
    try {
      ctx = new AC();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      return;
    }
    const bassNotes = [130.81, 130.81, 155.56, 174.61, 130.81, 130.81, 196.0, 174.61];
    let step = 0;
    let timer = 0;
    const tickBeat = () => {
      if (!ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const beatMs = 60000 / Math.max(60, bpmRef.current) / 2; // 8th notes

      // Soft kick on quarters
      if (step % 2 === 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }

      // Funky little bass blip
      const f = bassNotes[step % bassNotes.length];
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(f, now);
      bGain.gain.setValueAtTime(step % 2 === 0 ? 0.045 : 0.03, now);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      bOsc.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.13);

      // Sparkling hi-note every 4th step
      if (step % 4 === 2) {
        const sOsc = ctx.createOscillator();
        const sGain = ctx.createGain();
        sOsc.type = 'sine';
        sOsc.frequency.setValueAtTime(523.25 * (step % 8 === 2 ? 1.5 : 2), now);
        sGain.gain.setValueAtTime(0.028, now);
        sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        sOsc.connect(sGain);
        sGain.connect(ctx.destination);
        sOsc.start(now);
        sOsc.stop(now + 0.1);
      }

      step++;
      timer = window.setTimeout(tickBeat, beatMs);
    };
    tickBeat();
    return () => {
      window.clearTimeout(timer);
      if (ctx) ctx.close().catch(() => {});
    };
  }, [beatOn]);

  const triggerJump = () => {
    jumpVelRef.current = Math.max(jumpVelRef.current, 6.4);
    jumpSpinRef.current = Math.PI * 2;
  };

  // Three.js disco stage
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(320, host.clientWidth || window.innerWidth);
    const height = Math.max(240, host.clientHeight || window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);

    // Disco lighting
    const hemi = new THREE.HemisphereLight(0xfef9c3, 0x312e81, 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
    keyLight.position.set(4, 8, 6);
    scene.add(keyLight);

    const discoLight1 = new THREE.PointLight(0xff2e97, 18, 18);
    const discoLight2 = new THREE.PointLight(0x00e5ff, 18, 18);
    const discoLight3 = new THREE.PointLight(0xfde047, 16, 18);
    scene.add(discoLight1, discoLight2, discoLight3);

    // Glowing disco floor ring + tiled grid
    const floorGroup = new THREE.Group();
    const tileGeo = new THREE.BoxGeometry(0.86, 0.08, 0.86);
    const tiles: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; ix: number; iz: number }> = [];
    const gridHalf = 3;
    for (let ix = -gridHalf; ix <= gridHalf; ix++) {
      for (let iz = -gridHalf; iz <= gridHalf; iz++) {
        if (Math.hypot(ix, iz) > 3.6) continue;
        const mat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x000000,
          emissiveIntensity: 0.7,
          roughness: 0.25,
          metalness: 0.45,
        });
        const mesh = new THREE.Mesh(tileGeo, mat);
        mesh.position.set(ix * 0.94, -0.04, iz * 0.94);
        floorGroup.add(mesh);
        tiles.push({ mesh, mat, ix, iz });
      }
    }
    scene.add(floorGroup);

    // Floating 3D party stars/confetti gems
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    const starPalette = [0xfde047, 0xff2e97, 0x00e5ff, 0x39ff14, 0xb56bff, 0xff6b35];
    const floaters: Array<{
      mesh: THREE.Mesh;
      baseAngle: number;
      radius: number;
      baseY: number;
      speed: number;
      phase: number;
    }> = [];
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: starPalette[i % starPalette.length],
        emissive: starPalette[i % starPalette.length],
        emissiveIntensity: 0.65,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(starGeo, mat);
      const radius = 2.0 + Math.random() * 2.6;
      const baseAngle = (i / 28) * Math.PI * 2;
      const baseY = 0.4 + Math.random() * 3.0;
      const s = 0.65 + Math.random() * 0.9;
      mesh.scale.setScalar(s);
      scene.add(mesh);
      floaters.push({
        mesh,
        baseAngle,
        radius,
        baseY,
        speed: 0.4 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Load the player's actual customized 3D cat!
    const maxAniso = renderer.capabilities.getMaxAnisotropy?.() ?? 1;
    const cat = createCatModel(maxAniso, false, catConfig);
    scene.add(cat.root);

    let lastExpr: DanceId | null = null;
    let beatPhase = 0;
    let spinAccum = 0;
    let lastNow = performance.now();
    let rafId = 0;
    const tmpColor = new THREE.Color();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const animate = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const bpm = bpmRef.current;
      const beatRate = bpm / 60;
      if (!reducedMotion) {
        beatPhase += dt * beatRate * Math.PI; // half-beat radians -> |sin| hits on every beat!
      }

      const d = danceRef.current;
      if (d !== lastExpr) {
        lastExpr = d;
        const meta = DANCES.find((item) => item.id === d);
        cat.setExpression(meta?.expr ?? 'happy');
      }

      cat.nyanArmor.visible = rainbowRef.current;
      cat.auraRing.visible = rainbowRef.current;
      if (rainbowRef.current) {
        cat.auraRing.rotation.z += dt * (2.5 + beatRate * 0.6);
      }

      // Jump physics (tap to bounce!)
      if (jumpYRef.current > 0 || jumpVelRef.current > 0) {
        jumpYRef.current += jumpVelRef.current * dt;
        jumpVelRef.current -= 18 * dt;
        if (jumpYRef.current <= 0) {
          jumpYRef.current = 0;
          jumpVelRef.current = 0;
        }
      }
      if (jumpSpinRef.current > 0) {
        const step = Math.min(jumpSpinRef.current, dt * Math.PI * 5.2);
        spinAccum += step;
        jumpSpinRef.current -= step;
      }

      const beatBounce = Math.abs(Math.sin(beatPhase));
      const beatHit = Math.pow(Math.max(0, Math.sin(beatPhase * 2)), 4);
      const t = beatPhase / Math.PI; // in beats

      let px = 0;
      let py = 0;
      let pz = 0;
      let rx = 0;
      let ry = 0;
      let rz = 0;
      let sx = 1;
      let sy = 1;
      let sz = 1;

      if (d === 'bounce') {
        py = beatBounce * 0.58;
        rz = Math.sin(beatPhase * 0.5) * 0.22;
        ry = Math.sin(beatPhase * 0.25) * 0.36;
        sx = 1 + (1 - beatBounce) * 0.12 - beatBounce * 0.06;
        sy = 1 - (1 - beatBounce) * 0.14 + beatBounce * 0.1;
        sz = sx;
      } else if (d === 'spin') {
        spinAccum += dt * (4.5 + beatRate * 2.8);
        ry = spinAccum;
        py = beatBounce * 0.42;
        rz = Math.sin(beatPhase * 2.0) * 0.22;
        px = Math.sin(beatPhase * 1.1) * 0.18;
        sx = 1 + beatHit * 0.1;
        sy = 1 - beatHit * 0.1;
        sz = sx;
      } else if (d === 'waddle') {
        px = Math.sin(beatPhase * 0.5) * 0.65;
        py = Math.abs(Math.sin(beatPhase)) * 0.24;
        rz = Math.sin(beatPhase * 0.5) * 0.36;
        ry = Math.sin(beatPhase * 0.5) * 0.28;
        rx = Math.sin(beatPhase) * 0.09;
      } else if (d === 'slide') {
        px = Math.sin(beatPhase * 0.35) * 1.35;
        ry = (Math.cos(beatPhase * 0.35) >= 0 ? 1 : -1) * 0.9;
        py = beatBounce * 0.14;
        rx = Math.sin(beatPhase) * 0.12;
        sy = 1 - beatHit * 0.08;
        sx = 1 + beatHit * 0.06;
      } else {
        // Floating Bon-Odori zen spin
        const ang = beatPhase * 0.25;
        px = Math.cos(ang) * 0.72;
        pz = Math.sin(ang) * 0.72;
        py = 0.28 + Math.sin(beatPhase * 0.5) * 0.26 + beatBounce * 0.2;
        ry = -ang + Math.PI * 0.5 + Math.sin(beatPhase) * 0.25;
        rz = Math.sin(beatPhase * 0.5) * 0.14;
      }

      cat.root.position.set(px, py + jumpYRef.current, pz);
      cat.root.rotation.set(rx, ry + (d === 'spin' ? 0 : spinAccum * 0.25), rz);
      cat.body.scale.set(
        cat.chonkScale.sx * sx,
        cat.chonkScale.sy * sy,
        cat.chonkScale.sz * sz,
      );

      // Expressive ears & helicopter tail
      const earWobble = Math.sin(beatPhase * 2) * 0.18;
      cat.earL.rotation.z = cat.earBaseZ + earWobble;
      cat.earR.rotation.z = -cat.earBaseZ + earWobble * 0.85;
      cat.tail.rotation.y = Math.sin(beatPhase * 2.5) * 0.58;
      cat.tail.rotation.x = Math.cos(beatPhase * 2) * 0.25;

      // Disco floor pulsing rainbow wave
      for (const tile of tiles) {
        const dist = Math.hypot(tile.ix, tile.iz);
        const hue = (t * 0.28 + dist * 0.13) % 1;
        const pulse = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(beatPhase * 1.5 - dist * 0.8)), 2);
        tmpColor.setHSL(hue, 0.92, 0.56);
        tile.mat.emissive.copy(tmpColor);
        tile.mat.emissiveIntensity = pulse * 0.95;
        tile.mesh.position.y = -0.04 + pulse * 0.06;
      }

      // Orbiting disco spotlights
      const lt = beatPhase * 0.45;
      discoLight1.position.set(Math.cos(lt) * 4.5, 3.6 + Math.sin(lt * 2) * 0.7, Math.sin(lt) * 4.5);
      discoLight2.position.set(
        Math.cos(lt + (Math.PI * 2) / 3) * 4.5,
        3.4 + Math.cos(lt * 2) * 0.7,
        Math.sin(lt + (Math.PI * 2) / 3) * 4.5,
      );
      discoLight3.position.set(
        Math.cos(lt + (Math.PI * 4) / 3) * 4.2,
        4.2,
        Math.sin(lt + (Math.PI * 4) / 3) * 4.2,
      );

      // Orbit floating stars
      for (const f of floaters) {
        const a = f.baseAngle + t * 0.25 * f.speed;
        f.mesh.position.set(
          Math.cos(a) * f.radius,
          f.baseY + Math.sin(beatPhase * 0.7 + f.phase) * 0.45,
          Math.sin(a) * f.radius,
        );
        f.mesh.rotation.x += dt * 1.8 * f.speed;
        f.mesh.rotation.y += dt * 2.4 * f.speed;
      }

      // Camera orbit
      const camYaw = orbitYawRef.current;
      const camDist = 5.4;
      camera.position.set(Math.sin(camYaw) * camDist, 2.25, Math.cos(camYaw) * camDist);
      camera.lookAt(0, 0.78, 0);

      renderer.render(scene, camera);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
    };
    animate();

    const onResize = () => {
      if (!host) return;
      const w = Math.max(320, host.clientWidth || window.innerWidth);
      const h = Math.max(240, host.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      starGeo.dispose();
      tileGeo.dispose();
      tiles.forEach((t) => t.mat.dispose());
      floaters.forEach((f) => (f.mesh.material as THREE.Material).dispose());
      cat.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
      cat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [catConfig]);

  const catLabel = playerName?.trim() || getCatDisplayName(catConfig);

  return (
    <div
      data-nested-modal="true"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[radial-gradient(circle_at_50%_40%,#2b1055_0%,#110d2a_52%,#05070f_100%)] overflow-hidden select-none"
    >
      {/* Interactive 3D dance stage */}
      <div
        ref={hostRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={(e) => {
          dragRef.current = { id: e.pointerId, lastX: e.clientX, moved: false };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.lastX;
          if (Math.abs(dx) > 2) d.moved = true;
          d.lastX = e.clientX;
          orbitYawRef.current -= dx * 0.008;
        }}
        onPointerUp={(e) => {
          const d = dragRef.current;
          if (!d || d.id !== e.pointerId) return;
          const wasTap = !d.moved;
          dragRef.current = null;
          if (wasTap) triggerJump();
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      />

      {/* Disco rainbow vignette rays */}
      <div className="fever-rays fixed inset-[-20%] pointer-events-none opacity-35" />

      {webglFailed && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-white font-bold">
          WebGLが利用できないため、ダンス猫を表示できませんでした。
        </div>
      )}

      {/* Top minimal bar */}
      <div
        className="relative z-10 flex items-start justify-between gap-3 px-4 sm:px-6 pointer-events-none"
        style={{ paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' }}
      >
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-[0.22em] text-fuchsia-300 uppercase">
            <Music2 className="w-3.5 h-3.5" aria-hidden="true" />
            USELESS FEATURE
          </div>
          <h2
            className="text-2xl sm:text-3xl font-black text-white leading-tight"
            style={{ textShadow: '0 3px 14px rgba(255,46,151,0.65)' }}
          >
            ダンスするネコを眺める部屋
          </h2>
          <p className="text-xs sm:text-sm font-bold text-amber-200/95 mt-0.5">
            {catLabel} · {getDeadpanCaption(watchSec)}
          </p>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="px-3 py-1.5 rounded-lg bg-black/55 border border-white/20 text-right">
            <div className="text-[10px] font-bold text-slate-300 leading-none">
              {totalWatchSec >= 120
                ? '累計 富豪達成'
                : `富豪まであと ${Math.max(0, 120 - totalWatchSec)}秒`}
            </div>
            <div className="font-num text-base font-black text-amber-300 tabular-nums leading-tight">
              {formatWatchTime(watchSec)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-10 h-10 rounded-lg bg-black/60 hover:bg-black/85 border border-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Celebratory unlock banner when reaching 2 minutes */}
      {fugouJustUnlocked && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[calc(100%-32px)] max-w-sm rounded-2xl border-2 border-amber-300 bg-[#1a1026]/95 px-4 py-3 text-center shadow-[0_12px_36px_rgba(250,204,21,0.45)]"
          style={{ top: 'calc(92px + env(safe-area-inset-top, 0px))' }}
        >
          <div className="text-xs font-black tracking-widest text-amber-300">
            衣装開放！
          </div>
          <div className="text-lg font-black text-white mt-0.5">
            「富豪」
          </div>
          <div className="text-xs font-bold text-amber-100/90 mt-0.5">
            富豪はゆとりのある時間を貴ぶ
          </div>
          <div className="mt-2.5 flex items-center justify-center gap-2">
            {onEquipFugou && catConfig.costume !== 'fugou' && (
              <button
                type="button"
                onClick={() => {
                  onEquipFugou();
                  setFugouJustUnlocked(false);
                }}
                className="py-1.5 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap"
              >
                今すぐ着替える
              </button>
            )}
            <button
              type="button"
              onClick={() => setFugouJustUnlocked(false)}
              className="py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              眺めるのを続ける
            </button>
          </div>
        </div>
      )}

      {/* Bottom control dock */}
      <div
        className="relative z-10 px-4 sm:px-6 flex flex-col items-center gap-2.5 pointer-events-none"
        style={{ paddingBottom: 'calc(18px + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="text-[11px] font-bold text-white/75">
          ドラッグで視点回転 · タップでジャンプ
        </div>

        <div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-white/20 bg-black/60 backdrop-blur-md p-2.5 flex flex-wrap items-center justify-center gap-2 shadow-2xl">
          <button
            type="button"
            onClick={() => setDanceIdx((i) => (i + 1) % DANCES.length)}
            className="py-2 px-3 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {dance.label}
          </button>

          <button
            type="button"
            onClick={() => setBpmIdx((i) => (i + 1) % BPM_OPTIONS.length)}
            className="py-2 px-3 rounded-xl bg-sky-600/90 hover:bg-sky-500 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            {bpmOpt.label} ({bpmOpt.bpm})
          </button>

          <button
            type="button"
            onClick={() => setRainbowGear((v) => !v)}
            className={`py-2 px-3 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              rainbowGear
                ? 'bg-amber-400 border-white text-slate-950'
                : 'bg-slate-800 border-white/20 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            虹装備 {rainbowGear ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => setBeatOn((v) => !v)}
            className={`py-2 px-3 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              beatOn
                ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                : 'bg-slate-800 border-white/20 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {beatOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            ビート
          </button>

          <button
            type="button"
            onClick={triggerJump}
            className="py-2 px-3.5 rounded-xl bg-white hover:bg-amber-100 text-slate-950 font-black text-xs sm:text-sm cursor-pointer whitespace-nowrap"
          >
            ジャンプ！
          </button>
        </div>
      </div>
    </div>
  );
}
