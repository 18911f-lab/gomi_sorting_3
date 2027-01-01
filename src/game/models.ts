import * as THREE from 'three';
import {
  createBackboardTexture,
  createCourtTextures,
  createPenguinFaceTexture,
  createRibbonTexture,
  createWallTexture,
  ScoreboardCanvas,
} from './textures';
import {
  CatConfig,
  CatCostumeId,
  CatEarStyle,
  CatFaceStyle,
  CatPattern,
  CatTailStyle,
  DEFAULT_CAT_CONFIG,
  getChonkScale,
  getCoatPalette,
  getCollarOption,
} from './catConfig';
import { CATEGORY_META, type TrashCategory } from './types';

export type CatExpression = 'normal' | 'blink' | 'happy' | 'dash';

export interface CatRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  earBaseZ: number;
  chonkScale: { sx: number; sy: number; sz: number };
  tail: THREE.Group;
  legs: THREE.Group[];
  arms: THREE.Group[];
  holdAnchor: THREE.Object3D;
  auraRing: THREE.Mesh;
  nyanArmor: THREE.Group;
  shaderMaterials: THREE.ShaderMaterial[];
  setExpression: (expr: CatExpression) => void;
  dispose: () => void;
}

export interface HoopRig {
  category: TrashCategory;
  root: THREE.Group;
  baseX: number;
  x: number;
  rimPivot: THREE.Group;
  rimMesh: THREE.Mesh;
  netMesh: THREE.Mesh;
  netBasePos: Float32Array;
  glowMat: THREE.MeshStandardMaterial;
  bend: number;
  netWave: number;
}

export interface GoldAuraRig {
  group: THREE.Group;
  update: (elapsed: number, phase: number, dt: number) => void;
}

export interface TrashVisual {
  group: THREE.Group;
  spinTarget: THREE.Object3D;
  halo: THREE.Mesh | null;
  goldAura: GoldAuraRig | null;
}

export interface ArenaBundle {
  group: THREE.Group;
  scoreboard: ScoreboardCanvas;
  boardGlowMat: THREE.MeshBasicMaterial;
  partyBeams: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseRotZ: number; phase: number }>;
  crowdMesh: THREE.InstancedMesh;
  crowdBase: Array<{ x: number; y: number; z: number; phase: number; rotY: number; scale: number }>;
  updateCrowd: (elapsed: number, waveElapsed: number, fever: boolean) => void;
  disposeCrowd: () => void;
  ribbonTex: THREE.CanvasTexture;
  spotLights: THREE.MeshStandardMaterial[];
  courtKeyMat: THREE.PointLight[];
}

function buildTsuchinokoLoafGeometry(): THREE.BufferGeometry {
  // Asymmetric kamaboko / mochi loaf resting flush at y = 0:
  // wider & plumper toward rump (-Z), slightly smaller rounded head (+Z),
  // subtle tucked-paw chest swell, zero floating capsule symmetry.
  const geo = new THREE.SphereGeometry(1, 44, 32);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    z *= 1.18;
    const rearFactor = Math.max(0, -z / 1.18);
    const frontFactor = Math.max(0, z / 1.18);

    // Asymmetric width: rounder & wider haunches (-Z), trimmer cute head (+Z)
    const widthScale = 0.78 + rearFactor * 0.14 - frontFactor * 0.08;
    // Slight waist pinch near the shoulders for unmistakable tsuchinoko-loaf contour
    const waist = 1.0 - 0.045 * Math.exp(-Math.pow((z - 0.28) / 0.34, 2));
    x *= widthScale * waist;

    // Height shaping: low cozy center of gravity, plump rear arch
    y *= 0.62 + rearFactor * 0.08;

    // Subtle tucked-front-paws chest contour ("香箱座り")
    if (z > 0.55 && y < 0.05 && Math.abs(x) < 0.45) {
      z += Math.cos(x * 3.0) * 0.025 * Math.max(0, 1.0 - Math.abs(y + 0.15) * 4.0);
    }

    // Gentle spine lift at the head (+Z)
    if (z > 0.3 && y > -0.1) {
      y += frontFactor * 0.075;
    }

    // Flatten belly onto the floor so it sits like soft mochi (onigiri/kamaboko profile)
    if (y < -0.31) {
      y = -0.31 + (y + 0.31) * 0.14;
    }

    // Shift origin strictly to bottom-center (y = 0)
    y += 0.39;
    pos.setXYZ(i, x, Math.max(0, y), z);
  }
  geo.computeVertexNormals();
  return geo;
}

function patternIndex(p: CatPattern): number {
  if (p === 'tabby') return 1.0;
  if (p === 'calico') return 2.0;
  if (p === 'tuxedo') return 3.0;
  return 0.0;
}

function createTsuchinokoShader(
  baseHex: number,
  shadowHex: number,
  rimHex: number,
  options?: {
    usePattern?: boolean;
    pattern?: CatPattern;
    bellyHex?: number;
    stripeHex?: number;
    stripeShadowHex?: number;
    collarHex?: number | null;
  },
): THREE.ShaderMaterial {
  const usePattern = Boolean(options?.usePattern);
  const patMode = usePattern ? patternIndex(options?.pattern ?? 'tabby') : 0.0;
  const collarHex = options?.collarHex;
  const hasCollar = usePattern && collarHex != null;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(baseHex) },
      uShadowColor: { value: new THREE.Color(shadowHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uBellyColor: { value: new THREE.Color(options?.bellyHex ?? 0xfcf5e6) },
      uStripeColor: { value: new THREE.Color(options?.stripeHex ?? 0xae704d) },
      uStripeShadowColor: { value: new THREE.Color(options?.stripeShadowHex ?? 0x804b36) },
      uCollarColor: { value: new THREE.Color(collarHex ?? 0x14ad9e) },
      uHasCollar: { value: hasCollar ? 1.0 : 0.0 },
      uPatternMode: { value: patMode },
      uShowBelly: { value: usePattern ? 1.0 : 0.0 },
      uLightDir: { value: new THREE.Vector3(0.42, 0.82, 0.48).normalize() },
      uRimStrength: { value: 0.72 },
      uBulge: { value: 0.0 },
      uFever: { value: 0.0 },
      uFeverColor: { value: new THREE.Color(0xffe56b) },
    },
    vertexShader: `
      uniform float uBulge;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 pos = position;
        // Mochi-like outward flare near the floor when squashing
        float groundFactor = 1.0 - smoothstep(0.0, 0.65, pos.y);
        float bulgeAmt = groundFactor * uBulge * 0.24;
        pos.x *= 1.0 + bulgeAmt;
        pos.z *= 1.0 + bulgeAmt * 0.78;
        vLocalPos = position;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;
      uniform vec3 uBellyColor;
      uniform vec3 uStripeColor;
      uniform vec3 uStripeShadowColor;
      uniform vec3 uCollarColor;
      uniform float uHasCollar;
      uniform float uPatternMode;
      uniform float uShowBelly;
      uniform vec3 uLightDir;
      uniform float uRimStrength;
      uniform float uFever;
      uniform vec3 uFeverColor;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(uLightDir);

        vec3 albedo = uBaseColor;
        vec3 shadeCol = uShadowColor;
        float bellyMask = 0.0;

        if (uShowBelly > 0.5) {
          bellyMask = 1.0 - smoothstep(0.14, 0.42, vLocalPos.y);
          albedo = mix(albedo, uBellyColor, bellyMask * 0.85);
          shadeCol = mix(shadeCol, uBellyColor * vec3(0.89, 0.80, 0.75), bellyMask * 0.58);
        }

        // Pattern 1: Tabby curved back stripes
        if (uPatternMode > 0.5 && uPatternMode < 1.5) {
          float topMask = smoothstep(0.32, 0.58, vLocalPos.y);
          float spineZ = vLocalPos.z + vLocalPos.x * vLocalPos.x * 0.22;
          float backRegion = smoothstep(-0.98, -0.58, spineZ) * (1.0 - smoothstep(0.32, 0.65, spineZ));
          float stripeWave = smoothstep(0.45, 0.72, cos((spineZ + 0.1) * 10.5));
          float sideFade = 1.0 - smoothstep(0.32, 0.72, abs(vLocalPos.x));
          float stripeMask = topMask * backRegion * stripeWave * sideFade;
          albedo = mix(albedo, uStripeColor, stripeMask * 0.72);
          shadeCol = mix(shadeCol, uStripeShadowColor, stripeMask * 0.68);
        }

        // Pattern 2: Calico / Mike spotted patches (clearly visible from rear & sides!)
        if (uPatternMode > 1.5 && uPatternMode < 2.5) {
          float p1 = 1.0 - smoothstep(0.34, 0.41, length(vLocalPos - vec3(-0.34, 0.66, -0.35)));
          float p2 = 1.0 - smoothstep(0.30, 0.37, length(vLocalPos - vec3(0.36, 0.72, 0.18)));
          float p3 = 1.0 - smoothstep(0.28, 0.35, length(vLocalPos - vec3(0.22, 0.52, -0.78)));
          float p4 = 1.0 - smoothstep(0.22, 0.28, length(vLocalPos - vec3(-0.26, 0.86, 0.56)));
          float orangeMask = clamp(p1 + p4, 0.0, 1.0);
          float darkMask = clamp(p2 + p3, 0.0, 1.0);
          albedo = mix(albedo, uStripeColor, orangeMask * 0.92);
          shadeCol = mix(shadeCol, uStripeColor * vec3(0.8, 0.65, 0.58), orangeMask * 0.88);
          albedo = mix(albedo, uStripeShadowColor, darkMask * 0.92);
          shadeCol = mix(shadeCol, uStripeShadowColor * vec3(0.75, 0.72, 0.72), darkMask * 0.88);
        }

        // Pattern 3: Tuxedo / Hachiware saddle & forehead split
        if (uPatternMode > 2.5) {
          float saddle = smoothstep(0.38, 0.48, vLocalPos.y) * (1.0 - smoothstep(0.55, 0.75, vLocalPos.z));
          float brow = smoothstep(0.68, 0.76, vLocalPos.y) * smoothstep(0.28, 0.44, vLocalPos.z) * smoothstep(0.05, 0.22, abs(vLocalPos.x));
          float tuxMask = clamp(saddle + brow, 0.0, 1.0);
          albedo = mix(albedo, uStripeColor, tuxMask * 0.9);
          shadeCol = mix(shadeCol, uStripeShadowColor, tuxMask * 0.86);
        }

        // Optional collar/ribbon band near front neck
        if (uHasCollar > 0.5) {
          float neckDist = abs(vLocalPos.z - 0.36);
          float ribbon = (1.0 - smoothstep(0.055, 0.085, neckDist)) * (1.0 - bellyMask * 0.32);
          albedo = mix(albedo, uCollarColor, ribbon * 0.92);
          shadeCol = mix(shadeCol, uCollarColor * 0.68, ribbon * 0.88);
        }

        // Half-Lambert wrapped shading + warm toon ramp
        float ndl = dot(N, L) * 0.5 + 0.5;
        float toon = smoothstep(0.30, 0.37, ndl) * 0.65 + smoothstep(0.68, 0.75, ndl) * 0.35;
        vec3 col = mix(shadeCol, albedo, toon);

        // Fresnel rim light ("擬似もふもふ") + rainbow/golden fever shimmer
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);
        vec3 rimTint = mix(uRimColor, uFeverColor, uFever * 0.85);
        float rimAmt = smoothstep(0.30, 0.85, fresnel) * (uRimStrength + uFever * 0.42);
        col += rimTint * rimAmt * 0.56;

        // Subtle warm ground bounce
        col *= mix(0.93, 1.03, smoothstep(0.0, 0.48, vLocalPos.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  mat.userData.swColor = new THREE.Color(baseHex);
  return mat;
}

function drawCatFace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  expr: CatExpression,
  faceStyle: CatFaceStyle,
  isDarkCoat: boolean,
  customEyeHex?: string,
  hasGlasses?: boolean,
) {
  ctx.clearRect(0, 0, w, h);

  const lineCol = isDarkCoat ? '#f8fafc' : '#473026';
  const mouthCol = isDarkCoat ? '#f1f5f9' : '#5a3d31';
  const eyeCol = customEyeHex ?? (isDarkCoat ? '#fde047' : '#473026');
  const blushCol =
    expr === 'happy' || expr === 'dash'
      ? 'rgba(244, 114, 130, 0.55)'
      : 'rgba(232, 138, 130, 0.44)';

  // Rosy kawaii cheeks
  ctx.fillStyle = blushCol;
  ctx.beginPath();
  ctx.ellipse(134, 152, 36, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(378, 152, 36, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = lineCol;
  ctx.fillStyle = eyeCol;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr === 'blink') {
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(146, 118);
    ctx.quadraticCurveTo(174, 132, 202, 118);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(310, 118);
    ctx.quadraticCurveTo(338, 132, 366, 118);
    ctx.stroke();
  } else if (expr === 'happy') {
    // ＞ω＜ joyful dunk face!
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(146, 98);
    ctx.lineTo(192, 118);
    ctx.lineTo(146, 136);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(366, 98);
    ctx.lineTo(320, 118);
    ctx.lineTo(366, 136);
    ctx.stroke();
  } else if (faceStyle === 'chill' && expr !== 'dash') {
    // Calm sleepy yuru-chara eyes (ーωー)
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(146, 116);
    ctx.lineTo(202, 116);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(310, 116);
    ctx.lineTo(366, 116);
    ctx.stroke();
  } else if (faceStyle === 'smug' && expr !== 'dash') {
    // Mischievous half-lidded eyes + eyebrows
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(144, 106);
    ctx.lineTo(204, 110);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(308, 110);
    ctx.lineTo(368, 106);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(174, 121, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(338, 121, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(169, 117, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(333, 117, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (faceStyle === 'sparkle') {
    // Double-ring ◎ω◎ sparkle eyes clearly visible on ALL coats (not just black cat!)
    const drawSparkleEye = (cx: number, cy: number) => {
      if (customEyeHex) {
        // Golden/custom iris cats (e.g. kuro): outer iris + crisp inner ring + dark pupil
        ctx.fillStyle = eyeCol;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 27, 28, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 20, 21, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 11.5, 13.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Standard coats: dark outer ring + bright cream ring + dark center pupil = crisp ◎
        ctx.fillStyle = lineCol;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 27, 28, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 19.5, 20.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = lineCol;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 11.5, 12.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glossy twin catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 9, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 8, cy + 9, 4.0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawSparkleEye(174, 114);
    drawSparkleEye(338, 114);
  } else {
    const big = expr === 'dash';
    const rx = big ? 21 : 18;
    const ry = big ? 25 : 21;
    ctx.beginPath();
    ctx.ellipse(174, 114, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(338, 114, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark pupil when light iris color (e.g. black cat golden eyes)
    if (customEyeHex) {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(174, 114, 9, ry * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(338, 114, 9, ry * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glossy catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(167, 104, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(331, 104, 6.5, 0, Math.PI * 2);
    ctx.fill();
    if (big) {
      ctx.beginPath();
      ctx.arc(184, 125, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(348, 125, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tiny soft pink button nose
  ctx.fillStyle = '#df8a84';
  ctx.beginPath();
  ctx.ellipse(256, 136, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Classic ω mouth
  ctx.strokeStyle = mouthCol;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(220, 152);
  ctx.quadraticCurveTo(238, 174, 256, 148);
  ctx.quadraticCurveTo(274, 174, 292, 152);
  ctx.stroke();

  // Delicate whiskers
  ctx.strokeStyle = isDarkCoat ? 'rgba(241, 245, 249, 0.56)' : 'rgba(90, 61, 49, 0.56)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(106, 134);
  ctx.lineTo(62, 124);
  ctx.moveTo(108, 154);
  ctx.lineTo(66, 158);
  ctx.moveTo(406, 134);
  ctx.lineTo(450, 124);
  ctx.moveTo(404, 154);
  ctx.lineTo(446, 158);
  ctx.stroke();

  // Optional dainty round gold glasses for the Professor costume
  if (hasGlasses) {
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(174, 114, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(338, 114, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(218, 114);
    ctx.quadraticCurveTo(256, 102, 294, 114);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(130, 108);
    ctx.lineTo(84, 96);
    ctx.moveTo(382, 108);
    ctx.lineTo(428, 96);
    ctx.stroke();
  }
}

function buildEarMesh(
  style: CatEarStyle,
  side: -1 | 1,
  earMat: THREE.Material,
  innerEarMat: THREE.Material,
  castShadow: boolean,
): { group: THREE.Group; baseZ: number } {
  const g = new THREE.Group();
  let baseZ = 0.38;

  if (style === 'round') {
    baseZ = 0.44;
    g.position.set(side * 0.38, 0.86, 0.52);
    g.rotation.set(0.2, -side * 0.12, -side * baseZ);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), earMat);
    outer.scale.set(1.0, 0.94, 0.52);
    outer.position.y = 0.12;
    outer.castShadow = castShadow;
    g.add(outer);

    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), innerEarMat);
    inner.scale.set(1.0, 0.92, 0.4);
    inner.position.set(0, 0.11, 0.085);
    g.add(inner);
  } else if (style === 'lop') {
    baseZ = 1.48;
    g.position.set(side * 0.48, 0.83, 0.5);
    g.rotation.set(0.18, side * 0.18, -side * baseZ);
    const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.28, 6, 14), earMat);
    outer.scale.set(1.0, 1.0, 0.52);
    outer.position.y = 0.14;
    outer.castShadow = castShadow;
    g.add(outer);
  } else if (style === 'big') {
    baseZ = 0.46;
    g.position.set(side * 0.35, 0.87, 0.54);
    g.rotation.set(0.22, -side * 0.16, -side * baseZ);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 20), earMat);
    outer.position.y = 0.24;
    outer.castShadow = castShadow;
    g.add(outer);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), earMat);
    tip.position.y = 0.51;
    g.add(tip);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 16), innerEarMat);
    inner.position.set(0, 0.21, 0.095);
    g.add(inner);
  } else {
    // Classic rounded triangle cat ear
    baseZ = 0.38;
    g.position.set(side * 0.36, 0.88, 0.56);
    g.rotation.set(0.24, -side * 0.14, -side * baseZ);

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 20), earMat);
    outer.position.y = 0.15;
    outer.castShadow = castShadow;
    g.add(outer);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), earMat);
    tip.position.y = 0.31;
    g.add(tip);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.26, 16), innerEarMat);
    inner.position.set(0, 0.13, 0.085);
    g.add(inner);
  }

  return { group: g, baseZ };
}

function buildTailMesh(
  style: CatTailStyle,
  tailMat: THREE.Material,
  castShadow: boolean,
): THREE.Group {
  const tail = new THREE.Group();
  tail.position.set(0, 0.32, -1.04);

  if (style === 'long') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04, 0.14),
      new THREE.Vector3(0, 0.04, -0.18),
      new THREE.Vector3(0, 0.25, -0.44),
      new THREE.Vector3(0, 0.54, -0.52),
      new THREE.Vector3(0, 0.74, -0.40),
    ]);
    const tubularSegs = 24;
    const radialSegs = 14;
    const baseRadius = 0.095;
    const geo = new THREE.TubeGeometry(curve, tubularSegs, baseRadius, radialSegs, false);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i <= tubularSegs; i++) {
      const u = i / tubularSegs;
      curve.getPointAt(u, c);
      const taper = 1.0 - 0.24 * Math.pow(u, 1.3);
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * (radialSegs + 1) + j;
        v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(taper).add(c);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    const tube = new THREE.Mesh(geo, tailMat);
    tube.castShadow = castShadow;
    tail.add(tube);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(baseRadius * 0.76, 12, 10), tailMat);
    tipCap.position.copy(curve.getPointAt(1));
    tipCap.castShadow = castShadow;
    tail.add(tipCap);

    const baseCap = new THREE.Mesh(new THREE.SphereGeometry(baseRadius, 10, 8), tailMat);
    baseCap.position.copy(curve.getPointAt(0));
    tail.add(baseCap);
  } else if (style === 'fluffy') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), tailMat);
    puff.position.set(0, 0.16, -0.14);
    puff.castShadow = castShadow;
    tail.add(puff);
    const puff2 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), tailMat);
    puff2.position.set(0, 0.32, -0.24);
    tail.add(puff2);
  } else if (style === 'curly') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.1, 10, 20), tailMat);
    ring.position.set(0, 0.3, -0.14);
    ring.rotation.y = Math.PI * 0.5;
    ring.castShadow = castShadow;
    tail.add(ring);
  } else {
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.32, 8, 16), tailMat);
    tailMesh.position.set(0, 0.12, -0.16);
    tailMesh.rotation.x = -0.92;
    tailMesh.castShadow = castShadow;
    tail.add(tailMesh);
  }

  return tail;
}

function buildAccessory(
  accessory: CatConfig['accessory'],
  collarHex: number | null,
  castShadow: boolean,
): THREE.Group | null {
  if (accessory === 'none') return null;
  const g = new THREE.Group();

  if (accessory === 'mikan') {
    // Classic Japanese kotatsu tangerine on top of the loaf cat's head!
    g.position.set(0, 0.99, 0.44);
    const mikan = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.48, metalness: 0.0 }),
    );
    mikan.scale.set(1.08, 0.86, 1.08);
    mikan.castShadow = castShadow;
    g.add(mikan);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.032, 0.09, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b6e22, roughness: 0.7 }),
    );
    stem.position.y = 0.16;
    g.add(stem);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 }),
    );
    leaf.scale.set(1.35, 0.28, 0.65);
    leaf.position.set(0.09, 0.19, 0.02);
    leaf.rotation.z = 0.35;
    g.add(leaf);
  } else if (accessory === 'leaf') {
    // Cute yuru-chara sprout / leaf on top of head
    g.position.set(0, 0.98, 0.46);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.03, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 }),
    );
    stem.position.y = 0.1;
    stem.rotation.z = -0.18;
    g.add(stem);
    const leafL = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.55 }),
    );
    leafL.scale.set(1.25, 0.26, 0.68);
    leafL.position.set(-0.14, 0.24, 0);
    leafL.rotation.z = -0.45;
    leafL.castShadow = castShadow;
    g.add(leafL);
    const leafR = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 }),
    );
    leafR.scale.set(1.25, 0.26, 0.68);
    leafR.position.set(0.16, 0.24, 0);
    leafR.rotation.z = 0.4;
    leafR.castShadow = castShadow;
    g.add(leafR);
  } else if (accessory === 'ribbon') {
    // Cute bow resting by the left ear / forehead
    g.position.set(-0.22, 0.99, 0.62);
    g.rotation.set(-0.15, -0.25, 0.22);
    const ribMat = new THREE.MeshStandardMaterial({
      color: collarHex ?? 0xef4444,
      roughness: 0.45,
      metalness: 0.05,
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), ribMat);
    g.add(knot);
    const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 12), ribMat);
    wingL.position.set(-0.14, 0, 0);
    wingL.rotation.z = -Math.PI * 0.5;
    wingL.castShadow = castShadow;
    g.add(wingL);
    const wingR = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 12), ribMat);
    wingR.position.set(0.14, 0, 0);
    wingR.rotation.z = Math.PI * 0.5;
    wingR.castShadow = castShadow;
    g.add(wingR);
  } else if (accessory === 'cap') {
    // Mini sporty basketball cap tilted casually
    g.position.set(0, 0.98, 0.44);
    g.rotation.set(0.08, 0.0, 0.06);
    const capColor = collarHex ?? 0xf59e0b;
    const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.62 });
    const brimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat,
    );
    dome.scale.set(1.06, 0.8, 1.08);
    dome.castShadow = castShadow;
    g.add(dome);
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brimMat);
    button.position.y = 0.25;
    g.add(button);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 16, 1, false, -0.9, 1.8), brimMat);
    brim.position.set(0, 0.02, 0.24);
    brim.rotation.x = 0.14;
    brim.castShadow = castShadow;
    g.add(brim);
  }

  return g;
}

function createBadgeTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCostume(
  costume: CatCostumeId,
  castShadow: boolean,
): { group: THREE.Group; extraTextures: THREE.Texture[] } | null {
  if (costume === 'none') return null;
  const g = new THREE.Group();
  const extraTextures: THREE.Texture[] = [];

  if (costume === 'worker') {
    // Yellow safety hard hat with front headlamp + high-vis orange/white safety harness on back
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.08 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.58 });

    const hat = new THREE.Group();
    hat.position.set(0, 0.94, 0.46);
    hat.rotation.x = 0.06;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.37, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      yellowMat,
    );
    dome.scale.set(1.06, 0.88, 1.08);
    dome.castShadow = castShadow;
    hat.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.45, 0.045, 22), yellowMat);
    brim.scale.set(1.02, 1.0, 1.12);
    brim.position.set(0, 0.02, 0.04);
    brim.castShadow = castShadow;
    hat.add(brim);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.58), yellowMat);
    rib.position.set(0, 0.24, 0.0);
    hat.add(rib);
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0xfef08a, emissiveIntensity: 0.9 }),
    );
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, 0.14, 0.37);
    hat.add(lamp);
    g.add(hat);

    // High-vis vest sash draped visibly across the back
    const sash = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.72), vestMat);
    sash.position.set(0, 0.74, -0.34);
    sash.rotation.x = -0.14;
    g.add(sash);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.22), whiteMat);
    stripe.position.set(0, 0.82, -0.34);
    stripe.rotation.x = -0.14;
    g.add(stripe);
  } else if (costume === 'ace') {
    // Crimson sports headband + fluttering tail ribbons behind + #7 jersey badge on back
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 8, 28), redMat);
    band.position.set(0, 0.85, 0.44);
    band.rotation.x = Math.PI * 0.5 - 0.18;
    band.castShadow = castShadow;
    g.add(band);

    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 6, 28), whiteMat);
    stripe.position.set(0, 0.85, 0.44);
    stripe.rotation.x = Math.PI * 0.5 - 0.18;
    g.add(stripe);

    // Two fluttering ribbon tails pointing back
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.48), redMat);
    tailL.position.set(-0.14, 0.9, -0.05);
    tailL.rotation.set(0.28, 0.22, 0.08);
    g.add(tailL);
    const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.44), whiteMat);
    tailR.position.set(0.12, 0.92, -0.02);
    tailR.rotation.set(0.32, -0.25, -0.08);
    g.add(tailR);

    // Sporty #7 jersey badge across the back!
    const badgeTex = createBadgeTexture('7', '#ef4444', '#ffffff');
    extraTextures.push(badgeTex);
    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 20),
      new THREE.MeshBasicMaterial({ map: badgeTex, side: THREE.DoubleSide }),
    );
    badge.position.set(0, 0.94, -0.34);
    badge.rotation.x = -Math.PI * 0.5 + 0.18;
    g.add(badge);
  } else if (costume === 'professor') {
    // Academic mortarboard hat with golden tassel + red bow tie on chest (glasses drawn on face decal!)
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.28 });
    const bowMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.48 });

    const cap = new THREE.Group();
    cap.position.set(0, 0.97, 0.46);
    cap.rotation.set(0.06, 0.12, -0.04);
    const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.16, 18), blackMat);
    skull.position.y = 0.06;
    skull.castShadow = castShadow;
    cap.add(skull);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.68), blackMat);
    board.position.y = 0.16;
    board.castShadow = castShadow;
    cap.add(board);
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), goldMat);
    btn.position.y = 0.2;
    cap.add(btn);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), goldMat);
    cord.position.set(0.2, 0.18, 0.12);
    cord.rotation.z = -1.25;
    cap.add(cord);
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.24, 8), goldMat);
    tassel.position.set(0.36, 0.04, 0.16);
    cap.add(tassel);
    g.add(cap);

    // Dapper red bow tie on the chest
    const bow = new THREE.Group();
    bow.position.set(0, 0.24, 1.0);
    bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bowMat));
    const bL = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.18, 10), bowMat);
    bL.position.x = -0.1;
    bL.rotation.z = -Math.PI * 0.5;
    bow.add(bL);
    const bR = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.18, 10), bowMat);
    bR.position.x = 0.1;
    bR.rotation.z = Math.PI * 0.5;
    bow.add(bR);
    g.add(bow);
  } else if (costume === 'firefighter') {
    // Classic wide-brimmed red fire helmet with gold emblem shield + yellow reflective collar band
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25, metalness: 0.1 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.78, roughness: 0.22 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.25 });

    const helm = new THREE.Group();
    helm.position.set(0, 0.94, 0.44);
    helm.rotation.x = 0.04;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      redMat,
    );
    dome.scale.set(1.06, 0.92, 1.12);
    dome.castShadow = castShadow;
    helm.add(dome);
    // Elongated classic rear brim
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.045, 22), redMat);
    brim.scale.set(1.02, 1.0, 1.24);
    brim.position.set(0, 0.01, -0.08);
    brim.castShadow = castShadow;
    helm.add(brim);
    // Gold front shield emblem
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.05), goldMat);
    shield.position.set(0, 0.18, 0.35);
    shield.rotation.x = -0.25;
    helm.add(shield);
    // Gold crest ridge
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.56), goldMat);
    crest.position.set(0, 0.28, -0.04);
    helm.add(crest);
    g.add(helm);

    // Reflective safety band wrapping the back
    const backBand = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.11, 0.24), stripeMat);
    backBand.position.set(0, 0.72, -0.46);
    backBand.rotation.x = -0.18;
    g.add(backBand);
  } else if (costume === 'eco') {
    // Emerald patrol cap with gold recycle badge + flowing green hero cape!
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });
    const darkGreen = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.75, roughness: 0.25 });

    const cap = new THREE.Group();
    cap.position.set(0, 0.96, 0.46);
    cap.rotation.x = 0.08;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.2, 20), emeraldMat);
    crown.position.y = 0.1;
    crown.castShadow = castShadow;
    cap.add(crown);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.04, 18, 1, false, -0.95, 1.9),
      darkGreen,
    );
    visor.position.set(0, 0.01, 0.24);
    visor.rotation.x = 0.14;
    cap.add(visor);
    const pin = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), goldMat);
    pin.position.set(0, 0.11, 0.34);
    cap.add(pin);
    g.add(cap);

    // Flowing emerald eco cape draped across the back!
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 1.12), emeraldMat);
    cape.position.set(0, 0.85, -0.44);
    cape.rotation.x = -0.24;
    cape.castShadow = castShadow;
    g.add(cape);
    const hem = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.065, 0.14), goldMat);
    hem.position.set(0, 0.72, -0.96);
    hem.rotation.x = -0.24;
    g.add(hem);
  } else if (costume === 'goldking') {
    // Sparkling golden crown with ruby/sapphire gems + royal crimson shoulder cape!
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.2,
      metalness: 0.88,
      roughness: 0.18,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.65 });
    const furTrimMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.92 });

    const crown = new THREE.Group();
    crown.position.set(0, 0.97, 0.44);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.22, 18), goldMat);
    band.position.y = 0.09;
    band.castShadow = castShadow;
    crown.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 6), goldMat);
      spike.position.set(Math.sin(a) * 0.28, 0.26, Math.cos(a) * 0.28);
      crown.add(spike);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 8, 8),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xf43f5e : 0x38bdf8,
          roughness: 0.1,
          metalness: 0.2,
        }),
      );
      gem.position.set(Math.sin(a) * 0.305, 0.09, Math.cos(a) * 0.305);
      crown.add(gem);
    }
    g.add(crown);

    // Royal crimson cape with plush white ermine trim
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.065, 1.2), crimsonMat);
    cape.position.set(0, 0.86, -0.46);
    cape.rotation.x = -0.22;
    cape.castShadow = castShadow;
    g.add(cape);
    const trimFront = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.18), furTrimMat);
    trimFront.position.set(0, 0.98, 0.04);
    trimFront.rotation.x = -0.22;
    g.add(trimFront);
    const trimBack = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 0.16), furTrimMat);
    trimBack.position.set(0, 0.72, -1.04);
    trimBack.rotation.x = -0.22;
    g.add(trimBack);
  } else if (costume === 'fugou') {
    // Extravagant billionaire (富豪) costume: silk top hat, golden monocle, royal velvet coat & diamond bow tie!
    const blackSilkMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.28,
      metalness: 0.22,
    });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x4c1d95,
      roughness: 0.62,
      metalness: 0.08,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.24,
      metalness: 0.9,
      roughness: 0.16,
    });
    const diamondMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.45,
      metalness: 0.35,
      roughness: 0.08,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.38,
      roughness: 0.05,
      metalness: 0.4,
    });
    const plushMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.92 });

    // Jaunty tall silk top hat with crimson band & diamond brooch
    const hat = new THREE.Group();
    hat.position.set(0.06, 0.98, 0.42);
    hat.rotation.z = -0.14;
    hat.rotation.x = 0.06;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.045, 22), blackSilkMat);
    brim.castShadow = castShadow;
    hat.add(brim);
    const brimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 8, 24), goldMat);
    brimTrim.rotation.x = Math.PI * 0.5;
    hat.add(brimTrim);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.48, 22), blackSilkMat);
    cyl.position.y = 0.25;
    cyl.castShadow = castShadow;
    hat.add(cyl);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.245, 0.085, 22), crimsonMat);
    band.position.y = 0.07;
    hat.add(band);
    const hatGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), diamondMat);
    hatGem.position.set(0, 0.08, 0.25);
    hat.add(hatGem);
    g.add(hat);

    // Gleaming golden monocle over the right eye + tiny chain
    const monocle = new THREE.Group();
    monocle.position.set(0.22, 0.72, 0.89);
    monocle.rotation.y = 0.16;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.02, 10, 22), goldMat);
    monocle.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 18), lensMat);
    lens.position.z = -0.005;
    monocle.add(lens);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), goldMat);
    chain.position.set(0.12, -0.15, -0.03);
    chain.rotation.z = 0.22;
    monocle.add(chain);
    g.add(monocle);

    // Deep-purple billionaire velvet cape with plush fur collar & gold trim
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.07, 1.24), velvetMat);
    cape.position.set(0, 0.87, -0.45);
    cape.rotation.x = -0.22;
    cape.castShadow = castShadow;
    g.add(cape);
    const furCollar = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.22), plushMat);
    furCollar.position.set(0, 0.99, 0.06);
    furCollar.rotation.x = -0.22;
    g.add(furCollar);
    const hemGold = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.15), goldMat);
    hemGold.position.set(0, 0.72, -1.04);
    hemGold.rotation.x = -0.22;
    g.add(hemGold);
    for (const sx of [-0.52, 0.52]) {
      const epaulette = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), goldMat);
      epaulette.position.set(sx, 0.96, -0.02);
      epaulette.scale.set(1.2, 0.65, 1.0);
      g.add(epaulette);
    }

    // Golden bow tie & diamond medallion on the chest
    const bow = new THREE.Group();
    bow.position.set(0, 0.34, 0.94);
    for (const sx of [-1, 1] as const) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.19, 6), goldMat);
      wing.rotation.z = sx * Math.PI * 0.5;
      wing.position.x = sx * 0.1;
      bow.add(wing);
    }
    const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), diamondMat);
    knot.position.z = 0.03;
    bow.add(knot);
    g.add(bow);
  } else if (costume === 'sennin') {
    // Dojo-exclusive Hermit Master (仙人) costume sculpted for the baguette tsuchineko loaf!
    const whiskerWhite = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.0,
      emissive: 0xf1f5f9,
      emissiveIntensity: 0.14,
    });
    const indigoMat = new THREE.MeshStandardMaterial({ color: 0x222c47, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe5c46c,
      emissive: 0x8f6b24,
      emissiveIntensity: 0.16,
      metalness: 0.65,
      roughness: 0.3,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xb83227, roughness: 0.58 });
    const washiMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd1, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e1e, roughness: 0.7 });

    // Cute kotatsu mikan perched peacefully on top of head
    const mikanG = new THREE.Group();
    mikanG.position.set(0, 0.99, 0.44);
    const mikan = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.48 }),
    );
    mikan.scale.set(1.08, 0.86, 1.08);
    mikan.castShadow = castShadow;
    mikanG.add(mikan);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.032, 0.085, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b6e22, roughness: 0.7 }),
    );
    stem.position.y = 0.15;
    mikanG.add(stem);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 }),
    );
    leaf.scale.set(1.35, 0.28, 0.65);
    leaf.position.set(0.085, 0.18, 0.02);
    leaf.rotation.z = 0.35;
    mikanG.add(leaf);
    g.add(mikanG);

    // Wispy white sage eyebrows floating cleanly over the sleepy face
    for (const side of [-1, 1] as const) {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 6, 12), whiskerWhite);
      brow.position.set(side * 0.2, 0.69, 1.06);
      brow.rotation.z = Math.PI * 0.5 - side * 0.26;
      brow.rotation.y = side * -0.28;
      g.add(brow);
      const browTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.18, 8), whiskerWhite);
      browTip.position.set(side * 0.36, 0.66, 0.99);
      browTip.rotation.z = -side * 1.92;
      browTip.rotation.y = side * -0.4;
      g.add(browTip);
    }

    // Long curled hermit mustache flanking the ω mouth
    for (const side of [-1, 1] as const) {
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.25, 6, 12), whiskerWhite);
      stache.position.set(side * 0.21, 0.42, 1.12);
      stache.rotation.z = Math.PI * 0.5 + side * 0.24;
      stache.rotation.y = side * -0.34;
      g.add(stache);
      const curl = new THREE.Mesh(
        new THREE.TorusGeometry(0.068, 0.024, 8, 14, Math.PI * 1.25),
        whiskerWhite,
      );
      curl.position.set(side * 0.35, 0.41, 1.04);
      curl.rotation.y = side * -0.45;
      curl.rotation.z = side > 0 ? -0.4 : Math.PI + 0.4;
      g.add(curl);
    }

    // Fluffy white chin beard tuft right under the mouth
    const beardBase = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), whiskerWhite);
    beardBase.scale.set(1.05, 0.95, 0.72);
    beardBase.position.set(0, 0.27, 1.11);
    g.add(beardBase);
    const beardTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 10), whiskerWhite);
    beardTip.rotation.x = Math.PI - 0.18;
    beardTip.position.set(0, 0.14, 1.13);
    g.add(beardTip);

    // Traditional indigo haori cape draped across the plump baguette back
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.065, 1.08), indigoMat);
    cape.position.set(0, 0.85, -0.34);
    cape.rotation.x = -0.2;
    cape.castShadow = castShadow;
    g.add(cape);
    const goldHemBack = new THREE.Mesh(new THREE.BoxGeometry(1.21, 0.072, 0.12), goldMat);
    goldHemBack.position.set(0, 0.74, -0.84);
    goldHemBack.rotation.x = -0.2;
    g.add(goldHemBack);
    const goldHemFront = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.074, 0.11), goldMat);
    goldHemFront.position.set(0, 0.95, 0.16);
    goldHemFront.rotation.x = -0.2;
    g.add(goldHemFront);

    // Crimson & gold braided cord around the neck/shoulders
    const cord = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.042, 8, 28, Math.PI * 1.45),
      crimsonMat,
    );
    cord.position.set(0, 0.61, 0.34);
    cord.rotation.x = Math.PI * 0.42;
    cord.rotation.z = Math.PI * 0.78;
    g.add(cord);
    const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), goldMat);
    clasp.position.set(0, 0.18, 0.98);
    g.add(clasp);

    // Rolled cream washi Tips scroll strapped diagonally across the haori cape
    const scrollG = new THREE.Group();
    scrollG.position.set(0, 0.92, -0.44);
    scrollG.rotation.y = 0.28;
    scrollG.rotation.x = -0.2;
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.96, 16), washiMat);
    roll.rotation.z = Math.PI * 0.5;
    roll.castShadow = castShadow;
    scrollG.add(roll);
    for (const s of [-1, 1] as const) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.065, 14), woodMat);
      cap.rotation.z = Math.PI * 0.5;
      cap.position.x = s * 0.49;
      scrollG.add(cap);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), goldMat);
      knob.position.x = s * 0.54;
      scrollG.add(knob);
    }
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.11, 14), crimsonMat);
    tie.rotation.z = Math.PI * 0.5;
    scrollG.add(tie);
    g.add(scrollG);
  } else if (costume === 'cheerer') {
    // 応援団: crimson hachimaki headband + fluttering ribbons + diagonal white/red tasuki sash + cheer flag on back
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.48 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.22,
      metalness: 0.85,
      roughness: 0.22,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });

    // Hachimaki headband around forehead with crisp white center patch
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.57, 0.068, 10, 28),
      crimsonMat,
    );
    band.position.set(0, 0.84, 0.42);
    band.rotation.x = Math.PI * 0.45;
    band.castShadow = castShadow;
    g.add(band);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), whiteMat);
    knot.position.set(0, 0.87, -0.14);
    g.add(knot);
    for (const sx of [-1, 1] as const) {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.52), crimsonMat);
      ribbon.position.set(sx * 0.16, 0.86, -0.4);
      ribbon.rotation.y = sx * 0.28;
      ribbon.rotation.x = 0.22;
      g.add(ribbon);
    }
    const patchTex = createBadgeTexture('闘', '#ffffff', '#e11d48');
    extraTextures.push(patchTex);
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.24),
      new THREE.MeshBasicMaterial({ map: patchTex, side: THREE.DoubleSide }),
    );
    patch.position.set(0, 0.91, 0.98);
    patch.rotation.x = -0.25;
    g.add(patch);

    // Crisp white diagonal tasuki sash + red trim + gold rosette on shoulder
    const tasuki = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 10, 30), whiteMat);
    tasuki.position.set(0, 0.56, 0.02);
    tasuki.rotation.y = Math.PI * 0.5;
    tasuki.rotation.x = 0.58;
    tasuki.scale.set(1.0, 1.38, 1.0);
    g.add(tasuki);
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.055, 16), crimsonMat);
    rosette.position.set(0.42, 0.84, 0.22);
    rosette.rotation.z = -0.6;
    g.add(rosette);
    const rosetteCore = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), goldMat);
    rosetteCore.position.set(0.44, 0.87, 0.24);
    g.add(rosetteCore);

    // Cheer flag perched jauntily behind the back
    const flagGroup = new THREE.Group();
    flagGroup.position.set(-0.34, 0.92, -0.58);
    flagGroup.rotation.z = 0.34;
    flagGroup.rotation.x = -0.28;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.15, 10), darkWoodMat);
    pole.position.y = 0.42;
    pole.castShadow = castShadow;
    flagGroup.add(pole);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), goldMat);
    finial.position.y = 1.01;
    flagGroup.add(finial);
    const pennant = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.025), crimsonMat);
    pennant.position.set(0.29, 0.82, 0);
    pennant.castShadow = castShadow;
    flagGroup.add(pennant);
    const pStripe = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.075, 0.03), goldMat);
    pStripe.position.set(0.29, 0.82, 0);
    flagGroup.add(pStripe);
    g.add(flagGroup);
  } else if (costume === 'medalist') {
    // メダリスト: tricolor lanyard + oversized gleaming gold medal + golden laurel crown band
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.28,
      metalness: 0.92,
      roughness: 0.14,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.46 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.46 });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      metalness: 0.5,
      roughness: 0.12,
    });

    // Golden laurel crown-band around upper head
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.036, 8, 28, Math.PI * 1.65),
      goldMat,
    );
    wreath.position.set(0, 0.92, 0.42);
    wreath.rotation.x = Math.PI * 0.46;
    wreath.rotation.z = -Math.PI * 0.32;
    g.add(wreath);
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const angle = i * 0.34;
      const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), goldMat);
      leaf.position.set(Math.sin(angle) * 0.55, 0.96, 0.42 + Math.cos(angle) * 0.42);
      leaf.scale.set(0.65, 1.35, 0.45);
      leaf.rotation.z = -angle * 0.65;
      g.add(leaf);
    }

    // Tricolor ribbon lanyard curving down to chest
    const lanyardColors = [
      { mat: redMat, x: -0.055 },
      { mat: whiteMat, x: 0 },
      { mat: blueMat, x: 0.055 },
    ];
    for (const part of lanyardColors) {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.028, 8, 26, Math.PI * 1.2),
        part.mat,
      );
      strap.position.set(part.x * 0.6, 0.6, 0.35);
      strap.rotation.x = Math.PI * 0.38;
      strap.rotation.z = Math.PI * 0.9;
      g.add(strap);
    }

    // Big gleaming gold champion medal on chest
    const medal = new THREE.Group();
    medal.position.set(0, 0.24, 1.02);
    medal.rotation.x = -0.14;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.055, 24), goldMat);
    disc.rotation.x = Math.PI * 0.5;
    disc.castShadow = castShadow;
    medal.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 10, 24), goldMat);
    medal.add(rim);
    const starTex = createBadgeTexture('★', '#f59e0b', '#fef9c3');
    extraTextures.push(starTex);
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 20),
      new THREE.MeshBasicMaterial({ map: starTex }),
    );
    face.position.z = 0.032;
    medal.add(face);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), gemMat);
    spark.position.set(0.16, 0.16, 0.04);
    medal.add(spark);
    g.add(medal);

    // Champion capelet / sash ribbon trailing behind
    const sashL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.85), blueMat);
    sashL.position.set(-0.22, 0.88, -0.35);
    sashL.rotation.x = -0.24;
    sashL.rotation.y = 0.12;
    g.add(sashL);
    const sashR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.85), redMat);
    sashR.position.set(0.22, 0.88, -0.35);
    sashR.rotation.x = -0.24;
    sashR.rotation.y = -0.12;
    g.add(sashR);
  } else if (costume === 'postman') {
    // 新聞配達: sky-blue newsboy cap + leather satchel strap & bag + rolled morning newspaper
    const skyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.48 });
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.52, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.82, roughness: 0.24 });
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.88 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });

    // Classic sky-blue delivery cap with dark navy visor
    const cap = new THREE.Group();
    cap.position.set(0, 0.96, 0.42);
    cap.rotation.x = 0.08;
    cap.rotation.z = -0.08;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      skyMat,
    );
    crown.scale.set(1.06, 0.72, 1.12);
    crown.castShadow = castShadow;
    cap.add(crown);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.4, 0.045, 18, 1, false, -Math.PI * 0.48, Math.PI * 0.96),
      navyMat,
    );
    visor.position.set(0, 0.03, 0.24);
    visor.rotation.x = 0.16;
    cap.add(visor);
    const capBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 14), whiteMat);
    capBadge.rotation.x = Math.PI * 0.42;
    capBadge.position.set(0, 0.18, 0.46);
    cap.add(capBadge);
    g.add(cap);

    // Cross-body leather strap
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 28), leatherMat);
    strap.position.set(0, 0.56, -0.04);
    strap.rotation.y = Math.PI * 0.5;
    strap.rotation.x = -0.52;
    strap.scale.set(1.0, 1.36, 1.0);
    g.add(strap);

    // Classic leather satchel resting on the right hip/back
    const bag = new THREE.Group();
    bag.position.set(0.56, 0.58, -0.34);
    bag.rotation.y = 0.35;
    bag.rotation.z = -0.18;
    const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.54), leatherMat);
    bodyBox.castShadow = castShadow;
    bag.add(bodyBox);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.56), leatherMat);
    flap.position.set(0.01, 0.14, 0);
    bag.add(flap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.11), brassMat);
    buckle.position.set(0.18, 0.05, 0);
    bag.add(buckle);

    // Rolled morning newspaper tucked under the flap
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.68, 14), paperMat);
    roll.rotation.x = Math.PI * 0.5;
    roll.position.set(0.02, 0.24, 0);
    roll.castShadow = castShadow;
    bag.add(roll);
    const twine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 14), skyMat);
    twine.rotation.x = Math.PI * 0.5;
    twine.position.set(0.02, 0.24, 0);
    bag.add(twine);
    g.add(bag);
  }

  return { group: g, extraTextures };
}

export function createCatModel(
  maxAnisotropy: number,
  castShadow: boolean,
  config: CatConfig = DEFAULT_CAT_CONFIG,
): CatRig {
  const root = new THREE.Group();
  const body = new THREE.Group(); // Origin strictly at bottom-center (y = 0)
  root.add(body);

  const coat = getCoatPalette(config.coatId);
  const collar = getCollarOption(config.collarId);
  const chonkScale = getChonkScale(config.chonk);

  const furMat = createTsuchinokoShader(coat.baseHex, coat.shadowHex, coat.rimHex, {
    usePattern: true,
    pattern: config.pattern,
    bellyHex: coat.bellyHex,
    stripeHex: coat.stripeHex,
    stripeShadowHex: coat.stripeShadowHex,
    collarHex: collar.hex,
  });
  const earMat = createTsuchinokoShader(coat.baseHex, coat.shadowHex, coat.rimHex);
  const innerEarMat = createTsuchinokoShader(coat.innerEarHex, coat.shadowHex, coat.rimHex);
  const tailMat = createTsuchinokoShader(coat.tailHex, coat.shadowHex, coat.rimHex);
  const shaderMaterials = [furMat, earMat, innerEarMat, tailMat];

  // Primary asymmetric tsuchinoko loaf body (no legs/arms — tucked paws!)
  const bodyGeo = buildTsuchinokoLoafGeometry();
  const bodyMesh = new THREE.Mesh(bodyGeo, furMat);
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = castShadow;
  body.add(bodyMesh);

  // Separate stylized cat ears pivoted at base for independent twitching
  const earLBuild = buildEarMesh(config.ear, -1, earMat, innerEarMat, castShadow);
  const earRBuild = buildEarMesh(config.ear, 1, earMat, innerEarMat, castShadow);
  body.add(earLBuild.group);
  body.add(earRBuild.group);

  // Tail variant pivoted at rump base
  const tail = buildTailMesh(config.tail, tailMat, castShadow);
  body.add(tail);

  // Costume takes priority on head to prevent clipping with small head accessories
  const costumeBuild = buildCostume(config.costume, castShadow);
  const extraTextures: THREE.Texture[] = costumeBuild ? costumeBuild.extraTextures : [];
  if (costumeBuild) {
    body.add(costumeBuild.group);
  } else {
    const accGroup = buildAccessory(config.accessory, collar.hex, castShadow);
    if (accGroup) body.add(accGroup);
  }

  // Dynamic collar bell when collar is enabled (skip for professor bow tie, medalist gold medal & sennin beard)
  if (
    collar.hex != null &&
    config.costume !== 'professor' &&
    config.costume !== 'medalist' &&
    config.costume !== 'sennin'
  ) {
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.85, roughness: 0.2 }),
    );
    bell.position.set(0, 0.22, 0.99);
    body.add(bell);
  }

  // Dynamic Canvas face decal curved cleanly across the front (+Z) — zero extra face geometry!
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 256;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = maxAnisotropy;
  const isDarkCoat = coat.id === 'kuro';
  const hasGlasses = config.costume === 'professor';
  drawCatFace(faceCtx, 512, 256, 'normal', config.face, isDarkCoat, coat.eyeHex, hasGlasses);

  const faceGeo = new THREE.SphereGeometry(0.75, 28, 18, -0.62, 1.24, Math.PI * 0.31, 0.54);
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    transparent: true,
    depthWrite: false,
  });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.userData.isDecal = true;
  faceMesh.position.set(0, 0.52, 0.485);
  faceMesh.rotation.x = 0.06;
  faceMesh.rotation.y = Math.PI * 0.5;
  faceMesh.scale.set(0.95, 0.84, 0.94);
  body.add(faceMesh);

  let currentExpr: CatExpression = 'normal';
  const setExpression = (expr: CatExpression) => {
    if (expr === currentExpr) return;
    currentExpr = expr;
    drawCatFace(faceCtx, 512, 256, expr, config.face, isDarkCoat, coat.eyeHex, hasGlasses);
    faceTex.needsUpdate = true;
  };

  // Dummy empty head/legs/arms groups to stay API-compatible without extra draw calls
  const head = new THREE.Group();
  body.add(head);
  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];

  // FEVER Nyan Cat Pop-Tart snack armor (hidden normally, pops in smoothly during FEVER!)
  const nyanArmor = new THREE.Group();
  nyanArmor.position.set(0, 0.5, -0.18);
  const toastMat = new THREE.MeshStandardMaterial({
    color: 0xf4c98e,
    roughness: 0.72,
    metalness: 0.0,
    emissive: 0x92400e,
    emissiveIntensity: 0.14,
  });
  const crustMat = new THREE.MeshStandardMaterial({
    color: 0xd9944c,
    roughness: 0.8,
    metalness: 0.0,
  });
  const icingMat = new THREE.MeshStandardMaterial({
    color: 0xff85c8,
    roughness: 0.32,
    metalness: 0.04,
    emissive: 0xff4fa3,
    emissiveIntensity: 0.32,
  });
  const sprinkleColors = [0xff1e70, 0xffe600, 0x38bdf8, 0x4ade80, 0xffffff, 0xc084fc];
  const sprinkleGeo = new THREE.BoxGeometry(0.11, 0.05, 0.055);
  const sprinkleMats = sprinkleColors.map(
    (c) => new THREE.MeshBasicMaterial({ color: c }),
  );

  // Main chunky toast biscuit shell hugging the plump middle while leaving head/face/tail free
  const toastCore = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.78, 1.38), toastMat);
  toastCore.castShadow = castShadow;
  nyanArmor.add(toastCore);

  // Subtle darker baked crust edge frame around the biscuit
  const crustTop = new THREE.Mesh(new THREE.BoxGeometry(1.61, 0.1, 1.43), crustMat);
  crustTop.position.y = 0.36;
  nyanArmor.add(crustTop);
  const crustBot = new THREE.Mesh(new THREE.BoxGeometry(1.61, 0.1, 1.43), crustMat);
  crustBot.position.y = -0.34;
  nyanArmor.add(crustBot);

  // Thick glossy strawberry-pink icing slabs on top, left, right & back so it's unmistakable from every angle!
  const icingTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 1.18), icingMat);
  icingTop.position.y = 0.41;
  nyanArmor.add(icingTop);
  const icingLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 1.14), icingMat);
  icingLeft.position.set(-0.77, 0.02, 0);
  nyanArmor.add(icingLeft);
  const icingRight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 1.14), icingMat);
  icingRight.position.set(0.77, 0.02, 0);
  nyanArmor.add(icingRight);
  const icingBack = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.56, 0.1), icingMat);
  icingBack.position.set(0, 0.02, -0.68);
  nyanArmor.add(icingBack);

  // Colorful candy sprinkles on top, sides & rear
  const sprinkleSpots: Array<[number, number, number, number, number]> = [
    [-0.42, 0.465, -0.28, 0, 0.35],
    [0.12, 0.465, -0.36, 0, -0.4],
    [0.44, 0.465, -0.1, 0, 0.8],
    [-0.24, 0.465, 0.24, 0, -0.6],
    [0.28, 0.465, 0.3, 0, 0.2],
    [-0.02, 0.465, 0.02, 0, 1.1],
    [-0.825, 0.16, -0.32, Math.PI * 0.5, 0.4],
    [-0.825, -0.1, -0.05, Math.PI * 0.5, -0.5],
    [-0.825, 0.12, 0.32, Math.PI * 0.5, 0.25],
    [0.825, 0.14, -0.3, Math.PI * 0.5, -0.4],
    [0.825, -0.12, 0.04, Math.PI * 0.5, 0.5],
    [0.825, 0.16, 0.3, Math.PI * 0.5, -0.2],
    [-0.4, 0.15, -0.735, 0, 0.5],
    [0.05, -0.08, -0.735, 0, -0.3],
    [0.38, 0.16, -0.735, 0, 0.7],
    [-0.18, 0.2, -0.735, 0, -0.6],
  ];
  sprinkleSpots.forEach(([sx, sy, sz, rx, ry], i) => {
    const sp = new THREE.Mesh(sprinkleGeo, sprinkleMats[i % sprinkleMats.length]);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(rx, ry, rx !== 0 ? Math.PI * 0.5 : 0);
    nyanArmor.add(sp);
  });

  nyanArmor.visible = false;
  nyanArmor.scale.setScalar(0.001);
  body.add(nyanArmor);

  // Held trash anchor floating cleanly above the plump rounded back
  const holdAnchor = new THREE.Object3D();
  holdAnchor.position.set(0, 1.38, -0.05);
  body.add(holdAnchor);

  // Subtle floor ring (cyan normal / glowing gold during FEVER)
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.09, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  const dispose = () => {
    faceTex.dispose();
    extraTextures.forEach((t) => t.dispose());
    bodyGeo.dispose();
    faceGeo.dispose();
    faceMat.dispose();
    shaderMaterials.forEach((m) => m.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry !== bodyGeo && obj.geometry !== faceGeo) obj.geometry.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if (m !== faceMat && !shaderMaterials.includes(m as THREE.ShaderMaterial)) m.dispose();
          });
        } else if (mat !== faceMat && !shaderMaterials.includes(mat as THREE.ShaderMaterial)) {
          mat.dispose();
        }
      }
    });
  };

  return {
    root,
    body,
    head,
    earL: earLBuild.group,
    earR: earRBuild.group,
    earBaseZ: earLBuild.baseZ,
    chonkScale: { sx: chonkScale.sx, sy: chonkScale.sy, sz: chonkScale.sz },
    tail,
    legs,
    arms,
    holdAnchor,
    auraRing,
    nyanArmor,
    shaderMaterials,
    setExpression,
    dispose,
  };
}

export function createHoopModel(
  category: TrashCategory,
  x: number,
  maxAnisotropy: number,
  castShadow: boolean,
): HoopRig {
  const root = new THREE.Group();
  root.position.set(x, 0, -15.6);

  const accentHex = CATEGORY_META[category].hex;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a3746, roughness: 0.35, metalness: 0.78 });
  const padMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.62, metalness: 0.05 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.2,
  });

  // Heavy padded stanchion base
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.2, 1.9), padMat);
  base.position.set(0, 0.6, -0.55);
  base.castShadow = castShadow;
  base.receiveShadow = true;
  root.add(base);

  // Main steel mast
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.4, 0.38), steelMat);
  mast.position.set(0, 2.5, -0.65);
  mast.castShadow = castShadow;
  root.add(mast);

  // Safety column pad
  const colPad = new THREE.Mesh(new THREE.BoxGeometry(0.54, 2.4, 0.54), padMat);
  colPad.position.set(0, 2.0, -0.65);
  colPad.castShadow = castShadow;
  root.add(colPad);

  // Horizontal support arm
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 1.65), steelMat);
  arm.position.set(0, 4.55, 0.05);
  arm.castShadow = castShadow;
  root.add(arm);

  // Backboard frame (composite backing + crisp front decal glass)
  const boardBack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 0.14), steelMat);
  boardBack.position.set(0, 4.85, 0.72);
  boardBack.castShadow = castShadow;
  root.add(boardBack);

  // Glowing perimeter LED trim around backboard
  const topLed = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.12, 0.18), glowMat);
  topLed.position.set(0, 6.12, 0.73);
  root.add(topLed);
  const botLed = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.12, 0.18), glowMat);
  botLed.position.set(0, 3.58, 0.73);
  root.add(botLed);

  // Backboard acrylic decal
  const boardTex = createBackboardTexture(category, maxAnisotropy);
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 2.4),
    new THREE.MeshStandardMaterial({
      map: boardTex,
      roughness: 0.18,
      metalness: 0.08,
    }),
  );
  boardFace.position.set(0, 4.85, 0.8);
  root.add(boardFace);

  // Breakaway rim pivot at backboard connection
  const rimPivot = new THREE.Group();
  rimPivot.position.set(0, 3.92, 0.82);
  root.add(rimPivot);

  // Mounting bracket
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.18), steelMat);
  bracket.position.set(0, 0, 0.08);
  rimPivot.add(bracket);

  // Orange metallic rim
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xff6b1a,
    roughness: 0.28,
    metalness: 0.82,
  });
  const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.085, 12, 28), rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.set(0, 0, 1.0);
  rimMesh.castShadow = castShadow;
  rimPivot.add(rimMesh);

  // Woven rope net (open tapered wireframe cylinder that ripples on slam!)
  const netGeo = new THREE.CylinderGeometry(0.84, 0.48, 1.15, 14, 5, true);
  netGeo.translate(0, -0.58, 0);
  const netMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    wireframe: true,
    transparent: true,
    opacity: 0.85,
  });
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.position.set(0, -0.04, 1.0);
  rimPivot.add(netMesh);

  const posAttr = netGeo.attributes.position as THREE.BufferAttribute;
  const netBasePos = new Float32Array(posAttr.array.length);
  netBasePos.set(posAttr.array as Float32Array);

  return {
    category,
    root,
    baseX: x,
    x,
    rimPivot,
    rimMesh,
    netMesh,
    netBasePos,
    glowMat,
    bend: 0,
    netWave: 0,
  };
}

const _trashSpriteLoader = new THREE.TextureLoader();
const _trashSpriteCache = new Map<string, THREE.Texture>();

function getTrashSpriteTexture(url: string): THREE.Texture {
  let tex = _trashSpriteCache.get(url);
  if (!tex) {
    tex = _trashSpriteLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    _trashSpriteCache.set(url, tex);
  }
  return tex;
}

let _teaCanTex: THREE.CanvasTexture | null = null;
function getTeaCanTexture(): THREE.CanvasTexture | null {
  if (_teaCanTex) return _teaCanTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Warm cream-beige roasted hojicha body gradient (same soft contrast, zero text/logos)
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#fbf3e6');
  bg.addColorStop(0.5, '#f1dec3');
  bg.addColorStop(1, '#e4c59e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical sheen preserving the original tonal depth
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.fillRect(64, 0, 48, 224);
  ctx.fillRect(320, 0, 36, 224);

  // Deep roasted brown-red bottom band with warm amber accent strip
  ctx.fillStyle = '#6b2c1a';
  ctx.fillRect(0, 220, 512, 36);
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(0, 214, 512, 6);

  // Stylized warm orange-brown teardrop leaf emblem (text-free)
  const drawTeardrop = (cx: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, 84);
    ctx.bezierCurveTo(cx + 58, 140, cx + 54, 206, cx, 210);
    ctx.bezierCurveTo(cx - 54, 206, cx - 58, 140, cx, 84);
    ctx.closePath();
    const g = ctx.createRadialGradient(cx - 10, 138, 6, cx, 162, 72);
    g.addColorStop(0, '#fb923c');
    g.addColorStop(0.55, '#b45309');
    g.addColorStop(1, '#4a1d11');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();

    // Subtle geometric leaf veins inside teardrop
    ctx.strokeStyle = 'rgba(254,215,170,0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 62, 174);
    ctx.quadraticCurveTo(cx, 148, cx + 62, 182);
    ctx.moveTo(cx - 56, 196);
    ctx.quadraticCurveTo(cx + 5, 172, cx + 58, 194);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 12, 182, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  drawTeardrop(256);
  drawTeardrop(512);
  drawTeardrop(0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  _teaCanTex = tex;
  return tex;
}

const _pageEdgeTexCache = new Map<string, THREE.CanvasTexture>();
function getBookPageEdgeTexture(
  baseHex = '#faf3dc',
  lineHex = '#d1c4a0',
  vertical = false,
): THREE.CanvasTexture | null {
  const key = `${baseHex}:${lineHex}:${vertical ? 'v' : 'h'}`;
  const cached = _pageEdgeTexCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  if (vertical) {
    ctx.fillStyle = lineHex;
    for (let x = 6; x < 128; x += 12) {
      ctx.fillRect(x, 0, 2, 128);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let x = 12; x < 128; x += 24) {
      ctx.fillRect(x, 0, 1, 128);
    }
  } else {
    ctx.fillStyle = lineHex;
    for (let y = 6; y < 128; y += 12) {
      ctx.fillRect(0, y, 128, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 12; y < 128; y += 24) {
      ctx.fillRect(0, y, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _pageEdgeTexCache.set(key, tex);
  return tex;
}

let _carNaviTex: THREE.CanvasTexture | null = null;
function getCarNaviScreenTexture(): THREE.CanvasTexture | null {
  if (_carNaviTex) return _carNaviTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Map cream-sage background
  ctx.fillStyle = '#eef2e6';
  ctx.fillRect(0, 0, 256, 160);

  // Park green blocks
  ctx.fillStyle = '#bbf7d0';
  ctx.fillRect(14, 18, 66, 54);
  ctx.fillRect(172, 74, 72, 56);
  ctx.fillRect(18, 102, 48, 36);

  // River curve
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 92);
  ctx.bezierCurveTo(60, 82, 110, 128, 256, 110);
  ctx.stroke();

  // Secondary road grid
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  for (const rx of [44, 104, 162, 212]) {
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, 160);
    ctx.stroke();
  }
  for (const ry of [38, 80, 124]) {
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(256, ry);
    ctx.stroke();
  }

  // Main arterial road (soft amber)
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 80);
  ctx.lineTo(256, 80);
  ctx.stroke();

  // Bold guided route polyline (royal blue with glow edge)
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(104, 136);
  ctx.lineTo(104, 80);
  ctx.lineTo(162, 80);
  ctx.lineTo(162, 34);
  ctx.lineTo(212, 34);
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Current vehicle blue arrow triangle
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(104, 106);
  ctx.lineTo(94, 126);
  ctx.lineTo(104, 120);
  ctx.lineTo(114, 126);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Destination red pin
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(212, 26, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(205, 31);
  ctx.lineTo(212, 42);
  ctx.lineTo(219, 31);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef2f2';
  ctx.beginPath();
  ctx.arc(212, 25, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Top turn-guidance banner
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(0, 0, 122, 26);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('→ 120m', 10, 18);

  // Bottom compact ETA bar
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(0, 138, 256, 22);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('到着 14:25  •  3.4km', 12, 153);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _carNaviTex = tex;
  return tex;
}

let _metalKairoTex: THREE.CanvasTexture | null = null;
function getMetalKairoTexture(): THREE.CanvasTexture | null {
  if (_metalKairoTex) return _metalKairoTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Brushed warm brass/gold gradient
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, '#9c8634');
  grad.addColorStop(0.2, '#cbb456');
  grad.addColorStop(0.45, '#e2cf7a');
  grad.addColorStop(0.75, '#bfa647');
  grad.addColorStop(1.0, '#8d782b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);

  // Fine vertical brushed metal streaks
  for (let x = 0; x < 256; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? 'rgba(255,250,210,0.06)' : 'rgba(60,45,10,0.05)';
    ctx.fillRect(x, 0, 1, 384);
  }

  // Horizontal cap parting seam line
  ctx.fillStyle = 'rgba(55,40,8,0.65)';
  ctx.fillRect(0, 186, 256, 4);
  ctx.fillStyle = 'rgba(255,248,200,0.35)';
  ctx.fillRect(0, 190, 256, 2);

  // Soft darker metallic shading at top shoulder
  const topShade = ctx.createLinearGradient(0, 0, 0, 42);
  topShade.addColorStop(0, 'rgba(60,45,10,0.38)');
  topShade.addColorStop(1, 'rgba(60,45,10,0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 256, 42);

  // Peacock-fan catalytic vent holes on upper lid (inspired by reference image, no brand text)
  const cx = 128;
  const cy = 152;
  ctx.fillStyle = '#2d240c';
  // Outer arc of paired dark eye slots
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    const rx = cx + Math.cos(a) * 86;
    const ry = cy + Math.sin(a) * 86;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f5c1f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#dfd07d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d240c';
    ctx.restore();
  }
  // Radial fan slits
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    const x1 = cx + Math.cos(a) * 34;
    const y1 = cy + Math.sin(a) * 34;
    const x2 = cx + Math.cos(a) * 62;
    const y2 = cy + Math.sin(a) * 62;
    ctx.strokeStyle = '#2d240c';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  // Center body & crown dots
  ctx.beginPath();
  ctx.ellipse(cx, cy - 12, 10, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8c56b';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 12, 5.5, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d240c';
  for (const dx of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.arc(cx + dx, cy - 48 - (dx === 0 ? 4 : 0), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx - 7, cy + 16, 3.5, 0, Math.PI * 2);
  ctx.arc(cx + 7, cy + 16, 3.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _metalKairoTex = tex;
  return tex;
}

let _aluminumFoilTex: THREE.CanvasTexture | null = null;
function getAluminumFoilTexture(): THREE.CanvasTexture | null {
  if (_aluminumFoilTex) return _aluminumFoilTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);
  // Deterministic crinkled silver triangles
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 85; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const s = 18 + rand() * 34;
    const v = 185 + Math.floor(rand() * 65);
    ctx.fillStyle = `rgb(${v},${v + 2},${Math.min(255, v + 5)})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * s, y + (rand() - 0.5) * s);
    ctx.lineTo(x + (rand() - 0.5) * s, y + (rand() - 0.5) * s);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _aluminumFoilTex = tex;
  return tex;
}

