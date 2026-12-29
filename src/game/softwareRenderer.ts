import * as THREE from 'three';
import { CATEGORY_META, type TrashCategory } from './types';

interface RenderTri {
  z: number;
  fill: string;
  stroke: string;
  alpha: number;
  pts: Array<[number, number]>;
  isNet?: boolean;
}

const _lightDir = new THREE.Vector3(0.32, 0.84, 0.44).normalize();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _nrm = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _worldMat = new THREE.Matrix4();
const _instMat = new THREE.Matrix4();
const _color = new THREE.Color();
const _instColor = new THREE.Color();
const _fogColor = new THREE.Color(0x0c1926);

function clipAndProject(
  w0: THREE.Vector3,
  w1: THREE.Vector3,
  w2: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
  hw: number,
  hh: number,
  focal: number,
): { pts: Array<[number, number]>; avgZ: number } | null {
  const v0 = w0.applyMatrix4(camera.matrixWorldInverse);
  const v1 = w1.applyMatrix4(camera.matrixWorldInverse);
  const v2 = w2.applyMatrix4(camera.matrixWorldInverse);

  // Near plane clipping at z = -0.25
  const near = -0.25;
  const in0 = v0.z < near;
  const in1 = v1.z < near;
  const in2 = v2.z < near;
  if (!in0 && !in1 && !in2) return null;

  const poly: THREE.Vector3[] = [];
  const verts = [v0, v1, v2];
  const ins = [in0, in1, in2];
  for (let i = 0; i < 3; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % 3];
    const ia = ins[i];
    const ib = ins[(i + 1) % 3];
    if (ia) poly.push(a);
    if (ia !== ib) {
      const t = (near - a.z) / (b.z - a.z);
      poly.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, near));
    }
  }
  if (poly.length < 3) return null;

  const pts: Array<[number, number]> = [];
  let sumZ = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    sumZ += p.z;
    const invZ = -1 / p.z;
    pts.push([hw + p.x * invZ * focal, hh - p.y * invZ * focal]);
  }
  return { pts, avgZ: sumZ / poly.length };
}

function projectPoint(
  x: number,
  y: number,
  z: number,
  camera: THREE.PerspectiveCamera,
  hw: number,
  hh: number,
  focal: number,
): [number, number] | null {
  _vA.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  if (_vA.z >= -0.25) return null;
  const invZ = -1 / _vA.z;
  return [hw + _vA.x * invZ * focal, hh - _vA.y * invZ * focal];
}

function shadeHex(
  base: THREE.Color,
  normal: THREE.Vector3,
  avgZ: number,
  emissive?: THREE.Color,
  emissiveIntensity = 0,
): string {
  const ndl = Math.max(0, normal.dot(_lightDir));
  const sky = 0.5 + 0.5 * normal.y;
  const shade = 0.44 + 0.34 * sky + 0.42 * ndl;
  _color.copy(base).multiplyScalar(shade);
  if (emissive && emissiveIntensity > 0) {
    _color.r = Math.min(1, _color.r + emissive.r * emissiveIntensity * 0.45);
    _color.g = Math.min(1, _color.g + emissive.g * emissiveIntensity * 0.45);
    _color.b = Math.min(1, _color.b + emissive.b * emissiveIntensity * 0.45);
  }
  // Subtle arena distance fog
  const dist = Math.abs(avgZ);
  const fogT = Math.min(0.62, Math.max(0, (dist - 24) / 48));
  if (fogT > 0) _color.lerp(_fogColor, fogT);
  return '#' + _color.getHexString();
}

export class Software3DRenderer {
  public readonly domElement: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;

  // Hooks to render crisp 2D overlays mapped into 3D space (court lines, scoreboard, backboards)
  public onDrawCourt?: (
    ctx: CanvasRenderingContext2D,
    proj: (x: number, y: number, z: number) => [number, number] | null,
  ) => void;
  public scoreboardCanvas: HTMLCanvasElement | null = null;
  public hoopRefs: Array<{ x: number; category: TrashCategory }> = [];
  public wide = false;

  constructor() {
    this.domElement = document.createElement('canvas');
    this.domElement.style.display = 'block';
    this.domElement.style.width = '100%';
    this.domElement.style.height = '100%';
    this.ctx = this.domElement.getContext('2d')!;
  }

