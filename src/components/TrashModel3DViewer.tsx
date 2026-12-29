import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createTrashModel } from '../game/models';

interface TrashModel3DViewerProps {
  modelId: string;
  spriteUrl: string | null;
  accentHex: number;
  label: string;
  fallbackIcon?: React.ReactNode;
  resetSignal?: number;
  onUserInteract?: () => void;
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      // Do NOT dispose material.map because sprite textures may be cached inside models.ts
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((mat) => mat.dispose());
      } else {
        mesh.material?.dispose();
      }
    }
  });
}

export function TrashModel3DViewer({
  modelId,
  spriteUrl,
  accentHex,
  label,
  fallbackIcon,
  resetSignal = 0,
  onUserInteract,
}: TrashModel3DViewerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pivotRef = useRef<THREE.Group | null>(null);
  const currentModelRef = useRef<THREE.Group | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const pedestalRingRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const onInteractRef = useRef(onUserInteract);
  onInteractRef.current = onUserInteract;

  // Orbit state stored in ref to avoid React re-renders during drag/animation
  const orbitRef = useRef({
    yaw: 0.55,
    pitch: 0.24,
    targetYaw: 0.55,
    targetPitch: 0.24,
    dragging: false,
    autoRotate: true,
    lastX: 0,
    lastY: 0,
    lastInteractMs: 0,
  });

  // Reset camera angle smoothly when user clicks reset
  useEffect(() => {
    if (resetSignal === 0) return;
    orbitRef.current.targetYaw = 0.55;
    orbitRef.current.targetPitch = 0.24;
    orbitRef.current.autoRotate = true;
  }, [resetSignal]);

  // 1) Initialize a single persistent WebGLRenderer + studio lighting rig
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

    const width = Math.max(200, host.clientWidth || 360);
    const height = Math.max(180, host.clientHeight || 260);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.65, 3.35);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Three-point studio lighting (fill + warm key + category rim)
    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x1e293b, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.85);
    keyLight.position.set(3.8, 5.2, 4.4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(accentHex, 1.15);
    rimLight.position.set(-4.0, 2.4, -3.6);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const pivot = new THREE.Group();
    scene.add(pivot);
    pivotRef.current = pivot;

    // Subtle grounded specimen pedestal shadow & hairline ring
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 32),
      new THREE.MeshBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -0.68;
    scene.add(shadowDisc);

    const ringMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const pedestalRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.0, 48), ringMat);
    pedestalRing.rotation.x = -Math.PI / 2;
    pedestalRing.position.y = -0.675;
    scene.add(pedestalRing);
    pedestalRingRef.current = ringMat;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastNow = performance.now();
    const start = lastNow;

    const animate = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const t = (now - start) / 1000;
      const orb = orbitRef.current;

      // Resume gentle auto-turntable 3.2s after dragging ends
      if (!reducedMotion && !orb.dragging && !orb.autoRotate && now - orb.lastInteractMs > 3200) {
        orb.autoRotate = true;
      }

      if (!reducedMotion && !orb.dragging && orb.autoRotate) {
        orb.targetYaw += dt * 0.62;
      }

      const damp = 1 - Math.exp(-dt * 10);
      orb.yaw += (orb.targetYaw - orb.yaw) * damp;
      orb.pitch += (orb.targetPitch - orb.pitch) * damp;

      pivot.rotation.y = orb.yaw;
      pivot.rotation.x = orb.pitch;
      pivot.position.y = reducedMotion ? 0 : Math.sin(t * 2.0) * 0.04;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      if (!host) return;
      const w = Math.max(200, host.clientWidth || 360);
      const h = Math.max(180, host.clientHeight || 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(host);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (currentModelRef.current) {
        disposeGroup(currentModelRef.current);
        pivot.remove(currentModelRef.current);
        currentModelRef.current = null;
      }
      shadowDisc.geometry.dispose();
      (shadowDisc.material as THREE.Material).dispose();
      pedestalRing.geometry.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      pivotRef.current = null;
      rimLightRef.current = null;
      pedestalRingRef.current = null;
    };
  }, []);

  // 2) Swap the 3D trash model & auto-frame cleanly inside the same WebGL context
  useEffect(() => {
    const pivot = pivotRef.current;
    const camera = cameraRef.current;
    if (!pivot || !camera) return;

    if (rimLightRef.current) {
      rimLightRef.current.color.setHex(accentHex);
    }
    if (pedestalRingRef.current) {
      pedestalRingRef.current.color.setHex(accentHex);
    }

    if (currentModelRef.current) {
      disposeGroup(currentModelRef.current);
      pivot.remove(currentModelRef.current);
      currentModelRef.current = null;
    }

    const visual = createTrashModel(modelId, false, false, spriteUrl);
    const holder = new THREE.Group();
    holder.add(visual.group);

    // Compute bounds to center and normalize size across all 39 model silhouettes
    const box = new THREE.Box3().setFromObject(visual.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.25);
    const targetSpan = 1.48;
    const scale = targetSpan / maxDim;

    visual.group.position.set(-center.x, -center.y, -center.z);
    holder.scale.setScalar(scale);

    // Slightly lift so the model floats gracefully above the pedestal ring
    holder.position.y = 0.04;
    pivot.add(holder);
    currentModelRef.current = holder;

    // Reset gentle entry angle when flipping to a new card
    orbitRef.current.yaw = 0.35;
    orbitRef.current.targetYaw = 0.58;
    orbitRef.current.targetPitch = 0.22;
    orbitRef.current.autoRotate = true;

    // Position camera smoothly from normalized radius
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const dist = Math.max(2.65, (targetSpan * 0.68) / Math.tan(fovRad / 2));
    camera.position.set(0, 0.42, dist);
    camera.lookAt(0, -0.02, 0);
  }, [modelId, spriteUrl, accentHex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    orbitRef.current.dragging = true;
    orbitRef.current.autoRotate = false;
    orbitRef.current.lastX = e.clientX;
    orbitRef.current.lastY = e.clientY;
    orbitRef.current.lastInteractMs = performance.now();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onInteractRef.current?.();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!orbitRef.current.dragging) return;
    const dx = e.clientX - orbitRef.current.lastX;
    const dy = e.clientY - orbitRef.current.lastY;
    orbitRef.current.lastX = e.clientX;
    orbitRef.current.lastY = e.clientY;
    orbitRef.current.targetYaw += dx * 0.011;
    orbitRef.current.targetPitch = Math.max(
      -0.45,
      Math.min(0.75, orbitRef.current.targetPitch + dy * 0.008),
    );
    orbitRef.current.lastInteractMs = performance.now();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    orbitRef.current.dragging = false;
    orbitRef.current.lastInteractMs = performance.now();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  if (webglFailed) {
    if (spriteUrl) {
      return (
        <div className="w-full h-full flex items-center justify-center p-6">
          <img
            src={spriteUrl}
            alt={label}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain drop-shadow-xl"
          />
        </div>
      );
    }
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300">
        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
          {fallbackIcon}
        </div>
        <span className="text-xs text-slate-400">3Dプレビューは現在利用できません</span>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={`${label}の3Dモデル（ドラッグで回転）`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="w-full h-full cursor-grab active:cursor-grabbing select-none"
    />
  );
}