let _smartphoneScreenTex: THREE.CanvasTexture | null = null;
function getSmartphoneScreenTexture(): THREE.CanvasTexture | null {
  if (_smartphoneScreenTex) return _smartphoneScreenTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 480;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Crisp modern wallpaper gradient (indigo -> sky -> soft cyan)
  const bg = ctx.createLinearGradient(0, 0, 256, 480);
  bg.addColorStop(0, '#1e3a8a');
  bg.addColorStop(0.5, '#0284c7');
  bg.addColorStop(1, '#38bdf8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 480);

  // Soft decorative wallpaper glow blob
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(196, 120, 96, 0, Math.PI * 2);
  ctx.fill();

  // Status bar
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('9:41', 20, 30);
  ctx.fillRect(198, 17, 26, 13);
  ctx.fillRect(225, 21, 3, 5);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(201, 20, 16, 7);

  // Helper for rounded app icon
  const roundRect = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  };

  // Subtle weather widget pill
  roundRect(22, 54, 212, 62, 16, 'rgba(255,255,255,0.22)');
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(54, 85, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('22°', 82, 92);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText('晴れ・渋谷', 142, 90);

  // 4×3 grid of colorful app icons
  const colors = [
    ['#22c55e', '#3b82f6', '#f97316', '#ef4444'],
    ['#eab308', '#a855f7', '#06b6d4', '#ec4899'],
    ['#14b8a6', '#f59e0b', '#6366f1', '#10b981'],
  ];
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 4; col++) {
      const ix = 22 + col * 55;
      const iy = 144 + r * 68;
      roundRect(ix, iy, 44, 44, 11, colors[r][col]);
      // Simple crisp white glyph inside each icon
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      if ((r + col) % 3 === 0) {
        ctx.beginPath();
        ctx.arc(ix + 22, iy + 22, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if ((r + col) % 3 === 1) {
        ctx.fillRect(ix + 12, iy + 14, 20, 16);
      } else {
        ctx.beginPath();
        ctx.moveTo(ix + 22, iy + 11);
        ctx.lineTo(ix + 33, iy + 32);
        ctx.lineTo(ix + 11, iy + 32);
        ctx.closePath();
        ctx.fill();
      }
      // App label bar
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(ix + 8, iy + 50, 28, 4);
    }
  }

  // Bottom frosted dock
  roundRect(14, 386, 228, 66, 22, 'rgba(255,255,255,0.28)');
  const dockColors = ['#22c55e', '#38bdf8', '#f43f5e', '#facc15'];
  for (let i = 0; i < 4; i++) {
    const ix = 26 + i * 54;
    roundRect(ix, 397, 44, 44, 11, dockColors[i]);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(ix + 22, 419, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Home indicator bar
  roundRect(82, 464, 92, 6, 3, 'rgba(255,255,255,0.82)');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _smartphoneScreenTex = tex;
  return tex;
}

let _pocketCamScreenTex: THREE.CanvasTexture | null = null;
function getPocketCamScreenTexture(): THREE.CanvasTexture | null {
  if (_pocketCamScreenTex) return _pocketCamScreenTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 100;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  // Bright outdoor viewfinder preview
  const sky = ctx.createLinearGradient(0, 0, 0, 72);
  sky.addColorStop(0, '#60a5fa');
  sky.addColorStop(1, '#dbeafe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 160, 100);
  // Stylized distant peaks & foreground ground
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(0, 78);
  ctx.lineTo(42, 40);
  ctx.lineTo(84, 72);
  ctx.lineTo(122, 34);
  ctx.lineTo(160, 68);
  ctx.lineTo(160, 100);
  ctx.lineTo(0, 100);
  ctx.closePath();
  ctx.fill();
  // Small center subject silhouette hint
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(80, 56, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(72, 64, 16, 26);
  // Tiny red REC badge
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(16, 14, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('4K 60', 24, 17);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _pocketCamScreenTex = tex;
  return tex;
}

function buildShoppingBagMesh(
  mat: THREE.Material,
  castShadow: boolean,
): THREE.Group {
  // Iconic Japanese U-cut translucent gusseted shopping bag (レジ袋)
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.34, -0.34);
  s.lineTo(0.34, -0.34);
  s.quadraticCurveTo(0.37, -0.1, 0.35, 0.14);
  // Right wide handle rising cleanly
  s.lineTo(0.33, 0.44);
  s.quadraticCurveTo(0.32, 0.48, 0.27, 0.48);
  s.lineTo(0.21, 0.48);
  s.quadraticCurveTo(0.18, 0.47, 0.17, 0.43);
  s.lineTo(0.15, 0.15);
  // Deep U-cut opening between handles
  s.quadraticCurveTo(0.14, 0.08, 0.06, 0.08);
  s.lineTo(-0.06, 0.08);
  s.quadraticCurveTo(-0.14, 0.08, -0.15, 0.15);
  // Left wide handle mirroring cleanly
  s.lineTo(-0.17, 0.43);
  s.quadraticCurveTo(-0.18, 0.47, -0.21, 0.48);
  s.lineTo(-0.27, 0.48);
  s.quadraticCurveTo(-0.32, 0.48, -0.33, 0.44);
  s.lineTo(-0.35, 0.14);
  s.quadraticCurveTo(-0.37, -0.1, -0.34, -0.34);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.12);
  const bagMesh = new THREE.Mesh(geo, mat);
  bagMesh.castShadow = castShadow;
  bagMesh.receiveShadow = true;
  g.add(bagMesh);
  return g;
}

const _goldTmpPos = new THREE.Vector3();
const _goldTmpBox = new THREE.Box3();
const _goldTmpSize = new THREE.Vector3();

let _goldHaloGeo: THREE.TorusGeometry | null = null;
let _goldWaveRingGeo: THREE.TorusGeometry | null = null;
let _goldSparkGeo: THREE.OctahedronGeometry | null = null;

function createGoldSheenMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPhase: { value: 0.2 },
      uOriginY: { value: 0.0 },
      uSpanY: { value: 1.0 },
      uGoldEdge: { value: new THREE.Color(0xd48e16) },
      uGoldSheen: { value: new THREE.Color(0xf0b830) },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vWorldY;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldY = worldPos.y;
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uPhase;
      uniform float uOriginY;
      uniform float uSpanY;
      uniform vec3 uGoldEdge;
      uniform vec3 uGoldSheen;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vWorldY;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndv = max(dot(N, V), 0.0);

        // Warm burnished-gold edge sheen hugging contours without obscuring real colors
        float fresnel = pow(1.0 - ndv, 2.8);
        float rim = smoothstep(0.22, 0.94, fresnel) * 0.44;

        // Silky upward-sweeping specular luster band (active 0..0.62 of cycle, calm pause 0.62..1.0)
        float sweepActive = step(uPhase, 0.62);
        float sweepT = clamp(uPhase / 0.62, 0.0, 1.0);
        float h = clamp((vWorldY - uOriginY) / max(0.32, uSpanY), 0.0, 1.0);
        float bandPos = mix(-0.18, 1.18, sweepT);
        float bandDist = (h + N.x * 0.08 - bandPos) * 5.6;
        float band = exp(-bandDist * bandDist) * sweepActive;
        float sweepEnv = smoothstep(0.0, 0.14, sweepT) * (1.0 - smoothstep(0.84, 1.0, sweepT));
        band *= sweepEnv;

        float spec = band * (0.28 + 0.34 * smoothstep(0.15, 0.9, ndv) + 0.24 * fresnel);

        vec3 col = uGoldEdge * rim + uGoldSheen * spec;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return mat;
}

function attachGoldAura(
  parent: THREE.Group,
  spinTarget: THREE.Object3D,
  useRichSheen: boolean,
  skipSheenOverlay = false,
): { halo: THREE.Mesh; goldAura: GoldAuraRig } {
  if (!_goldHaloGeo) _goldHaloGeo = new THREE.TorusGeometry(0.68, 0.042, 10, 36);
  if (!_goldWaveRingGeo) _goldWaveRingGeo = new THREE.TorusGeometry(0.55, 0.013, 6, 32);
  if (!_goldSparkGeo) _goldSparkGeo = new THREE.OctahedronGeometry(0.042, 0);

  // Measure unrotated item bounds once for a continuous bottom->top luster sweep
  spinTarget.updateMatrixWorld(true);
  _goldTmpBox.setFromObject(spinTarget);
  const localBottomY = Number.isFinite(_goldTmpBox.min.y) ? _goldTmpBox.min.y : 0;
  _goldTmpBox.getSize(_goldTmpSize);
  const localSpanY = Math.max(0.45, _goldTmpSize.y);

  // Surface-hugging metallic golden luster pass (WebGL only; SoftwareRenderer ignores ShaderMaterial)
  let sheenMat: THREE.ShaderMaterial | null = null;
  const softEmissiveMats: Array<{ mat: THREE.MeshStandardMaterial; baseColor: THREE.Color; baseIntensity: number }> = [];
  const goldWarmHex = new THREE.Color(0xc88412);

  if (useRichSheen && !skipSheenOverlay) {
    sheenMat = createGoldSheenMaterial();
    const targetMeshes: THREE.Mesh[] = [];
    spinTarget.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const m = mesh.material;
        // Skip transparent alpha-cutout decals/cards so we never draw boxy rectangles over flat labels
        if (m instanceof THREE.MeshStandardMaterial && !(m.alphaTest > 0)) {
          targetMeshes.push(mesh);
        }
      }
    });
    for (const mesh of targetMeshes) {
      const overlay = new THREE.Mesh(mesh.geometry, sheenMat);
      overlay.position.set(0, 0, 0);
      overlay.rotation.set(0, 0, 0);
      overlay.scale.set(1, 1, 1);
      overlay.renderOrder = 2;
      mesh.add(overlay);
    }
  } else {
    // Fallback for Software3DRenderer / sprite cards: subtle warm golden emissive shimmer on existing materials
    spinTarget.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = (obj as THREE.Mesh).material;
        if (m instanceof THREE.MeshStandardMaterial && !(m.alphaTest > 0)) {
          softEmissiveMats.push({
            mat: m,
            baseColor: m.emissive.clone(),
            baseIntensity: m.emissiveIntensity,
          });
        }
      }
    });
  }

  const auraGroup = new THREE.Group();
  parent.add(auraGroup);

  // Prominent, refined 24K gold rim ring seated clearly at floor/pedestal level
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xe8a91e,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(_goldHaloGeo, haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.06;
  auraGroup.add(halo);

  // Single delicate rising golden wave ring synced with the surface luster sweep
  const waveMat = new THREE.MeshBasicMaterial({
    color: 0xe5a824,
    transparent: true,
    opacity: 0.56,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const waveRing = new THREE.Mesh(_goldWaveRingGeo, waveMat);
  waveRing.rotation.x = Math.PI / 2;
  waveRing.position.y = 0.1;
  auraGroup.add(waveRing);

  // Four dainty twinkling gold-leaf glint motes drifting softly upward
  const sparkles: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    offset: number;
    angle: number;
    radius: number;
    speed: number;
    maxH: number;
    baseScale: number;
  }> = [];
  const sparkCount = 4;
  for (let i = 0; i < sparkCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf0b82e : 0xc98816,
      transparent: true,
      opacity: 0.82,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(_goldSparkGeo, mat);
    auraGroup.add(mesh);
    sparkles.push({
      mesh,
      mat,
      offset: i / sparkCount,
      angle: (i / sparkCount) * Math.PI * 2 + 0.4,
      radius: 0.48 + (i % 2) * 0.12,
      speed: 0.38 + (i % 2) * 0.1,
      maxH: Math.min(1.25, localSpanY + 0.28),
      baseScale: 0.72 + (i % 2) * 0.22,
    });
  }

  const update = (elapsed: number, phase: number, dt: number) => {
    // Calm ~2.6s luster cycle: smooth upward golden sheen followed by a restful gleam pause
    const cyclePhase = (((elapsed * 0.38 + phase * 0.19) % 1) + 1) % 1;

    if (sheenMat) {
      parent.getWorldPosition(_goldTmpPos);
      parent.getWorldScale(_goldTmpSize);
      const scaleY = Math.max(0.25, Math.abs(_goldTmpSize.y));
      sheenMat.uniforms.uPhase.value = cyclePhase;
      sheenMat.uniforms.uOriginY.value = _goldTmpPos.y + localBottomY * scaleY;
      sheenMat.uniforms.uSpanY.value = localSpanY * scaleY;
    } else if (softEmissiveMats.length > 0) {
      const pulse = cyclePhase < 0.62 ? Math.sin((cyclePhase / 0.62) * Math.PI) : 0;
      const amt = 0.08 + pulse * 0.18;
      for (const entry of softEmissiveMats) {
        entry.mat.emissive.copy(entry.baseColor).lerp(goldWarmHex, 0.75);
        entry.mat.emissiveIntensity = Math.max(entry.baseIntensity, amt);
      }
    }

    if (!auraGroup.visible) return;

    halo.rotation.z += dt * 1.1;
    halo.scale.setScalar(1 + Math.sin(elapsed * 2.8 + phase) * 0.045);
    haloMat.opacity = 0.86 + Math.sin(elapsed * 3.1 + phase) * 0.1;

    if (cyclePhase <= 0.62) {
      const t = cyclePhase / 0.62;
      waveRing.visible = true;
      waveRing.position.y = 0.05 + t * Math.min(1.15, localSpanY + 0.18);
      waveRing.scale.setScalar(0.9 + t * 0.28);
      waveMat.opacity = Math.sin(t * Math.PI) * 0.58;
    } else {
      waveRing.visible = false;
    }

    for (let i = 0; i < sparkles.length; i++) {
      const s = sparkles[i];
      const p = (((elapsed * s.speed + phase * 0.23 + s.offset) % 1) + 1) % 1;
      const a = s.angle + elapsed * 0.75 + p * 0.9;
      const r = s.radius + p * 0.08;
      s.mesh.position.set(Math.cos(a) * r, 0.06 + p * s.maxH, Math.sin(a) * r);
      const fade = Math.sin(p * Math.PI);
      const twinkle = 0.65 + Math.max(0, Math.sin(elapsed * 7.5 + i * 2.4 + phase)) * 0.55;
      s.mesh.scale.setScalar(Math.max(0.01, s.baseScale * fade * twinkle));
      s.mesh.rotation.y += dt * 2.2;
      s.mesh.rotation.x += dt * 1.5;
      s.mat.opacity = Math.min(0.78, fade * 0.8);
    }
  };

  // Seed initial pose so frame 0 shows the soft golden rim & mid-sweep sheen
  update(0.32, 0, 0);

  return { halo, goldAura: { group: auraGroup, update } };
}

export function createTrashModel(
  kindId: string,
  isGold: boolean,
  castShadow: boolean,
  spriteUrl?: string | null,
): TrashVisual {
  const group = new THREE.Group();
  const spinTarget = new THREE.Group();
  group.add(spinTarget);

  // Keep golden items' real colors/textures intact for instant readability;
  // convey "Golden" through the rising golden aura effect instead of flat gold coating.
  const gold = false;
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
    metalness: 0.88,
    roughness: 0.18,
  });

  // Optional unified 2D sprite/card mode (for future custom illustrated assets)
  if (spriteUrl) {
    const tex = getTrashSpriteTexture(spriteUrl);
    const frameMat = isGold
      ? goldMat
      : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.06), frameMat);
    frame.position.y = 0.58;
    frame.castShadow = castShadow;
    spinTarget.add(frame);

    const cardMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide,
    });
    const cardF = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), cardMat);
    cardF.position.set(0, 0.58, 0.036);
    const cardB = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), cardMat);
    cardB.position.set(0, 0.58, -0.036);
    cardB.rotation.y = Math.PI;
    spinTarget.add(cardF, cardB);

    let halo: THREE.Mesh | null = null;
    let goldAura: GoldAuraRig | null = null;
    if (isGold) {
      const aura = attachGoldAura(group, spinTarget, castShadow, true);
      halo = aura.halo;
      goldAura = aura.goldAura;
    }
    return { group, spinTarget, halo, goldAura };
  }

  const makeMat = (color: number, roughness = 0.65, metalness = 0.0, extra?: THREE.MeshStandardMaterialParameters) =>
    gold
      ? goldMat
      : new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    spinTarget.add(m);
    return m;
  };

  const makeSubGroup = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rx, ry, rz);
    spinTarget.add(g);
    return g;
  };

  const addTo = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  switch (kindId) {
    case 'paper': {
      // Crumpled paper wad with layered folds
      add(new THREE.DodecahedronGeometry(0.42, 0), makeMat(0xf5f2e6, 0.9), 0, 0.44, 0, 0.2, 0.4, 0);
      add(new THREE.IcosahedronGeometry(0.26, 0), makeMat(0xe5e0cf, 0.92), 0.16, 0.56, 0.14, 0.5, 0.1, 0.3);
      add(new THREE.BoxGeometry(0.32, 0.08, 0.28), makeMat(0xfcfbf5, 0.88), -0.18, 0.32, 0.16, 0.3, 0.2, -0.4);
      break;
    }
    case 'bento': {
      // Black divided bento tray with food remnants
      add(new THREE.BoxGeometry(1.0, 0.24, 0.72), makeMat(0x1e242c, 0.55, 0.05), 0, 0.18, 0);
      add(new THREE.BoxGeometry(0.4, 0.1, 0.52), makeMat(0xf3efe4, 0.85), -0.22, 0.3, 0);
      add(new THREE.BoxGeometry(0.4, 0.12, 0.25), makeMat(0xc2410c, 0.72), 0.22, 0.3, -0.12);
      add(new THREE.BoxGeometry(0.34, 0.1, 0.22), makeMat(0x65a30d, 0.75), 0.22, 0.29, 0.15);
      // Slightly open oil-smudged lid
      add(
        new THREE.BoxGeometry(1.02, 0.05, 0.7),
        makeMat(0xd6d3d1, 0.3, 0, { transparent: !gold, opacity: gold ? 1 : 0.48 }),
        0,
        0.48,
        -0.18,
        -0.45,
        0,
        0,
      );
      break;
    }
    case 'newspaper': {
      // Folded cool-gray newsprint stack with slate ink headlines and cross twine (zero z-fighting)
      add(new THREE.BoxGeometry(0.84, 0.16, 0.64), makeMat(0x9ca3af, 0.94), 0, 0.12, 0);
      add(new THREE.BoxGeometry(0.8, 0.09, 0.6), makeMat(0xb0b7c0, 0.94), 0.02, 0.248, -0.015, 0, 0.07, 0);
      // Headline ink bars sitting cleanly above top face (y = 0.248 + 0.045 = 0.293)
      add(new THREE.BoxGeometry(0.56, 0.012, 0.11), makeMat(0x334155, 0.9), -0.06, 0.301, -0.13, 0, 0.07, 0);
      add(new THREE.BoxGeometry(0.62, 0.012, 0.055), makeMat(0x475569, 0.9), 0.0, 0.301, 0.05, 0, 0.07, 0);
      add(new THREE.BoxGeometry(0.88, 0.27, 0.045), makeMat(0x78350f, 0.85), 0, 0.175, 0);
      break;
    }
    case 'papercup': {
      // Tapered white cup with kraft sleeve & straw/lid
      add(new THREE.CylinderGeometry(0.32, 0.22, 0.78, 14), makeMat(0xf8fafc, 0.55), 0, 0.42, 0);
      add(new THREE.CylinderGeometry(0.29, 0.25, 0.32, 14), makeMat(0xb07d48, 0.88), 0, 0.38, 0);
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 14), makeMat(0x334155, 0.45), 0, 0.82, 0);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), makeMat(0xef4444, 0.4), 0.08, 0.96, 0, 0, 0, -0.18);
      break;
    }
    case 'foodbag': {
      // Knotted kitchen waste bag
      add(new THREE.SphereGeometry(0.42, 12, 10), makeMat(0xd9f99d, 0.42, 0.0, { transparent: !gold, opacity: gold ? 1 : 0.92 }), 0, 0.4, 0).scale.set(1.05, 0.9, 1.0);
      add(new THREE.ConeGeometry(0.22, 0.28, 7), makeMat(0xbef264, 0.45), 0, 0.8, 0, 0, 0, Math.PI);
      add(new THREE.BoxGeometry(0.34, 0.07, 0.14), makeMat(0x65a30d, 0.6), 0, 0.72, 0, 0, 0.4, 0);
      break;
    }
    case 'pet': {
      // Clear glossy PET bottle with ribbed waist & label band
      const bottleMat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0xbae6fd,
            roughness: 0.08,
            metalness: 0.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            transparent: true,
            opacity: 0.84,
          });
      add(new THREE.CylinderGeometry(0.25, 0.26, 0.74, 14), bottleMat, 0, 0.4, 0);
      add(new THREE.CylinderGeometry(0.11, 0.24, 0.22, 14), bottleMat, 0, 0.88, 0);
      add(new THREE.CylinderGeometry(0.258, 0.258, 0.28, 14), makeMat(0x0284c7, 0.42), 0, 0.42, 0);
      add(new THREE.CylinderGeometry(0.125, 0.125, 0.12, 12), makeMat(0xf8fafc, 0.45), 0, 1.03, 0);
      break;
    }
    case 'can': {
      // Shiny metallic aluminum can with pull tab
      add(new THREE.CylinderGeometry(0.28, 0.28, 0.78, 18), makeMat(0xe2e8f0, 0.22, 0.9), 0, 0.44, 0);
      add(new THREE.CylinderGeometry(0.284, 0.284, 0.28, 18), makeMat(0x2563eb, 0.28, 0.65), 0, 0.44, 0);
      add(new THREE.CylinderGeometry(0.23, 0.28, 0.08, 16), makeMat(0xcbd5e1, 0.2, 0.92), 0, 0.86, 0);
      add(new THREE.BoxGeometry(0.14, 0.03, 0.08), makeMat(0x94a3b8, 0.2, 0.95), 0, 0.91, 0.04);
      break;
    }
    case 'glass': {
      // Emerald LatheGeometry glass bottle
      const pts = [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.27, 0),
        new THREE.Vector2(0.28, 0.48),
        new THREE.Vector2(0.16, 0.68),
        new THREE.Vector2(0.11, 0.78),
        new THREE.Vector2(0.11, 1.04),
        new THREE.Vector2(0.135, 1.08),
        new THREE.Vector2(0.09, 1.08),
      ];
      const bottleMat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0x34d399,
            roughness: 0.1,
            metalness: 0.05,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.88,
          });
      add(new THREE.LatheGeometry(pts, 16), bottleMat, 0, 0.06, 0);
      add(new THREE.CylinderGeometry(0.284, 0.284, 0.26, 16), makeMat(0xfef3c7, 0.78), 0, 0.34, 0);
      break;
    }
    case 'milk': {
      // Classic white & sky-blue gable-top milk/paper/sake carton (convex triangular roof)
      add(new THREE.BoxGeometry(0.46, 0.72, 0.46), makeMat(0xf8fafc, 0.55), 0, 0.38, 0);
      add(new THREE.BoxGeometry(0.47, 0.24, 0.47), makeMat(0x0ea5e9, 0.5), 0, 0.4, 0);
      // Solid extruded triangular prism gable roof sitting flush at y = 0.74
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-0.23, 0);
      roofShape.lineTo(0.23, 0);
      roofShape.lineTo(0, 0.23);
      roofShape.closePath();
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
        depth: 0.46,
        bevelEnabled: false,
      });
      roofGeo.translate(0, 0, -0.23);
      add(roofGeo, makeMat(0xf1f5f9, 0.55), 0, 0.74, 0, 0, Math.PI / 2, 0);
      // Subtle roof stripe accents on both sloped sides
      add(new THREE.BoxGeometry(0.466, 0.032, 0.305), makeMat(0x38bdf8, 0.52), 0, 0.858, 0.118, Math.PI / 4, 0, 0);
      add(new THREE.BoxGeometry(0.466, 0.032, 0.305), makeMat(0x38bdf8, 0.52), 0, 0.858, -0.118, -Math.PI / 4, 0, 0);
      // Sealed convex center ridge fin along the peak
      add(new THREE.BoxGeometry(0.46, 0.075, 0.045), makeMat(0xe2e8f0, 0.58), 0, 1.005, 0);
      break;
    }
    case 'book': {
      // Two neatly stacked hardcover books with zero overlapping faces & subtle lined page edges
      const pageTex = gold ? null : getBookPageEdgeTexture('#fbf5e2', '#cbbda0');
      const pageEdgeMat = makeMat(0xfbf5e2, 0.92, 0, pageTex ? { map: pageTex } : undefined);
      const pagePlainMat = makeMat(0xfbf5e2, 0.92);
      const pageMat = [pageEdgeMat, pageEdgeMat, pagePlainMat, pagePlainMat, pageEdgeMat, pageEdgeMat];

      // Bottom blue hardcover book (y: 0.04..0.22)
      const b1 = makeSubGroup(0, 0.04, 0, 0, -0.04, 0);
      const cov1 = makeMat(0x2563eb, 0.72);
      addTo(b1, new THREE.BoxGeometry(0.68, 0.024, 0.86), cov1, 0, 0.012, 0);
      addTo(b1, new THREE.BoxGeometry(0.62, 0.132, 0.8), pageMat, 0.018, 0.09, 0);
      addTo(b1, new THREE.BoxGeometry(0.68, 0.024, 0.86), cov1, 0, 0.168, 0);
      addTo(b1, new THREE.BoxGeometry(0.032, 0.18, 0.86), makeMat(0x1d4ed8, 0.7), -0.324, 0.09, 0);

      // Top crimson hardcover book resting flush on y = 0.22 (zero overlap!)
      const b2 = makeSubGroup(0.01, 0.222, -0.01, 0, 0.1, 0);
      const cov2 = makeMat(0xe11d48, 0.74);
      addTo(b2, new THREE.BoxGeometry(0.62, 0.022, 0.78), cov2, 0, 0.011, 0);
      addTo(b2, new THREE.BoxGeometry(0.56, 0.106, 0.72), pageMat, 0.018, 0.075, 0);
      addTo(b2, new THREE.BoxGeometry(0.62, 0.022, 0.78), cov2, 0, 0.139, 0);
      addTo(b2, new THREE.BoxGeometry(0.03, 0.15, 0.78), makeMat(0xbe123c, 0.72), -0.295, 0.075, 0);

      // Cross twine strap wrapping cleanly outside both books (clearances avoid z-fighting)
      add(new THREE.BoxGeometry(0.73, 0.016, 0.045), makeMat(0xe2e8f0, 0.85), 0, 0.382, 0);
      add(new THREE.BoxGeometry(0.73, 0.016, 0.045), makeMat(0xe2e8f0, 0.85), 0, 0.032, 0);
      add(new THREE.BoxGeometry(0.016, 0.35, 0.045), makeMat(0xe2e8f0, 0.85), 0.365, 0.207, 0);
      add(new THREE.BoxGeometry(0.016, 0.35, 0.045), makeMat(0xe2e8f0, 0.85), -0.365, 0.207, 0);
      break;
    }
    case 'spray': {
      // Tall aerosol / gas canister with strictly non-overlapping body bands (no z-fighting)
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.25, 16), makeMat(0xf97316, 0.28, 0.72), 0, 0.175, 0);
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.32, 16), makeMat(0x1e293b, 0.35, 0.4), 0, 0.46, 0);
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.29, 16), makeMat(0xf97316, 0.28, 0.72), 0, 0.765, 0);
      add(new THREE.CylinderGeometry(0.16, 0.21, 0.1, 16), makeMat(0xe2e8f0, 0.22, 0.88), 0, 0.96, 0);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), makeMat(0xf8fafc, 0.4), 0, 1.05, 0);
      break;
    }
    case 'tray': {
      // Shallow foam/plastic food tray or dish
      add(new THREE.BoxGeometry(0.92, 0.11, 0.68), makeMat(0xf1f5f9, 0.38), 0, 0.14, 0);
      add(new THREE.BoxGeometry(0.76, 0.08, 0.52), makeMat(0xe2e8f0, 0.45), 0, 0.18, 0);
      add(new THREE.BoxGeometry(0.94, 0.04, 0.7), makeMat(0x38bdf8, 0.35), 0, 0.21, 0, 0, 0, 0);
      break;
    }
    case 'bag': {
      // Translucent cool-white U-cut gusseted shopping/plastic bag
      const bagMat = makeMat(0xe6f4fb, 0.4, 0, { transparent: !gold, opacity: gold ? 1 : 0.78 });
      const g = makeSubGroup(0, 0.42, 0, 0, 0.32, 0);
      g.add(buildShoppingBagMesh(bagMat, castShadow));
      break;
    }
    case 'disc': {
      // Optical CD/DVD discs with genuine see-through center holes
      const makeDiscGeo = (outerR: number, holeR: number, thickness: number) => {
        const s = new THREE.Shape();
        s.absarc(0, 0, outerR, 0, Math.PI * 2, false);
        const h = new THREE.Path();
        h.absarc(0, 0, holeR, 0, Math.PI * 2, true);
        s.holes.push(h);
        const g = new THREE.ExtrudeGeometry(s, {
          depth: thickness,
          bevelEnabled: false,
          curveSegments: 36,
        });
        g.rotateX(Math.PI / 2);
        g.translate(0, thickness / 2, 0);
        return g;
      };
      const discMat1 = makeMat(0x38bdf8, 0.14, 0.86);
      const discMat2 = makeMat(0xe2e8f0, 0.16, 0.9);
      const hubMat = makeMat(0xcbd5e1, 0.2, 0.8, { transparent: !gold, opacity: gold ? 1 : 0.65 });

      const d1 = makeSubGroup(-0.04, 0.26, -0.02, 0.48, 0.1, 0.08);
      addTo(d1, makeDiscGeo(0.45, 0.1, 0.024), discMat1);
      addTo(d1, makeDiscGeo(0.14, 0.098, 0.026), hubMat);

      const d2 = makeSubGroup(0.06, 0.36, 0.14, 0.26, 0.32, -0.14);
      addTo(d2, makeDiscGeo(0.43, 0.098, 0.022), discMat2);
      addTo(d2, makeDiscGeo(0.135, 0.096, 0.024), hubMat);
      break;
    }
    case 'clothes': {
      // Folded fabric / clothing stack
      add(new THREE.BoxGeometry(0.86, 0.2, 0.7), makeMat(0x6366f1, 0.92), 0, 0.16, 0);
      add(new THREE.BoxGeometry(0.76, 0.18, 0.62), makeMat(0xf472b6, 0.94), 0.02, 0.34, -0.02, 0, 0.12, 0);
      add(new THREE.BoxGeometry(0.68, 0.1, 0.28), makeMat(0xf8fafc, 0.9), 0, 0.44, 0.1, 0, -0.08, 0);
      break;
    }
    case 'utensil': {
      // Bundle of chopsticks / pencils / brush-like sticks
      add(new THREE.CylinderGeometry(0.06, 0.05, 0.96, 8), makeMat(0xd97706, 0.78), -0.1, 0.44, 0, 0.32, 0, 0.28);
      add(new THREE.CylinderGeometry(0.055, 0.045, 0.94, 8), makeMat(0xfbbf24, 0.72), 0.08, 0.44, 0.06, -0.25, 0.1, -0.22);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.84, 8), makeMat(0x0ea5e9, 0.45), 0.02, 0.42, -0.08, 0.12, 0.2, 0.05);
      add(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 12), makeMat(0xef4444, 0.75), 0, 0.38, 0, 0.1, 0, 0);
      break;
    }
    case 'shoe': {
      // Stylized sneaker silhouette
      add(new THREE.BoxGeometry(0.42, 0.12, 0.88), makeMat(0xf8fafc, 0.6), 0, 0.12, 0);
      add(new THREE.BoxGeometry(0.38, 0.24, 0.66), makeMat(0xef4444, 0.72), 0, 0.28, -0.06);
      add(new THREE.BoxGeometry(0.36, 0.24, 0.34), makeMat(0xdc2626, 0.72), 0, 0.48, -0.22);
      add(new THREE.BoxGeometry(0.3, 0.06, 0.28), makeMat(0xf8fafc, 0.85), 0, 0.42, 0.08, 0.35, 0, 0);
      break;
    }
    case 'tube': {
      // Fluorescent lamp tube in protective sleeve
      add(new THREE.CylinderGeometry(0.09, 0.09, 1.18, 12), makeMat(0xf8fafc, 0.22, 0.1, { emissive: 0xe0f2fe, emissiveIntensity: 0.25 }), 0, 0.46, 0, 0, 0, 0.55);
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12), makeMat(0x94a3b8, 0.28, 0.85), -0.3, 0.94, 0, 0, 0, 0.55);
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12), makeMat(0x94a3b8, 0.28, 0.85), 0.3, -0.02, 0, 0, 0, 0.55);
      break;
    }
    case 'appliance': {
      // Compact boxy white-goods home appliance (drum door + control panel)
      add(new THREE.BoxGeometry(0.76, 0.88, 0.62), makeMat(0xf1f5f9, 0.42, 0.1), 0, 0.48, 0);
      add(new THREE.BoxGeometry(0.72, 0.16, 0.05), makeMat(0x334155, 0.35, 0.3), 0, 0.78, 0.3);
      add(new THREE.BoxGeometry(0.16, 0.06, 0.06), makeMat(0x38bdf8, 0.25, 0.1, { emissive: 0x0ea5e9, emissiveIntensity: 0.35 }), -0.18, 0.78, 0.31);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 18), makeMat(0x64748b, 0.32, 0.65), 0, 0.38, 0.3, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 18), makeMat(0x1e293b, 0.18, 0.3), 0, 0.38, 0.31, Math.PI / 2, 0, 0);
      break;
    }
    case 'tv': {
      // Widescreen TV / monitor on stand
      add(new THREE.BoxGeometry(1.06, 0.66, 0.1), makeMat(0x1e293b, 0.42, 0.25), 0, 0.54, 0);
      add(new THREE.BoxGeometry(0.96, 0.56, 0.04), makeMat(0x38bdf8, 0.15, 0.1, { emissive: 0x0284c7, emissiveIntensity: 0.3 }), 0, 0.54, 0.05);
      add(new THREE.BoxGeometry(0.14, 0.16, 0.08), makeMat(0x334155, 0.45, 0.3), 0, 0.16, 0);
      add(new THREE.BoxGeometry(0.52, 0.05, 0.28), makeMat(0x0f172a, 0.5, 0.3), 0, 0.08, 0);
      break;
    }
    case 'bicycle': {
      // Iconic miniature 2-wheel bicycle frame + handlebars + saddle
      const wheelMat = makeMat(0x1e293b, 0.85, 0.05);
      const rimMat = makeMat(0xcbd5e1, 0.25, 0.85);
      const frameMat = makeMat(0xef4444, 0.35, 0.55);
      for (const wx of [-0.42, 0.42]) {
        add(new THREE.TorusGeometry(0.24, 0.05, 8, 18), wheelMat, wx, 0.28, 0);
        add(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), rimMat, wx, 0.28, 0, Math.PI / 2, 0, 0);
      }
      add(new THREE.BoxGeometry(0.54, 0.06, 0.06), frameMat, 0, 0.48, 0, 0, 0, 0.12);
      add(new THREE.CylinderGeometry(0.032, 0.032, 0.5, 8), frameMat, -0.2, 0.5, 0, 0, 0, -0.45);
      add(new THREE.CylinderGeometry(0.032, 0.032, 0.58, 8), frameMat, 0.3, 0.56, 0, 0, 0, 0.3);
      add(new THREE.BoxGeometry(0.06, 0.06, 0.44), rimMat, 0.2, 0.84, 0);
      add(new THREE.BoxGeometry(0.22, 0.06, 0.14), wheelMat, -0.24, 0.72, 0);
      break;
    }
    case 'battery': {
      // Blue & gold dry-cell battery with strictly non-overlapping Y segments (fixes z-fighting haze)
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 22), makeMat(0xe2e8f0, 0.2, 0.92), 0, 0.08, 0);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.44, 22), makeMat(0x1d4ed8, 0.26, 0.62), 0, 0.32, 0);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 22), makeMat(0xd97706, 0.22, 0.86), 0, 0.66, 0);
      add(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 16), makeMat(0xe2e8f0, 0.18, 0.94), 0, 0.82, 0);
      break;
    }
    case 'extinguisher': {
      // Red fire extinguisher with strictly non-overlapping label band
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 16), makeMat(0xdc2626, 0.3, 0.45), 0, 0.2, 0);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 16), makeMat(0xfef3c7, 0.7), 0, 0.44, 0);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 16), makeMat(0xdc2626, 0.3, 0.45), 0, 0.66, 0);
      add(new THREE.SphereGeometry(0.24, 14, 10), makeMat(0xdc2626, 0.3, 0.45), 0, 0.78, 0);
      add(new THREE.BoxGeometry(0.14, 0.16, 0.14), makeMat(0x1e293b, 0.4, 0.5), 0, 1.02, 0);
      add(new THREE.BoxGeometry(0.26, 0.05, 0.06), makeMat(0x1e293b, 0.45, 0.4), 0.1, 1.07, 0, 0, 0, 0.3);
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.48, 8), makeMat(0x0f172a, 0.6), -0.26, 0.76, 0.08, 0, 0, -0.18);
      break;
    }
    case 'cushion': {
      // Plump cozy square cushion with button tuft
      add(new THREE.SphereGeometry(0.5, 16, 12), makeMat(0xf59e0b, 0.92), 0, 0.4, 0).scale.set(1.12, 0.52, 0.98);
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10), makeMat(0x78350f, 0.85), 0, 0.64, 0);
      add(new THREE.TorusGeometry(0.46, 0.045, 8, 20), makeMat(0xfef3c7, 0.9), 0, 0.4, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'pillow': {
      // Clean soft white rectangular sleeping pillow with subtle piped seam
      add(new THREE.SphereGeometry(0.44, 18, 14), makeMat(0xf8fafc, 0.92), 0, 0.32, 0).scale.set(1.36, 0.48, 0.92);
      const seam = add(new THREE.TorusGeometry(0.435, 0.024, 8, 28), makeMat(0xe2e8f0, 0.9), 0, 0.32, 0, Math.PI / 2, 0, 0);
      seam.scale.set(1.34, 0.9, 1);
      break;
    }
    case 'plush': {
      // Cute teddy bear plushie silhouette
      const fur = makeMat(0xb45309, 0.92);
      const belly = makeMat(0xfde68a, 0.94);
      add(new THREE.SphereGeometry(0.32, 14, 12), fur, 0, 0.34, 0).scale.set(1, 1.08, 0.88);
      add(new THREE.SphereGeometry(0.27, 14, 12), fur, 0, 0.74, 0.02);
      add(new THREE.SphereGeometry(0.11, 10, 8), fur, -0.2, 0.94, 0);
      add(new THREE.SphereGeometry(0.11, 10, 8), fur, 0.2, 0.94, 0);
      add(new THREE.SphereGeometry(0.18, 12, 10), belly, 0, 0.34, 0.18).scale.set(1, 1.1, 0.55);
      add(new THREE.SphereGeometry(0.09, 10, 8), belly, 0, 0.7, 0.23).scale.set(1.2, 0.85, 0.75);
      add(new THREE.SphereGeometry(0.038, 8, 8), makeMat(0x1c1917, 0.4), 0, 0.72, 0.3);
      add(new THREE.SphereGeometry(0.11, 10, 8), fur, -0.22, 0.12, 0.12);
      add(new THREE.SphereGeometry(0.11, 10, 8), fur, 0.22, 0.12, 0.12);
      break;
    }
    case 'flowerpot': {
      // Heavy matte unglazed terracotta ceramic flowerpot (distinctly earthy/thick vs plastic_flowerpot)
      add(new THREE.CylinderGeometry(0.37, 0.25, 0.52, 18), makeMat(0x9a3412, 0.94), 0, 0.29, 0);
      add(new THREE.CylinderGeometry(0.43, 0.41, 0.14, 18), makeMat(0xb45309, 0.94), 0, 0.54, 0);
      add(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 16), makeMat(0x3b2c1e, 0.98), 0, 0.58, 0);
      add(new THREE.CylinderGeometry(0.032, 0.038, 0.28, 8), makeMat(0x16a34a, 0.72), 0, 0.72, 0);
      add(new THREE.SphereGeometry(0.115, 10, 8), makeMat(0x22c55e, 0.7), -0.11, 0.87, 0, 0, 0, 0.5).scale.set(1.3, 0.45, 0.7);
      add(new THREE.SphereGeometry(0.115, 10, 8), makeMat(0x22c55e, 0.7), 0.11, 0.85, 0, 0, 0, -0.5).scale.set(1.3, 0.45, 0.7);
      break;
    }
    case 'tire': {
      // Chunky black rubber car tire with metallic hub rim
      add(new THREE.TorusGeometry(0.38, 0.17, 12, 22), makeMat(0x18181b, 0.92), 0, 0.52, 0);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16), makeMat(0xcbd5e1, 0.25, 0.85), 0, 0.52, 0, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 12), makeMat(0x475569, 0.35, 0.7), 0, 0.52, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'umbrella': {
      // Open-angled colorful umbrella canopy with curved J-handle
      add(new THREE.ConeGeometry(0.56, 0.36, 10), makeMat(0x0ea5e9, 0.5), 0, 0.72, 0, 0.22, 0, 0.18);
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 8), makeMat(0xcbd5e1, 0.25, 0.88), -0.06, 0.42, -0.06, 0.22, 0, 0.18);
      add(new THREE.TorusGeometry(0.09, 0.028, 6, 12, Math.PI), makeMat(0x78350f, 0.65), -0.18, 0.12, -0.12, 0, 0, Math.PI);
      break;
    }
    case 'pan': {
      // Sleek shallow flat metallic frying pan with long wooden handle in one local group
      const g = makeSubGroup(0, 0.18, 0, 0, 0.16, 0);
      addTo(g, new THREE.CylinderGeometry(0.47, 0.43, 0.068, 28), makeMat(0x1e293b, 0.34, 0.78), -0.14, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.415, 0.41, 0.016, 26), makeMat(0x334155, 0.32, 0.8), -0.14, 0.032, 0);
      addTo(g, new THREE.TorusGeometry(0.46, 0.014, 8, 28), makeMat(0x475569, 0.28, 0.85), -0.14, 0.034, 0, Math.PI / 2, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.56, 0.042, 0.095), makeMat(0x78350f, 0.65), 0.52, 0.08, 0, 0, 0, 0.22);
      break;
    }
    case 'knife': {
      // Kitchen knife blade with dark riveted handle
      add(new THREE.BoxGeometry(0.68, 0.18, 0.03), makeMat(0xe2e8f0, 0.18, 0.94), 0.18, 0.44, 0, 0, 0, 0.32);
      add(new THREE.BoxGeometry(0.38, 0.1, 0.09), makeMat(0x292524, 0.6), -0.3, 0.28, 0, 0, 0, 0.32);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.11, 8), makeMat(0xfbbf24, 0.25, 0.9), -0.22, 0.3, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'phone': {
      // Sleek modern smartphone with colorful app icon grid home screen inside one local group
      const screenTex = gold ? null : getSmartphoneScreenTexture();
      const g = makeSubGroup(0, 0.48, 0, -0.1, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.46, 0.86, 0.068), makeMat(0x18181b, 0.26, 0.65), 0, 0, 0);
      addTo(
        g,
        new THREE.BoxGeometry(0.41, 0.78, 0.014),
        makeMat(0xffffff, 0.12, 0.05, screenTex ? { map: screenTex, emissiveMap: screenTex, emissive: 0xffffff, emissiveIntensity: 0.36 } : undefined),
        0,
        0,
        0.036,
      );
      // Dynamic island / speaker pill cleanly in front of top edge
      addTo(g, new THREE.BoxGeometry(0.12, 0.026, 0.01), makeMat(0x09090b, 0.35), 0, 0.34, 0.044);
      break;
    }
    case 'bulb': {
      // Classic glowing frosted light bulb with silver screw base
      add(new THREE.SphereGeometry(0.32, 16, 14), makeMat(0xfef9c3, 0.18, 0.0, { emissive: 0xfde047, emissiveIntensity: 0.55 }), 0, 0.62, 0);
      add(new THREE.CylinderGeometry(0.2, 0.14, 0.22, 14), makeMat(0xfef9c3, 0.2, 0.0, { emissive: 0xfde047, emissiveIntensity: 0.3 }), 0, 0.34, 0);
      add(new THREE.CylinderGeometry(0.15, 0.13, 0.22, 14), makeMat(0x94a3b8, 0.25, 0.9), 0, 0.16, 0);
      break;
    }
    case 'fuel': {
      // Classic bright-red plastic kerosene / oil jerrycan
      add(new THREE.BoxGeometry(0.64, 0.72, 0.42), makeMat(0xdc2626, 0.38, 0.08), 0, 0.4, 0);
      add(new THREE.BoxGeometry(0.38, 0.12, 0.12), makeMat(0xb91c1c, 0.4), -0.06, 0.82, 0);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12), makeMat(0x1e293b, 0.45), 0.2, 0.82, 0);
      add(new THREE.BoxGeometry(0.46, 0.22, 0.04), makeMat(0xfef3c7, 0.7), 0, 0.4, 0.21);
      break;
    }
    case 'tape': {
      // Retro cassette / VHS tape shell in warm reddish-brown with dual reels
      const g = makeSubGroup(0, 0.38, 0, -0.22, 0.14, 0);
      addTo(g, new THREE.BoxGeometry(0.92, 0.56, 0.18), makeMat(0x6d2e24, 0.5, 0.08), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.76, 0.34, 0.022), makeMat(0xfef3c7, 0.78), 0, 0.04, 0.102);
      addTo(g, new THREE.CylinderGeometry(0.095, 0.095, 0.03, 14), makeMat(0x3b1812, 0.55), -0.19, 0.04, 0.108, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.095, 0.095, 0.03, 14), makeMat(0x3b1812, 0.55), 0.19, 0.04, 0.108, Math.PI / 2, 0, 0);
      break;
    }
    case 'piano': {
      // Glossy black upright piano silhouette with crisp white keys
      add(new THREE.BoxGeometry(0.96, 0.74, 0.42), makeMat(0x111827, 0.22, 0.35), 0, 0.48, -0.08);
      add(new THREE.BoxGeometry(0.92, 0.16, 0.32), makeMat(0xf8fafc, 0.35), 0, 0.38, 0.2);
      for (const kx of [-0.32, -0.18, 0.02, 0.16, 0.3]) {
        add(new THREE.BoxGeometry(0.06, 0.08, 0.18), makeMat(0x09090b, 0.3), kx, 0.47, 0.16);
      }
      add(new THREE.BoxGeometry(0.08, 0.3, 0.08), makeMat(0x111827, 0.3), -0.4, 0.16, 0.26);
      add(new THREE.BoxGeometry(0.08, 0.3, 0.08), makeMat(0x111827, 0.3), 0.4, 0.16, 0.26);
      break;
    }
    case 'suitcase': {
      // Hard-shell rolling suitcase with handle & strap
      add(new THREE.BoxGeometry(0.66, 0.74, 0.34), makeMat(0x0284c7, 0.38, 0.25), 0, 0.44, 0);
      add(new THREE.BoxGeometry(0.68, 0.08, 0.36), makeMat(0xfbbf24, 0.5), 0, 0.44, 0);
      add(new THREE.BoxGeometry(0.06, 0.26, 0.06), makeMat(0x334155, 0.3, 0.8), -0.12, 0.9, 0);
      add(new THREE.BoxGeometry(0.06, 0.26, 0.06), makeMat(0x334155, 0.3, 0.8), 0.12, 0.9, 0);
      add(new THREE.BoxGeometry(0.32, 0.06, 0.08), makeMat(0x0f172a, 0.5), 0, 1.02, 0);
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), makeMat(0x18181b, 0.8), -0.24, 0.06, 0, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), makeMat(0x18181b, 0.8), 0.24, 0.06, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'mirror': {
      // Framed tabletop mirror with reflective sky-glass pane
      add(new THREE.BoxGeometry(0.66, 0.82, 0.08), makeMat(0x92400e, 0.65), 0, 0.48, 0, -0.14, 0, 0);
      add(new THREE.BoxGeometry(0.52, 0.68, 0.04), makeMat(0xbae6fd, 0.08, 0.88, { emissive: 0x38bdf8, emissiveIntensity: 0.18 }), 0, 0.48, 0.04, -0.14, 0, 0);
      add(new THREE.BoxGeometry(0.54, 0.06, 0.26), makeMat(0x78350f, 0.7), 0, 0.06, 0.02);
      break;
    }
    case 'iron': {
      // Clothing iron rebuilt in a single local group with flat extruded pointed-nose soleplate (fixes diagonal cone bug)
      const g = makeSubGroup(0, 0.08, 0, 0, 0.22, 0);
      const soleShape = new THREE.Shape();
      soleShape.moveTo(-0.38, -0.22);
      soleShape.lineTo(-0.38, 0.22);
      soleShape.quadraticCurveTo(0.08, 0.23, 0.44, 0);
      soleShape.quadraticCurveTo(0.08, -0.23, -0.38, -0.22);
      soleShape.closePath();

      // Metallic silver soleplate base (lying flat on XZ)
      const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 1,
      });
      soleGeo.rotateX(-Math.PI / 2);
      addTo(g, soleGeo, makeMat(0xcbd5e1, 0.18, 0.92), 0, 0, 0);

      // Sky-blue trim skirt directly on top of soleplate
      const skirtGeo = new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.045,
        bevelEnabled: false,
      });
      skirtGeo.rotateX(-Math.PI / 2);
      const skirt = addTo(g, skirtGeo, makeMat(0x0ea5e9, 0.36), -0.01, 0.06, 0);
      skirt.scale.set(0.95, 1, 0.93);

      // Crisp white tapered upper housing
      const bodyGeo = new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.015,
        bevelSegments: 2,
      });
      bodyGeo.rotateX(-Math.PI / 2);
      const body = addTo(g, bodyGeo, makeMat(0xf8fafc, 0.32), -0.03, 0.11, 0);
      body.scale.set(0.84, 1, 0.82);

      // Smooth arched handle + dial + rear cord boot
      const handleMat = makeMat(0x0284c7, 0.36);
      addTo(g, new THREE.BoxGeometry(0.11, 0.24, 0.12), handleMat, -0.27, 0.31, 0, 0, 0, -0.2);
      addTo(g, new THREE.BoxGeometry(0.1, 0.2, 0.11), handleMat, 0.12, 0.31, 0, 0, 0, 0.34);
      addTo(g, new THREE.BoxGeometry(0.42, 0.085, 0.115), handleMat, -0.09, 0.43, 0, 0, 0, 0.05);
      // Temperature control dial under arch
      addTo(g, new THREE.CylinderGeometry(0.065, 0.07, 0.05, 16), makeMat(0x334155, 0.4), -0.07, 0.28, 0);
      // Short rear cord stub
      addTo(g, new THREE.CylinderGeometry(0.022, 0.022, 0.18, 8), makeMat(0x1e293b, 0.72), -0.44, 0.12, 0, 0, 0, 1.05);
      break;
    }
    // --- Dedicated burnable (可燃ごみ) models ---
    case 'oil_bottle': {
      // Translucent golden cooking oil jug with handle & red flip cap
      const jugMat = makeMat(0xf59e0b, 0.2, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.88 });
      add(new THREE.CylinderGeometry(0.28, 0.3, 0.62, 16), jugMat, -0.02, 0.38, 0);
      add(new THREE.SphereGeometry(0.28, 14, 10), jugMat, -0.02, 0.68, 0).scale.set(1, 0.55, 1);
      add(new THREE.CylinderGeometry(0.288, 0.288, 0.24, 16), makeMat(0xfef3c7, 0.72), -0.02, 0.42, 0);
      add(new THREE.BoxGeometry(0.22, 0.08, 0.08), makeMat(0xd97706, 0.45), -0.02, 0.46, 0.29);
      add(new THREE.CylinderGeometry(0.11, 0.12, 0.18, 12), makeMat(0xdc2626, 0.35), -0.02, 0.9, 0);
      add(new THREE.TorusGeometry(0.16, 0.04, 8, 16, Math.PI), makeMat(0xfbbf24, 0.35), -0.32, 0.52, 0, 0, 0, Math.PI / 2);
      break;
    }
    case 'pencil': {
      // Classic yellow hexagonal pencil assembled in a local group so every part aligns seamlessly
      const g = makeSubGroup(0, 0.46, 0, 0.14, 0.12, -0.62);
      addTo(g, new THREE.CylinderGeometry(0.082, 0.082, 0.72, 6), makeMat(0xfacc15, 0.45), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.086, 0.086, 0.12, 12), makeMat(0xcbd5e1, 0.22, 0.88), 0, 0.42, 0);
      addTo(g, new THREE.CylinderGeometry(0.081, 0.081, 0.11, 12), makeMat(0xf472b6, 0.82), 0, 0.535, 0);
      addTo(g, new THREE.ConeGeometry(0.082, 0.22, 6), makeMat(0xdeb887, 0.78), 0, -0.47, 0, Math.PI, 0, 0);
      addTo(g, new THREE.ConeGeometry(0.03, 0.08, 8), makeMat(0x1e293b, 0.6), 0, -0.542, 0, Math.PI, 0, 0);
      break;
    }
    case 'leaves': {
      // Trio of crisp autumn maple/oval leaves layered together
      const l1 = add(new THREE.SphereGeometry(0.28, 10, 8), makeMat(0xd97706, 0.8), -0.18, 0.28, 0.06, -0.2, 0.3, 0.25);
      l1.scale.set(1.25, 0.16, 0.85);
      const l2 = add(new THREE.SphereGeometry(0.26, 10, 8), makeMat(0xc2410c, 0.82), 0.18, 0.38, -0.06, 0.18, -0.4, -0.22);
      l2.scale.set(1.3, 0.16, 0.8);
      const l3 = add(new THREE.SphereGeometry(0.24, 10, 8), makeMat(0xeab308, 0.78), 0.0, 0.5, 0.14, 0.28, 0.2, 0.12);
      l3.scale.set(1.18, 0.16, 0.76);
      add(new THREE.CylinderGeometry(0.02, 0.025, 0.28, 6), makeMat(0x78350f, 0.9), -0.44, 0.24, 0.06, 0, 0, 1.15);
      add(new THREE.CylinderGeometry(0.02, 0.025, 0.26, 6), makeMat(0x78350f, 0.9), 0.44, 0.34, -0.08, 0, 0, -1.1);
      break;
    }
    case 'diaper': {
      // Soft folded white absorbent diaper with pale blue waist tabs
      add(new THREE.BoxGeometry(0.68, 0.3, 0.42), makeMat(0xf8fafc, 0.9), 0, 0.28, 0);
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.66, 12), makeMat(0xf1f5f9, 0.92), 0, 0.18, 0, 0, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.7, 0.1, 0.44), makeMat(0xbae6fd, 0.75), 0, 0.38, 0);
      add(new THREE.BoxGeometry(0.16, 0.09, 0.08), makeMat(0x38bdf8, 0.65), -0.26, 0.4, 0.21);
      add(new THREE.BoxGeometry(0.16, 0.09, 0.08), makeMat(0x38bdf8, 0.65), 0.26, 0.4, 0.21);
      break;
    }
    case 'ic_card': {
      // Crisp prepaid / IC card with gold chip and magnetic stripe
      add(new THREE.BoxGeometry(0.86, 0.56, 0.06), makeMat(0x0ea5e9, 0.3, 0.18), 0, 0.42, 0, -0.2, 0.14, 0.08);
      add(new THREE.BoxGeometry(0.87, 0.12, 0.065), makeMat(0x0f172a, 0.5), 0, 0.54, 0, -0.2, 0.14, 0.08);
      add(new THREE.BoxGeometry(0.18, 0.14, 0.075), makeMat(0xfbbf24, 0.25, 0.85), -0.24, 0.36, 0.005, -0.2, 0.14, 0.08);
      add(new THREE.BoxGeometry(0.36, 0.05, 0.072), makeMat(0xf8fafc, 0.65), 0.12, 0.28, 0.005, -0.2, 0.14, 0.08);
      break;
    }
    case 'seashell': {
      // Ribbed cream-pearl scallop seashell with blush tint
      add(new THREE.SphereGeometry(0.42, 16, 12), makeMat(0xfef3c7, 0.55), 0, 0.36, 0, -0.4, 0, 0).scale.set(1.15, 0.9, 0.36);
      for (const ang of [-0.55, -0.28, 0, 0.28, 0.55]) {
        add(new THREE.CylinderGeometry(0.032, 0.055, 0.66, 8), makeMat(0xfde68a, 0.6), Math.sin(ang) * 0.19, 0.36, 0.12, -0.4, 0, -ang * 0.85);
      }
      add(new THREE.BoxGeometry(0.34, 0.16, 0.14), makeMat(0xfed7aa, 0.65), 0, 0.12, -0.02);
      break;
    }
    case 'cup_noodle': {
      // Classic instant cup noodle tub with red stripe, peeled lid & golden noodles inside
      add(new THREE.CylinderGeometry(0.38, 0.26, 0.68, 18), makeMat(0xf8fafc, 0.62), 0, 0.4, 0);
      add(new THREE.CylinderGeometry(0.345, 0.315, 0.18, 18), makeMat(0xdc2626, 0.55), 0, 0.5, 0);
      add(new THREE.CylinderGeometry(0.32, 0.295, 0.08, 18), makeMat(0xfbbf24, 0.45), 0, 0.37, 0);
      add(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 16), makeMat(0xfde047, 0.78), 0, 0.72, 0);
      add(new THREE.BoxGeometry(0.56, 0.03, 0.44), makeMat(0xf1f5f9, 0.7), 0, 0.84, -0.22, -0.58, 0, 0);
      add(new THREE.BoxGeometry(0.5, 0.035, 0.12), makeMat(0xdc2626, 0.6), 0, 0.88, -0.32, -0.58, 0, 0);
      break;
    }
    case 'paper_plate': {
      // Crisp round scalloped white paper plate tilted gently for silhouette
      add(new THREE.CylinderGeometry(0.52, 0.38, 0.08, 22), makeMat(0xf8fafc, 0.88), 0, 0.36, 0, -0.36, 0.15, 0);
      add(new THREE.CylinderGeometry(0.37, 0.35, 0.05, 22), makeMat(0xe2e8f0, 0.9), 0, 0.39, 0.01, -0.36, 0.15, 0);
      add(new THREE.TorusGeometry(0.5, 0.03, 8, 24), makeMat(0xffffff, 0.85), 0, 0.4, 0.01, Math.PI / 2 - 0.36, 0, 0);
      break;
    }
    case 'gum_tape': {
      // Flat-bottomed cylindrical kraft packing tape roll with cardboard inner core & trailing tab
      const g = makeSubGroup(0, 0.16, 0, 0, 0.2, 0);
      const tapeShape = new THREE.Shape();
      tapeShape.absarc(0, 0, 0.42, 0, Math.PI * 2, false);
      const tapeHole = new THREE.Path();
      tapeHole.absarc(0, 0, 0.24, 0, Math.PI * 2, true);
      tapeShape.holes.push(tapeHole);
      const tapeGeo = new THREE.ExtrudeGeometry(tapeShape, {
        depth: 0.26,
        bevelEnabled: false,
        curveSegments: 32,
      });
      tapeGeo.rotateX(Math.PI / 2);
      tapeGeo.translate(0, 0.13, 0);
      addTo(g, tapeGeo, makeMat(0xc89a64, 0.56));

      const coreShape = new THREE.Shape();
      coreShape.absarc(0, 0, 0.243, 0, Math.PI * 2, false);
      const coreHole = new THREE.Path();
      coreHole.absarc(0, 0, 0.212, 0, Math.PI * 2, true);
      coreShape.holes.push(coreHole);
      const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
        depth: 0.266,
        bevelEnabled: false,
        curveSegments: 28,
      });
      coreGeo.rotateX(Math.PI / 2);
      coreGeo.translate(0, 0.133, 0);
      addTo(g, coreGeo, makeMat(0x78350f, 0.9));

      // Flat tangent peeled tape end tab
      addTo(g, new THREE.BoxGeometry(0.018, 0.258, 0.28), makeMat(0xd4a872, 0.56), 0.415, 0, 0.14);
      break;
    }
    case 'leather': {
      // Warm saddle-brown bi-fold leather wallet with stitching & brass snap
      add(new THREE.BoxGeometry(0.84, 0.18, 0.56), makeMat(0x7c2d12, 0.58), 0, 0.24, 0, 0.1, 0.15, 0);
      add(new THREE.BoxGeometry(0.86, 0.06, 0.2), makeMat(0x9a3412, 0.52), 0, 0.34, 0.04, 0.1, 0.15, 0);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), makeMat(0xfbbf24, 0.25, 0.85), 0, 0.37, 0.12, 0.1, 0.15, 0);
      add(new THREE.BoxGeometry(0.76, 0.02, 0.04), makeMat(0xfde68a, 0.8), 0, 0.34, -0.18, 0.1, 0.15, 0);
      break;
    }
    case 'desiccant': {
      // Flat white silica-gel sachet with sky-blue warning stripe
      add(new THREE.BoxGeometry(0.74, 0.54, 0.1), makeMat(0xf8fafc, 0.85), 0, 0.36, 0, -0.22, 0.12, 0);
      add(new THREE.BoxGeometry(0.76, 0.06, 0.12), makeMat(0xe2e8f0, 0.88), 0, 0.62, -0.05, -0.22, 0.12, 0);
      add(new THREE.BoxGeometry(0.76, 0.06, 0.12), makeMat(0xe2e8f0, 0.88), 0, 0.12, 0.05, -0.22, 0.12, 0);
      add(new THREE.BoxGeometry(0.56, 0.12, 0.11), makeMat(0x0284c7, 0.55), 0, 0.42, 0, -0.22, 0.12, 0);
      add(new THREE.BoxGeometry(0.4, 0.05, 0.11), makeMat(0x64748b, 0.7), 0, 0.28, 0, -0.22, 0.12, 0);
      break;
    }
    case 'twigs': {
      // Crossed bundle of natural tree branches tied with twine
      add(new THREE.CylinderGeometry(0.055, 0.075, 1.02, 8), makeMat(0x78350f, 0.92), 0, 0.32, 0.05, 0.08, 0.15, Math.PI / 2 - 0.12);
      add(new THREE.CylinderGeometry(0.048, 0.062, 0.94, 8), makeMat(0x92400e, 0.9), 0.02, 0.4, -0.06, -0.1, -0.2, Math.PI / 2 + 0.14);
      add(new THREE.CylinderGeometry(0.042, 0.052, 0.86, 8), makeMat(0x5c2d16, 0.94), -0.04, 0.28, -0.08, 0.05, 0.28, Math.PI / 2 - 0.04);
      add(new THREE.CylinderGeometry(0.032, 0.042, 0.34, 7), makeMat(0x78350f, 0.92), 0.22, 0.5, 0.08, 0.3, 0, -0.65);
      add(new THREE.TorusGeometry(0.14, 0.022, 6, 16), makeMat(0xd6d3d1, 0.85), 0, 0.35, -0.02, 0, Math.PI / 2, 0);
      break;
    }
    case 'bandage': {
      // Beige adhesive bandage strip with soft white gauze pad
      add(new THREE.BoxGeometry(0.96, 0.3, 0.06), makeMat(0xe7b98f, 0.78), 0, 0.38, 0, -0.22, 0.14, 0.18);
      add(new THREE.BoxGeometry(0.32, 0.24, 0.09), makeMat(0xf8fafc, 0.88), 0, 0.38, 0.02, -0.22, 0.14, 0.18);
      add(new THREE.SphereGeometry(0.022, 6, 6), makeMat(0xb45309, 0.85), -0.32, 0.32, 0.04);
      add(new THREE.SphereGeometry(0.022, 6, 6), makeMat(0xb45309, 0.85), 0.32, 0.44, 0.04);
      break;
    }
    case 'foil_paper': {
      // Crinkled metallic gold & silver gift/foil paper sheets
      add(new THREE.DodecahedronGeometry(0.34, 0), makeMat(0xfbbf24, 0.22, 0.88), -0.14, 0.42, 0.06, 0.3, 0.4, 0.2).scale.set(1.1, 0.75, 0.55);
      add(new THREE.DodecahedronGeometry(0.32, 0), makeMat(0xe2e8f0, 0.18, 0.92), 0.18, 0.46, -0.08, -0.2, 0.6, -0.3).scale.set(1.05, 0.8, 0.5);
      add(new THREE.BoxGeometry(0.42, 0.04, 0.32), makeMat(0xfde047, 0.2, 0.9), 0, 0.28, 0.18, 0.35, 0.2, 0.15);
      break;
    }
    case 'blister_pack': {
      // Metallic pill blister sheet with translucent domes & white pills
      add(new THREE.BoxGeometry(0.84, 0.54, 0.05), makeMat(0xcbd5e1, 0.25, 0.85), 0, 0.38, 0, -0.3, 0.1, 0);
      for (const px of [-0.24, 0, 0.24]) {
        for (const py of [-0.12, 0.12]) {
          add(new THREE.SphereGeometry(0.082, 10, 8), makeMat(0xf8fafc, 0.45), px, 0.38 + py * 0.92, 0.05 - py * 0.3, -0.3, 0.1, 0).scale.set(1, 1, 0.65);
        }
      }
      break;
    }
    case 'sock': {
      // Cozy cream crew sock with red & navy athletic cuff stripes
      add(new THREE.CylinderGeometry(0.16, 0.145, 0.58, 14), makeMat(0xf8fafc, 0.9), -0.1, 0.56, 0, 0, 0, 0.12);
      add(new THREE.CylinderGeometry(0.166, 0.164, 0.07, 14), makeMat(0xdc2626, 0.85), -0.13, 0.78, 0, 0, 0, 0.12);
      add(new THREE.CylinderGeometry(0.165, 0.163, 0.06, 14), makeMat(0x1d4ed8, 0.85), -0.12, 0.68, 0, 0, 0, 0.12);
      add(new THREE.SphereGeometry(0.16, 12, 10), makeMat(0xe2e8f0, 0.92), -0.06, 0.24, 0);
      add(new THREE.CylinderGeometry(0.135, 0.145, 0.42, 12), makeMat(0xf8fafc, 0.9), 0.15, 0.2, 0, 0, 0, Math.PI / 2 - 0.1);
      add(new THREE.SphereGeometry(0.14, 12, 10), makeMat(0xdc2626, 0.88), 0.35, 0.18, 0);
      break;
    }
    case 'cork': {
      // Warm speckled wine bottle cork assembled in a single local group
      const g = makeSubGroup(0, 0.38, 0, 0.12, 0, -0.18);
      addTo(g, new THREE.CylinderGeometry(0.23, 0.2, 0.54, 18), makeMat(0xc4956a, 0.92), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.275, 0.265, 0.17, 18), makeMat(0xa47148, 0.9), 0, 0.32, 0);
      addTo(g, new THREE.CylinderGeometry(0.198, 0.198, 0.036, 16), makeMat(0x881337, 0.75), 0, -0.28, 0);
      break;
    }
    case 'photo': {
      // Instant Polaroid-style printed photo with sky, sun & hill motif
      add(new THREE.BoxGeometry(0.72, 0.84, 0.05), makeMat(0xf8fafc, 0.55), 0, 0.48, 0, -0.16, 0.12, -0.05);
      add(new THREE.BoxGeometry(0.58, 0.56, 0.06), makeMat(0x38bdf8, 0.45), 0, 0.56, 0.005, -0.16, 0.12, -0.05);
      add(new THREE.SphereGeometry(0.09, 10, 8), makeMat(0xfde047, 0.3), 0.14, 0.7, 0.025).scale.set(1, 1, 0.3);
      add(new THREE.BoxGeometry(0.58, 0.2, 0.065), makeMat(0x16a34a, 0.65), 0, 0.39, 0.01, -0.16, 0.12, -0.05);
      break;
    }
    case 'film_strip': {
      // Dark perforated 35mm camera negative film strip
      add(new THREE.BoxGeometry(0.98, 0.42, 0.045), makeMat(0x18181b, 0.32, 0.25), 0, 0.42, 0, -0.18, 0.16, 0.06);
      for (const fx of [-0.28, 0, 0.28]) {
        add(new THREE.BoxGeometry(0.22, 0.24, 0.055), makeMat(0xb45309, 0.4), fx, 0.42, 0, -0.18, 0.16, 0.06);
      }
      for (const sx of [-0.36, -0.18, 0, 0.18, 0.36]) {
        add(new THREE.BoxGeometry(0.06, 0.04, 0.058), makeMat(0xfef3c7, 0.7), sx, 0.58, 0, -0.18, 0.16, 0.06);
        add(new THREE.BoxGeometry(0.06, 0.04, 0.058), makeMat(0xfef3c7, 0.7), sx, 0.26, 0, -0.18, 0.16, 0.06);
      }
      break;
    }
    case 'ski_boot': {
      // Chunky red alpine ski boot with black cuff & metallic buckles
      add(new THREE.BoxGeometry(0.76, 0.22, 0.34), makeMat(0x0f172a, 0.6), 0.04, 0.14, 0);
      add(new THREE.BoxGeometry(0.68, 0.28, 0.32), makeMat(0xdc2626, 0.32, 0.15), 0.02, 0.32, 0);
      add(new THREE.BoxGeometry(0.36, 0.56, 0.34), makeMat(0xef4444, 0.32, 0.15), -0.16, 0.62, 0, 0, 0, 0.16);
      add(new THREE.BoxGeometry(0.38, 0.12, 0.36), makeMat(0x1e293b, 0.5), -0.2, 0.86, 0, 0, 0, 0.16);
      add(new THREE.BoxGeometry(0.16, 0.05, 0.38), makeMat(0xe2e8f0, 0.2, 0.9), -0.16, 0.7, 0);
      add(new THREE.BoxGeometry(0.16, 0.05, 0.38), makeMat(0xe2e8f0, 0.2, 0.9), -0.1, 0.5, 0);
      break;
    }
    case 'straw': {
      // Red & white striped bendy drinking straw joined cleanly via local pivot groups
      const g = makeSubGroup(0, 0.44, 0, 0.08, 0.14, -0.18);
      addTo(g, new THREE.CylinderGeometry(0.046, 0.046, 0.72, 12), makeMat(0xf8fafc, 0.38), 0, -0.06, 0);
      for (const sy of [-0.24, -0.04, 0.16]) {
        addTo(g, new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), makeMat(0xef4444, 0.38), 0, sy, 0);
      }
      // Elbow hinge at top of shaft
      const elbow = new THREE.Group();
      elbow.position.set(0, 0.3, 0);
      elbow.rotation.z = -1.25;
      g.add(elbow);
      addTo(elbow, new THREE.SphereGeometry(0.048, 10, 8), makeMat(0xf8fafc, 0.38), 0, 0, 0);
      addTo(elbow, new THREE.CylinderGeometry(0.046, 0.046, 0.34, 12), makeMat(0xf8fafc, 0.38), 0, 0.17, 0);
      addTo(elbow, new THREE.CylinderGeometry(0.05, 0.05, 0.065, 12), makeMat(0xef4444, 0.38), 0, 0.25, 0);
      break;
    }
    case 'rag': {
      // Thin folded stitched pale-cream cleaning dust rag (ぞうきん)
      add(new THREE.BoxGeometry(0.86, 0.055, 0.64), makeMat(0xe7e5e4, 0.95), 0, 0.075, 0);
      add(new THREE.BoxGeometry(0.82, 0.032, 0.6), makeMat(0xf5f5f4, 0.94), 0, 0.115, -0.01, 0, 0.03, 0);
      add(new THREE.BoxGeometry(0.76, 0.012, 0.042), makeMat(0xdc2626, 0.8), 0, 0.135, 0.13, 0, 0.03, 0);
      add(new THREE.BoxGeometry(0.76, 0.012, 0.042), makeMat(0xdc2626, 0.8), 0, 0.135, -0.15, 0, 0.03, 0);
      break;
    }
    case 'postcard': {
      // Crisp cream postcard / DM mailer with red postage stamp & address lines
      const g = makeSubGroup(0, 0.5, 0, -0.18, 0.12, -0.06);
      addTo(g, new THREE.BoxGeometry(0.64, 0.9, 0.048), makeMat(0xfefce8, 0.82), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.15, 0.19, 0.056), makeMat(0xe11d48, 0.6), -0.17, 0.28, 0);
      addTo(g, new THREE.BoxGeometry(0.32, 0.04, 0.054), makeMat(0x94a3b8, 0.75), 0.08, 0.08, 0);
      addTo(g, new THREE.BoxGeometry(0.26, 0.04, 0.054), makeMat(0x94a3b8, 0.75), 0.11, -0.02, 0);
      addTo(g, new THREE.BoxGeometry(0.38, 0.05, 0.054), makeMat(0xdc2626, 0.7), 0.02, -0.22, 0);
      break;
    }
    case 'skewer': {
      // Bundle of slim tan bamboo skewers wrapped with a kraft paper band in one local group
      const g = makeSubGroup(0, 0.46, 0, 0.16, 0.08, -0.56);
      const stickOffsets: Array<[number, number]> = [
        [-0.048, 0.015],
        [0, -0.032],
        [0.048, 0.015],
      ];
      for (const [ox, oz] of stickOffsets) {
        addTo(g, new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), makeMat(0xdeb887, 0.82), ox, 0, oz);
        addTo(g, new THREE.ConeGeometry(0.022, 0.14, 8), makeMat(0xd4a373, 0.8), ox, -0.46, oz, Math.PI, 0, 0);
      }
      addTo(g, new THREE.CylinderGeometry(0.095, 0.095, 0.22, 14), makeMat(0xfef3c7, 0.85), 0, 0.08, 0);
      addTo(g, new THREE.CylinderGeometry(0.098, 0.098, 0.055, 14), makeMat(0xd97706, 0.75), 0, 0.08, 0);
      break;
    }
    case 'deodorizer': {
      // Slotted forest-green charcoal deodorizer box
      add(new THREE.BoxGeometry(0.76, 0.46, 0.34), makeMat(0x065f46, 0.45), 0, 0.32, 0);
      add(new THREE.BoxGeometry(0.68, 0.38, 0.06), makeMat(0x0f172a, 0.7), 0, 0.32, 0.16);
      for (const vy of [0.22, 0.32, 0.42]) {
        add(new THREE.BoxGeometry(0.62, 0.04, 0.08), makeMat(0x10b981, 0.42), 0, vy, 0.17);
      }
      add(new THREE.BoxGeometry(0.46, 0.1, 0.06), makeMat(0xf8fafc, 0.7), 0, 0.54, 0);
      break;
    }
    case 'eggshell': {
      // Two cracked cream eggshell halves nestled together
      const shellMat = makeMat(0xfef9c3, 0.65);
      add(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62), shellMat, -0.2, 0.34, 0, 0.18, 0, 0.25);
      add(new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6), shellMat, 0.22, 0.32, 0.05, -0.22, 0.4, -0.35);
      add(new THREE.SphereGeometry(0.11, 10, 8), makeMat(0xf59e0b, 0.4), -0.2, 0.26, 0);
      break;
    }
    case 'tissue': {
      // Pastel sky-blue facial tissue box with fanned white tissue plume
      add(new THREE.BoxGeometry(0.92, 0.44, 0.52), makeMat(0x38bdf8, 0.6), 0, 0.26, 0);
      add(new THREE.BoxGeometry(0.46, 0.06, 0.18), makeMat(0x0f172a, 0.7), 0, 0.48, 0);
      add(new THREE.BoxGeometry(0.42, 0.42, 0.04), makeMat(0xf8fafc, 0.92), 0, 0.66, 0, 0.12, 0.1, 0.08);
      add(new THREE.BoxGeometry(0.32, 0.34, 0.04), makeMat(0xe2e8f0, 0.92), 0.1, 0.62, -0.06, -0.18, -0.25, -0.16);
      break;
    }
    case 'playing_cards': {
      // Fanned playing cards with red diamond & dark spade-like pips
      add(new THREE.BoxGeometry(0.46, 0.7, 0.04), makeMat(0xf8fafc, 0.55), -0.14, 0.44, -0.02, -0.14, 0.1, 0.22);
      add(new THREE.BoxGeometry(0.14, 0.14, 0.05), makeMat(0x1e293b, 0.5), -0.14, 0.44, -0.015, -0.14, 0.1, 0.22 + Math.PI / 4);
      add(new THREE.BoxGeometry(0.46, 0.7, 0.04), makeMat(0xffffff, 0.52), 0.12, 0.46, 0.04, -0.12, -0.08, -0.18);
      add(new THREE.BoxGeometry(0.18, 0.18, 0.052), makeMat(0xdc2626, 0.45), 0.12, 0.46, 0.048, -0.12, -0.08, -0.18 + Math.PI / 4);
      break;
    }
    case 'rain_boot': {
      // Tall glossy sunny-yellow rain boot with dark treaded sole
      add(new THREE.BoxGeometry(0.62, 0.14, 0.32), makeMat(0x18181b, 0.8), 0.08, 0.1, 0);
      add(new THREE.BoxGeometry(0.56, 0.2, 0.29), makeMat(0xeab308, 0.24, 0.08), 0.08, 0.24, 0);
      add(new THREE.CylinderGeometry(0.165, 0.155, 0.68, 16), makeMat(0xfacc15, 0.24, 0.08), -0.12, 0.56, 0);
      add(new THREE.CylinderGeometry(0.182, 0.18, 0.09, 16), makeMat(0x1e293b, 0.6), -0.12, 0.88, 0);
      break;
    }
    case 'clay': {
      // Sculptable modeling clay rolls/lumps in warm terracotta, sage & ochre
      add(new THREE.SphereGeometry(0.24, 14, 10), makeMat(0x84a98c, 0.92), -0.2, 0.28, 0.08).scale.set(1.2, 0.82, 0.95);
      add(new THREE.SphereGeometry(0.22, 14, 10), makeMat(0xe07a5f, 0.9), 0.2, 0.3, -0.05).scale.set(1.1, 0.92, 0.9);
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.58, 12), makeMat(0xf2cc8f, 0.9), 0, 0.48, 0.02, 0.2, 0.3, Math.PI / 2 - 0.18);
      break;
    }
    case 'firework': {
      // Spent handheld firework/sparkler bundle with charred tips & festive band
      const g = makeSubGroup(0, 0.46, 0, 0.1, 0.05, -0.08);
      for (const fx of [-0.075, 0, 0.075]) {
        addTo(g, new THREE.CylinderGeometry(0.036, 0.036, 0.74, 8), makeMat(0xfef3c7, 0.78), fx, -0.02, 0);
        addTo(g, new THREE.CylinderGeometry(0.04, 0.04, 0.13, 8), makeMat(0x1c1917, 0.95), fx, 0.415, 0);
      }
      addTo(g, new THREE.CylinderGeometry(0.132, 0.132, 0.24, 14), makeMat(0xef4444, 0.65), 0, -0.04, 0);
      addTo(g, new THREE.CylinderGeometry(0.136, 0.136, 0.075, 14), makeMat(0xfacc15, 0.55), 0, -0.04, 0);
      break;
    }
    case 'toothbrush': {
      // Sky-blue toothbrush assembled in one local group so head and bristles sit flush
      const g = makeSubGroup(0, 0.48, 0, 0.16, -0.15, -0.35);
      addTo(g, new THREE.BoxGeometry(0.086, 0.88, 0.068), makeMat(0x0ea5e9, 0.3), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.09, 0.34, 0.074), makeMat(0x0284c7, 0.38), 0, -0.16, 0);
      addTo(g, new THREE.BoxGeometry(0.115, 0.25, 0.074), makeMat(0x38bdf8, 0.32), 0, 0.35, 0);
      addTo(g, new THREE.BoxGeometry(0.096, 0.22, 0.11), makeMat(0xf8fafc, 0.82), 0, 0.355, 0.086);
      break;
    }
    case 'hanger': {
      // Natural wooden coat hanger with metallic swivel hook
      add(new THREE.CylinderGeometry(0.036, 0.036, 0.92, 8), makeMat(0xb07d48, 0.72), 0, 0.24, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.038, 0.038, 0.56, 8), makeMat(0xb07d48, 0.72), -0.24, 0.44, 0, 0, 0, -0.82);
      add(new THREE.CylinderGeometry(0.038, 0.038, 0.56, 8), makeMat(0xb07d48, 0.72), 0.24, 0.44, 0, 0, 0, 0.82);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), makeMat(0xcbd5e1, 0.2, 0.92), 0, 0.7, 0);
      add(new THREE.TorusGeometry(0.1, 0.022, 8, 16, Math.PI * 1.4), makeMat(0xcbd5e1, 0.2, 0.92), 0, 0.88, 0, 0, 0, -0.4);
      break;
    }
    case 'wrap_film': {
      // Rolled translucent plastic wrap / film sheet with cardboard tube core
      const filmMat = makeMat(0xe0f2fe, 0.15, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.72 });
      add(new THREE.CylinderGeometry(0.16, 0.16, 0.94, 18), filmMat, 0, 0.42, 0, 0, 0, Math.PI / 2 - 0.18);
      add(new THREE.CylinderGeometry(0.095, 0.095, 1.0, 14), makeMat(0xb45309, 0.88), 0, 0.42, 0, 0, 0, Math.PI / 2 - 0.18);
      add(new THREE.BoxGeometry(0.88, 0.02, 0.42), filmMat, 0, 0.28, 0.26, 0.25, 0, -0.18);
      break;
    }
    case 'ice_pack': {
      // Frosty translucent blue gel ice pack with heat-sealed border
      add(new THREE.BoxGeometry(0.82, 0.56, 0.04), makeMat(0xe0f2fe, 0.35), 0, 0.38, 0, -0.25, 0.12, 0);
      add(new THREE.SphereGeometry(0.32, 16, 12), makeMat(0x38bdf8, 0.22, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.85 }), 0, 0.38, 0.02, -0.25, 0.12, 0).scale.set(1.12, 0.78, 0.42);
      break;
    }
    case 'rubber_band': {
      // Playful tangled cluster of tan/ochre elastic rubber bands
      const bandMat = makeMat(0xd9a05b, 0.78);
      add(new THREE.TorusGeometry(0.32, 0.032, 8, 22), bandMat, -0.06, 0.32, 0, Math.PI / 2 - 0.28, 0.2, 0);
      add(new THREE.TorusGeometry(0.28, 0.03, 8, 22), bandMat, 0.14, 0.38, 0.06, Math.PI / 2 + 0.35, -0.3, 0.2);
      add(new THREE.TorusGeometry(0.26, 0.028, 8, 22), makeMat(0xc48a47, 0.8), 0.04, 0.42, -0.1, 0.85, 0.4, 0);
      break;
    }
    case 'chopsticks': {
      // Disposable bamboo chopsticks peeking straight out of a cream/red paper sleeve
      const g = makeSubGroup(0, 0.48, 0, 0.14, 0.1, -0.38);
      addTo(g, new THREE.BoxGeometry(0.18, 0.58, 0.068), makeMat(0xfef3c7, 0.85), 0, -0.14, 0);
      addTo(g, new THREE.BoxGeometry(0.19, 0.14, 0.074), makeMat(0xdc2626, 0.72), 0, -0.12, 0);
      addTo(g, new THREE.CylinderGeometry(0.022, 0.03, 0.94, 6), makeMat(0xdeb887, 0.82), -0.034, 0.08, 0);
      addTo(g, new THREE.CylinderGeometry(0.022, 0.03, 0.94, 6), makeMat(0xd4a373, 0.82), 0.034, 0.08, 0);
      break;
    }
    // --- Dedicated recyclable (資源) models ---
    case 'paper_box': {
      // Genuinely hollow open empty kraft box (4 walls + floor + angled open flaps)
      const g = makeSubGroup(0, 0.24, 0, 0, 0.25, 0);
      const outer = makeMat(0xd6a979, 0.86);
      const inner = makeMat(0x9a6b3e, 0.94);
      const t = 0.032;
      // Bottom panel
      addTo(g, new THREE.BoxGeometry(0.76, t, 0.56), outer, 0, -0.16, 0);
      addTo(g, new THREE.BoxGeometry(0.696, 0.008, 0.496), inner, 0, -0.14, 0);
      // Four thin perimeter walls leaving real empty hollow interior
      addTo(g, new THREE.BoxGeometry(0.76, 0.32, t), outer, 0, 0.016, 0.264);
      addTo(g, new THREE.BoxGeometry(0.76, 0.32, t), outer, 0, 0.016, -0.264);
      addTo(g, new THREE.BoxGeometry(t, 0.32, 0.496), outer, -0.364, 0.016, 0);
      addTo(g, new THREE.BoxGeometry(t, 0.32, 0.496), outer, 0.364, 0.016, 0);
      // Subtle amber outer stripe on front wall
      addTo(g, new THREE.BoxGeometry(0.764, 0.08, 0.008), makeMat(0xf59e0b, 0.78), 0, -0.02, 0.283);
      // Open back lid flap hinged upward
      const backFlap = new THREE.Group();
      backFlap.position.set(0, 0.176, -0.264);
      backFlap.rotation.x = -0.82;
      g.add(backFlap);
      addTo(backFlap, new THREE.BoxGeometry(0.75, 0.024, 0.26), makeMat(0xe2bc92, 0.86), 0, 0, -0.13);
      // Small outward-angled side flaps
      const leftFlap = new THREE.Group();
      leftFlap.position.set(-0.364, 0.176, 0);
      leftFlap.rotation.z = 0.6;
      g.add(leftFlap);
      addTo(leftFlap, new THREE.BoxGeometry(0.18, 0.022, 0.49), makeMat(0xcfa06e, 0.88), -0.09, 0, 0);
      const rightFlap = new THREE.Group();
      rightFlap.position.set(0.364, 0.176, 0);
      rightFlap.rotation.z = -0.6;
      g.add(rightFlap);
      addTo(rightFlap, new THREE.BoxGeometry(0.18, 0.022, 0.49), makeMat(0xcfa06e, 0.88), 0.09, 0, 0);
      break;
    }
    case 'foam_block': {
      // Three-layer rectangular urethane foam stack: yellow (top), gray (mid), pink (bottom)
      const g = makeSubGroup(0, 0.24, 0, 0.04, 0.28, 0);
      addTo(g, new THREE.BoxGeometry(0.78, 0.13, 0.54), makeMat(0xf472b6, 0.94), 0, -0.132, 0);
      addTo(g, new THREE.BoxGeometry(0.78, 0.13, 0.54), makeMat(0x94a3b8, 0.95), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.78, 0.13, 0.54), makeMat(0xfde047, 0.94), 0, 0.132, 0);
      break;
    }
    case 'minidisc': {
      // Square translucent-blue MiniDisc cartridge with silver shutter
      const g = makeSubGroup(0, 0.44, 0, -0.18, 0.18, 0.04);
      addTo(g, new THREE.BoxGeometry(0.72, 0.68, 0.08), makeMat(0x0ea5e9, 0.28, 0.15, { transparent: !gold, opacity: gold ? 1 : 0.86 }), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.26, 0.66, 0.09), makeMat(0xcbd5e1, 0.22, 0.88), -0.18, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.32, 0.44, 0.09), makeMat(0xf8fafc, 0.72), 0.14, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.26, 0.06, 0.095), makeMat(0x0284c7, 0.5), 0.14, 0.1, 0);
      break;
    }
    case 'oa_paper': {
      // Crisp white A4 copy/printer paper ream stack with subtle page edge lines
      const pageTex = gold ? null : getBookPageEdgeTexture('#f8fafc', '#cbd5e1');
      const paperEdgeMat = makeMat(0xf8fafc, 0.9, 0, pageTex ? { map: pageTex } : undefined);
      const paperTopMat = makeMat(0xf8fafc, 0.9);
      const paperMat = [paperEdgeMat, paperEdgeMat, paperTopMat, paperTopMat, paperEdgeMat, paperEdgeMat];
      add(new THREE.BoxGeometry(0.72, 0.24, 0.92), paperMat, 0, 0.15, 0);
      add(new THREE.BoxGeometry(0.735, 0.252, 0.16), makeMat(0x10b981, 0.6), 0, 0.15, 0.08);
      break;
    }
    case 'tea_tin': {
      // Roasted hojicha tea can (warm cream/orange/brown-red palette, text-free original motif + silver rims)
      const g = makeSubGroup(0, 0.42, 0, 0, -Math.PI * 0.5, 0);
      const tex = gold ? null : getTeaCanTexture();
      const bodyMat = makeMat(0xffffff, 0.28, 0.35, tex ? { map: tex } : undefined);
      const rimMat = makeMat(0xd1d5db, 0.2, 0.92);
      addTo(g, new THREE.CylinderGeometry(0.265, 0.265, 0.72, 28), bodyMat, 0, 0, 0);
      // Tapered silver top & bottom lips (non-overlapping Y ranges!)
      addTo(g, new THREE.CylinderGeometry(0.245, 0.265, 0.045, 28), rimMat, 0, 0.382, 0);
      addTo(g, new THREE.CylinderGeometry(0.25, 0.25, 0.025, 28), makeMat(0xe2e8f0, 0.2, 0.94), 0, 0.417, 0);
      addTo(g, new THREE.CylinderGeometry(0.265, 0.238, 0.048, 28), rimMat, 0, -0.384, 0);
      // Pull tab on lid
      addTo(g, new THREE.BoxGeometry(0.11, 0.015, 0.055), makeMat(0x94a3b8, 0.2, 0.95), 0.04, 0.436, 0);
      break;
    }
    case 'gas_cartridge': {
      // Classic silver/red butane cassette gas canister with strictly non-overlapping Y bands (zero z-fighting!)
      const g = makeSubGroup(0, 0.46, 0, 0, 0.2, 0);
      const silver = makeMat(0xdce3ec, 0.24, 0.85);
      // Bottom rim base (y: -0.42..-0.38)
      addTo(g, new THREE.CylinderGeometry(0.224, 0.224, 0.04, 24), silver, 0, -0.4, 0);
      // Lower silver section (y: -0.38..-0.18)
      addTo(g, new THREE.CylinderGeometry(0.22, 0.22, 0.2, 24), silver, 0, -0.28, 0);
      // Red center label band (y: -0.18..+0.12)
      addTo(g, new THREE.CylinderGeometry(0.222, 0.222, 0.3, 24), makeMat(0xdc2626, 0.38, 0.22), 0, -0.03, 0);
      // Yellow caution stripe (y: +0.12..+0.19)
      addTo(g, new THREE.CylinderGeometry(0.222, 0.222, 0.07, 24), makeMat(0xfacc15, 0.42), 0, 0.155, 0);
      // Upper silver body (y: +0.19..+0.34)
      addTo(g, new THREE.CylinderGeometry(0.22, 0.22, 0.15, 24), silver, 0, 0.265, 0);
      // Rounded closed dome cap (y: +0.34..+0.42)
      const dome = addTo(g, new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), silver, 0, 0.34, 0);
      dome.scale.set(1, 0.36, 1);
      // Metal collar ring & white nozzle cleanly stacked above dome
      addTo(g, new THREE.CylinderGeometry(0.11, 0.115, 0.045, 16), makeMat(0x94a3b8, 0.28, 0.85), 0, 0.425, 0);
      addTo(g, new THREE.CylinderGeometry(0.052, 0.058, 0.085, 12), makeMat(0xf8fafc, 0.4), 0, 0.488, 0);
      break;
    }
    case 'food_can': {
      // Short wide ribbed silver pull-tab food tin can
      const g = makeSubGroup(0, 0.26, 0, 0, 0.2, 0);
      addTo(g, new THREE.CylinderGeometry(0.32, 0.32, 0.44, 22), makeMat(0xcbd5e1, 0.22, 0.9), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.325, 0.325, 0.26, 22), makeMat(0x2563eb, 0.58), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.33, 0.33, 0.035, 22), makeMat(0xe2e8f0, 0.2, 0.92), 0, 0.22, 0);
      addTo(g, new THREE.CylinderGeometry(0.33, 0.33, 0.035, 22), makeMat(0xe2e8f0, 0.2, 0.92), 0, -0.22, 0);
      addTo(g, new THREE.TorusGeometry(0.055, 0.015, 6, 12), makeMat(0x94a3b8, 0.2, 0.92), 0.11, 0.235, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'bottle_cap': {
      // Trio of colorful ribbed plastic PET bottle caps
      const caps: Array<[number, number, number, number]> = [
        [-0.22, 0.12, 0.12, 0x0ea5e9],
        [0.2, 0.12, -0.1, 0x10b981],
        [0.02, 0.26, -0.02, 0xef4444],
      ];
      for (const [cx, cy, cz, col] of caps) {
        add(new THREE.CylinderGeometry(0.2, 0.205, 0.15, 18), makeMat(col, 0.34, 0.08), cx, cy, cz);
        add(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 18), makeMat(0xf8fafc, 0.5), cx, cy + 0.068, cz);
      }
      break;
    }
    case 'pen': {
      // Sleek plastic click ballpoint/mechanical pen built in one local group
      const g = makeSubGroup(0, 0.46, 0, 0.15, 0.12, -0.6);
      addTo(g, new THREE.CylinderGeometry(0.056, 0.056, 0.72, 12), makeMat(0x2563eb, 0.28, 0.18), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.059, 0.059, 0.24, 12), makeMat(0x1e293b, 0.75), 0, -0.16, 0);
      addTo(g, new THREE.ConeGeometry(0.056, 0.18, 12), makeMat(0xcbd5e1, 0.2, 0.9), 0, -0.45, 0, Math.PI, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), makeMat(0xcbd5e1, 0.2, 0.9), 0, 0.42, 0);
      addTo(g, new THREE.BoxGeometry(0.026, 0.28, 0.022), makeMat(0xcbd5e1, 0.2, 0.9), 0.068, 0.2, 0);
      break;
    }
    case 'dehumidifier': {
      // Clear moisture-absorber tub with white calcium beads & vented blue lid
      add(new THREE.BoxGeometry(0.72, 0.42, 0.48), makeMat(0xe0f2fe, 0.18, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.7 }), 0, 0.24, 0);
      add(new THREE.BoxGeometry(0.62, 0.2, 0.4), makeMat(0xf8fafc, 0.85), 0, 0.16, 0);
      add(new THREE.BoxGeometry(0.76, 0.09, 0.52), makeMat(0x0284c7, 0.4), 0, 0.47, 0);
      for (const sx of [-0.22, -0.07, 0.08, 0.23]) {
        add(new THREE.BoxGeometry(0.07, 0.02, 0.3), makeMat(0xf8fafc, 0.7), sx, 0.518, 0);
      }
      break;
    }
    case 'plastic_dish': {
      // Bright glossy pastel-mint plastic bowl & small plate stack (clearly plastic vs porcelain ceramic_dish)
      add(new THREE.CylinderGeometry(0.42, 0.26, 0.24, 20), makeMat(0x34d399, 0.24, 0.04), -0.06, 0.2, 0);
      add(new THREE.CylinderGeometry(0.36, 0.24, 0.06, 18), makeMat(0xf8fafc, 0.26, 0.02), -0.06, 0.31, 0);
      add(new THREE.CylinderGeometry(0.32, 0.22, 0.08, 18), makeMat(0xfacc15, 0.24, 0.04), 0.24, 0.16, 0.14);
      break;
    }
    case 'egg_carton': {
      // Translucent clear hinged plastic egg carton with 6 molded dimples
      const trayMat = makeMat(0xe0f2fe, 0.16, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.72 });
      add(new THREE.BoxGeometry(0.86, 0.16, 0.56), trayMat, 0, 0.16, 0);
      add(new THREE.BoxGeometry(0.88, 0.05, 0.58), trayMat, 0, 0.26, 0);
      for (const ex of [-0.26, 0, 0.26]) {
        for (const ez of [-0.13, 0.13]) {
          add(new THREE.SphereGeometry(0.11, 10, 8), makeMat(0xf8fafc, 0.45), ex, 0.26, ez).scale.set(1, 0.65, 1);
        }
      }
      break;
    }
    case 'flyer': {
      // Colorful folded tri-fold brochure / advertising flyer
      const g = makeSubGroup(0, 0.44, 0, -0.22, 0.18, -0.04);
      addTo(g, new THREE.BoxGeometry(0.62, 0.84, 0.036), makeMat(0xf8fafc, 0.72), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.56, 0.26, 0.042), makeMat(0xf97316, 0.62), 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.52, 0.08, 0.042), makeMat(0x0ea5e9, 0.65), 0, -0.02, 0);
      addTo(g, new THREE.BoxGeometry(0.42, 0.05, 0.042), makeMat(0x94a3b8, 0.75), -0.05, -0.16, 0);
      addTo(g, new THREE.BoxGeometry(0.32, 0.16, 0.042), makeMat(0xfacc15, 0.62), 0.12, -0.28, 0);
      break;
    }
    case 'natto_pack': {
      // Classic tapered square white styrofoam natto pack (narrower bottom, sloped walls)
      const g = makeSubGroup(0, 0.2, 0, 0, 0.22, 0);
      const tub = addTo(g, new THREE.CylinderGeometry(0.46, 0.33, 0.22, 4), makeMat(0xf8fafc, 0.86), 0, 0, 0, 0, Math.PI / 4, 0);
      tub.scale.set(1, 1, 1);
      // Flat overhanging lip lid sitting flush on top (y = +0.11)
      addTo(g, new THREE.BoxGeometry(0.67, 0.032, 0.67), makeMat(0xe2e8f0, 0.84), 0, 0.126, 0);
      // Red label strip & small sauce packet cleanly raised above lid (y = 0.142)
      addTo(g, new THREE.BoxGeometry(0.48, 0.014, 0.18), makeMat(0xdc2626, 0.65), 0, 0.149, 0.12);
      addTo(g, new THREE.BoxGeometry(0.32, 0.022, 0.16), makeMat(0x92400e, 0.45), -0.04, 0.153, -0.12);
      break;
    }
    case 'notebook': {
      // Spiral-bound blue campus notebook with lined white pages & wire coils
      const pageTexH = gold ? null : getBookPageEdgeTexture('#f8fafc', '#cbd5e1', false);
      const pageTexV = gold ? null : getBookPageEdgeTexture('#f8fafc', '#cbd5e1', true);
      const pageEdgeHMat = makeMat(0xf8fafc, 0.9, 0, pageTexH ? { map: pageTexH } : undefined);
      const pageEdgeVMat = makeMat(0xf8fafc, 0.9, 0, pageTexV ? { map: pageTexV } : undefined);
      const pagePlainMat = makeMat(0xf8fafc, 0.9);
      const pageMat = [pageEdgeVMat, pageEdgeVMat, pageEdgeHMat, pageEdgeHMat, pagePlainMat, pagePlainMat];
      const g = makeSubGroup(0, 0.42, 0, -0.2, 0.16, 0.05);
      addTo(g, new THREE.BoxGeometry(0.64, 0.86, 0.018), makeMat(0x2563eb, 0.62), 0, 0, 0.034);
      addTo(g, new THREE.BoxGeometry(0.64, 0.86, 0.018), makeMat(0x1d4ed8, 0.65), 0, 0, -0.034);
      addTo(g, new THREE.BoxGeometry(0.6, 0.82, 0.05), pageMat, 0.015, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.38, 0.12, 0.008), makeMat(0xf8fafc, 0.72), 0.03, 0.22, 0.047);
      for (const cy of [-0.32, -0.16, 0, 0.16, 0.32]) {
        addTo(g, new THREE.TorusGeometry(0.052, 0.014, 6, 12), makeMat(0x475569, 0.25, 0.85), -0.32, cy, 0, 0, Math.PI / 2, 0);
      }
      break;
    }
    case 'styrofoam': {
      // Crisp white beaded styrofoam packing block with molded corner cutout
      const g = makeSubGroup(0, 0.28, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.84, 0.36, 0.56), makeMat(0xf8fafc, 0.94), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.28, 0.2, 0.58), makeMat(0xe2e8f0, 0.96), -0.22, 0.1, 0);
      addTo(g, new THREE.BoxGeometry(0.28, 0.2, 0.58), makeMat(0xe2e8f0, 0.96), 0.22, 0.1, 0);
      break;
    }
    case 'envelope': {
      // Kraft paper mailing envelope with clear address window & flap seam
      const g = makeSubGroup(0, 0.44, 0, -0.22, 0.14, 0.05);
      addTo(g, new THREE.BoxGeometry(0.92, 0.58, 0.045), makeMat(0xd6a979, 0.86), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.38, 0.18, 0.052), makeMat(0xe0f2fe, 0.25), -0.16, -0.06, 0);
      addTo(g, new THREE.BoxGeometry(0.28, 0.05, 0.056), makeMat(0xf8fafc, 0.8), -0.16, -0.06, 0);
      addTo(g, new THREE.BoxGeometry(0.14, 0.18, 0.052), makeMat(0xe11d48, 0.62), 0.31, 0.14, 0);
      break;
    }
    case 'floppy': {
      // Iconic retro 3.5-inch square floppy disk with sliding metal shutter & white label
      const g = makeSubGroup(0, 0.46, 0, -0.16, 0.18, 0);
      addTo(g, new THREE.BoxGeometry(0.76, 0.78, 0.06), makeMat(0x1e293b, 0.48, 0.1), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.42, 0.28, 0.068), makeMat(0xcbd5e1, 0.2, 0.9), -0.04, 0.25, 0);
      addTo(g, new THREE.BoxGeometry(0.1, 0.2, 0.072), makeMat(0x0f172a, 0.5), 0.04, 0.25, 0);
      addTo(g, new THREE.BoxGeometry(0.56, 0.38, 0.066), makeMat(0xf8fafc, 0.78), 0, -0.16, 0);
      addTo(g, new THREE.BoxGeometry(0.52, 0.06, 0.07), makeMat(0xef4444, 0.6), 0, -0.04, 0);
      break;
    }
    case 'wrapping_paper': {
      // Rolled pastel gift wrapping paper tube with red ribbon tie
      const g = makeSubGroup(0, 0.36, 0, 0.12, 0.2, -0.45);
      addTo(g, new THREE.CylinderGeometry(0.15, 0.15, 0.96, 18), makeMat(0xfbcfe8, 0.72), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.11, 0.11, 0.98, 16), makeMat(0x78350f, 0.9), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.156, 0.156, 0.09, 18), makeMat(0xe11d48, 0.58), 0, 0, 0);
      addTo(g, new THREE.TorusGeometry(0.08, 0.024, 6, 14), makeMat(0xe11d48, 0.58), 0.16, 0.05, 0, 0, 0.4, 0.6);
      break;
    }
    case 'mayo_bottle': {
      // Soft creamy-yellow squeeze mayonnaise bottle (stray box removed) with red star-tip cap
      const g = makeSubGroup(0, 0.44, 0, 0, 0.15, 0);
      const body = addTo(g, new THREE.SphereGeometry(0.28, 20, 16), makeMat(0xfef9c3, 0.42), 0, -0.05, 0);
      body.scale.set(0.92, 1.38, 0.62);
      // Thin flush red belt collar at base of neck
      addTo(g, new THREE.CylinderGeometry(0.095, 0.125, 0.11, 16), makeMat(0xdc2626, 0.36), 0, 0.34, 0);
      addTo(g, new THREE.CylinderGeometry(0.064, 0.082, 0.1, 14), makeMat(0xdc2626, 0.36), 0, 0.435, 0);
      // Crisp tiny diamond label on front of bottle
      addTo(g, new THREE.BoxGeometry(0.2, 0.2, 0.014), makeMat(0xef4444, 0.48), 0, -0.04, 0.17, 0, 0, Math.PI / 4);
      break;
    }
    case 'memo_pad': {
      // Thin pastel-yellow sticky-note memo pad with subtle lined edges
      const pageTex = gold ? null : getBookPageEdgeTexture('#fef08a', '#eab308');
      const padEdgeMat = makeMat(0xfef08a, 0.9, 0, pageTex ? { map: pageTex } : undefined);
      const padTopMat = makeMat(0xfef08a, 0.9);
      const padMat = [padEdgeMat, padEdgeMat, padTopMat, padTopMat, padEdgeMat, padEdgeMat];
      const g = makeSubGroup(0, 0.1, 0, 0, 0.24, 0);
      addTo(g, new THREE.BoxGeometry(0.62, 0.075, 0.62), padMat, 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.62, 0.014, 0.12), makeMat(0xfacc15, 0.82), 0, 0.0445, -0.25);
      addTo(g, new THREE.BoxGeometry(0.61, 0.01, 0.61), makeMat(0xfef9c3, 0.9), 0.025, 0.043, 0.01, 0, 0.09, 0);
      break;
    }
    case 'vinyl': {
      // Classic black vinyl LP record peeking out of a square album jacket
      const g = makeSubGroup(0, 0.48, 0, -0.14, 0.14, 0);
      addTo(g, new THREE.BoxGeometry(0.76, 0.76, 0.05), makeMat(0x0f766e, 0.72), -0.14, 0, -0.01);
      addTo(g, new THREE.BoxGeometry(0.46, 0.16, 0.056), makeMat(0xfef3c7, 0.75), -0.22, 0.18, -0.01);
      addTo(g, new THREE.CylinderGeometry(0.35, 0.35, 0.024, 30), makeMat(0x18181b, 0.22, 0.4), 0.18, 0, 0.01, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.12, 0.12, 0.028, 22), makeMat(0xef4444, 0.5), 0.18, 0, 0.01, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.026, 0.026, 0.032, 12), makeMat(0xf8fafc, 0.6), 0.18, 0, 0.01, Math.PI / 2, 0, 0);
      break;
    }
    case 'plastic_bag': {
      // Iconic translucent milky-white U-cut gusseted shopping bag (レジ袋) matching reference image
      const bagMat = makeMat(0xf2f7fb, 0.38, 0.0, { transparent: !gold, opacity: gold ? 1 : 0.78 });
      const g = makeSubGroup(0, 0.42, 0, 0, 0.32, 0);
      g.add(buildShoppingBagMesh(bagMat, castShadow));
      break;
    }
    case 'retort_pouch': {
      // Shiny silver aluminum foil retort curry pouch with crimped edges
      const g = makeSubGroup(0, 0.46, 0, -0.18, 0.14, 0.03);
      addTo(g, new THREE.BoxGeometry(0.68, 0.84, 0.08), makeMat(0xcbd5e1, 0.2, 0.9), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.7, 0.06, 0.09), makeMat(0x94a3b8, 0.24, 0.88), 0, 0.4, 0);
      addTo(g, new THREE.BoxGeometry(0.7, 0.06, 0.09), makeMat(0x94a3b8, 0.24, 0.88), 0, -0.4, 0);
      addTo(g, new THREE.BoxGeometry(0.54, 0.22, 0.092), makeMat(0xf59e0b, 0.48), 0, 0.08, 0);
      break;
    }
    case 'sake_bottle': {
      // Tall emerald-green glass sake / wine bottle (isshobin style)
      const glassMat = makeMat(0x059669, 0.14, 0.08, { transparent: !gold, opacity: gold ? 1 : 0.88 });
      const g = makeSubGroup(0, 0.5, 0, 0, 0.18, 0);
      addTo(g, new THREE.CylinderGeometry(0.22, 0.22, 0.62, 18), glassMat, 0, -0.16, 0);
      addTo(g, new THREE.CylinderGeometry(0.08, 0.22, 0.24, 18), glassMat, 0, 0.27, 0);
      addTo(g, new THREE.CylinderGeometry(0.075, 0.08, 0.26, 16), glassMat, 0, 0.52, 0);
      addTo(g, new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16), makeMat(0xdc2626, 0.4), 0, 0.63, 0);
      addTo(g, new THREE.CylinderGeometry(0.226, 0.226, 0.3, 18), makeMat(0xfef3c7, 0.8), 0, -0.14, 0);
      break;
    }
    case 'phonebook': {
      // Chunky yellow-pages directory with separate covers, spine & lined page edges
      const pageTex = gold ? null : getBookPageEdgeTexture('#fef9c3', '#c8ba7e');
      const pageEdgeMat = makeMat(0xfef9c3, 0.92, 0, pageTex ? { map: pageTex } : undefined);
      const pagePlainMat = makeMat(0xfef9c3, 0.92);
      const pageMat = [pageEdgeMat, pageEdgeMat, pagePlainMat, pagePlainMat, pageEdgeMat, pageEdgeMat];
      const cov = makeMat(0xfacc15, 0.72);
      const g = makeSubGroup(0, 0.08, 0, 0, 0.18, 0);
      addTo(g, new THREE.BoxGeometry(0.68, 0.032, 0.86), cov, 0, 0.016, 0);
      addTo(g, new THREE.BoxGeometry(0.62, 0.316, 0.8), pageMat, 0.02, 0.19, 0);
      addTo(g, new THREE.BoxGeometry(0.68, 0.032, 0.86), cov, 0, 0.364, 0);
      addTo(g, new THREE.BoxGeometry(0.048, 0.38, 0.86), makeMat(0x0f172a, 0.68), -0.32, 0.19, 0);
      addTo(g, new THREE.BoxGeometry(0.42, 0.012, 0.16), makeMat(0x1e293b, 0.7), 0.04, 0.386, -0.12);
      break;
    }
    // --- Dedicated non-burnable (不燃ごみ) models ---
    case 'ac_adapter': {
      // Black boxy wall-wart AC adapter with flat prongs, bundled figure-8 cable & DC barrel plug (matches reference image)
      const g = makeSubGroup(0, 0.24, 0, 0.14, 0.32, 0);
      const bodyMat = makeMat(0x18181b, 0.42, 0.14);
      const cordMat = makeMat(0x111827, 0.36, 0.1);
      const metalMat = makeMat(0xd1d5db, 0.2, 0.94);

      // Rounded rectangular wall-wart block
      const bShape = new THREE.Shape();
      const bw = 0.24, bh = 0.17, br = 0.04;
      bShape.moveTo(-bw + br, -bh);
      bShape.lineTo(bw - br, -bh);
      bShape.quadraticCurveTo(bw, -bh, bw, -bh + br);
      bShape.lineTo(bw, bh - br);
      bShape.quadraticCurveTo(bw, bh, bw - br, bh);
      bShape.lineTo(-bw + br, bh);
      bShape.quadraticCurveTo(-bw, bh, -bw, bh - br);
      bShape.lineTo(-bw, -bh + br);
      bShape.quadraticCurveTo(-bw, -bh, -bw + br, -bh);
      const bodyGeo = new THREE.ExtrudeGeometry(bShape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2,
      });
      bodyGeo.translate(0, 0, -0.13);
      addTo(g, bodyGeo, bodyMat, -0.18, 0.1, 0);

      // Subtle molded grip ribs along right edge of brick
      for (const rz of [-0.08, 0, 0.08]) {
        addTo(g, new THREE.BoxGeometry(0.03, 0.24, 0.018), makeMat(0x27272a, 0.5), 0.04, 0.1, rz);
      }

      // Two flat silver wall prongs with tiny dark hole dots
      for (const pz of [-0.065, 0.065]) {
        addTo(g, new THREE.BoxGeometry(0.18, 0.085, 0.016), metalMat, -0.5, 0.1, pz);
        addTo(g, new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8), makeMat(0x18181b, 0.6), -0.545, 0.1, pz, Math.PI / 2, 0, 0);
      }

      // Ribbed strain relief boot exiting right side
      addTo(g, new THREE.CylinderGeometry(0.032, 0.044, 0.14, 10), cordMat, 0.14, 0.1, 0, 0, 0, -Math.PI / 2);

      // Bundled coiled black cable loops tied cleanly with a center band
      for (const oy of [-0.022, 0, 0.022]) {
        const loop = addTo(g, new THREE.TorusGeometry(0.19, 0.018, 8, 28), cordMat, 0.2, -0.05 + oy, 0.16, Math.PI / 2 + 0.08, 0.15, 0);
        loop.scale.set(1.38, 0.62, 1);
      }
      // Twist tie binding middle of coiled bundle
      addTo(g, new THREE.TorusGeometry(0.065, 0.013, 6, 16), makeMat(0x27272a, 0.45), 0.2, -0.05, 0.16, 0, Math.PI / 2, 0);

      // Free cord lead to DC barrel plug
      const lead = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.21, 0.1, 0),
        new THREE.Vector3(0.42, 0.09, 0.04),
        new THREE.Vector3(0.45, -0.04, 0.16),
        new THREE.Vector3(0.28, -0.08, 0.29),
      ]);
      addTo(g, new THREE.TubeGeometry(lead, 18, 0.018, 8, false), cordMat);

      // DC barrel plug grip collar + silver tip
      const plug = new THREE.Group();
      plug.position.set(0.32, -0.08, 0.34);
      plug.rotation.set(0, -0.45, -0.08);
      addTo(plug, new THREE.CylinderGeometry(0.042, 0.046, 0.15, 12), cordMat, 0, 0, 0, 0, 0, -Math.PI / 2);
      addTo(plug, new THREE.CylinderGeometry(0.026, 0.026, 0.12, 12), metalMat, 0.13, 0, 0, 0, 0, -Math.PI / 2);
      addTo(plug, new THREE.CylinderGeometry(0.027, 0.027, 0.018, 12), cordMat, 0.168, 0, 0, 0, 0, -Math.PI / 2);
      g.add(plug);
      break;
    }
    case 'led_tube': {
      // Cool blue/cyan-tinted glowing LED fluorescent tube (distinctly non-white light!)
      const g = makeSubGroup(0, 0.44, 0, 0.12, 0.18, 0.42);
      const glowMat = makeMat(0xbae6fd, 0.14, 0.0, {
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.78,
      });
      addTo(g, new THREE.CylinderGeometry(0.088, 0.088, 0.98, 20), glowMat, 0, 0, 0);
      // Thin crisp blue LED diffuser core highlight strip
      addTo(g, new THREE.CylinderGeometry(0.091, 0.091, 0.88, 16), makeMat(0x38bdf8, 0.12, 0, { emissive: 0x0284c7, emissiveIntensity: 0.55 }), 0, 0, 0);
      // Brushed aluminum end caps + dual contact pins on both ends
      const capMat = makeMat(0xe2e8f0, 0.22, 0.92);
      for (const s of [-1, 1]) {
        addTo(g, new THREE.CylinderGeometry(0.095, 0.095, 0.12, 18), capMat, 0, s * 0.53, 0);
        for (const px of [-0.036, 0.036]) {
          addTo(g, new THREE.CylinderGeometry(0.013, 0.013, 0.08, 8), makeMat(0x94a3b8, 0.2, 0.92), px, s * 0.62, 0);
        }
      }
      break;
    }
    case 'aluminum_foil': {
      // Shiny silver aluminum foil roll with crinkled silver pulled sheet
      const foilTex = gold ? null : getAluminumFoilTexture();
      const silverFoilMat = makeMat(0xe2e8f0, 0.18, 0.94, foilTex ? { map: foilTex } : undefined);
      const g = makeSubGroup(0, 0.14, 0, 0, 0.24, 0);
      // Roll core cylinder
      addTo(g, new THREE.CylinderGeometry(0.14, 0.14, 0.78, 22), silverFoilMat, -0.06, 0.12, -0.18, 0, 0, Math.PI / 2);
      // Dark cardboard inner tube peek
      addTo(g, new THREE.CylinderGeometry(0.08, 0.08, 0.795, 16), makeMat(0x78716c, 0.9), -0.06, 0.12, -0.18, 0, 0, Math.PI / 2);
      // Pulled crinkled foil sheet extending forward
      addTo(g, new THREE.BoxGeometry(0.76, 0.018, 0.54), silverFoilMat, -0.04, 0.012, 0.1, 0.03, 0.02, 0);
      // Soft crumpled silver corner ball resting beside it
      const ball = addTo(g, new THREE.IcosahedronGeometry(0.17, 1), silverFoilMat, 0.28, 0.14, 0.22);
      ball.scale.set(1.12, 0.85, 0.98);
      break;
    }
    case 'car_navi': {
      // Portable car navigation unit with suction stand and crisp rough map guidance screen
      const naviTex = gold ? null : getCarNaviScreenTexture();
      const g = makeSubGroup(0, 0.1, 0, 0, 0.14, 0);
      // Bezel casing
      addTo(g, new THREE.BoxGeometry(0.92, 0.56, 0.085), makeMat(0x18181b, 0.36, 0.28), 0, 0.44, 0, -0.1, 0, 0);
      // Screen with procedural map guidance CanvasTexture
      addTo(g, new THREE.BoxGeometry(0.8, 0.46, 0.018), makeMat(0xffffff, 0.18, 0.05, naviTex ? { map: naviTex, emissiveMap: naviTex, emissive: 0xffffff, emissiveIntensity: 0.4 } : undefined), 0, 0.445, 0.044, -0.1, 0, 0);
      // Tiny silver bottom accent strip
      addTo(g, new THREE.BoxGeometry(0.16, 0.018, 0.012), makeMat(0x94a3b8, 0.25, 0.85), 0, 0.18, 0.068, -0.1, 0, 0);
      // Neck arm & round suction-cup mount base
      addTo(g, new THREE.CylinderGeometry(0.055, 0.065, 0.22, 12), makeMat(0x27272a, 0.48), 0, 0.14, -0.06, 0.28, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.18, 0.24, 0.07, 20), makeMat(0x111827, 0.65), 0, 0.035, -0.04);
      break;
    }
    case 'metal_kairo': {
      // Brushed brass/gold catalytic pocket hand warmer matching reference image (rounded rectangle + peacock-fan vents + top slots)
      const kairoTex = gold ? null : getMetalKairoTexture();
      const brassMat = makeMat(0xd4bf63, 0.24, 0.88, kairoTex ? { map: kairoTex } : undefined);
      const brassPlain = makeMat(0xcbb352, 0.24, 0.9);
      const darkVent = makeMat(0x1f1907, 0.72);
      const g = makeSubGroup(0, 0.46, 0, -0.06, 0.22, 0);

      // Rounded cushion-shaped vertical body silhouette
      const shape = new THREE.Shape();
      const w = 0.3, h = 0.44, r = 0.12;
      shape.moveTo(-w + r, -h);
      shape.lineTo(w - r, -h);
      shape.quadraticCurveTo(w, -h, w, -h + r);
      shape.lineTo(w, h - r);
      shape.quadraticCurveTo(w, h, w - r, h);
      shape.lineTo(-w + r, h);
      shape.quadraticCurveTo(-w, h, -w, h - r);
      shape.lineTo(-w, -h + r);
      shape.quadraticCurveTo(-w, -h, -w + r, -h);

      const bodyGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 3,
      });
      bodyGeo.translate(0, 0, -0.08);
      // Normalize UVs across front/back faces so brushed brass + peacock-fan pattern maps neatly!
      const posAttr = bodyGeo.attributes.position;
      const uvAttr = bodyGeo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const px = posAttr.getX(i);
        const py = posAttr.getY(i);
        uvAttr.setXY(i, (px + w + 0.025) / ((w + 0.025) * 2), (py + h + 0.025) / ((h + 0.025) * 2));
      }
      uvAttr.needsUpdate = true;

      addTo(g, bodyGeo, [brassMat, brassPlain], 0, 0, 0);
      // Top exhaust slots matching reference image
      for (const sx of [-0.15, -0.05, 0.05, 0.15]) {
        addTo(g, new THREE.BoxGeometry(0.068, 0.016, 0.026), darkVent, sx, h + 0.025, 0);
      }
      break;
    }
    case 'broken_glass': {
      // Shattered emerald glass bottle with a continuous organically fractured upper wall (high connected shoulder + deep jagged notches)
      const glassMat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0x34d399,
            roughness: 0.09,
            metalness: 0.05,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.82,
            side: THREE.DoubleSide,
          });
      const shardMat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0x6ee7b7,
            roughness: 0.08,
            metalness: 0.08,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.78,
            side: THREE.DoubleSide,
          });
      const g = makeSubGroup(0, 0.06, 0, 0, 0.35, 0);

      // Continuous custom cylindrical bottle wall whose upper break curve rises organically to a shoulder/neck curve on one side
      const segs = 36;
      const rBase = 0.26;
      const breakHeights = (t: number): number => {
        // Broad connected shoulder lobe + asymmetric jagged chips
        const ang = t * Math.PI * 2;
        const lobe = 0.46 + 0.17 * Math.sin(ang + 0.4) + 0.07 * Math.cos(ang * 2 - 0.8);
        const jag =
          0.055 * Math.sin(ang * 5 + 0.3) +
          0.038 * Math.cos(ang * 9 - 0.5) +
          0.024 * Math.sin(ang * 13 + 1.2);
        return Math.max(0.24, Math.min(0.76, lobe + jag));
      };
      // Build continuous outer fractured wall geometry (bottom ring -> mid ring curving in near high shoulder -> irregular jagged rim)
      const positions: number[] = [];
      const indices: number[] = [];
      const rows = 4;
      for (let r = 0; r <= rows; r++) {
        const f = r / rows;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const ang = t * Math.PI * 2;
          const topH = breakHeights(t);
          const y = f * topH;
          // Bottle gently curves inward toward neck above y = 0.48 so the connected upper glass reads like a real bottle shoulder!
          const neckFactor = y > 0.48 ? Math.min(1, (y - 0.48) / 0.34) : 0;
          const rad = rBase * (1 - 0.36 * neckFactor * neckFactor);
          positions.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        }
      }
      const stride = segs + 1;
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < segs; i++) {
          const a = r * stride + i;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      const wallGeo = new THREE.BufferGeometry();
      wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      wallGeo.setIndex(indices);
      wallGeo.computeVertexNormals();
      addTo(g, wallGeo, glassMat, 0, 0, 0);

      // Solid glass bottom disc
      addTo(g, new THREE.CylinderGeometry(rBase, rBase * 0.96, 0.045, segs), glassMat, 0, 0.022, 0);

      // Partial torn paper label cleanly clear of wall
      addTo(g, new THREE.CylinderGeometry(rBase + 0.006, rBase + 0.006, 0.16, 20, 1, true, 0.4, Math.PI * 1.15), makeMat(0xfef3c7, 0.84, 0, { side: THREE.DoubleSide }), 0, 0.18, 0);

      // Varied organic broken glass pieces resting on the floor around the bottle
      const scattered: Array<[number, number, number, number, number, number]> = [
        [0.37, 0.015, 0.18, 0.4, 0.2, 0.11],
        [-0.31, 0.015, 0.27, 1.3, 0.15, 0.1],
        [0.12, 0.015, 0.41, 2.2, 0.23, 0.12],
      ];
      for (const [fx, fy, fz, ry, w, h] of scattered) {
        const fShape = new THREE.Shape();
        fShape.moveTo(-w * 0.7, -h * 0.5);
        fShape.lineTo(w * 0.6, -h * 0.65);
        fShape.lineTo(w * 0.9, h * 0.15);
        fShape.lineTo(-w * 0.15, h * 0.85);
        fShape.closePath();
        const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.016, bevelEnabled: false });
        fGeo.rotateX(-Math.PI / 2);
        addTo(g, fGeo, shardMat, fx, fy, fz, 0, ry, 0);
      }
      break;
    }
    case 'metal_pen': {
      // Sleek brushed-steel & chrome metallic mechanical pencil / pen with knurled grip & shiny sheen
      const g = makeSubGroup(0, 0.46, 0, 0.15, 0.12, -0.6);
      const chromeMat = makeMat(0xe2e8f0, 0.14, 0.96);
      const steelMat = makeMat(0x94a3b8, 0.2, 0.94);
      const knurlDark = makeMat(0x475569, 0.34, 0.88);
      addTo(g, new THREE.CylinderGeometry(0.056, 0.056, 0.72, 12), steelMat, 0, 0, 0);
      // Knurled grip sleeve + dark metallic grooves
      addTo(g, new THREE.CylinderGeometry(0.06, 0.06, 0.24, 16), chromeMat, 0, -0.16, 0);
      for (const gy of [-0.24, -0.19, -0.14, -0.09]) {
        addTo(g, new THREE.CylinderGeometry(0.062, 0.062, 0.016, 16), knurlDark, 0, gy, 0);
      }
      addTo(g, new THREE.ConeGeometry(0.058, 0.17, 14), chromeMat, 0, -0.445, 0, Math.PI, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), makeMat(0x1e293b, 0.3, 0.8), 0, -0.555, 0);
      addTo(g, new THREE.CylinderGeometry(0.04, 0.04, 0.12, 12), chromeMat, 0, 0.42, 0);
      addTo(g, new THREE.BoxGeometry(0.024, 0.3, 0.024), chromeMat, 0.07, 0.2, 0);
      break;
    }
    case 'music_player': {
      // Compact brushed silver & blue portable music player with click-wheel
      const g = makeSubGroup(0, 0.46, 0, -0.12, 0.2, 0);
      addTo(g, new THREE.BoxGeometry(0.46, 0.76, 0.09), makeMat(0xcbd5e1, 0.24, 0.86), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.38, 0.28, 0.02), makeMat(0x38bdf8, 0.15, 0.1, { emissive: 0x0284c7, emissiveIntensity: 0.35 }), 0, 0.18, 0.046);
      addTo(g, new THREE.CylinderGeometry(0.15, 0.15, 0.022, 22), makeMat(0xf8fafc, 0.35), 0, -0.16, 0.046, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.055, 0.055, 0.026, 16), makeMat(0x94a3b8, 0.3, 0.8), 0, -0.16, 0.048, Math.PI / 2, 0, 0);
      break;
    }
    case 'game_handheld': {
      // Retro horizontal handheld game console with screen, D-pad & colorful A/B buttons
      const g = makeSubGroup(0, 0.36, 0, -0.16, 0.14, 0);
      addTo(g, new THREE.BoxGeometry(0.96, 0.46, 0.12), makeMat(0x6366f1, 0.38, 0.15), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.48, 0.34, 0.022), makeMat(0x0f172a, 0.2), 0, 0.02, 0.062);
      addTo(g, new THREE.BoxGeometry(0.42, 0.28, 0.014), makeMat(0x38bdf8, 0.16, 0.05, { emissive: 0x0284c7, emissiveIntensity: 0.32 }), 0, 0.02, 0.07);
      // Left D-pad
      addTo(g, new THREE.BoxGeometry(0.15, 0.05, 0.03), makeMat(0x1e293b, 0.45), -0.35, 0.02, 0.07);
      addTo(g, new THREE.BoxGeometry(0.05, 0.15, 0.03), makeMat(0x1e293b, 0.45), -0.35, 0.02, 0.07);
      // Right A/B buttons
      addTo(g, new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12), makeMat(0xef4444, 0.35), 0.38, 0.05, 0.07, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12), makeMat(0xfacc15, 0.35), 0.3, -0.03, 0.07, Math.PI / 2, 0, 0);
      break;
    }
    case 'flip_phone': {
      // Classic opened Japanese flip phone (ガラケー)
      const g = makeSubGroup(0, 0.18, 0, 0, 0.32, 0);
      const body = makeMat(0xe2e8f0, 0.32, 0.55);
      // Lower keypad half
      addTo(g, new THREE.BoxGeometry(0.38, 0.08, 0.5), body, 0, 0, 0.12, 0.15, 0, 0);
      for (let r = 0; r < 3; r++) {
        for (let c = -1; c <= 1; c++) {
          addTo(g, new THREE.BoxGeometry(0.085, 0.018, 0.055), makeMat(0x94a3b8, 0.4), c * 0.105, 0.048, 0.02 + r * 0.1, 0.15, 0, 0);
        }
      }
      // Hinge cylinder
      addTo(g, new THREE.CylinderGeometry(0.048, 0.048, 0.39, 12), makeMat(0x64748b, 0.3, 0.78), 0, 0.05, -0.14, 0, 0, Math.PI / 2);
      // Upper hinged display flip
      const top = new THREE.Group();
      top.position.set(0, 0.05, -0.14);
      top.rotation.x = -0.35;
      addTo(top, new THREE.BoxGeometry(0.38, 0.5, 0.07), body, 0, 0.25, 0);
      addTo(top, new THREE.BoxGeometry(0.3, 0.36, 0.016), makeMat(0x38bdf8, 0.14, 0.1, { emissive: 0x0ea5e9, emissiveIntensity: 0.35 }), 0, 0.26, 0.036);
      g.add(top);
      break;
    }
    case 'camera': {
      // Compact digital camera with telescopic lens barrel & flash
      const g = makeSubGroup(0, 0.34, 0, -0.05, 0.28, 0);
      addTo(g, new THREE.BoxGeometry(0.86, 0.5, 0.24), makeMat(0x334155, 0.34, 0.65), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.2, 0.22, 0.22, 22), makeMat(0x18181b, 0.32, 0.5), 0.06, -0.02, 0.18, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.15, 0.15, 0.04, 20), makeMat(0x0ea5e9, 0.08, 0.8, { emissive: 0x0369a1, emissiveIntensity: 0.25 }), 0.06, -0.02, 0.28, Math.PI / 2, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.16, 0.07, 0.02), makeMat(0xfef9c3, 0.2), -0.26, 0.16, 0.122);
      addTo(g, new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), makeMat(0xcbd5e1, 0.2, 0.9), -0.28, 0.27, 0);
      break;
    }
    case 'electronic_dict': {
      // Opened clamshell silver/white electronic dictionary
      const g = makeSubGroup(0, 0.16, 0, 0, 0.28, 0);
      const shell = makeMat(0xf1f5f9, 0.36, 0.35);
      addTo(g, new THREE.BoxGeometry(0.82, 0.08, 0.54), shell, 0, 0, 0.12);
      addTo(g, new THREE.BoxGeometry(0.7, 0.018, 0.38), makeMat(0xcbd5e1, 0.65), 0, 0.045, 0.14);
      const lid = new THREE.Group();
      lid.position.set(0, 0.04, -0.15);
      lid.rotation.x = -0.35;
      addTo(lid, new THREE.BoxGeometry(0.82, 0.48, 0.06), shell, 0, 0.24, 0);
      addTo(lid, new THREE.BoxGeometry(0.7, 0.36, 0.016), makeMat(0xbae6fd, 0.2, 0.1, { emissive: 0x38bdf8, emissiveIntensity: 0.2 }), 0, 0.25, 0.032);
      g.add(lid);
      break;
    }
    case 'calculator': {
      // Tilted desktop calculator with angled LCD screen & colorful raised buttons
      const g = makeSubGroup(0, 0.14, 0, -0.18, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.62, 0.1, 0.84), makeMat(0x334155, 0.42, 0.22), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.52, 0.04, 0.18), makeMat(0x94a3b8, 0.25), 0, 0.065, -0.26, 0.22, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.46, 0.014, 0.12), makeMat(0xcbd5e1, 0.2, 0, { emissive: 0x475569, emissiveIntensity: 0.12 }), 0, 0.088, -0.26, 0.22, 0, 0);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const isAccent = c === 3 && r === 3;
          const isOp = c === 3 || r === 0;
          addTo(
            g,
            new THREE.BoxGeometry(0.1, 0.045, 0.1),
            makeMat(isAccent ? 0xf97316 : isOp ? 0x64748b : 0xf8fafc, 0.45),
            -0.18 + c * 0.12,
            0.065,
            -0.02 + r * 0.12,
          );
        }
      }
      break;
    }
    case 'camcorder': {
      // Vertical handheld pocket gimbal camera on mini tripod stand (inspired by reference image, no brand logos)
      const camTex = gold ? null : getPocketCamScreenTexture();
      const bodyMat = makeMat(0x1f2937, 0.4, 0.35);
      const darkMat = makeMat(0x111827, 0.45, 0.28);
      const g = makeSubGroup(0, 0.06, 0, 0, 0.24, 0);

      // 3 splayed mini tripod legs grounded cleanly
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.52;
        const legPivot = new THREE.Group();
        legPivot.position.set(0, 0.12, 0);
        legPivot.rotation.y = a;
        addTo(legPivot, new THREE.BoxGeometry(0.065, 0.036, 0.32), darkMat, 0, -0.05, 0.14, 0.42, 0, 0);
        g.add(legPivot);
      }
      // Tripod collar
      addTo(g, new THREE.CylinderGeometry(0.065, 0.06, 0.06, 16), bodyMat, 0, 0.14, 0);
      // Lower battery handle extension
      addTo(g, new THREE.BoxGeometry(0.14, 0.28, 0.12), bodyMat, 0, 0.3, 0);
      // Upper camera grip shaft
      addTo(g, new THREE.BoxGeometry(0.15, 0.36, 0.125), darkMat, 0, 0.62, 0);
      // Tiny joystick + red REC button on front face
      addTo(g, new THREE.CylinderGeometry(0.025, 0.028, 0.028, 12), makeMat(0x374151, 0.4), -0.03, 0.56, 0.072, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), makeMat(0xef4444, 0.35), 0.032, 0.56, 0.072, Math.PI / 2, 0, 0);
      // Rotatable landscape LCD viewfinder screen
      addTo(g, new THREE.BoxGeometry(0.28, 0.18, 0.03), darkMat, 0, 0.72, 0.076);
      addTo(
        g,
        new THREE.BoxGeometry(0.24, 0.14, 0.012),
        makeMat(0xffffff, 0.16, 0.05, camTex ? { map: camTex, emissiveMap: camTex, emissive: 0xffffff, emissiveIntensity: 0.36 } : undefined),
        0,
        0.72,
        0.094,
      );
      // Gimbal neck & curved L-arm yoke
      addTo(g, new THREE.CylinderGeometry(0.052, 0.06, 0.07, 16), bodyMat, 0, 0.835, 0);
      addTo(g, new THREE.BoxGeometry(0.055, 0.14, 0.06), bodyMat, 0.06, 0.91, -0.02, 0, 0, -0.22);
      // Rounded compact gimbal camera head + glossy glass lens
      addTo(g, new THREE.BoxGeometry(0.18, 0.125, 0.14), bodyMat, 0, 0.99, 0.01);
      addTo(g, new THREE.CylinderGeometry(0.048, 0.05, 0.03, 18), makeMat(0x09090b, 0.25), 0, 0.99, 0.082, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.034, 0.034, 0.016, 16), makeMat(0x38bdf8, 0.08, 0.85, { emissive: 0x0369a1, emissiveIntensity: 0.22 }), 0, 0.99, 0.096, Math.PI / 2, 0, 0);
      break;
    }
    case 'metal_oil_can': {
      // Stained metal/glass cooking oil bottle with strictly non-overlapping body segments
      const g = makeSubGroup(0, 0.42, 0, 0, 0.22, 0);
      addTo(g, new THREE.CylinderGeometry(0.24, 0.24, 0.21, 18), makeMat(0x94a3b8, 0.3, 0.85), 0, -0.275, 0);
      addTo(g, new THREE.CylinderGeometry(0.24, 0.24, 0.26, 18), makeMat(0xb45309, 0.72), 0, -0.04, 0);
      addTo(g, new THREE.CylinderGeometry(0.24, 0.24, 0.17, 18), makeMat(0x94a3b8, 0.3, 0.85), 0, 0.175, 0);
      addTo(g, new THREE.CylinderGeometry(0.075, 0.24, 0.14, 18), makeMat(0x94a3b8, 0.28, 0.88), 0, 0.33, 0);
      addTo(g, new THREE.CylinderGeometry(0.065, 0.065, 0.12, 12), makeMat(0xdc2626, 0.48), 0, 0.44, 0);
      break;
    }
    case 'itto_can': {
      // Iconic square 18L Japanese silver steel itto-kan with bail handle & spout cap
      const steel = makeMat(0xcbd5e1, 0.22, 0.92);
      const g = makeSubGroup(0, 0.44, 0, 0, 0.28, 0);
      addTo(g, new THREE.BoxGeometry(0.58, 0.82, 0.58), steel, 0, 0, 0);
      // Recessed crimped rim lines
      addTo(g, new THREE.BoxGeometry(0.61, 0.045, 0.61), makeMat(0x94a3b8, 0.24, 0.9), 0, 0.39, 0);
      addTo(g, new THREE.BoxGeometry(0.61, 0.045, 0.61), makeMat(0x94a3b8, 0.24, 0.9), 0, -0.39, 0);
      // Corner pouring spout cap
      addTo(g, new THREE.CylinderGeometry(0.075, 0.085, 0.08, 12), makeMat(0xdc2626, 0.4), 0.16, 0.44, 0.16);
      // Wire handle across top
      addTo(g, new THREE.TorusGeometry(0.18, 0.018, 8, 16, Math.PI), makeMat(0x64748b, 0.28, 0.88), -0.06, 0.42, -0.06);
      break;
    }
    case 'power_strip': {
      // White multi-outlet power strip with red power switch & trailing black cord
      const g = makeSubGroup(0, 0.12, 0, 0, 0.24, 0);
      addTo(g, new THREE.BoxGeometry(0.92, 0.14, 0.26), makeMat(0xf8fafc, 0.36), 0, 0, 0);
      // 4 dark dual-slot AC outlets
      for (const ox of [-0.32, -0.14, 0.04, 0.22]) {
        addTo(g, new THREE.BoxGeometry(0.022, 0.015, 0.075), makeMat(0x1e293b, 0.7), ox - 0.03, 0.074, 0);
        addTo(g, new THREE.BoxGeometry(0.022, 0.015, 0.075), makeMat(0x1e293b, 0.7), ox + 0.03, 0.074, 0);
      }
      // Glowing red rocker switch
      addTo(g, new THREE.BoxGeometry(0.08, 0.04, 0.08), makeMat(0xef4444, 0.3, 0, { emissive: 0xdc2626, emissiveIntensity: 0.4 }), 0.36, 0.075, 0);
      // Trailing curved cord
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.46, 0, 0),
        new THREE.Vector3(-0.58, -0.04, 0.16),
        new THREE.Vector3(-0.34, -0.05, 0.34),
      ]);
      addTo(g, new THREE.TubeGeometry(c, 16, 0.022, 8, false), makeMat(0x334155, 0.55));
      break;
    }
    case 'disposable_kairo': {
      // Soft off-white puffy disposable heat pack pouch with warm orange accents
      const g = makeSubGroup(0, 0.12, 0, 0, 0.22, 0);
      const pouch = addTo(g, new THREE.SphereGeometry(0.36, 16, 12), makeMat(0xf8fafc, 0.92), 0, 0, 0);
      pouch.scale.set(1.24, 0.22, 0.88);
      addTo(g, new THREE.BoxGeometry(0.76, 0.025, 0.56), makeMat(0xfef3c7, 0.9), 0, -0.01, 0);
      addTo(g, new THREE.BoxGeometry(0.46, 0.018, 0.12), makeMat(0xf97316, 0.78), 0, 0.068, 0);
      break;
    }
    case 'razor': {
      // T-shaped disposable safety razor with dual gleaming blades
      const g = makeSubGroup(0, 0.44, 0, 0.16, 0.25, -0.45);
      addTo(g, new THREE.CylinderGeometry(0.036, 0.042, 0.74, 12), makeMat(0x0d9488, 0.38), 0, -0.06, 0);
      addTo(g, new THREE.BoxGeometry(0.42, 0.12, 0.09), makeMat(0xf8fafc, 0.36), 0, 0.34, 0.04, 0.25, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.36, 0.018, 0.022), makeMat(0xe2e8f0, 0.14, 0.96), 0, 0.37, 0.088, 0.25, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.36, 0.018, 0.022), makeMat(0xe2e8f0, 0.14, 0.96), 0, 0.32, 0.096, 0.25, 0, 0);
      break;
    }
    case 'glass_vase': {
      // Clear sky-tinted decorative glass vase/tumbler with thick base
      const mat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0xbae6fd,
            roughness: 0.08,
            metalness: 0.04,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.74,
            side: THREE.DoubleSide,
          });
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.24, 0),
        new THREE.Vector2(0.32, 0.32),
        new THREE.Vector2(0.18, 0.62),
        new THREE.Vector2(0.24, 0.84),
      ];
      add(new THREE.LatheGeometry(pts, 18), mat, 0, 0.06, 0);
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 18), mat, 0, 0.09, 0);
      break;
    }
    case 'medicine_bottle': {
      // Small amber-brown glass medicine bottle with white label & ribbed cap
      const amber = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0x92400e,
            roughness: 0.14,
            metalness: 0.04,
            clearcoat: 0.95,
            transparent: true,
            opacity: 0.88,
          });
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 18), amber, 0, 0.13, 0);
      add(new THREE.CylinderGeometry(0.248, 0.248, 0.28, 18), makeMat(0xf8fafc, 0.82), 0, 0.34, 0);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 18), amber, 0, 0.55, 0);
      add(new THREE.CylinderGeometry(0.14, 0.24, 0.14, 18), amber, 0, 0.69, 0);
      add(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 18), makeMat(0xf8fafc, 0.45), 0, 0.8, 0);
      add(new THREE.BoxGeometry(0.18, 0.04, 0.012), makeMat(0x2563eb, 0.6), 0, 0.38, 0.252);
      break;
    }
    case 'cosmetic_bottle': {
      // Frosted rose-pink glass cosmetic/serum bottle with gold collar & cap
      const rose = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0xf9a8d4,
            roughness: 0.34,
            metalness: 0.05,
            clearcoat: 0.6,
            transparent: true,
            opacity: 0.86,
          });
      add(new THREE.BoxGeometry(0.42, 0.56, 0.3), rose, 0, 0.34, 0);
      add(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 16), makeMat(0xfbbf24, 0.22, 0.9), 0, 0.67, 0);
      add(new THREE.BoxGeometry(0.24, 0.2, 0.22), makeMat(0xfef3c7, 0.26, 0.4), 0, 0.82, 0);
      break;
    }
    case 'ceramic_dish': {
      // Cream glazed ceramic plate & rice bowl with indigo rim stripe
      const ceramic = makeMat(0xf8fafc, 0.24, 0.04);
      const indigo = makeMat(0x1d4ed8, 0.3);
      add(new THREE.CylinderGeometry(0.46, 0.32, 0.08, 22), ceramic, -0.06, 0.12, 0);
      add(new THREE.TorusGeometry(0.44, 0.018, 8, 24), indigo, -0.06, 0.16, 0, Math.PI / 2, 0, 0);
      // Nested rice bowl
      add(new THREE.CylinderGeometry(0.26, 0.14, 0.22, 20), ceramic, 0.08, 0.28, -0.02);
      add(new THREE.TorusGeometry(0.255, 0.016, 8, 22), indigo, 0.08, 0.385, -0.02, Math.PI / 2, 0, 0);
      break;
    }
    case 'thermometer': {
      // Smoothly rounded pill-shaped digital clinical thermometer with soft bevels & tapered silver tip
      const g = makeSubGroup(0, 0.18, 0, 0.08, 0.24, -0.18);
      const tShape = new THREE.Shape();
      tShape.moveTo(-0.34, -0.09);
      tShape.lineTo(0.14, -0.075);
      tShape.quadraticCurveTo(0.32, -0.05, 0.34, -0.025);
      tShape.quadraticCurveTo(0.36, 0, 0.34, 0.025);
      tShape.quadraticCurveTo(0.32, 0.05, 0.14, 0.075);
      tShape.lineTo(-0.34, 0.09);
      tShape.quadraticCurveTo(-0.46, 0.09, -0.46, 0);
      tShape.quadraticCurveTo(-0.46, -0.09, -0.34, -0.09);
      const bodyGeo = new THREE.ExtrudeGeometry(tShape, {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.026,
        bevelSize: 0.018,
        bevelSegments: 3,
      });
      bodyGeo.rotateX(-Math.PI / 2);
      bodyGeo.translate(0, -0.03, 0);
      addTo(g, bodyGeo, makeMat(0xf8fafc, 0.28), 0, 0, 0);
      // Rounded metallic sensor tip
      addTo(g, new THREE.CapsuleGeometry(0.03, 0.12, 6, 12), makeMat(0xcbd5e1, 0.16, 0.94), 0.41, 0, 0, 0, 0, Math.PI / 2);
      // Recessed LCD display & rounded blue button
      addTo(g, new THREE.BoxGeometry(0.22, 0.014, 0.082), makeMat(0x64748b, 0.2), -0.08, 0.054, 0);
      addTo(g, new THREE.CylinderGeometry(0.034, 0.034, 0.018, 16), makeMat(0x0ea5e9, 0.34), -0.31, 0.054, 0);
      break;
    }
    case 'coin_battery': {
      // Flat gleaming silver lithium coin cell (CR2032) with crimp ring & + cross relief
      const silver = makeMat(0xe2e8f0, 0.16, 0.96);
      add(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 26), silver, 0, 0.14, 0);
      add(new THREE.TorusGeometry(0.31, 0.022, 8, 26), makeMat(0x94a3b8, 0.22, 0.92), 0, 0.2, 0, Math.PI / 2, 0, 0);
      add(new THREE.BoxGeometry(0.16, 0.015, 0.035), makeMat(0x64748b, 0.28, 0.85), 0, 0.205, 0);
      add(new THREE.BoxGeometry(0.035, 0.015, 0.16), makeMat(0x64748b, 0.28, 0.85), 0, 0.205, 0);
      break;
    }
    case 'landline_phone': {
      // Classic cream/slate corded desk telephone with centered keypad (well clear of outer edge!) & handset
      const g = makeSubGroup(0, 0.1, 0, 0, 0.2, 0);
      addTo(g, new THREE.BoxGeometry(0.72, 0.22, 0.62), makeMat(0xf1f5f9, 0.42), 0, 0.11, 0);
      // Centered 3×3 button grid nicely inset between handset cradle and front edge
      for (let r = 0; r < 3; r++) {
        for (let c = -1; c <= 1; c++) {
          addTo(g, new THREE.BoxGeometry(0.082, 0.03, 0.072), makeMat(0x475569, 0.48), c * 0.118, 0.23, -0.01 + r * 0.095);
        }
      }
      // Handset resting across rear cradle
      addTo(g, new THREE.CylinderGeometry(0.075, 0.075, 0.72, 14), makeMat(0x334155, 0.38), 0, 0.34, -0.18, 0, 0, Math.PI / 2);
      addTo(g, new THREE.SphereGeometry(0.1, 12, 10), makeMat(0x334155, 0.38), -0.34, 0.3, -0.18);
      addTo(g, new THREE.SphereGeometry(0.1, 12, 10), makeMat(0x334155, 0.38), 0.34, 0.3, -0.18);
      break;
    }
    case 'toaster': {
      // Warm crimson-red retro 2-slice pop-up toaster with chrome base trim & dark bread slots
      const g = makeSubGroup(0, 0.08, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.74, 0.46, 0.46), makeMat(0xdc2626, 0.28, 0.32), 0, 0.29, 0);
      addTo(g, new THREE.BoxGeometry(0.76, 0.06, 0.48), makeMat(0xe2e8f0, 0.18, 0.92), 0, 0.04, 0);
      addTo(g, new THREE.BoxGeometry(0.46, 0.03, 0.075), makeMat(0x0f172a, 0.7), 0, 0.526, -0.09);
      addTo(g, new THREE.BoxGeometry(0.46, 0.03, 0.075), makeMat(0x0f172a, 0.7), 0, 0.526, 0.09);
      // Side push lever & dial knob
      addTo(g, new THREE.BoxGeometry(0.08, 0.05, 0.14), makeMat(0x1e293b, 0.4), 0.4, 0.36, 0);
      addTo(g, new THREE.CylinderGeometry(0.055, 0.055, 0.05, 14), makeMat(0x1e293b, 0.4), 0.39, 0.17, 0.12, 0, 0, Math.PI / 2);
      break;
    }
    case 'paint_can': {
      // Steel paint tin with strictly non-overlapping red band, lid rim & wire bail handle
      const steel = makeMat(0xcbd5e1, 0.22, 0.92);
      add(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 22), steel, 0, 0.11, 0);
      add(new THREE.CylinderGeometry(0.32, 0.32, 0.34, 22), makeMat(0xef4444, 0.48), 0, 0.34, 0);
      add(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 22), steel, 0, 0.58, 0);
      add(new THREE.CylinderGeometry(0.335, 0.335, 0.05, 22), steel, 0, 0.675, 0);
      add(new THREE.CylinderGeometry(0.27, 0.27, 0.025, 20), makeMat(0xfacc15, 0.35), 0, 0.712, 0);
      add(new THREE.TorusGeometry(0.34, 0.018, 8, 22, Math.PI), makeMat(0x64748b, 0.28, 0.9), 0, 0.62, 0, 0.45, 0, 0);
      break;
    }
    case 'pot': {
      // Deep stainless-steel double-handled soup pot with domed lid
      const steel = makeMat(0xcbd5e1, 0.22, 0.9);
      add(new THREE.CylinderGeometry(0.38, 0.35, 0.38, 22), steel, 0, 0.26, 0);
      add(new THREE.TorusGeometry(0.38, 0.02, 8, 22), makeMat(0x94a3b8, 0.24, 0.92), 0, 0.45, 0, Math.PI / 2, 0, 0);
      // Domed lid + black top knob
      add(new THREE.SphereGeometry(0.37, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 0.44, 0).scale.set(1, 0.34, 1);
      add(new THREE.CylinderGeometry(0.065, 0.055, 0.075, 14), makeMat(0x1e293b, 0.55), 0, 0.59, 0);
      // Side loop handles
      for (const sx of [-1, 1]) {
        add(new THREE.TorusGeometry(0.085, 0.022, 8, 14), makeMat(0x1e293b, 0.55), sx * 0.43, 0.34, 0, Math.PI / 2, 0, 0);
      }
      break;
    }
    case 'ashtray': {
      // Heavy round smoked-glass/ceramic thick-rimmed ashtray with cigarette notches
      const mat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0x475569,
            roughness: 0.14,
            metalness: 0.08,
            clearcoat: 0.9,
            transparent: true,
            opacity: 0.85,
          });
      add(new THREE.CylinderGeometry(0.38, 0.34, 0.18, 24), mat, 0, 0.16, 0);
      add(new THREE.CylinderGeometry(0.28, 0.26, 0.08, 22), makeMat(0x1e293b, 0.85), 0, 0.23, 0);
      for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        add(new THREE.BoxGeometry(0.11, 0.06, 0.055), makeMat(0x0f172a, 0.8), Math.cos(ang) * 0.34, 0.25, Math.sin(ang) * 0.34, 0, -ang, 0);
      }
      break;
    }
    case 'sewing_needle': {
      // Trio of gleaming silver sewing needles stuck neatly into a small red pincushion
      add(new THREE.SphereGeometry(0.26, 16, 12), makeMat(0xdc2626, 0.9), 0, 0.2, 0).scale.set(1.15, 0.65, 1.15);
      add(new THREE.CylinderGeometry(0.24, 0.21, 0.12, 18), makeMat(0x78350f, 0.72), 0, 0.08, 0);
      const steel = makeMat(0xe2e8f0, 0.14, 0.96);
      const pins: Array<[number, number, number, number]> = [
        [-0.08, 0.38, 0.02, 0.32],
        [0.06, 0.42, -0.05, -0.26],
        [0.0, 0.44, 0.08, 0.12],
      ];
      for (const [px, py, pz, rz] of pins) {
        add(new THREE.CylinderGeometry(0.015, 0.008, 0.56, 8), steel, px, py, pz, 0.1, 0, rz);
      }
      break;
    }
    case 'wire_hanger': {
      // Thin gleaming silver twisted wire clothes hanger with hook
      const wire = makeMat(0xcbd5e1, 0.2, 0.94);
      const g = makeSubGroup(0, 0.42, 0, -0.14, 0.15, 0);
      addTo(g, new THREE.CylinderGeometry(0.014, 0.014, 0.88, 8), wire, 0, -0.16, 0, 0, 0, Math.PI / 2);
      addTo(g, new THREE.CylinderGeometry(0.014, 0.014, 0.48, 8), wire, -0.22, -0.03, 0, 0, 0, -1.0);
      addTo(g, new THREE.CylinderGeometry(0.014, 0.014, 0.48, 8), wire, 0.22, -0.03, 0, 0, 0, 1.0);
      addTo(g, new THREE.TorusGeometry(0.085, 0.014, 8, 16, Math.PI * 1.35), wire, 0, 0.24, 0, 0, 0, -0.25);
      break;
    }
    case 'glass_cup': {
      // Clear pale-aqua drinking glass tumbler with thick solid base
      const mat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0xdcfce7,
            roughness: 0.08,
            metalness: 0.04,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
          });
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.22, 0),
        new THREE.Vector2(0.27, 0.62),
      ];
      add(new THREE.LatheGeometry(pts, 20), mat, 0, 0.08, 0);
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 20), mat, 0, 0.115, 0);
      break;
    }
    case 'kettle_pot': {
      // Matte cool-gray rounded electric kettle pot inspired by reference image (tapered cylinder, C-handle, water-level window, glowing orange LED)
      const bodyMat = makeMat(0x9ca3af, 0.56, 0.08);
      const lidMat = makeMat(0xa8b0ba, 0.52, 0.06);
      const g = makeSubGroup(0, 0.08, 0, 0, 0.25, 0);

      // Rounded slightly tapered cylindrical body + base ring seam
      addTo(g, new THREE.CylinderGeometry(0.285, 0.315, 0.09, 28), lidMat, 0, 0.045, 0);
      addTo(g, new THREE.CylinderGeometry(0.28, 0.305, 0.56, 28), bodyMat, 0, 0.37, 0);
      // Flat circular lid with subtle recessed latch tabs
      addTo(g, new THREE.CylinderGeometry(0.276, 0.28, 0.042, 28), lidMat, 0, 0.67, 0);
      addTo(g, new THREE.BoxGeometry(0.16, 0.016, 0.08), makeMat(0x6b7280, 0.55), 0, 0.695, 0.11);
      addTo(g, new THREE.BoxGeometry(0.16, 0.016, 0.08), makeMat(0x6b7280, 0.55), 0, 0.695, -0.11);

      // Short angled triangular pouring spout on left (-X)
      const spout = new THREE.CylinderGeometry(0.048, 0.09, 0.16, 12);
      addTo(g, spout, bodyMat, -0.32, 0.56, 0, 0, 0, 0.92);
      addTo(g, new THREE.CylinderGeometry(0.036, 0.04, 0.04, 12), makeMat(0x1f2937, 0.7), -0.38, 0.6, 0, 0, 0, 0.92);

      // Wide curved C-loop handle on right (+X) with top switch button
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.26, 0.61, 0),
        new THREE.Vector3(0.46, 0.52, 0),
        new THREE.Vector3(0.47, 0.32, 0),
        new THREE.Vector3(0.29, 0.14, 0),
      ]);
      addTo(g, new THREE.TubeGeometry(handleCurve, 20, 0.042, 10, false), bodyMat);
      // Top power toggle button on handle crest
      addTo(g, new THREE.BoxGeometry(0.08, 0.036, 0.06), makeMat(0x6b7280, 0.5), 0.39, 0.6, 0, 0, 0, -0.45);

      // Vertical clear water-level window on front (+Z) with dark water level inside
      addTo(g, new THREE.BoxGeometry(0.085, 0.31, 0.022), makeMat(0xe5e7eb, 0.18, 0.05), 0, 0.34, 0.296);
      addTo(g, new THREE.BoxGeometry(0.056, 0.13, 0.014), makeMat(0x374151, 0.25), 0, 0.275, 0.306);

      // Tiny warm glowing orange power indicator LED near bottom
      addTo(
        g,
        new THREE.BoxGeometry(0.075, 0.024, 0.02),
        makeMat(0xf97316, 0.2, 0, { emissive: 0xf97316, emissiveIntensity: 0.95 }),
        0,
        0.13,
        0.308,
      );
      break;
    }
    case 'kettle': {
      // Classic rounded stainless-steel whistling stovetop kettle with spout & arched handle
      const steel = makeMat(0xcbd5e1, 0.18, 0.94);
      const body = add(new THREE.SphereGeometry(0.36, 22, 16), steel, 0, 0.32, 0);
      body.scale.set(1.06, 0.76, 1.06);
      add(new THREE.CylinderGeometry(0.18, 0.2, 0.08, 18), makeMat(0x1e293b, 0.48), 0, 0.59, 0);
      add(new THREE.SphereGeometry(0.055, 10, 8), makeMat(0x1e293b, 0.48), 0, 0.67, 0);
      // Curved spout
      add(new THREE.CylinderGeometry(0.045, 0.085, 0.32, 12), steel, 0.36, 0.42, 0, 0, 0, -0.78);
      // Arched black top handle
      add(new THREE.TorusGeometry(0.28, 0.032, 8, 22, Math.PI), makeMat(0x1e293b, 0.5), 0, 0.54, 0);
      break;
    }
    case 'lighter': {
      // Translucent cobalt-blue disposable gas lighter with silver chimney & red flint wheel
      const bodyMat = makeMat(0x2563eb, 0.2, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.84 });
      const g = makeSubGroup(0, 0.44, 0, -0.06, 0.25, 0.08);
      addTo(g, new THREE.BoxGeometry(0.28, 0.62, 0.15), bodyMat, 0, -0.08, 0);
      // Inner tank pipe
      addTo(g, new THREE.CylinderGeometry(0.024, 0.024, 0.52, 8), makeMat(0xf8fafc, 0.6), 0, -0.08, 0);
      // Silver wind-guard chimney
      addTo(g, new THREE.BoxGeometry(0.16, 0.22, 0.152), makeMat(0xe2e8f0, 0.18, 0.94), -0.055, 0.34, 0);
      // Red ignition thumb button
      addTo(g, new THREE.BoxGeometry(0.11, 0.14, 0.11), makeMat(0xef4444, 0.35), 0.085, 0.29, 0);
      break;
    }
    // --- Material-separated & Other (その他) dedicated models ---
    case 'plastic_flowerpot': {
      // Thin glossy sage-green molded plastic flowerpot with snap-on plastic saucer (distinct from matte ceramic terracotta flowerpot)
      const potMat = makeMat(0x10b981, 0.24, 0.06);
      const saucerMat = makeMat(0xe2e8f0, 0.26, 0.04);
      add(new THREE.CylinderGeometry(0.38, 0.31, 0.065, 22), saucerMat, 0, 0.085, 0);
      add(new THREE.CylinderGeometry(0.36, 0.24, 0.48, 22), potMat, 0, 0.34, 0);
      add(new THREE.TorusGeometry(0.365, 0.022, 8, 24), makeMat(0x34d399, 0.22, 0.05), 0, 0.58, 0, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 18), makeMat(0x3b2c1e, 0.96), 0, 0.54, 0);
      // Lightweight sprout
      add(new THREE.CylinderGeometry(0.026, 0.032, 0.24, 8), makeMat(0x16a34a, 0.55), 0, 0.68, 0);
      add(new THREE.SphereGeometry(0.11, 10, 8), makeMat(0x4ade80, 0.45), -0.1, 0.81, 0, 0, 0, 0.5).scale.set(1.25, 0.4, 0.65);
      add(new THREE.SphereGeometry(0.11, 10, 8), makeMat(0x4ade80, 0.45), 0.1, 0.79, 0, 0, 0, -0.5).scale.set(1.25, 0.4, 0.65);
      break;
    }
    case 'mercury_thermometer': {
      // Classic slender clear glass mercury thermometer with silver bulb tip & red mercury column (distinct from rounded white digital thermometer)
      const g = makeSubGroup(0, 0.22, 0, 0.1, 0.24, -0.2);
      const glassMat = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0xe0f2fe,
            roughness: 0.06,
            metalness: 0.02,
            clearcoat: 1.0,
            transparent: true,
            opacity: 0.76,
          });
      // Slender glass tube
      addTo(g, new THREE.CapsuleGeometry(0.042, 0.84, 8, 16), glassMat, 0, 0, 0, 0, 0, Math.PI / 2);
      // Gleaming silver mercury reservoir bulb at tip
      addTo(g, new THREE.SphereGeometry(0.048, 14, 12), makeMat(0xe2e8f0, 0.12, 0.96), 0.45, 0, 0);
      // Bright crimson-red internal mercury column line
      addTo(g, new THREE.CylinderGeometry(0.011, 0.011, 0.62, 8), makeMat(0xdc2626, 0.25), 0.1, 0, 0, 0, 0, Math.PI / 2);
      // Crisp scale tick marks along glass body
      for (const tx of [-0.28, -0.18, -0.08, 0.02, 0.12, 0.22]) {
        addTo(g, new THREE.BoxGeometry(0.012, 0.008, 0.045), makeMat(0x0f172a, 0.6), tx, 0.04, 0);
      }
      break;
    }
    case 'film_roll': {
      // Classic 35mm camera film canister with trailing amber-brown perforated leader strip (distinct from kitchen wrap_film)
      const g = makeSubGroup(0, 0.28, 0, 0, 0.24, 0);
      // Strictly non-overlapping canister bands
      addTo(g, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 22), makeMat(0x18181b, 0.36), -0.18, 0.24, 0);
      addTo(g, new THREE.CylinderGeometry(0.17, 0.17, 0.38, 22), makeMat(0xfacc15, 0.32), -0.18, 0.01, 0);
      addTo(g, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 22), makeMat(0x18181b, 0.36), -0.18, -0.22, 0);
      // Top spool knob
      addTo(g, new THREE.CylinderGeometry(0.06, 0.06, 0.07, 14), makeMat(0x18181b, 0.4), -0.18, 0.31, 0);
      // Trailing translucent amber-brown film strip curving out
      addTo(g, new THREE.BoxGeometry(0.56, 0.3, 0.016), makeMat(0x78350f, 0.28, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.85 }), 0.16, 0.0, 0.1, 0, -0.22, 0);
      break;
    }
    case 'rechargeable_battery': {
      // Compact emerald-green & white rechargeable Ni-MH / Li-ion battery pack (distinct from blue/gold AA dry-cell)
      const g = makeSubGroup(0, 0.28, 0, 0, 0.24, 0);
      addTo(g, new THREE.BoxGeometry(0.62, 0.36, 0.24), makeMat(0x059669, 0.32, 0.12), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.628, 0.11, 0.248), makeMat(0xf8fafc, 0.42), 0, 0.06, 0);
      // Twin metallic contact tabs
      addTo(g, new THREE.BoxGeometry(0.1, 0.08, 0.14), makeMat(0xe2e8f0, 0.16, 0.94), -0.2, 0.21, 0);
      addTo(g, new THREE.BoxGeometry(0.1, 0.08, 0.14), makeMat(0xe2e8f0, 0.16, 0.94), 0.2, 0.21, 0);
      break;
    }
    case 'ebike_battery': {
      // Chunky matte-black rectangular electric bicycle frame battery pack with handle & charge LEDs
      const g = makeSubGroup(0, 0.38, 0, 0, 0.26, 0);
      addTo(g, new THREE.BoxGeometry(0.34, 0.72, 0.46), makeMat(0x18181b, 0.46, 0.22), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.36, 0.09, 0.48), makeMat(0x334155, 0.42), 0, 0.34, 0);
      // Integrated carrying handle
      addTo(g, new THREE.BoxGeometry(0.12, 0.12, 0.26), makeMat(0x27272a, 0.45), 0, 0.43, -0.02);
      // 3 glowing green battery charge LEDs
      for (const lz of [-0.1, 0, 0.1]) {
        addTo(g, new THREE.SphereGeometry(0.022, 8, 8), makeMat(0x22c55e, 0.2, 0, { emissive: 0x22c55e, emissiveIntensity: 0.7 }), 0.175, 0.22, lz);
      }
      break;
    }
    case 'power_bank': {
      // Sleek flat matte-white/slate mobile power bank with cyan charge indicator dots
      const g = makeSubGroup(0, 0.36, 0, -0.14, 0.24, 0);
      addTo(g, new THREE.BoxGeometry(0.48, 0.78, 0.16), makeMat(0xf1f5f9, 0.34, 0.14), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.44, 0.06, 0.14), makeMat(0x334155, 0.4), 0, 0.4, 0);
      // USB port slot
      addTo(g, new THREE.BoxGeometry(0.16, 0.03, 0.06), makeMat(0x0f172a, 0.7), 0, 0.435, 0);
      // 4 glowing cyan charge LED dots
      for (let i = 0; i < 4; i++) {
        addTo(
          g,
          new THREE.SphereGeometry(0.022, 8, 8),
          makeMat(0x38bdf8, 0.2, 0, { emissive: 0x0ea5e9, emissiveIntensity: 0.85 }),
          -0.12 + i * 0.08,
          0.22,
          0.084,
        );
      }
      break;
    }
    case 'button_battery': {
      // Trio of tiny thick gleaming LR44/SR44 button cells (distinct from large flat CR2032 coin_battery)
      const silver = makeMat(0xe2e8f0, 0.14, 0.96);
      const positions: Array<[number, number, number]> = [
        [-0.22, 0.11, 0.08],
        [0.18, 0.11, -0.12],
        [0.06, 0.11, 0.22],
      ];
      for (const [bx, by, bz] of positions) {
        add(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 22), silver, bx, by, bz);
        add(new THREE.CylinderGeometry(0.125, 0.125, 0.018, 18), makeMat(0xfbbf24, 0.2, 0.92), bx, by + 0.072, bz);
      }
      break;
    }
    case 'car_battery': {
      // Heavy boxy matte-black lead-acid automotive battery with red (+) & blue (-) posts and yellow hazard decal
      const g = makeSubGroup(0, 0.34, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.84, 0.52, 0.52), makeMat(0x18181b, 0.48, 0.16), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.86, 0.08, 0.54), makeMat(0x334155, 0.42), 0, 0.27, 0);
      // Red (+) and Blue (-) terminal posts
      addTo(g, new THREE.CylinderGeometry(0.06, 0.065, 0.12, 14), makeMat(0xdc2626, 0.38), -0.26, 0.36, 0.12);
      addTo(g, new THREE.CylinderGeometry(0.06, 0.065, 0.12, 14), makeMat(0x2563eb, 0.38), 0.26, 0.36, 0.12);
      // Bright yellow warning panel
      addTo(g, new THREE.BoxGeometry(0.52, 0.22, 0.018), makeMat(0xfacc15, 0.65), 0, 0.02, 0.265);
      addTo(g, new THREE.BoxGeometry(0.1, 0.1, 0.022), makeMat(0x0f172a, 0.7), 0, 0.02, 0.268, 0, 0, Math.PI / 4);
      break;
    }
    case 'chemical_bottle': {
      // Heavy dark-amber industrial reagent bottle with bright yellow hazard diamond (distinct from drink glass bottles)
      const amber = gold
        ? goldMat
        : new THREE.MeshPhysicalMaterial({
            color: 0x451a03,
            roughness: 0.16,
            metalness: 0.05,
            clearcoat: 0.9,
            transparent: true,
            opacity: 0.92,
          });
      add(new THREE.CylinderGeometry(0.28, 0.28, 0.58, 20), amber, 0, 0.34, 0);
      add(new THREE.CylinderGeometry(0.11, 0.28, 0.18, 20), amber, 0, 0.72, 0);
      add(new THREE.CylinderGeometry(0.135, 0.135, 0.14, 18), makeMat(0xdc2626, 0.42), 0, 0.85, 0);
      // Yellow hazard warning diamond label clear of front wall
      add(new THREE.BoxGeometry(0.24, 0.24, 0.02), makeMat(0xfacc15, 0.6), 0, 0.36, 0.288, 0, 0, Math.PI / 4);
      add(new THREE.BoxGeometry(0.06, 0.14, 0.024), makeMat(0x18181b, 0.7), 0, 0.36, 0.292);
      break;
    }
    case 'zabuton': {
      // Flat traditional square indigo Japanese floor cushion (zabuton) with corner tassels
      const cloth = makeMat(0x1e3a8a, 0.94);
      add(new THREE.BoxGeometry(0.86, 0.14, 0.86), cloth, 0, 0.14, 0);
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 10), makeMat(0xfef3c7, 0.9), 0, 0.14, 0);
      for (const sx of [-0.43, 0.43]) {
        for (const sz of [-0.43, 0.43]) {
          add(new THREE.SphereGeometry(0.045, 8, 8), makeMat(0xf59e0b, 0.9), sx, 0.14, sz);
        }
      }
      break;
    }
    case 'futon': {
      // Folded thick striped Japanese futon mattress
      const g = makeSubGroup(0, 0.26, 0, 0, 0.2, 0);
      addTo(g, new THREE.BoxGeometry(0.92, 0.22, 0.72), makeMat(0xf8fafc, 0.96), 0, -0.06, 0);
      addTo(g, new THREE.BoxGeometry(0.9, 0.2, 0.68), makeMat(0x38bdf8, 0.94), 0, 0.15, 0.02);
      addTo(g, new THREE.BoxGeometry(0.92, 0.05, 0.14), makeMat(0x0284c7, 0.92), 0, 0.258, 0.02);
      break;
    }
    case 'blanket': {
      // Soft rolled pastel-rose fleece blanket tied with a ribbon band
      const g = makeSubGroup(0, 0.24, 0, 0, 0.24, 0);
      addTo(g, new THREE.CylinderGeometry(0.24, 0.24, 0.92, 22), makeMat(0xf472b6, 0.96), 0, 0, 0, 0, 0, Math.PI / 2);
      addTo(g, new THREE.CylinderGeometry(0.252, 0.252, 0.12, 22), makeMat(0xfef3c7, 0.9), 0, 0, 0, 0, 0, Math.PI / 2);
      break;
    }
    case 'carpet': {
      // Long rolled woven terracotta/beige rug carpet
      const g = makeSubGroup(0, 0.24, 0, 0, 0.34, 0);
      addTo(g, new THREE.CylinderGeometry(0.2, 0.2, 1.04, 22), makeMat(0x9a3412, 0.96), 0, 0, 0, 0, 0, Math.PI / 2);
      addTo(g, new THREE.CylinderGeometry(0.11, 0.11, 1.055, 18), makeMat(0xfde68a, 0.94), 0, 0, 0, 0, 0, Math.PI / 2);
      break;
    }
    case 'electric_blanket': {
      // Folded warm-beige electric blanket with attached white controller box & black cord
      const g = makeSubGroup(0, 0.2, 0, 0, 0.2, 0);
      addTo(g, new THREE.BoxGeometry(0.76, 0.22, 0.56), makeMat(0xfde68a, 0.94), -0.06, 0, 0);
      // Controller box sitting beside blanket
      addTo(g, new THREE.BoxGeometry(0.18, 0.08, 0.32), makeMat(0xf8fafc, 0.38), 0.36, -0.06, 0.26);
      addTo(g, new THREE.SphereGeometry(0.025, 8, 8), makeMat(0xef4444, 0.3, 0, { emissive: 0xef4444, emissiveIntensity: 0.5 }), 0.36, -0.015, 0.2);
      const cord = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.28, -0.05, 0.05),
        new THREE.Vector3(0.42, -0.06, 0.08),
        new THREE.Vector3(0.36, -0.06, 0.16),
      ]);
      addTo(g, new THREE.TubeGeometry(cord, 12, 0.016, 8, false), makeMat(0x1e293b, 0.65));
      break;
    }
    case 'car': {
      // Stylized compact red passenger car silhouette with windows & 4 wheels
      const g = makeSubGroup(0, 0.18, 0, 0, 0.32, 0);
      addTo(g, new THREE.BoxGeometry(0.96, 0.24, 0.52), makeMat(0xef4444, 0.34, 0.38), 0, 0.06, 0);
      addTo(g, new THREE.BoxGeometry(0.56, 0.24, 0.46), makeMat(0xef4444, 0.34, 0.38), -0.04, 0.29, 0);
      addTo(g, new THREE.BoxGeometry(0.5, 0.17, 0.48), makeMat(0xbae6fd, 0.12, 0.4), -0.04, 0.29, 0);
      for (const wx of [-0.3, 0.3]) {
        for (const wz of [-0.26, 0.26]) {
          addTo(g, new THREE.CylinderGeometry(0.13, 0.13, 0.09, 16), makeMat(0x18181b, 0.9), wx, -0.04, wz, Math.PI / 2, 0, 0);
        }
      }
      break;
    }
    case 'sand_pile': {
      // Soft golden-beige mound of sand
      add(new THREE.ConeGeometry(0.48, 0.44, 24), makeMat(0xe6c796, 0.98), 0, 0.26, 0);
      add(new THREE.SphereGeometry(0.32, 16, 12), makeMat(0xdcb982, 0.98), 0.18, 0.14, 0.14).scale.set(1.1, 0.45, 1.0);
      break;
    }
    case 'soil_pile': {
      // Dark earthy brown mound of garden soil with tiny pebble chunks
      add(new THREE.ConeGeometry(0.48, 0.42, 20), makeMat(0x5c3d2e, 0.98), 0, 0.25, 0);
      add(new THREE.SphereGeometry(0.08, 8, 8), makeMat(0x78716c, 0.95), -0.18, 0.12, 0.28);
      add(new THREE.SphereGeometry(0.06, 8, 8), makeMat(0x9ca3af, 0.92), 0.22, 0.12, 0.22);
      break;
    }
    case 'concrete_block': {
      // Matte rough gray hollow concrete cinder block with 3 vertical holes
      const cement = makeMat(0x9ca3af, 0.96);
      const hole = makeMat(0x374151, 0.96);
      const g = makeSubGroup(0, 0.24, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.88, 0.36, 0.42), cement, 0, 0, 0);
      for (const hx of [-0.26, 0, 0.26]) {
        addTo(g, new THREE.BoxGeometry(0.18, 0.37, 0.22), hole, hx, 0.005, 0);
      }
      break;
    }
    case 'pet_waste': {
      // Clean tied translucent light-blue disposal pouch
      const bagMat = makeMat(0xbae6fd, 0.48, 0, { transparent: !gold, opacity: gold ? 1 : 0.85 });
      add(new THREE.SphereGeometry(0.32, 16, 12), bagMat, 0, 0.28, 0).scale.set(1.05, 0.88, 0.98);
      add(new THREE.ConeGeometry(0.14, 0.24, 12), bagMat, 0, 0.62, 0, 0, 0, Math.PI);
      add(new THREE.TorusGeometry(0.08, 0.025, 8, 14), makeMat(0x0284c7, 0.5), 0, 0.52, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'bp_monitor': {
      // Vintage vertical gray mercury sphygmomanometer (blood pressure monitor) with red mercury column & rubber bulb
      const g = makeSubGroup(0, 0.14, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.38, 0.82, 0.24), makeMat(0xcbd5e1, 0.42, 0.25), -0.1, 0.36, 0);
      addTo(g, new THREE.BoxGeometry(0.08, 0.62, 0.02), makeMat(0x0f172a, 0.3), -0.1, 0.38, 0.125);
      addTo(g, new THREE.BoxGeometry(0.032, 0.36, 0.024), makeMat(0xdc2626, 0.3), -0.1, 0.26, 0.128);
      // Rolled arm cuff & squeeze bulb beside box
      addTo(g, new THREE.CylinderGeometry(0.15, 0.15, 0.24, 18), makeMat(0x334155, 0.85), 0.24, 0.14, 0.06);
      addTo(g, new THREE.SphereGeometry(0.09, 12, 10), makeMat(0x18181b, 0.8), 0.34, 0.1, 0.26).scale.set(0.85, 1.15, 0.85);
      break;
    }
    case 'golf_bag': {
      // Standing navy/white golf bag with 3 gleaming metallic club heads
      const g = makeSubGroup(0, 0.1, 0, 0, 0.22, 0);
      addTo(g, new THREE.CylinderGeometry(0.22, 0.22, 0.72, 20), makeMat(0x1e3a8a, 0.62), 0, 0.36, 0);
      addTo(g, new THREE.CylinderGeometry(0.23, 0.23, 0.14, 20), makeMat(0xf8fafc, 0.55), 0, 0.68, 0);
      const shaft = makeMat(0xcbd5e1, 0.18, 0.94);
      for (const [cx, cz, rz] of [[-0.08, 0.04, 0.14], [0.06, -0.05, -0.12], [0.0, 0.08, 0.04]]) {
        addTo(g, new THREE.CylinderGeometry(0.015, 0.015, 0.38, 8), shaft, cx, 0.86, cz, 0, 0, rz);
        addTo(g, new THREE.BoxGeometry(0.09, 0.05, 0.05), makeMat(0xe2e8f0, 0.16, 0.96), cx + Math.sin(rz) * -0.14, 1.05, cz);
      }
      break;
    }
    case 'ski_set': {
      // Pair of curved bright skis with bindings + slender metallic poles
      const skiMat = makeMat(0xef4444, 0.34, 0.15);
      const g = makeSubGroup(0, 0.5, 0, 0.12, 0.25, -0.18);
      for (const sx of [-0.14, 0.14]) {
        addTo(g, new THREE.BoxGeometry(0.11, 0.98, 0.03), skiMat, sx, 0, 0);
        addTo(g, new THREE.BoxGeometry(0.12, 0.18, 0.08), makeMat(0x18181b, 0.45), sx, -0.04, 0.04);
      }
      const pole = makeMat(0xcbd5e1, 0.2, 0.94);
      addTo(g, new THREE.CylinderGeometry(0.016, 0.014, 0.92, 8), pole, -0.28, -0.02, 0.02, 0, 0, 0.1);
      addTo(g, new THREE.CylinderGeometry(0.016, 0.014, 0.92, 8), pole, 0.28, -0.02, 0.02, 0, 0, -0.1);
      break;
    }
    case 'laundry_pole': {
      // Long gleaming stainless-steel clothes drying pole with blue plastic end caps
      const g = makeSubGroup(0, 0.44, 0, 0.12, 0.2, 0.72);
      addTo(g, new THREE.CylinderGeometry(0.055, 0.055, 1.18, 18), makeMat(0xe2e8f0, 0.16, 0.96), 0, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.06, 0.06, 0.09, 18), makeMat(0x0ea5e9, 0.34), 0, 0.62, 0);
      addTo(g, new THREE.CylinderGeometry(0.06, 0.06, 0.09, 18), makeMat(0x0ea5e9, 0.34), 0, -0.62, 0);
      break;
    }
    // --- Dedicated Bulky Waste (粗大ごみ) models ---
    case 'storage_case': {
      // Translucent milky-white plastic pull-out drawer storage box (衣装ケース)
      const shell = makeMat(0xe2e8f0, 0.28, 0.04, { transparent: !gold, opacity: gold ? 1 : 0.78 });
      const front = makeMat(0xf8fafc, 0.24, 0.04);
      const g = makeSubGroup(0, 0.34, 0, 0, 0.26, 0);
      addTo(g, new THREE.BoxGeometry(0.76, 0.56, 0.62), shell, 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.78, 0.06, 0.64), makeMat(0xcbd5e1, 0.26), 0, 0.29, 0);
      // Slight pulled-out front drawer panel + recessed handle grip
      addTo(g, new THREE.BoxGeometry(0.7, 0.44, 0.04), front, 0, -0.02, 0.33);
      addTo(g, new THREE.BoxGeometry(0.24, 0.075, 0.025), makeMat(0x64748b, 0.45), 0, 0.08, 0.358);
      break;
    }
    case 'furniture_chest': {
      // Warm wooden 3-drawer chest of drawers / cabinet with brass knobs & tapered legs (家具)
      const wood = makeMat(0x9a6338, 0.74);
      const woodDark = makeMat(0x7c4a26, 0.78);
      const brass = makeMat(0xfbbf24, 0.22, 0.9);
      const g = makeSubGroup(0, 0.42, 0, 0, 0.26, 0);
      addTo(g, new THREE.BoxGeometry(0.84, 0.64, 0.48), wood, 0, 0.08, 0);
      addTo(g, new THREE.BoxGeometry(0.88, 0.055, 0.52), woodDark, 0, 0.41, 0);
      // 3 stacked drawer fronts with dual brass knobs
      for (const dy of [-0.12, 0.08, 0.28]) {
        addTo(g, new THREE.BoxGeometry(0.74, 0.16, 0.03), makeMat(0xb07544, 0.7), 0, dy, 0.25);
        addTo(g, new THREE.SphereGeometry(0.028, 10, 8), brass, -0.18, dy, 0.28);
        addTo(g, new THREE.SphereGeometry(0.028, 10, 8), brass, 0.18, dy, 0.28);
      }
      // 4 sturdy tapered legs
      for (const lx of [-0.34, 0.34]) {
        for (const lz of [-0.17, 0.17]) {
          addTo(g, new THREE.CylinderGeometry(0.036, 0.024, 0.18, 10), woodDark, lx, -0.32, lz);
        }
      }
      break;
    }
    case 'air_purifier': {
      // Sleek white rounded tower air purifier with dark vertical intake grille & soft cyan top glow (空気清浄機)
      const white = makeMat(0xf8fafc, 0.3);
      const g = makeSubGroup(0, 0.46, 0, 0, 0.26, 0);
      addTo(g, new THREE.BoxGeometry(0.56, 0.86, 0.32), white, 0, 0, 0);
      // Dark front louver panel with horizontal slats
      addTo(g, new THREE.BoxGeometry(0.42, 0.44, 0.022), makeMat(0x1e293b, 0.55), 0, -0.1, 0.168);
      for (let i = 0; i < 4; i++) {
        addTo(g, new THREE.BoxGeometry(0.4, 0.018, 0.032), makeMat(0x475569, 0.45), 0, -0.24 + i * 0.09, 0.174);
      }
      // Soft glowing blue air-quality indicator ring on upper front
      addTo(g, new THREE.TorusGeometry(0.085, 0.016, 8, 20), makeMat(0x38bdf8, 0.18, 0, { emissive: 0x0ea5e9, emissiveIntensity: 0.72 }), 0, 0.26, 0.168);
      // Top air outlet dark vent
      addTo(g, new THREE.BoxGeometry(0.44, 0.022, 0.14), makeMat(0x334155, 0.5), 0, 0.438, -0.02);
      break;
    }
    case 'vacuum': {
      // Sleek crimson/silver canister vacuum cleaner with curved hose, wand & flat floor head (掃除機)
      const red = makeMat(0xdc2626, 0.28, 0.32);
      const silver = makeMat(0xcbd5e1, 0.2, 0.92);
      const dark = makeMat(0x1e293b, 0.58);
      const g = makeSubGroup(0, 0.18, 0, 0, 0.32, 0);
      // Wheeled canister body
      const body = addTo(g, new THREE.SphereGeometry(0.24, 18, 14), red, -0.2, 0.06, 0);
      body.scale.set(1.22, 0.78, 0.94);
      for (const wz of [-0.22, 0.22]) {
        addTo(g, new THREE.CylinderGeometry(0.11, 0.11, 0.055, 16), dark, -0.26, 0.01, wz, Math.PI / 2, 0, 0);
      }
      // Curved flexible hose rising from body to wand
      const hose = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.02, 0.14, 0),
        new THREE.Vector3(0.08, 0.44, 0.04),
        new THREE.Vector3(0.22, 0.62, 0.08),
      ]);
      addTo(g, new THREE.TubeGeometry(hose, 18, 0.032, 8, false), dark);
      // Metallic extension wand angled down to floor nozzle
      addTo(g, new THREE.CylinderGeometry(0.024, 0.024, 0.68, 12), silver, 0.28, 0.34, 0.08, 0, 0, 0.18);
      // Flat floor suction nozzle head
      addTo(g, new THREE.BoxGeometry(0.32, 0.075, 0.2), dark, 0.35, -0.04, 0.08);
      break;
    }
    case 'vcr_deck': {
      // Wide slim charcoal-black VHS video deck with tape slot, green LED clock & buttons (ビデオデッキ)
      const g = makeSubGroup(0, 0.18, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.96, 0.22, 0.54), makeMat(0x18181b, 0.4, 0.32), 0, 0, 0);
      // Front VHS cassette door flap
      addTo(g, new THREE.BoxGeometry(0.46, 0.095, 0.02), makeMat(0x27272a, 0.35), -0.18, 0.03, 0.275);
      // Glowing emerald digital clock display window
      addTo(g, new THREE.BoxGeometry(0.26, 0.065, 0.018), makeMat(0x064e3b, 0.2), 0.26, 0.035, 0.274);
      addTo(g, new THREE.BoxGeometry(0.14, 0.026, 0.012), makeMat(0x34d399, 0.2, 0, { emissive: 0x10b981, emissiveIntensity: 0.78 }), 0.26, 0.035, 0.282);
      // Tiny silver control buttons
      for (let i = 0; i < 4; i++) {
        addTo(g, new THREE.BoxGeometry(0.055, 0.028, 0.02), makeMat(0x94a3b8, 0.25, 0.85), -0.34 + i * 0.08, -0.055, 0.275);
      }
      break;
    }
    case 'safe_box': {
      // Heavy steel fireproof safe box with combination dial & lever handle (金庫)
      const g = makeSubGroup(0, 0.38, 0, 0, 0.26, 0);
      addTo(g, new THREE.BoxGeometry(0.68, 0.64, 0.56), makeMat(0x334155, 0.42, 0.72), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.58, 0.54, 0.035), makeMat(0x475569, 0.38, 0.78), 0, 0, 0.288);
      // Circular steel combination dial
      addTo(g, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20), makeMat(0xe2e8f0, 0.2, 0.94), -0.08, 0.05, 0.312, Math.PI / 2, 0, 0);
      addTo(g, new THREE.CylinderGeometry(0.045, 0.045, 0.055, 16), makeMat(0x0f172a, 0.4), -0.08, 0.05, 0.32, Math.PI / 2, 0, 0);
      // Chrome handle bar
      addTo(g, new THREE.BoxGeometry(0.045, 0.18, 0.045), makeMat(0xe2e8f0, 0.18, 0.96), 0.17, 0.0, 0.325);
      break;
    }
    case 'air_conditioner': {
      // Wall-mounted horizontal white indoor AC unit with dark louver vent & green status LED
      const g = makeSubGroup(0, 0.46, 0, 0, 0.16, 0);
      addTo(g, new THREE.BoxGeometry(1.12, 0.36, 0.3), makeMat(0xf8fafc, 0.36, 0.08), 0, 0.04, 0);
      // Angled bottom outlet flap / vent cavity
      addTo(g, new THREE.BoxGeometry(1.0, 0.09, 0.05), makeMat(0x1e293b, 0.65), 0, -0.09, 0.145);
      addTo(g, new THREE.BoxGeometry(0.96, 0.026, 0.06), makeMat(0xe2e8f0, 0.4), 0, -0.115, 0.185, 0.45, 0, 0);
      // Top intake grille stripes
      for (const sz of [-0.07, 0, 0.07]) {
        addTo(g, new THREE.BoxGeometry(0.92, 0.014, 0.025), makeMat(0xcbd5e1, 0.55), 0, 0.228, sz);
      }
      // Subtle power indicator LED on right front
      addTo(g, new THREE.BoxGeometry(0.07, 0.025, 0.018), makeMat(0x22c55e, 0.2, 0.1, { emissive: 0x22c55e, emissiveIntensity: 0.55 }), 0.42, 0.02, 0.162);
      break;
    }
    case 'fridge': {
      // Tall white two-door refrigerator with recessed seam & brushed silver vertical handles
      const g = makeSubGroup(0, 0.54, 0, 0, 0.22, 0);
      const body = makeMat(0xf1f5f9, 0.28, 0.18);
      addTo(g, new THREE.BoxGeometry(0.62, 1.0, 0.54), body, 0, 0, 0);
      // Top freezer door & lower main door separated cleanly (no coplanar overlap)
      addTo(g, new THREE.BoxGeometry(0.6, 0.34, 0.04), makeMat(0xffffff, 0.22, 0.12), 0, 0.31, 0.292);
      addTo(g, new THREE.BoxGeometry(0.6, 0.61, 0.04), makeMat(0xf8fafc, 0.22, 0.12), 0, -0.18, 0.292);
      // Vertical steel door handles
      addTo(g, new THREE.BoxGeometry(0.036, 0.2, 0.04), makeMat(0x94a3b8, 0.24, 0.88), -0.22, 0.29, 0.338);
      addTo(g, new THREE.BoxGeometry(0.036, 0.32, 0.04), makeMat(0x94a3b8, 0.24, 0.88), -0.22, -0.06, 0.338);
      break;
    }
    case 'portable_power': {
      // Rugged black & orange outdoor portable power station with handle, LCD & AC outlets
      const g = makeSubGroup(0, 0.36, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.76, 0.52, 0.48), makeMat(0x1e293b, 0.48, 0.2), 0, 0, 0);
      // Orange protective side bumpers
      for (const sx of [-1, 1]) {
        addTo(g, new THREE.BoxGeometry(0.06, 0.54, 0.5), makeMat(0xf97316, 0.45, 0.08), sx * 0.38, 0, 0);
      }
      // Carrying handle on top
      addTo(g, new THREE.BoxGeometry(0.07, 0.1, 0.07), makeMat(0x0f172a, 0.5), -0.22, 0.31, 0);
      addTo(g, new THREE.BoxGeometry(0.07, 0.1, 0.07), makeMat(0x0f172a, 0.5), 0.22, 0.31, 0);
      addTo(g, new THREE.BoxGeometry(0.52, 0.065, 0.085), makeMat(0xf97316, 0.42), 0, 0.36, 0);
      // Front LCD screen + AC outlet sockets
      addTo(g, new THREE.BoxGeometry(0.32, 0.16, 0.02), makeMat(0x0ea5e9, 0.18, 0.1, { emissive: 0x0284c7, emissiveIntensity: 0.45 }), -0.1, 0.11, 0.252);
      addTo(g, new THREE.BoxGeometry(0.16, 0.16, 0.022), makeMat(0x334155, 0.5), 0.2, 0.11, 0.252);
      addTo(g, new THREE.CylinderGeometry(0.045, 0.045, 0.028, 14), makeMat(0x0f172a, 0.6), -0.16, -0.1, 0.252, Math.PI / 2, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.13, 0.09, 0.028), makeMat(0x0f172a, 0.6), 0.08, -0.1, 0.252);
      break;
    }
    case 'laptop': {
      // Open silver laptop PC with keyboard deck, trackpad & glowing screen
      const g = makeSubGroup(0, 0.14, 0, 0, 0.26, 0);
      const alu = makeMat(0xcbd5e1, 0.28, 0.78);
      // Base deck
      addTo(g, new THREE.BoxGeometry(0.84, 0.05, 0.58), alu, 0, 0, 0.06);
      // Keyboard inset + trackpad
      addTo(g, new THREE.BoxGeometry(0.7, 0.016, 0.28), makeMat(0x1e293b, 0.55), 0, 0.034, -0.02);
      addTo(g, new THREE.BoxGeometry(0.24, 0.012, 0.15), makeMat(0x94a3b8, 0.35, 0.65), 0, 0.033, 0.21);
      // Hinged display lid tilted slightly back
      const lid = new THREE.Group();
      lid.position.set(0, 0.03, -0.22);
      lid.rotation.x = -0.22;
      g.add(lid);
      addTo(lid, new THREE.BoxGeometry(0.84, 0.56, 0.036), alu, 0, 0.28, 0);
      addTo(lid, new THREE.BoxGeometry(0.77, 0.49, 0.016), makeMat(0x0f172a, 0.3), 0, 0.28, 0.024);
      addTo(lid, new THREE.BoxGeometry(0.71, 0.43, 0.012), makeMat(0x38bdf8, 0.14, 0.08, { emissive: 0x0284c7, emissiveIntensity: 0.38 }), 0, 0.28, 0.035);
      break;
    }
    case 'motorbike': {
      // Chunky street motorbike / scooter silhouette (thick tires, fuel tank, seat, headlight & exhaust)
      const tireMat = makeMat(0x18181b, 0.9);
      const rimMat = makeMat(0x94a3b8, 0.26, 0.85);
      const bodyMat = makeMat(0x2563eb, 0.3, 0.45);
      const g = makeSubGroup(0, 0.04, 0, 0, 0.14, 0);
      for (const wx of [-0.46, 0.46]) {
        addTo(g, new THREE.TorusGeometry(0.22, 0.085, 10, 20), tireMat, wx, 0.27, 0);
        addTo(g, new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12), rimMat, wx, 0.27, 0, Math.PI / 2, 0, 0);
      }
      // Engine block + chassis
      addTo(g, new THREE.BoxGeometry(0.56, 0.24, 0.24), makeMat(0x334155, 0.45, 0.65), -0.02, 0.34, 0);
      // Blue fuel tank + black saddle seat
      addTo(g, new THREE.BoxGeometry(0.38, 0.22, 0.28), bodyMat, 0.12, 0.56, 0, 0, 0, -0.18);
      addTo(g, new THREE.BoxGeometry(0.42, 0.11, 0.26), makeMat(0x1e293b, 0.72), -0.26, 0.53, 0, 0, 0, 0.08);
      // Front fork, handlebar & glowing headlight
      addTo(g, new THREE.CylinderGeometry(0.036, 0.036, 0.54, 8), rimMat, 0.36, 0.52, 0, 0, 0, 0.32);
      addTo(g, new THREE.BoxGeometry(0.06, 0.06, 0.48), makeMat(0x0f172a, 0.45), 0.27, 0.78, 0);
      addTo(g, new THREE.CylinderGeometry(0.095, 0.085, 0.1, 14), makeMat(0xfef08a, 0.2, 0.1, { emissive: 0xfde047, emissiveIntensity: 0.5 }), 0.42, 0.66, 0, 0, 0, Math.PI / 2);
      // Chrome exhaust pipe
      addTo(g, new THREE.CylinderGeometry(0.042, 0.042, 0.5, 10), rimMat, -0.34, 0.24, 0.17, 0, 0, Math.PI / 2 - 0.18);
      break;
    }
    case 'propane_tank': {
      // Squat gray steel LP gas cylinder with top protective collar & valve wheel (distinct from red fire extinguisher)
      const steel = makeMat(0x94a3b8, 0.42, 0.65);
      const collar = makeMat(0x475569, 0.45, 0.6);
      // Base foot ring
      add(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 20), collar, 0, 0.06, 0);
      // Wide squat cylinder body + domed top/bottom caps
      add(new THREE.SphereGeometry(0.35, 18, 10), steel, 0, 0.2, 0).scale.set(1, 0.35, 1);
      add(new THREE.CylinderGeometry(0.35, 0.35, 0.42, 22), steel, 0, 0.41, 0);
      add(new THREE.CylinderGeometry(0.354, 0.354, 0.14, 22), makeMat(0xf8fafc, 0.65), 0, 0.41, 0);
      add(new THREE.SphereGeometry(0.35, 18, 10), steel, 0, 0.62, 0).scale.set(1, 0.42, 1);
      // Top steel shroud collar & brass valve wheel
      add(new THREE.TorusGeometry(0.18, 0.032, 8, 18, Math.PI * 1.65), collar, 0, 0.85, 0, Math.PI / 2, 0, 0.6);
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), makeMat(0xd97706, 0.3, 0.85), 0, 0.81, 0);
      add(new THREE.TorusGeometry(0.085, 0.02, 8, 14), makeMat(0x1e293b, 0.5), 0, 0.9, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'vhs_tape': {
      // Thick black VHS video cassette with top flap lid, white spine/face label & twin tape reel windows
      const g = makeSubGroup(0, 0.36, 0, -0.26, 0.16, 0);
      addTo(g, new THREE.BoxGeometry(1.04, 0.58, 0.16), makeMat(0x18181b, 0.55, 0.12), 0, 0, 0);
      // Top hinged protective flap bar
      addTo(g, new THREE.BoxGeometry(1.04, 0.11, 0.176), makeMat(0x27272a, 0.48, 0.15), 0, 0.25, 0);
      // Left white rectangular label sticker
      addTo(g, new THREE.BoxGeometry(0.56, 0.26, 0.018), makeMat(0xf8fafc, 0.78), 0, 0.02, 0.09);
      addTo(g, new THREE.BoxGeometry(0.52, 0.06, 0.02), makeMat(0xef4444, 0.55), 0, 0.1, 0.095);
      // Twin clear reel viewing windows
      for (const rx of [-0.34, 0.34]) {
        addTo(g, new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16), makeMat(0x334155, 0.25, 0.2), rx, 0.02, 0.092, Math.PI / 2, 0, 0);
        addTo(g, new THREE.CylinderGeometry(0.042, 0.042, 0.024, 12), makeMat(0xf1f5f9, 0.6), rx, 0.02, 0.096, Math.PI / 2, 0, 0);
      }
      break;
    }
    case 'misc_paper': {
      // Kraft paper carrier bag neatly packed with copy paper, pastel flyer & wrapping sheet (雑紙類)
      const g = makeSubGroup(0, 0.04, 0, 0, 0.2, 0);
      const kraft = makeMat(0xc89b6e, 0.9);
      addTo(g, new THREE.BoxGeometry(0.7, 0.58, 0.34), kraft, 0, 0.3, 0);
      // Twisted paper handles
      for (const sz of [-0.13, 0.13]) {
        addTo(g, new THREE.TorusGeometry(0.14, 0.02, 6, 14, Math.PI), makeMat(0xa17347, 0.9), 0, 0.6, sz);
      }
      // Bundled papers sticking out cleanly from top (zero z-fighting)
      addTo(g, new THREE.BoxGeometry(0.52, 0.24, 0.045), makeMat(0xf8fafc, 0.85), -0.05, 0.64, -0.07, 0, 0, 0.06);
      addTo(g, new THREE.BoxGeometry(0.44, 0.28, 0.04), makeMat(0xfecdd3, 0.82), 0.07, 0.66, 0.02, 0, 0, -0.08);
      addTo(g, new THREE.BoxGeometry(0.38, 0.2, 0.036), makeMat(0xbae6fd, 0.8), -0.08, 0.62, 0.09, 0, 0, 0.12);
      break;
    }
    case 'sake_carton': {
      // Boxy Japanese sake paper carton (white + deep indigo & red label band + screw cap)
      const g = makeSubGroup(0, 0.04, 0, 0, 0.22, 0);
      addTo(g, new THREE.BoxGeometry(0.44, 0.78, 0.44), makeMat(0xfafaf9, 0.56), 0, 0.39, 0);
      addTo(g, new THREE.BoxGeometry(0.452, 0.24, 0.452), makeMat(0x1e3a8a, 0.52), 0, 0.42, 0);
      addTo(g, new THREE.BoxGeometry(0.456, 0.055, 0.456), makeMat(0xdc2626, 0.48), 0, 0.28, 0);
      addTo(g, new THREE.BoxGeometry(0.456, 0.035, 0.456), makeMat(0xfbbf24, 0.38, 0.6), 0, 0.555, 0);
      // Small white flat top screw cap
      addTo(g, new THREE.CylinderGeometry(0.068, 0.068, 0.075, 14), makeMat(0xf8fafc, 0.4), 0.12, 0.82, 0.1);
      addTo(g, new THREE.CylinderGeometry(0.058, 0.058, 0.04, 14), makeMat(0xdc2626, 0.38), 0.12, 0.865, 0.1);
      break;
    }
    case 'stockings': {
      // Sheer beige nylon stockings / pantyhose draped softly (distinct from athletic crew sock)
      const nylonMat = makeMat(0xe7c4a4, 0.62, 0.04, { transparent: !gold, opacity: gold ? 1 : 0.84 });
      const bandMat = makeMat(0xd6a985, 0.68);
      const g = makeSubGroup(0, 0.1, 0, 0, 0.2, 0);
      // Waistband top
      addTo(g, new THREE.CylinderGeometry(0.24, 0.22, 0.1, 18), bandMat, 0, 0.78, 0).scale.set(1.1, 1, 0.65);
      // Two slender tapered legs curving slightly to toes
      for (const sx of [-1, 1]) {
        addTo(g, new THREE.CylinderGeometry(0.11, 0.065, 0.66, 14), nylonMat, sx * 0.14, 0.42, 0, 0, 0, sx * -0.06);
        addTo(g, new THREE.SphereGeometry(0.078, 12, 10), nylonMat, sx * 0.19, 0.09, 0.08).scale.set(0.9, 0.6, 1.55);
      }
      break;
    }
    case 'laserdisc': {
      // Oversized silver-rainbow LaserDisc peeking out from a classic LP-sized sleeve jacket
      const g = makeSubGroup(0, 0.48, 0, -0.14, 0.18, 0);
      // Large square sleeve jacket
      addTo(g, new THREE.BoxGeometry(0.84, 0.84, 0.042), makeMat(0x1e293b, 0.55), -0.14, 0, -0.02);
      addTo(g, new THREE.BoxGeometry(0.68, 0.16, 0.016), makeMat(0xf43f5e, 0.5), -0.14, 0.22, 0.008);
      addTo(g, new THREE.BoxGeometry(0.62, 0.09, 0.016), makeMat(0xf8fafc, 0.7), -0.14, -0.22, 0.008);
      // Large gleaming silver LaserDisc sliding out to the right with real center hole
      const s = new THREE.Shape();
      s.absarc(0, 0, 0.4, 0, Math.PI * 2, false);
      const h = new THREE.Path();
      h.absarc(0, 0, 0.07, 0, Math.PI * 2, true);
      s.holes.push(h);
      const discGeo = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false, curveSegments: 36 });
      discGeo.translate(0, 0, -0.011);
      addTo(g, discGeo, makeMat(0xe2e8f0, 0.1, 0.96, { emissive: 0x38bdf8, emissiveIntensity: 0.16 }), 0.24, 0, 0.012);
      break;
    }
    case 'paint_bucket': {
      // Wide white plastic paint bucket filled with bright teal paint & brush drip accent (distinct from fuel jerrycan)
      const tub = makeMat(0xf8fafc, 0.42);
      const paintMat = makeMat(0x06b6d4, 0.18, 0.05);
      add(new THREE.CylinderGeometry(0.37, 0.3, 0.58, 22), tub, 0, 0.31, 0);
      add(new THREE.TorusGeometry(0.37, 0.03, 8, 22), makeMat(0xe2e8f0, 0.4), 0, 0.6, 0, Math.PI / 2, 0, 0);
      // Liquid paint surface cleanly recessed below rim
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 20), paintMat, 0, 0.56, 0);
      // Decorative paint drip on outer front side
      add(new THREE.SphereGeometry(0.06, 10, 8), paintMat, 0.1, 0.53, 0.345).scale.set(0.85, 1.9, 0.45);
      add(new THREE.SphereGeometry(0.045, 10, 8), paintMat, -0.06, 0.56, 0.35).scale.set(0.8, 1.35, 0.42);
      // Metal wire bail handle
      add(new THREE.TorusGeometry(0.39, 0.016, 8, 22, Math.PI), makeMat(0x64748b, 0.28, 0.9), 0, 0.58, 0, 0.55, 0, 0);
      break;
    }
    case 'engine_oil': {
      // Dark charcoal motor oil jug with side grip recess, gold badge & yellow spout cap
      const g = makeSubGroup(0, 0.42, 0, 0, 0.2, 0);
      addTo(g, new THREE.BoxGeometry(0.56, 0.72, 0.3), makeMat(0x1f2937, 0.44, 0.16), 0, -0.02, 0);
      addTo(g, new THREE.BoxGeometry(0.42, 0.1, 0.28), makeMat(0x111827, 0.46, 0.16), -0.06, 0.37, 0);
      // Yellow nozzle cap on right shoulder
      addTo(g, new THREE.CylinderGeometry(0.068, 0.075, 0.14, 14), makeMat(0xeab308, 0.35), 0.15, 0.44, 0);
      // Gold/black engine oil label plate
      addTo(g, new THREE.BoxGeometry(0.38, 0.34, 0.018), makeMat(0xf59e0b, 0.5), -0.02, -0.03, 0.162);
      addTo(g, new THREE.BoxGeometry(0.32, 0.09, 0.016), makeMat(0x111827, 0.6), -0.02, 0.05, 0.173);
      break;
    }
    case 'gasoline_can': {
      // Heavy red steel jerrycan / gasoline canister with wide triple-bar handle & brass breather nozzle
      const g = makeSubGroup(0, 0.42, 0, 0, 0.2, 0);
      const redSteel = makeMat(0xb91c1c, 0.32, 0.52);
      addTo(g, new THREE.BoxGeometry(0.58, 0.68, 0.36), redSteel, 0, -0.02, 0);
      // Embossed X-panel recess hint on front
      addTo(g, new THREE.BoxGeometry(0.34, 0.036, 0.02), makeMat(0x7f1d1d, 0.4, 0.5), 0, -0.04, 0.19, 0, 0, 0.62);
      addTo(g, new THREE.BoxGeometry(0.34, 0.036, 0.02), makeMat(0x7f1d1d, 0.4, 0.5), 0, -0.04, 0.19, 0, 0, -0.62);
      // Wide top steel carry handle
      addTo(g, new THREE.BoxGeometry(0.055, 0.11, 0.07), redSteel, -0.18, 0.37, 0);
      addTo(g, new THREE.BoxGeometry(0.055, 0.11, 0.07), redSteel, 0.12, 0.37, 0);
      addTo(g, new THREE.BoxGeometry(0.36, 0.055, 0.085), makeMat(0x991b1b, 0.34, 0.5), -0.03, 0.43, 0);
      // Angled metal spout & yellow safety band
      addTo(g, new THREE.CylinderGeometry(0.055, 0.068, 0.18, 12), makeMat(0xcbd5e1, 0.24, 0.9), 0.2, 0.39, 0, 0, 0, -0.45);
      addTo(g, new THREE.BoxGeometry(0.42, 0.1, 0.016), makeMat(0xfde047, 0.6), 0, 0.18, 0.188);
      break;
    }
    case 'thinner_can': {
      // Rectangular silver tin solvent can (thinner / benzine) with blue hazard stripe & screw cap
      const g = makeSubGroup(0, 0.42, 0, 0, 0.22, 0);
      const tin = makeMat(0xcbd5e1, 0.24, 0.88);
      addTo(g, new THREE.BoxGeometry(0.5, 0.72, 0.32), tin, 0, -0.02, 0);
      // Non-overlapping blue warning label band on front
      addTo(g, new THREE.BoxGeometry(0.44, 0.3, 0.018), makeMat(0x0284c7, 0.48), 0, -0.01, 0.172);
      addTo(g, new THREE.BoxGeometry(0.36, 0.08, 0.016), makeMat(0xfef08a, 0.6), 0, 0.07, 0.183);
      // Small red screw cap + wire fold handle on top
      addTo(g, new THREE.CylinderGeometry(0.065, 0.065, 0.08, 14), makeMat(0xdc2626, 0.42), 0.13, 0.38, 0);
      addTo(g, new THREE.TorusGeometry(0.11, 0.016, 6, 14, Math.PI), makeMat(0x64748b, 0.3, 0.9), -0.08, 0.35, 0);
      break;
    }
    case 'oil_drum': {
      // Deep navy-blue steel petroleum drum with raised rolling hoops & top bung cap
      const drumMat = makeMat(0x1e3a8a, 0.42, 0.58);
      const hoopMat = makeMat(0x0f172a, 0.48, 0.62);
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.82, 24), drumMat, 0, 0.44, 0);
      for (const ry of [0.22, 0.44, 0.66]) {
        add(new THREE.TorusGeometry(0.345, 0.022, 8, 24), hoopMat, 0, ry, 0, Math.PI / 2, 0, 0);
      }
      add(new THREE.CylinderGeometry(0.352, 0.352, 0.036, 24), hoopMat, 0, 0.85, 0);
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), makeMat(0xcbd5e1, 0.25, 0.9), 0.14, 0.885, 0.06);
      break;
    }
    case 'sanitary_pad': {
      // Pastel pink & white individually wrapped slim sanitary pad packet (distinct from bulky diaper)
      const g = makeSubGroup(0, 0.32, 0, -0.35, 0.16, 0);
      addTo(g, new THREE.BoxGeometry(0.68, 0.46, 0.1), makeMat(0xfdf2f8, 0.72), 0, 0, 0);
      addTo(g, new THREE.BoxGeometry(0.64, 0.16, 0.018), makeMat(0xf472b6, 0.62), 0, 0.04, 0.06);
      // Soft winged inner contour silhouette
      addTo(g, new THREE.BoxGeometry(0.36, 0.09, 0.018), makeMat(0xfbcfe8, 0.68), 0, -0.1, 0.06);
      // Tiny white peel tab sticker
      addTo(g, new THREE.BoxGeometry(0.16, 0.06, 0.02), makeMat(0xe2e8f0, 0.55), 0, 0.24, 0.05);
      break;
    }
    case 'rubber_goods': {
      // Red household rubber cleaning glove silhouette (distinct from tangled rubber bands)
      const gloveMat = makeMat(0xe11d48, 0.42, 0.05);
      const g = makeSubGroup(0, 0.38, 0, -0.12, 0.18, 0.06);
      // Rolled cuff & palm
      addTo(g, new THREE.CylinderGeometry(0.19, 0.22, 0.22, 16), gloveMat, 0, -0.22, 0).scale.set(1.08, 1, 0.52);
      addTo(g, new THREE.BoxGeometry(0.4, 0.36, 0.14), gloveMat, 0, 0.04, 0);
      // Four fingers
      const fingerSpecs = [
        [-0.14, 0.33, 0.26],
        [-0.045, 0.36, 0.32],
        [0.05, 0.35, 0.3],
        [0.145, 0.31, 0.22],
      ];
      for (const [fx, fy, fh] of fingerSpecs) {
        addTo(g, new THREE.CylinderGeometry(0.04, 0.044, fh, 10), gloveMat, fx, fy, 0);
      }
      // Thumb sticking outward
      addTo(g, new THREE.CylinderGeometry(0.042, 0.048, 0.22, 10), gloveMat, -0.26, 0.08, 0, 0, 0, 0.62);
      break;
    }
    case 'clothes_dryer': {
      // Warm cream clothes dryer with oversized smoked circular porthole door & top rotary dial panel
      add(new THREE.BoxGeometry(0.76, 0.72, 0.58), makeMat(0xfefce8, 0.4, 0.08), 0, 0.4, 0);
      // Upper slanted control header with round timer knob
      add(new THREE.BoxGeometry(0.72, 0.15, 0.05), makeMat(0xe2e8f0, 0.42), 0, 0.67, 0.295);
      add(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 16), makeMat(0x0f172a, 0.45), 0.22, 0.67, 0.335, Math.PI / 2, 0, 0);
      add(new THREE.BoxGeometry(0.22, 0.055, 0.025), makeMat(0xf97316, 0.3, 0.1, { emissive: 0xea580c, emissiveIntensity: 0.32 }), -0.18, 0.67, 0.33);
      // Large smoked circular dryer window & outer bezel
      add(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 22), makeMat(0x94a3b8, 0.3, 0.6), 0, 0.33, 0.295, Math.PI / 2, 0, 0);
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.075, 22), makeMat(0x334155, 0.15, 0.2), 0, 0.33, 0.302, Math.PI / 2, 0, 0);
      // Warm inner drum lint-glow hint
      add(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 18), makeMat(0x475569, 0.35, 0.4), 0, 0.33, 0.305, Math.PI / 2, 0, 0);
      break;
    }
    case 'pet_cap_label': {
      // Removed sky-blue PET bottle cap alongside a curled translucent peeled label band
      const g = makeSubGroup(0, 0.14, 0, 0, 0.24, 0);
      // Bottle cap sitting front-left
      addTo(g, new THREE.CylinderGeometry(0.22, 0.22, 0.16, 22), makeMat(0x0ea5e9, 0.36), -0.24, 0.08, 0.06);
      addTo(g, new THREE.CylinderGeometry(0.19, 0.19, 0.02, 20), makeMat(0x38bdf8, 0.32), -0.24, 0.17, 0.06);
      // Rolled-up peeled plastic bottle label band beside it
      addTo(g, new THREE.TorusGeometry(0.26, 0.06, 10, 24), makeMat(0xe0f2fe, 0.24, 0.05, { transparent: !gold, opacity: gold ? 1 : 0.8 }), 0.24, 0.22, -0.06, Math.PI / 2 - 0.15, 0.2, 0);
      addTo(g, new THREE.TorusGeometry(0.262, 0.024, 8, 24), makeMat(0x10b981, 0.4), 0.24, 0.25, -0.06, Math.PI / 2 - 0.15, 0.2, 0);
      break;
    }
    case 'empty_oil_bottle': {
      // Clear empty plastic cooking-oil bottle with detached red cap beside it (distinct from filled golden oil_bottle)
      const clearMat = makeMat(0xe0f2fe, 0.16, 0.08, { transparent: !gold, opacity: gold ? 1 : 0.56 });
      add(new THREE.CylinderGeometry(0.24, 0.26, 0.62, 18), clearMat, -0.08, 0.35, 0);
      add(new THREE.SphereGeometry(0.24, 14, 10), clearMat, -0.08, 0.66, 0).scale.set(1, 0.5, 1);
      add(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 14), clearMat, -0.08, 0.82, 0);
      // Faint translucent label band (empty interior visibly clear)
      add(new THREE.CylinderGeometry(0.256, 0.256, 0.2, 18), makeMat(0xfef3c7, 0.65, 0, { transparent: !gold, opacity: gold ? 1 : 0.72 }), -0.08, 0.34, 0);
      // Detached red cap resting on ground beside bottle
      add(new THREE.CylinderGeometry(0.095, 0.095, 0.085, 14), makeMat(0xef4444, 0.38), 0.32, 0.08, 0.1);
      break;
    }
    case 'cardboard':
    default: {
      // Single flat-folded corrugated cardboard sheet tied with twine (zero overlap)
      add(new THREE.BoxGeometry(0.92, 0.085, 0.72), makeMat(0xc08a52, 0.9), 0, 0.1, 0);
      add(new THREE.BoxGeometry(0.2, 0.012, 0.722), makeMat(0xe2d5be, 0.72), 0.16, 0.148, 0);
      // Cross twine straps seated cleanly around the single layer
      add(new THREE.BoxGeometry(0.94, 0.016, 0.045), makeMat(0x52525b, 0.68), 0, 0.158, 0);
      add(new THREE.BoxGeometry(0.94, 0.016, 0.045), makeMat(0x52525b, 0.68), 0, 0.05, 0);
      add(new THREE.BoxGeometry(0.045, 0.108, 0.74), makeMat(0x52525b, 0.68), 0, 0.104, 0);
      break;
    }
  }

  let halo: THREE.Mesh | null = null;
  let goldAura: GoldAuraRig | null = null;
  if (isGold) {
    const aura = attachGoldAura(group, spinTarget, castShadow, false);
    halo = aura.halo;
    goldAura = aura.goldAura;
  }

  return { group, spinTarget, halo, goldAura };
}