  public setSize(w: number, h: number) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    this.domElement.width = Math.round(this.width * dpr);
    this.domElement.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    opts?: {
      fever?: boolean;
      score?: number;
      timeLeft?: number;
      combo?: number;
      urgentBlink?: boolean;
      banner?: string;
      dim?: number;
    },
  ) {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const hw = W / 2;
    const hh = H / 2;
    const focal = hh / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const proj = (x: number, y: number, z: number) => projectPoint(x, y, z, camera, hw, hh, focal);

    // Arena backdrop gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, opts?.fever ? '#2b1e10' : '#0f2030');
    bg.addColorStop(0.55, '#0b1824');
    bg.addColorStop(1, '#08111a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Crisp painted court drawn first (guaranteed under every actor, zero Z-fighting!)
    this.drawCourtFloor(ctx, proj, opts?.fever ?? false);

    // Collect back-wall scoreboard & dynamic meshes
    const tris: RenderTri[] = [];
    const shadows: Array<{ x: number; z: number; rx: number; rz: number }> = [];

    // Draw scoreboard panel behind hoops in 3D space
    const sbTL = proj(-6.3, 10.0, -18.5);
    const sbTR = proj(6.3, 10.0, -18.5);
    const sbBR = proj(6.3, 6.35, -18.5);
    const sbBL = proj(-6.3, 6.35, -18.5);

    // Back wall quad
    const wallHalf = this.wide ? 24 : 18;
    const bwPts = [
      proj(-wallHalf, 12, -19.2),
      proj(wallHalf, 12, -19.2),
      proj(wallHalf, 0, -19.2),
      proj(-wallHalf, 0, -19.2),
    ];
    if (bwPts.every(Boolean)) {
      ctx.fillStyle = '#182b3e';
      ctx.beginPath();
      ctx.moveTo(bwPts[0]![0], bwPts[0]![1]);
      for (let i = 1; i < 4; i++) ctx.lineTo(bwPts[i]![0], bwPts[i]![1]);
      ctx.closePath();
      ctx.fill();

      // Wooden lower wainscoting stripe
      const wwPts = [
        proj(-wallHalf, 4.1, -19.15),
        proj(wallHalf, 4.1, -19.15),
        proj(wallHalf, 0, -19.15),
        proj(-wallHalf, 0, -19.15),
      ];
      if (wwPts.every(Boolean)) {
        ctx.fillStyle = '#6c4424';
        ctx.beginPath();
        ctx.moveTo(wwPts[0]![0], wwPts[0]![1]);
        for (let i = 1; i < 4; i++) ctx.lineTo(wwPts[i]![0], wwPts[i]![1]);
        ctx.closePath();
        ctx.fill();
      }
      // Accent bar
      const barL = proj(-wallHalf, 4.15, -19.12);
      const barR = proj(wallHalf, 4.15, -19.12);
      if (barL && barR) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(barL[0], barL[1]);
        ctx.lineTo(barR[0], barR[1]);
        ctx.stroke();
      }
    }

    // Bleachers & walls drawn simply as background shapes
    const courtHalf = this.wide ? 21 : 14;
    for (const side of [-1, 1]) {
      const bPts = [
        proj(side * (courtHalf + 0.3), 1.3, -18),
        proj(side * (courtHalf + 8.0), 2.8, -18),
        proj(side * (courtHalf + 8.0), 2.8, 18),
        proj(side * (courtHalf + 0.3), 1.3, 18),
      ];
      if (bPts.some(Boolean)) {
        const valid = bPts.filter(Boolean) as Array<[number, number]>;
        if (valid.length >= 3) {
          ctx.fillStyle = '#1e2f40';
          ctx.beginPath();
          ctx.moveTo(valid[0][0], valid[0][1]);
          for (let i = 1; i < valid.length; i++) ctx.lineTo(valid[i][0], valid[i][1]);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Dim court, back wall, and bleachers during dunk blackout so scoreboard & ribbons pop
    if (opts?.dim && opts.dim > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(2, 5, 13, ${Math.min(0.68, opts.dim * 0.62).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Draw scoreboard in 3D space
    if (sbTL && sbTR && sbBR && sbBL) {
      this.drawScoreboardQuad(ctx, sbTL, sbTR, sbBR, sbBL, opts);
    }

    // Draw glowing ribbon strips along sidelines
    for (const side of [-1, 1]) {
      const r0 = proj(side * (courtHalf + 0.08), 0.72, -18);
      const r1 = proj(side * (courtHalf + 0.08), 0.72, 18);
      const r2 = proj(side * (courtHalf + 0.08), 0.14, 18);
      const r3 = proj(side * (courtHalf + 0.08), 0.14, -18);
      if (r0 && r1 && r2 && r3) {
        ctx.fillStyle = '#0d2236';
        ctx.beginPath();
        ctx.moveTo(r0[0], r0[1]);
        ctx.lineTo(r1[0], r1[1]);
        ctx.lineTo(r2[0], r2[1]);
        ctx.lineTo(r3[0], r3[1]);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = opts?.fever ? '#fde047' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(r0[0], r0[1]);
        ctx.lineTo(r1[0], r1[1]);
        ctx.stroke();
      }
    }

    // Traverse scene meshes (skipping flat court & walls already drawn crisply)
    scene.traverse((obj) => {
      if (!obj.visible) return;
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;

        // Collect contact shadows separately so they stay flat beneath objects
        const geom = mesh.geometry;
        if (mesh.userData.isShadow) {
          shadows.push({
            x: mesh.position.x,
            z: mesh.position.z,
            rx: 0.75 * mesh.scale.x,
            rz: 0.75 * mesh.scale.y,
          });
          return;
        }

        // Skip giant arena static floor/walls/roof meshes that are direct children of scene or arenaGroup
        if (
          (mesh.parent === scene || mesh.parent?.name === 'arenaGroup') &&
          !(mesh as THREE.InstancedMesh).isInstancedMesh &&
          (mesh.position.y < -0.04 ||
            Math.abs(mesh.position.z) >= 18.4 ||
            Math.abs(mesh.position.x) >= courtHalf ||
            mesh.position.y >= 11.5)
        ) {
          return;
        }

        const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material & {
          color?: THREE.Color;
          emissive?: THREE.Color;
          emissiveIntensity?: number;
          opacity?: number;
          transparent?: boolean;
          wireframe?: boolean;
          map?: THREE.Texture | null;
          uniforms?: { uBaseColor?: { value: THREE.Color } };
        };
        if (!mat || mesh.userData.isDecal) return;

        // Special crisp rendering for instanced crowd
        if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
          const im = mesh as THREE.InstancedMesh;
          const pos = geom.attributes.position;
          const idx = geom.index;
          if (!pos) return;
          for (let k = 0; k < im.count; k++) {
            im.getMatrixAt(k, _instMat);
            _vA.setFromMatrixPosition(_instMat);
            const p = proj(_vA.x, _vA.y, _vA.z);
            if (!p) continue;
            const zCam = _vA.clone().applyMatrix4(camera.matrixWorldInverse).z;
            if (zCam >= -0.3) continue;
            const size = Math.max(4, (0.48 / Math.abs(zCam)) * focal);
            if (im.instanceColor) im.getColorAt(k, _instColor);
            else _instColor.setHex(0x38bdf8);
            const distFog = Math.min(0.45, Math.max(0, (Math.abs(zCam) - 24) / 48));
            _instColor.lerp(_fogColor, distFog);
            tris.push({
              z: zCam - 2, // keep behind court foreground slightly
              fill: '#' + _instColor.getHexString(),
              stroke: '#' + _instColor.getHexString(),
              alpha: 1,
              pts: [
                [p[0] - size * 0.55, p[1] - size * 0.9],
                [p[0] + size * 0.55, p[1] - size * 0.9],
                [p[0] + size * 0.65, p[1] + size * 0.9],
                [p[0] - size * 0.65, p[1] + size * 0.9],
              ],
            });
          }
          // unused variables kept silent
          void idx;
          return;
        }

        // Special flat floor aura ring
        if (geom.type === 'RingGeometry') {
          const wp = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
          const center = proj(wp.x, wp.y, wp.z);
          const edge = proj(wp.x + 0.95 * mesh.scale.x, wp.y, wp.z);
          if (center && edge) {
            const rad = Math.max(10, Math.abs(edge[0] - center[0]));
            ctx.save();
            ctx.strokeStyle = mat.color ? '#' + mat.color.getHexString() : '#38bdf8';
            ctx.globalAlpha = mat.opacity ?? 0.65;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.ellipse(center[0], center[1], rad, rad * 0.44, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          return;
        }

        const pos = geom.attributes.position;
        if (!pos) return;
        const idx = geom.index;
        const count = idx ? idx.count : pos.count;
        const baseColor =
          mat.color ??
          (mat.userData.swColor as THREE.Color | undefined) ??
          mat.uniforms?.uBaseColor?.value ??
          new THREE.Color(0xd1d5db);
        const alpha = mat.transparent ? (mat.opacity ?? 1) : 1;
        const isWire = Boolean(mat.wireframe);
        _worldMat.copy(mesh.matrixWorld);

        // Coarse stride for high-poly spheres/capsules on software renderer for crisp 60fps
        const isHighPoly = count > 260;
        const step = isHighPoly ? 3 : 3;

        for (let i = 0; i < count; i += step) {
          const i0 = idx ? idx.getX(i) : i;
          const i1 = idx ? idx.getX(i + 1) : i + 1;
          const i2 = idx ? idx.getX(i + 2) : i + 2;

          _vA.fromBufferAttribute(pos, i0).applyMatrix4(_worldMat);
          _vB.fromBufferAttribute(pos, i1).applyMatrix4(_worldMat);
          _vC.fromBufferAttribute(pos, i2).applyMatrix4(_worldMat);

          _e1.subVectors(_vB, _vA);
          _e2.subVectors(_vC, _vA);
          _nrm.crossVectors(_e1, _e2).normalize();

          if (!isWire) {
            _camDir.subVectors(camera.position, _vA);
            if (_nrm.dot(_camDir) <= 0) continue;
          }

          const clipped = clipAndProject(_vA, _vB, _vC, camera, hw, hh, focal);
          if (!clipped) continue;

          if (isWire) {
            tris.push({
              z: clipped.avgZ,
              fill: '',
              stroke: '#f8fafc',
              alpha: 0.78,
              pts: clipped.pts,
              isNet: true,
            });
          } else {
            const fill = shadeHex(baseColor, _nrm, clipped.avgZ, mat.emissive, mat.emissiveIntensity);
            tris.push({
              z: clipped.avgZ,
              fill,
              stroke: fill,
              alpha,
              pts: clipped.pts,
            });
          }
        }
      }
    });

    // Draw soft radial contact shadows directly onto the hardwood court before 3D actors
    for (const s of shadows) {
      const p = proj(s.x, 0.02, s.z);
      const pe = proj(s.x + s.rx, 0.02, s.z);
      if (!p || !pe) continue;
      const rad = Math.max(8, Math.abs(pe[0] - p[0]));
      ctx.fillStyle = 'rgba(6, 12, 20, 0.34)';
      ctx.beginPath();
      ctx.ellipse(p[0], p[1], rad, rad * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Painter's algorithm sort (far to near; camera looks down -Z, so smaller z is farther!)
    tris.sort((a, b) => a.z - b.z);

    // Precompute backboard plane depth in camera space so decals draw behind rims/nets/cat but in front of board backing
    const hoopCamZ = this.hoopRefs.map((h) => {
      _vA.set(h.x, 4.85, -14.79).applyMatrix4(camera.matrixWorldInverse);
      return { ...h, z: _vA.z, drawn: false };
    });

    for (let i = 0; i < tris.length; i++) {
      const t = tris[i];
      for (const h of hoopCamZ) {
        if (!h.drawn && t.z > h.z) {
          this.drawBackboardDecal(ctx, proj, h.x, h.category);
          h.drawn = true;
        }
      }
      ctx.beginPath();
      ctx.moveTo(t.pts[0][0], t.pts[0][1]);
      for (let j = 1; j < t.pts.length; j++) {
        ctx.lineTo(t.pts[j][0], t.pts[j][1]);
      }
      ctx.closePath();
      if (t.alpha < 1) ctx.globalAlpha = t.alpha;
      if (t.isNet) {
        ctx.strokeStyle = t.stroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else {
        ctx.fillStyle = t.fill;
        ctx.strokeStyle = t.stroke;
        ctx.lineWidth = 0.7;
        ctx.fill();
        ctx.stroke();
      }
      if (t.alpha < 1) ctx.globalAlpha = 1;
    }

    // Draw any remaining backboard decals if nothing was closer
    for (const h of hoopCamZ) {
      if (!h.drawn) this.drawBackboardDecal(ctx, proj, h.x, h.category);
    }
  }

  private drawCourtFloor(
    ctx: CanvasRenderingContext2D,
    proj: (x: number, y: number, z: number) => [number, number] | null,
    fever: boolean,
  ) {
    const half = this.wide ? 21 : 14;
    // Draw outer hardwood court polygon
    const corners = [
      proj(-half, 0, -19),
      proj(half, 0, -19),
      proj(half, 0, 19),
      proj(-half, 0, 19),
    ];
    if (corners.some((c) => c === null)) {
      ctx.fillStyle = '#c28546';
      ctx.fillRect(0, this.height * 0.42, this.width, this.height * 0.58);
      return;
    }

    const grad = ctx.createLinearGradient(0, corners[0]![1], 0, corners[2]![1]);
    grad.addColorStop(0, fever ? '#d6a057' : '#b87d3e');
    grad.addColorStop(0.55, '#ca8e4e');
    grad.addColorStop(1, '#a66f36');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(corners[0]![0], corners[0]![1]);
    ctx.lineTo(corners[1]![0], corners[1]![1]);
    ctx.lineTo(corners[2]![0], corners[2]![1]);
    ctx.lineTo(corners[3]![0], corners[3]![1]);
    ctx.closePath();
    ctx.fill();

    // Subtle parquet plank perspective lines
    ctx.strokeStyle = 'rgba(92, 50, 18, 0.22)';
    ctx.lineWidth = 1;
    for (let x = -half + 2; x <= half - 2; x += 2) {
      const a = proj(x, 0, -19);
      const b = proj(x, 0, 19);
      if (a && b) {
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
    }

    const drawQuad = (x0: number, z0: number, x1: number, z1: number, fill: string, stroke?: string) => {
      const p0 = proj(x0, 0.01, z0);
      const p1 = proj(x1, 0.01, z0);
      const p2 = proj(x1, 0.01, z1);
      const p3 = proj(x0, 0.01, z1);
      if (!p0 || !p1 || !p2 || !p3) return;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.closePath();
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    };

    if (this.wide) {
      drawQuad(-14.3, -16.5, -8.5, -6.0, 'rgba(220, 38, 38, 0.28)', 'rgba(255,255,255,0.85)');
      drawQuad(-6.7, -16.5, -0.9, -6.0, 'rgba(5, 150, 105, 0.28)', 'rgba(255,255,255,0.85)');
      drawQuad(0.9, -16.5, 6.7, -6.0, 'rgba(37, 99, 235, 0.28)', 'rgba(255,255,255,0.85)');
      drawQuad(8.5, -16.5, 14.3, -6.0, 'rgba(217, 119, 6, 0.28)', 'rgba(255,255,255,0.85)');
    } else {
      drawQuad(-8.8, -16.5, -2.0, -6.0, 'rgba(220, 38, 38, 0.28)', 'rgba(255,255,255,0.85)');
      drawQuad(2.0, -16.5, 8.8, -6.0, 'rgba(5, 150, 105, 0.28)', 'rgba(255,255,255,0.85)');
    }

    // Outer court boundary lines
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(corners[0]![0], corners[0]![1]);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i]![0], corners[i]![1]);
    ctx.closePath();
    ctx.stroke();

    // Midcourt line
    const ml = proj(-half, 0.01, 2.2);
    const mr = proj(half, 0.01, 2.2);
    if (ml && mr) {
      ctx.beginPath();
      ctx.moveTo(ml[0], ml[1]);
      ctx.lineTo(mr[0], mr[1]);
      ctx.stroke();
    }

    // Center court emblem circle
    const cCenter = proj(0, 0.01, 2.2);
    const cEdge = proj(3.0, 0.01, 2.2);
    if (cCenter && cEdge) {
      const r = Math.abs(cEdge[0] - cCenter[0]);
      ctx.fillStyle = '#163047';
      ctx.beginPath();
      ctx.ellipse(cCenter[0], cCenter[1], r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(cCenter[0], cCenter[1] + r * 0.05, r * 0.28, r * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lane text labels on court
    ctx.save();
    ctx.font = `900 ${this.wide ? 15 : 18}px "M PLUS Rounded 1c", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    if (this.wide) {
      const lanes: Array<[number, string]> = [
        [-11.4, '可燃'],
        [-3.8, '資源'],
        [3.8, '不燃'],
        [11.4, '粗大/他'],
      ];
      for (const [lx, txt] of lanes) {
        const pt = proj(lx, 0.02, -11.2);
        if (pt) ctx.fillText(txt, pt[0], pt[1]);
      }
    } else {
      const lLbl = proj(-5.4, 0.02, -11.2);
      const rLbl = proj(5.4, 0.02, -11.2);
      if (lLbl) ctx.fillText('可燃', lLbl[0], lLbl[1]);
      if (rLbl) ctx.fillText('資源', rLbl[0], rLbl[1]);
    }
    ctx.restore();
  }

  private drawBackboardDecal(
    ctx: CanvasRenderingContext2D,
    proj: (x: number, y: number, z: number) => [number, number] | null,
    x: number,
    category: TrashCategory,
  ) {
    const tl = proj(x - 1.85, 6.05, -14.78);
    const tr = proj(x + 1.85, 6.05, -14.78);
    const br = proj(x + 1.85, 3.65, -14.78);
    const bl = proj(x - 1.85, 3.65, -14.78);
    if (!tl || !tr || !br || !bl) return;

    const meta = CATEGORY_META[category];
    const bgMap: Record<TrashCategory, string> = {
      burn: '#2a0d12',
      res: '#09241c',
      nonburn: '#0c1d38',
      other: '#2e1d08',
    };

    ctx.save();
    ctx.fillStyle = bgMap[category];
    ctx.strokeStyle = meta.cssColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tl[0], tl[1]);
    ctx.lineTo(tr[0], tr[1]);
    ctx.lineTo(br[0], br[1]);
    ctx.lineTo(bl[0], bl[1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shooter's square
    const sqTL = proj(x - 0.5, 4.6, -14.77);
    const sqBR = proj(x + 0.5, 3.85, -14.77);
    if (sqTL && sqBR) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(sqTL[0], sqTL[1], sqBR[0] - sqTL[0], sqBR[1] - sqTL[1]);
    }

    // Crisp label
    const mid = proj(x, 5.2, -14.77);
    if (mid) {
      const h = Math.max(12, Math.abs(br[1] - tr[1]));
      const sizeRatio = category === 'other' ? 0.3 : 0.38;
      ctx.font = `900 ${Math.round(h * sizeRatio)}px "M PLUS Rounded 1c", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(meta.label, mid[0], mid[1]);
    }
    ctx.restore();
  }

  private drawScoreboardQuad(
    ctx: CanvasRenderingContext2D,
    tl: [number, number],
    tr: [number, number],
    br: [number, number],
    bl: [number, number],
    opts?: {
      fever?: boolean;
      score?: number;
      timeLeft?: number;
      combo?: number;
      urgentBlink?: boolean;
      banner?: string;
    },
  ) {
    const x = Math.min(tl[0], bl[0]);
    const y = Math.min(tl[1], tr[1]);
    const w = Math.max(tr[0], br[0]) - x;
    const h = Math.max(bl[1], br[1]) - y;
    if (w < 30 || h < 20) return;

    ctx.save();
    ctx.fillStyle = '#070e16';
    ctx.strokeStyle = '#334756';
    ctx.lineWidth = 4;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.max(14, Math.round(h * 0.34))}px "Orbitron", monospace`;
    ctx.fillStyle = opts?.fever ? '#fde047' : '#fbbf24';
    ctx.fillText(String(opts?.score ?? 0).padStart(5, '0'), x + w * 0.26, y + h * 0.4);

    ctx.fillStyle = opts?.urgentBlink ? '#fb7185' : '#f8fafc';
    ctx.fillText((opts?.timeLeft ?? 90).toFixed(2), x + w * 0.74, y + h * 0.4);

    ctx.fillStyle = opts?.fever ? '#92400e' : '#0f2233';
    ctx.fillRect(x + w * 0.04, y + h * 0.68, w * 0.92, h * 0.24);
    ctx.font = `800 ${Math.max(9, Math.round(h * 0.14))}px "M PLUS Rounded 1c", sans-serif`;
    ctx.fillStyle = opts?.fever ? '#fef08a' : opts?.banner ? '#fbbf24' : '#38bdf8';
    const msg = opts?.banner
      ? opts.banner
      : opts?.fever
        ? `FEVER COMBO ×${opts.combo ?? 0}`
        : this.wide
          ? '可燃 / 資源 / 不燃 / 粗大・他'
          : '可燃 (左)  /  資源 (右)';
    ctx.fillText(msg, x + w * 0.5, y + h * 0.8);
    ctx.restore();
  }

  public dispose() {
    // Nothing GPU-allocated to dispose
  }
}
