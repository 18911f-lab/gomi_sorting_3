import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import fallbackImg from '../assets/images/sen_neko_yukimochi_baguette_1798445151965.jpg';
import type { CatConfig } from '../game/catConfig';
import { createCatModel } from '../game/models';

const SEN_NEKO_CONFIG: CatConfig = {
  presetId: 'shiro',
  coatId: 'shiro',
  pattern: 'solid',
  ear: 'lop',
  tail: 'fluffy',
  face: 'chill',
  collarId: 'pink',
  accessory: 'mikan',
  costume: 'sennin',
  chonk: 'chonky',
};

interface SenNeko3DPortraitProps {
  progress?: number;
  spinning?: boolean;
}

export function SenNeko3DPortrait({ progress = 0, spinning = false }: SenNeko3DPortraitProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progress);
  const spinningRef = useRef(spinning);
  progressRef.current = progress;
  spinningRef.current = spinning;
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(180, host.clientWidth || 240);
    const height = Math.max(120, host.clientHeight || 152);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    // 3/4 front-side framing showing off the full plump baguette silhouette, hermit face, mikan & scroll
    camera.position.set(2.55, 1.55, 3.35);
    camera.lookAt(0, 0.52, -0.02);

    // Warm Japanese paper-lantern studio lighting
    const hemi = new THREE.HemisphereLight(0xfff7e6, 0x7c5a42, 1.15);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xf3d98b, 0.9);
    rimLight.position.set(-4, 3, -3.5);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy?.() ?? 1;
    const cat = createCatModel(maxAniso, false, SEN_NEKO_CONFIG);
    scene.add(cat.root);

    // Soft subtle ground contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.18, 28),
      new THREE.MeshBasicMaterial({
        color: 0x3b2618,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, 0.01, -0.02);
    shadowDisc.scale.set(0.86, 1.18, 1);
    scene.add(shadowDisc);

    let rafId = 0;
    const start = performance.now();
    let lastNow = start;
    let spinAngle = 0.28;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const animate = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const t = reducedMotion ? 0 : (now - start) / 1000;
      const p = spinningRef.current ? Math.max(0, Math.min(1, progressRef.current)) : 0;

      if (reducedMotion) {
        cat.root.rotation.y = 0.28;
      } else if (!spinningRef.current || p < 0.12) {
        // Serene dignified sage sway at the beginning (and in peek mode)
        cat.root.rotation.y = 0.22 + Math.sin(t * 0.78) * 0.42;
        spinAngle = cat.root.rotation.y;
        cat.root.rotation.z = 0;
        cat.root.position.set(0, 0, 0);
      } else {
        // Smoothly escalate from gentle rotation into absurd high-speed baguette tornado!
        const ramp = (p - 0.12) / 0.88;
        const speed = 0.8 + Math.pow(ramp, 2.35) * 38.0; // rad/s
        spinAngle += speed * dt;
        cat.root.rotation.y = spinAngle;

        // Comical rising wobble & jitter as RPM peaks
        const wobble = Math.pow(ramp, 2) * 0.24;
        cat.root.rotation.z = Math.sin(t * (10 + ramp * 22)) * wobble;
        cat.root.position.y = Math.abs(Math.sin(t * (6 + ramp * 18))) * Math.pow(ramp, 1.8) * 0.22;
        cat.root.position.x = Math.sin(t * 36) * Math.pow(ramp, 3) * 0.08;
      }

      // Soft mochi breathing bounce (turns into excited squash/stretch when spinning fast!)
      const hype = spinningRef.current ? Math.pow(p, 2) : 0;
      const breath = Math.sin(t * (2.1 + hype * 14));
      cat.body.scale.set(
        1.13 * (1 + breath * (0.018 + hype * 0.055)),
        0.96 * (1 - breath * (0.02 + hype * 0.06)),
        1.06 * (1 + breath * (0.012 + hype * 0.04)),
      );

      // Ear wobble & fluffy tail wag accelerate comically too
      const earWobble = Math.sin(t * (3.1 + hype * 20)) * (0.04 + hype * 0.18);
      cat.earL.rotation.z = cat.earBaseZ + earWobble;
      cat.earR.rotation.z = -cat.earBaseZ - earWobble * 0.7;
      cat.tail.rotation.y = Math.sin(t * (2.6 + hype * 24)) * (0.16 + hype * 0.35);

      renderer.render(scene, camera);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
    };
    animate();

    const onResize = () => {
      if (!host) return;
      const w = Math.max(180, host.clientWidth || 240);
      const h = Math.max(120, host.clientHeight || 152);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      cat.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      cat.dispose();
      shadowDisc.geometry.dispose();
      (shadowDisc.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <img
        src={fallbackImg}
        alt="仙ネコ師範（ユキモチ姿）"
        className="w-full h-full object-cover object-center"
      />
    );
  }

  return <div ref={hostRef} className="w-full h-full" aria-label="3D仙ネコ師範モデル" />;
}