export function createArena(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  wide = false,
): ArenaBundle {
  const group = new THREE.Group();
  group.name = 'arenaGroup';
  scene.add(group);

  const courtW = wide ? 42 : 28;
  const halfW = courtW / 2;
  const wallX = halfW + 8.8;
  const { map: courtMap, roughnessMap: courtRough } = createCourtTextures(maxAnisotropy, wide);
  const wallTex = createWallTexture(maxAnisotropy);
  const ribbonTex = createRibbonTexture(maxAnisotropy);

  // Extended surrounding floor so nothing floats in void
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(wide ? 120 : 90, 90),
    new THREE.MeshStandardMaterial({ color: 0x0f1d2b, roughness: 0.88, metalness: 0.0 }),
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.06;
  outerFloor.receiveShadow = !isSoftwareGl;
  group.add(outerFloor);

  // Main polished maple basketball court
  const court = new THREE.Mesh(
    new THREE.BoxGeometry(courtW, 0.14, 38),
    new THREE.MeshStandardMaterial({
      map: courtMap,
      roughnessMap: courtRough,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  court.position.set(0, -0.07, 0);
  court.receiveShadow = !isSoftwareGl;
  group.add(court);

  // Back wall behind hoops
  const backWallMat = new THREE.MeshStandardMaterial({
    map: wallTex.clone(),
    roughness: 0.78,
    metalness: 0.05,
  });
  (backWallMat.map as THREE.CanvasTexture).repeat.set(wide ? 4.5 : 3, 1);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(courtW + 18, 12, 0.6), backWallMat);
  backWall.position.set(0, 6, -19.2);
  backWall.receiveShadow = !isSoftwareGl;
  group.add(backWall);

  // Side recessed arena walls behind bleachers
  const sideWallMat = new THREE.MeshStandardMaterial({
    map: wallTex.clone(),
    roughness: 0.82,
    metalness: 0.05,
  });
  (sideWallMat.map as THREE.CanvasTexture).repeat.set(4, 1);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 46), sideWallMat);
    sw.position.set(side * wallX, 6, 0);
    group.add(sw);
  }

  // Steel roof trusses & warm overhead light strips
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.45, metalness: 0.75 });
  const spotLights: THREE.MeshStandardMaterial[] = [];
  const lightXs = wide ? [-15, -5, 5, 15] : [-8, 0, 8];
  for (let z = -14; z <= 14; z += 7) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(wallX * 2 + 1, 0.45, 0.45), trussMat);
    beam.position.set(0, 12.2, z);
    group.add(beam);

    for (const x of lightXs) {
      const fixtureMat = new THREE.MeshStandardMaterial({
        color: 0xfff8e7,
        emissive: 0xfff1c9,
        emissiveIntensity: 1.15,
        roughness: 0.2,
      });
      spotLights.push(fixtureMat);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.65), fixtureMat);
      lamp.position.set(x, 11.9, z);
      group.add(lamp);
    }
  }

  // Glowing LED ribbon boards along baselines and sidelines
  const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
  for (const side of [-1, 1]) {
    const rb = new THREE.Mesh(new THREE.PlaneGeometry(38, 0.75), ribbonMat);
    rb.position.set(side * (halfW + 0.08), 0.45, 0);
    rb.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(rb);
  }

  // Back baseline ribbon board
  const backRibbon = new THREE.Mesh(new THREE.PlaneGeometry(courtW, 0.8), ribbonMat);
  backRibbon.position.set(0, 0.48, -18.88);
  group.add(backRibbon);

  // Two-tier arena bleachers on both sides
  const stepMat1 = new THREE.MeshStandardMaterial({ color: 0x243648, roughness: 0.72, metalness: 0.1 });
  const stepMat2 = new THREE.MeshStandardMaterial({ color: 0x1a2836, roughness: 0.76, metalness: 0.1 });
  for (const side of [-1, 1]) {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 36), stepMat1);
    b1.position.set(side * (halfW + 2.0), 0.65, 0);
    b1.receiveShadow = !isSoftwareGl;
    group.add(b1);

    const b2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.7, 36), stepMat2);
    b2.position.set(side * (halfW + 5.5), 1.35, 0);
    b2.receiveShadow = !isSoftwareGl;
    group.add(b2);

    // Subtle safety railing
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 36), trussMat);
    rail.position.set(side * (halfW + 0.22), 1.25, 0);
    group.add(rail);
  }

  // Instanced glossy sofubi penguin spectators (matching hero cat finish & low draw calls!)
  const penguinPalette = [0x1c2b45, 0x2a3b55, 0x334763, 0x24344d, 0x3d4f69];
  const sortingAccColors = [0xe94b4b, 0x2cb673, 0x3186ff, 0xf4c430];

  interface PenguinMeta {
    x: number;
    y: number; // bleacher top surface y
    z: number;
    phase: number;
    rotY: number;
    scale: number;
    accType: 'none' | 'cap' | 'flag';
    accIndex: number;
    accColor: number;
  }

  const penguins: PenguinMeta[] = [];
  const crowdBase: ArenaBundle['crowdBase'] = [];
  const capIndices: number[] = [];
  const flagIndices: number[] = [];
  let pIdx = 0;

  for (const side of [-1, 1]) {
    const faceYaw = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    for (let tier = 0; tier < 2; tier++) {
      const tx = side * (halfW + (tier === 0 ? 1.9 : 5.3));
      const yTop = tier === 0 ? 1.3 : 2.7;
      for (let z = -15.5; z <= 15.5; z += 1.65) {
        const px = tx + (((pIdx * 17) % 11) - 5) * 0.04;
        const pz = z + (((pIdx * 13) % 9) - 4) * 0.04;
        const scaleJitter = 0.92 + ((pIdx * 37) % 21) * 0.01;
        const yawJitter = (((pIdx * 29) % 19) - 9) * 0.03;
        const phase = pIdx * 0.67;
        const mod = pIdx % 3;
        const accType: PenguinMeta['accType'] = mod === 0 ? 'cap' : mod === 2 ? 'flag' : 'none';
        const accColor = sortingAccColors[pIdx % sortingAccColors.length];
        let accIndex = -1;
        if (accType === 'cap') {
          accIndex = capIndices.length;
          capIndices.push(pIdx);
        } else if (accType === 'flag') {
          accIndex = flagIndices.length;
          flagIndices.push(pIdx);
        }

        penguins.push({
          x: px,
          y: yTop,
          z: pz,
          phase,
          rotY: faceYaw + yawJitter,
          scale: scaleJitter,
          accType,
          accIndex,
          accColor,
        });
        crowdBase.push({
          x: px,
          y: yTop + 0.59 * scaleJitter,
          z: pz,
          phase,
          rotY: faceYaw + yawJitter,
          scale: scaleJitter,
        });
        pIdx++;
      }
    }
  }

  const pCount = penguins.length;
  // Shared sofubi vinyl glossy finish matching the hero cat
  const bodyGeo = new THREE.CapsuleGeometry(0.36, 0.46, 8, 16);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.08 });
  const crowdMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, pCount);
  crowdMesh.frustumCulled = false;

  // Curved cream belly & cute face decal (wraps smoothly around front of capsule!)
  const faceGeo = new THREE.PlaneGeometry(0.64, 0.78, 6, 3);
  const fPos = faceGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i);
    const theta = fx / 0.368;
    const curveZ = Math.cos(theta) * 0.368;
    const curveX = Math.sin(theta) * 0.368;
    // Slight vertical tuck near top/bottom so it hugs the capsule shoulders
    const yNorm = Math.abs(fy) / 0.39;
    const tuck = Math.max(0.84, 1 - Math.max(0, yNorm - 0.55) * 0.35);
    fPos.setXYZ(i, curveX * tuck, fy, curveZ * tuck);
  }
  faceGeo.computeVertexNormals();
  const penguinFaceTex = createPenguinFaceTexture(maxAnisotropy);
  const faceMat = new THREE.MeshStandardMaterial({
    map: penguinFaceTex,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.34,
    metalness: 0.02,
  });
  const faceMesh = new THREE.InstancedMesh(faceGeo, faceMat, pCount);
  faceMesh.frustumCulled = false;
  faceMesh.userData.isDecal = true;

  // Cute orange cone beaks
  const beakGeo = new THREE.ConeGeometry(0.1, 0.25, 10);
  beakGeo.rotateX(Math.PI / 2);
  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xff9b28,
    roughness: 0.3,
    metalness: 0.04,
  });
  const beakMesh = new THREE.InstancedMesh(beakGeo, beakMat, pCount);
  beakMesh.frustumCulled = false;
  beakMesh.userData.isDecal = true;

  // Animated flippers (2 per penguin)
  const flipperGeo = new THREE.CapsuleGeometry(0.09, 0.28, 5, 10);
  const flipperMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.08 });
  const flipperMesh = new THREE.InstancedMesh(flipperGeo, flipperMat, pCount * 2);
  flipperMesh.frustumCulled = false;
  flipperMesh.userData.isDecal = true;

  // Sorting 4-color mini caps
  const capCount = Math.max(1, capIndices.length);
  const capGeo = new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const brimGeo = new THREE.BoxGeometry(0.32, 0.055, 0.24);
  const accMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.06 });
  const capMesh = new THREE.InstancedMesh(capGeo, accMat, capCount);
  const brimMesh = new THREE.InstancedMesh(brimGeo, accMat, capCount);
  capMesh.frustumCulled = false;
  brimMesh.frustumCulled = false;
  capMesh.userData.isDecal = true;
  brimMesh.userData.isDecal = true;

  // Sorting 4-color headbands & mini cheer flags
  const flagCount = Math.max(1, flagIndices.length);
  const bandGeo = new THREE.TorusGeometry(0.35, 0.045, 7, 16);
  bandGeo.rotateX(Math.PI / 2);
  const poleGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.48, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const flagGeo = new THREE.BoxGeometry(0.26, 0.17, 0.035);
  const bandMesh = new THREE.InstancedMesh(bandGeo, accMat, flagCount);
  const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, flagCount);
  const flagMesh = new THREE.InstancedMesh(flagGeo, accMat, flagCount);
  bandMesh.frustumCulled = false;
  poleMesh.frustumCulled = false;
  flagMesh.frustumCulled = false;
  bandMesh.userData.isDecal = true;
  poleMesh.userData.isDecal = true;
  flagMesh.userData.isDecal = true;

  // Assign per-instance colors once
  const tmpColor = new THREE.Color();
  for (let i = 0; i < pCount; i++) {
    const p = penguins[i];
    tmpColor.setHex(penguinPalette[i % penguinPalette.length]);
    crowdMesh.setColorAt(i, tmpColor);
    flipperMesh.setColorAt(i * 2, tmpColor);
    flipperMesh.setColorAt(i * 2 + 1, tmpColor);

    if (p.accType === 'cap') {
      tmpColor.setHex(p.accColor);
      capMesh.setColorAt(p.accIndex, tmpColor);
      brimMesh.setColorAt(p.accIndex, tmpColor);
    } else if (p.accType === 'flag') {
      tmpColor.setHex(p.accColor);
      bandMesh.setColorAt(p.accIndex, tmpColor);
      flagMesh.setColorAt(p.accIndex, tmpColor);
    }
  }
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  if (flipperMesh.instanceColor) flipperMesh.instanceColor.needsUpdate = true;
  if (capMesh.instanceColor) capMesh.instanceColor.needsUpdate = true;
  if (brimMesh.instanceColor) brimMesh.instanceColor.needsUpdate = true;
  if (bandMesh.instanceColor) bandMesh.instanceColor.needsUpdate = true;
  if (flagMesh.instanceColor) flagMesh.instanceColor.needsUpdate = true;

  group.add(crowdMesh, faceMesh, beakMesh, flipperMesh, capMesh, brimMesh, bandMesh, poleMesh, flagMesh);

  // Reusable math scratch objects (zero GC inside frame loop)
  const _rootMat = new THREE.Matrix4();
  const _localMat = new THREE.Matrix4();
  const _outMat = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3();
  const _eul = new THREE.Euler();

  const updateCrowd = (elapsed: number, waveElapsed: number, fever: boolean) => {
    const amp = fever ? 0.2 : 0.14;
    const bounceSpd = fever ? 6.2 : 3.4;

    for (let i = 0; i < pCount; i++) {
      const p = penguins[i];
      const sq = Math.sin(elapsed * bounceSpd + p.phase) * amp;
      const sy = Math.max(0.72, 1 + sq);
      const sxz = 1 / Math.sqrt(sy);

      // Z-axis staggered dunk cheer wave ("応援ウェーブ")
      const delay = (15.5 - p.z) * 0.032;
      const localW = waveElapsed - delay;
      let jumpY = 0;
      let flipperRaise = 0;
      if (localW > 0 && localW < 0.78) {
        const u = localW / 0.78;
        const wave = Math.sin(u * Math.PI);
        jumpY = wave * (fever ? 1.05 : 0.85);
        flipperRaise = wave * 1.95;
      } else if (fever) {
        jumpY = Math.abs(Math.sin(elapsed * 7.5 + p.phase)) * 0.35;
        flipperRaise = 0.7 + Math.sin(elapsed * 9 + p.phase) * 0.55;
      }

      const swayZ = Math.sin(elapsed * (fever ? 4.4 : 2.2) + p.phase) * (amp * 0.55);

      // Grounded penguin root matrix (pivot at bleacher surface)
      _pos.set(p.x, p.y + jumpY, p.z);
      _eul.set(0, p.rotY, swayZ);
      _quat.setFromEuler(_eul);
      _scl.set(p.scale * sxz, p.scale * sy, p.scale * sxz);
      _rootMat.compose(_pos, _quat, _scl);

      // Body
      _pos.set(0, 0.59, 0);
      _quat.identity();
      _scl.set(1, 1, 1);
      _localMat.compose(_pos, _quat, _scl);
      _outMat.multiplyMatrices(_rootMat, _localMat);
      crowdMesh.setMatrixAt(i, _outMat);

      // Curved face/belly decal
      _pos.set(0, 0.56, 0.008);
      _quat.identity();
      _scl.set(1, 1, 1);
      _localMat.compose(_pos, _quat, _scl);
      _outMat.multiplyMatrices(_rootMat, _localMat);
      faceMesh.setMatrixAt(i, _outMat);

      // Orange beak
      _pos.set(0, 0.72, 0.43);
      _quat.identity();
      _scl.set(1, 1, 1);
      _localMat.compose(_pos, _quat, _scl);
      _outMat.multiplyMatrices(_rootMat, _localMat);
      beakMesh.setMatrixAt(i, _outMat);

      // Flippers (hug sides at rest, swing wide outward & up on dunk cheer!)
      _pos.set(-0.39, 0.54 + flipperRaise * 0.08, 0.04);
      _eul.set(0, 0, -0.28 - flipperRaise * 0.65);
      _quat.setFromEuler(_eul);
      _localMat.compose(_pos, _quat, _scl);
      _outMat.multiplyMatrices(_rootMat, _localMat);
      flipperMesh.setMatrixAt(i * 2, _outMat);

      _pos.set(0.39, 0.54 + flipperRaise * 0.08, 0.04);
      _eul.set(0, 0, 0.28 + flipperRaise * 0.65);
      _quat.setFromEuler(_eul);
      _localMat.compose(_pos, _quat, _scl);
      _outMat.multiplyMatrices(_rootMat, _localMat);
      flipperMesh.setMatrixAt(i * 2 + 1, _outMat);

      // Accessories
      if (p.accType === 'cap') {
        _pos.set(0, 0.96, 0);
        _quat.identity();
        _localMat.compose(_pos, _quat, _scl);
        _outMat.multiplyMatrices(_rootMat, _localMat);
        capMesh.setMatrixAt(p.accIndex, _outMat);

        _pos.set(0, 0.97, 0.25);
        _quat.identity();
        _localMat.compose(_pos, _quat, _scl);
        _outMat.multiplyMatrices(_rootMat, _localMat);
        brimMesh.setMatrixAt(p.accIndex, _outMat);
      } else if (p.accType === 'flag') {
        _pos.set(0, 0.86, 0);
        _quat.identity();
        _localMat.compose(_pos, _quat, _scl);
        _outMat.multiplyMatrices(_rootMat, _localMat);
        bandMesh.setMatrixAt(p.accIndex, _outMat);

        const waveTilt = -0.15 + flipperRaise * 0.28 + Math.sin(elapsed * (fever ? 11 : 4.2) + p.phase) * 0.14;
        _pos.set(0.45, 0.78 + flipperRaise * 0.12, 0.12);
        _eul.set(0, 0, waveTilt);
        _quat.setFromEuler(_eul);
        _localMat.compose(_pos, _quat, _scl);
        _outMat.multiplyMatrices(_rootMat, _localMat);
        poleMesh.setMatrixAt(p.accIndex, _outMat);

        _pos.set(0.45 + Math.cos(waveTilt) * 0.12 - Math.sin(waveTilt) * 0.14, 0.92 + flipperRaise * 0.12, 0.12);
        _eul.set(0, Math.sin(elapsed * 8 + p.phase) * 0.16, waveTilt);
        _quat.setFromEuler(_eul);
        _localMat.compose(_pos, _quat, _scl);
        _outMat.multiplyMatrices(_rootMat, _localMat);
        flagMesh.setMatrixAt(p.accIndex, _outMat);
      }
    }

    crowdMesh.instanceMatrix.needsUpdate = true;
    faceMesh.instanceMatrix.needsUpdate = true;
    beakMesh.instanceMatrix.needsUpdate = true;
    flipperMesh.instanceMatrix.needsUpdate = true;
    capMesh.instanceMatrix.needsUpdate = true;
    brimMesh.instanceMatrix.needsUpdate = true;
    bandMesh.instanceMatrix.needsUpdate = true;
    poleMesh.instanceMatrix.needsUpdate = true;
    flagMesh.instanceMatrix.needsUpdate = true;
  };

  // Seed initial matrices so frame 0 renders penguins properly grounded
  updateCrowd(0, -999, false);
  crowdMesh.computeBoundingSphere();

  const disposeCrowd = () => {
    penguinFaceTex.dispose();
  };

  // Jumbotron live scoreboard on the back wall
  const scoreboard = new ScoreboardCanvas(maxAnisotropy);
  const bw = wide ? 16.0 : 13.2;
  const boardGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.25,
  });
  const boardHalo = new THREE.Mesh(
    new THREE.BoxGeometry(bw + 0.65, 4.75, 0.36),
    boardGlowMat,
  );
  boardHalo.position.set(0, 8.2, -18.84);
  boardHalo.userData.isDecal = true;
  group.add(boardHalo);

  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(bw, 4.15, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x101923, roughness: 0.35, metalness: 0.72 }),
  );
  boardFrame.position.set(0, 8.2, -18.75);
  group.add(boardFrame);

  const boardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(wide ? 15.2 : 12.6, 3.65),
    new THREE.MeshBasicMaterial({ map: scoreboard.texture }),
  );
  boardScreen.position.set(0, 8.2, -18.48);
  group.add(boardScreen);

  // Sweeping stadium celebration light cones (visible only on dunk flash & Fever!)
  const partyBeams: ArenaBundle['partyBeams'] = [];
  const beamGeo = new THREE.ConeGeometry(4.2, 17, 16, 1, true);
  beamGeo.translate(0, -8.5, 0);
  const beamPositions = wide ? [-13.5, -4.5, 4.5, 13.5] : [-8.5, -2.8, 2.8, 8.5];
  beamPositions.forEach((bx, idx) => {
    const beamMat = new THREE.MeshBasicMaterial({
      color: idx % 2 === 0 ? 0xfde047 : 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(bx, 11.8, -11.5);
    const baseRotZ = (idx < 2 ? 1 : -1) * 0.24;
    beam.rotation.set(0.28, 0, baseRotZ);
    beam.userData.isDecal = true;
    beam.visible = false;
    group.add(beam);
    partyBeams.push({ mesh: beam, mat: beamMat, baseRotZ, phase: idx * 1.4 });
  });

  // Accent point lights over the hoops (non-shadow for speed)
  const courtKeyMat: THREE.PointLight[] = [];
  if (wide) {
    const specs: Array<[number, number]> = [
      [0xff5a5a, -11.4],
      [0x34d399, -3.8],
      [0x60a5fa, 3.8],
      [0xfbbf24, 11.4],
    ];
    for (const [hex, lx] of specs) {
      const pl = new THREE.PointLight(hex, 7.5, 18, 1.8);
      pl.position.set(lx, 5.2, -13.2);
      group.add(pl);
      courtKeyMat.push(pl);
    }
  } else {
    const burnLight = new THREE.PointLight(0xff5a5a, 8, 18, 1.8);
    burnLight.position.set(-5.2, 5.2, -13.2);
    group.add(burnLight);
    const resLight = new THREE.PointLight(0x34d399, 8, 18, 1.8);
    resLight.position.set(5.2, 5.2, -13.2);
    group.add(resLight);
    courtKeyMat.push(burnLight, resLight);
  }

  return {
    group,
    scoreboard,
    boardGlowMat,
    partyBeams,
    crowdMesh,
    crowdBase,
    updateCrowd,
    disposeCrowd,
    ribbonTex,
    spotLights,
    courtKeyMat,
  };
}
