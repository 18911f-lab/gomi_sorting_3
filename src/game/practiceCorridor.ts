import * as THREE from 'three';
import { CATEGORY_META, type TrashCategory } from './types';

export interface ShojiDoorRig {
  category: TrashCategory;
  index: number;
  x: number;
  width: number;
  height: number;
  root: THREE.Group;
  paperMesh: THREE.Mesh;
  paperMat: THREE.MeshStandardMaterial;
  frameMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshBasicMaterial;
  tornGroup: THREE.Group;
  pickMesh: THREE.Mesh;
  broken: boolean;
  shakeTimer: number;
  hitFlash: number;
}

export interface PracticeCorridorBundle {
  group: THREE.Group;
  doors: ShojiDoorRig[];
  pickables: THREE.Mesh[];
  frontPedestalPos: THREE.Vector3;
  backPedestalPos: THREE.Vector3;
  shojiZ: number;
  roomDepth: number;
  catStandZ: number;
  camQuizZ: number;
  setHighlight: (
    selected: TrashCategory | null,
    correct: TrashCategory | null,
    wrong: TrashCategory | null,
    elapsed: number,
  ) => void;
  breakDoor: (cat: TrashCategory) => THREE.Vector3;
  shakeDoor: (cat: TrashCategory) => void;
  resetDoors: () => void;
  update: (dt: number, elapsed: number, fever: boolean) => void;
  dispose: () => void;
}

const ORDERED_CATS: TrashCategory[] = ['burn', 'res', 'nonburn', 'other'];

export const WA_DOOR_COLORS: Record<TrashCategory, string> = {
  burn: '#b83227', // 朱・茜
  res: '#2f6e49', // 抹茶・常盤緑
  nonburn: '#26537e', // 藍・鉄紺
  other: '#9e6720', // 琥珀・黄土
};

const WA_NUMERALS = ['一', '二', '三', '四'];

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createTatamiTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rng = makeRng(4207);

  // Warm igusa tatami base
  ctx.fillStyle = '#9ca872';
  ctx.fillRect(0, 0, w, h);

  // Fine woven rush lines
  for (let y = 0; y < h; y += 2) {
    const shade = (rng() - 0.5) * 18;
    ctx.fillStyle = `rgb(${Math.round(156 + shade)}, ${Math.round(168 + shade)}, ${Math.round(114 + shade * 0.8)})`;
    ctx.fillRect(0, y, w, 1.5);
  }
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = 'rgba(72, 82, 46, 0.14)';
    ctx.fillRect(x, 0, 1, h);
  }

  // Dark indigo-slate tatami cloth border (heri)
  ctx.fillStyle = '#25313e';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - 16, w, 16);
  ctx.fillRect(0, 0, 14, h);
  ctx.fillRect(w - 14, 0, 14, h);

  // Subtle gold diamond stitch pattern on heri
  ctx.fillStyle = 'rgba(226, 198, 125, 0.35)';
  for (let x = 20; x < w - 16; x += 24) {
    ctx.fillRect(x, 6, 4, 4);
    ctx.fillRect(x, h - 10, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHinokiTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rng = makeRng(8111);

  ctx.fillStyle = '#c89b67';
  ctx.fillRect(0, 0, w, h);

  const planks = 4;
  const pw = w / planks;
  for (let p = 0; p < planks; p++) {
    const px = p * pw;
    const tone = (rng() - 0.5) * 18;
    ctx.fillStyle = `rgb(${Math.round(202 + tone)}, ${Math.round(156 + tone * 0.85)}, ${Math.round(104 + tone * 0.65)})`;
    ctx.fillRect(px, 0, pw, h);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = `rgba(120, 74, 32, ${0.06 + rng() * 0.08})`;
      ctx.fillRect(px + rng() * pw, 0, 1 + rng() * 2, h);
    }
    ctx.fillStyle = 'rgba(72, 42, 18, 0.35)';
    ctx.fillRect(px, 0, 2, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHangingScrollTexture(
  chars: string,
  accent: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Brocade border (kinran)
  ctx.fillStyle = '#3b2e22';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#c89b44';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Inner cream washi mounting
  ctx.fillStyle = '#f5ebd1';
  ctx.fillRect(28, 42, w - 56, h - 84);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 46, w - 64, h - 92);

  // Vertical brush calligraphy
  ctx.fillStyle = '#1c1512';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 84px "Yuji Syuku", "Shippori Mincho", "Hiragino Mincho ProN", serif';
  const step = (h - 170) / Math.max(1, chars.length);
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], w * 0.5, 118 + i * step);
  }

  // Vermilion hanko seal stamp
  ctx.fillStyle = '#a82920';
  ctx.fillRect(w * 0.5 - 66, h - 110, 34, 34);
  ctx.fillStyle = '#f5ebd1';
  ctx.font = '700 18px "Shippori Mincho", "Hiragino Mincho ProN", serif';
  ctx.fillText('猫', w * 0.5 - 49, h - 93);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPlaqueTexture(text: string, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Lacquered black wood plaque
  ctx.fillStyle = '#1b1210';
  ctx.fillRect(0, 0, w, h);

  // Double gold leaf inner trim
  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Subtle corner diamond studs
  ctx.fillStyle = '#f59e0b';
  for (const [cx, cy] of [
    [34, 34],
    [w - 34, 34],
    [34, h - 34],
    [w - 34, h - 34],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f3d98b';
  ctx.font = '800 74px "Yuji Syuku", "Shippori Mincho", "Hiragino Mincho ProN", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(217, 180, 91, 0.5)';
  ctx.shadowBlur = 12;
  ctx.fillText(text, w * 0.5, h * 0.52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildBonsai(darkWood: THREE.Material, leafMat: THREE.Material, potMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Glazed ceramic planter pot
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.38, 0.52, 12), potMat);
  pot.position.y = 0.26;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.09, 12), potMat);
  rim.position.y = 0.5;
  g.add(rim);
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 0.05, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 1 }),
  );
  soil.position.y = 0.49;
  g.add(soil);

  // Curved pine trunk
  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.72, 8), darkWood);
  t1.position.set(0, 0.82, 0);
  t1.rotation.z = 0.24;
  g.add(t1);
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.62, 8), darkWood);
  t2.position.set(-0.14, 1.32, 0.04);
  t2.rotation.z = -0.35;
  g.add(t2);

  // Layered cloud-pruned pine foliage pads
  const pads: Array<[number, number, number, number, number]> = [
    [-0.36, 1.56, 0.06, 0.5, 0.22],
    [0.24, 1.24, -0.04, 0.44, 0.2],
    [0.02, 1.72, -0.02, 0.56, 0.24],
    [-0.12, 1.12, 0.12, 0.32, 0.16],
  ];
  for (const [px, py, pz, r, sy] of pads) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), leafMat);
    pad.position.set(px, py, pz);
    pad.scale.set(1.25, sy / r, 1.0);
    g.add(pad);
  }
  return g;
}

function buildFloorAndon(woodMat: THREE.Material, paperMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.68), woodMat);
  base.position.y = 0.05;
  g.add(base);
  const shade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.05, 0.5), paperMat);
  shade.position.y = 0.64;
  g.add(shade);
  for (const [cx, cz] of [
    [-0.27, -0.27],
    [0.27, -0.27],
    [-0.27, 0.27],
    [0.27, 0.27],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.22, 0.06), woodMat);
    post.position.set(cx, 0.66, cz);
    g.add(post);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.66), woodMat);
  cap.position.y = 1.26;
  g.add(cap);
  return g;
}

function buildChochin(
  woodMat: THREE.Material,
  paperMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 6), woodMat);
  cord.position.y = -0.48;
  g.add(cord);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), paperMat);
  body.scale.set(0.95, 1.28, 0.95);
  body.position.y = -1.35;
  g.add(body);
  // Black lacquer caps & delicate hoop ribs
  const topRing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.1, 14), woodMat);
  topRing.position.y = -0.86;
  g.add(topRing);
  const botRing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), woodMat);
  botRing.position.y = -1.86;
  g.add(botRing);
  for (const ry of [-1.14, -1.35, -1.56]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.014, 6, 18), woodMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    g.add(rib);
  }
  return g;
}

function createShojiPanelTexture(
  cat: TrashCategory,
  num: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rng = makeRng(1000 + num * 97);
  const meta = CATEGORY_META[cat];

  // Translucent warm washi paper background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#fff9ec');
  grad.addColorStop(0.55, '#f7ecd4');
  grad.addColorStop(1, '#ead7b7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle category tint wash radiating from center
  const rad = ctx.createRadialGradient(w * 0.5, h * 0.44, 30, w * 0.5, h * 0.44, 360);
  rad.addColorStop(0, `${meta.cssColor}36`);
  rad.addColorStop(0.6, `${meta.cssColor}16`);
  rad.addColorStop(1, `${meta.cssColor}05`);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Delicate washi paper fibers
  for (let i = 0; i < 240; i++) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.18 + rng() * 0.25})`;
    ctx.lineWidth = 0.8 + rng() * 1.4;
    const x = rng() * w;
    const y = rng() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 44, y + (rng() - 0.5) * 24);
    ctx.stroke();
  }

  // Painted cedar lattice grid (behind typography so text reads effortlessly)
  ctx.strokeStyle = 'rgba(107, 68, 35, 0.34)';
  ctx.lineWidth = 6;
  const cols = 4;
  const rows = 6;
  for (let c = 1; c < cols; c++) {
    const x = (w / cols) * c;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const y = (h / rows) * r;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const waColor = WA_DOOR_COLORS[cat];

  // Bold traditional-dyed top & bottom obi bands with thin gold leaf rule
  ctx.fillStyle = waColor;
  ctx.fillRect(0, 0, w, 92);
  ctx.fillRect(0, h - 56, w, 56);
  ctx.fillStyle = '#e5c46c';
  ctx.fillRect(0, 86, w, 5);
  ctx.fillRect(0, h - 61, w, 5);

  // Kanji numeral centered + small subtle keyboard digit badge in corner
  ctx.fillStyle = '#faf2de';
  ctx.font = '800 50px "Shippori Mincho", "Hiragino Mincho ProN", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WA_NUMERALS[num - 1] ?? String(num), w * 0.5, 45);

  ctx.fillStyle = 'rgba(22, 14, 11, 0.38)';
  ctx.beginPath();
  ctx.arc(54, 44, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229, 196, 108, 0.78)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#f8ecd0';
  ctx.font = '700 22px "Shippori Mincho", serif';
  ctx.fillText(String(num), 54, 45);

  // Iconic crest circle (kamon style) in the center of the shoji
  ctx.save();
  ctx.translate(w * 0.5, h * 0.36);
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fillStyle = `${waColor}1e`;
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = waColor;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 94, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(212, 166, 74, 0.7)';
  ctx.stroke();

  // Simple bold geometric motif per category
  ctx.fillStyle = waColor;
  if (cat === 'burn') {
    // Flame
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.bezierCurveTo(46, -24, 58, 34, 0, 62);
    ctx.bezierCurveTo(-58, 34, -46, -24, 0, -64);
    ctx.fill();
    ctx.fillStyle = '#f3d078';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(22, 2, 26, 36, 0, 50);
    ctx.bezierCurveTo(-26, 36, -22, 2, 0, -18);
    ctx.fill();
  } else if (cat === 'res') {
    // Recycle triangle arrows (clean bold ring)
    ctx.strokeStyle = waColor;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.lineTo(26, -42);
      ctx.lineTo(14, -56);
      ctx.moveTo(26, -42);
      ctx.lineTo(14, -28);
      ctx.stroke();
      ctx.restore();
    }
  } else if (cat === 'nonburn') {
    // Bold hexagon crystal
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const px = Math.cos(a) * 58;
      const py = Math.sin(a) * 58;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d7e6f0';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const px = Math.cos(a) * 26;
      const py = Math.sin(a) * 26;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    // Big package box
    ctx.fillRect(-48, -38, 96, 76);
    ctx.fillStyle = '#f5ebd1';
    ctx.fillRect(-48, -8, 96, 16);
    ctx.fillRect(-8, -38, 16, 76);
  }
  ctx.restore();

  // Giant brush-style category label
  const label = cat === 'other' ? '粗大・他' : meta.label;
  ctx.font = `800 ${cat === 'other' ? 92 : 122}px "Shippori Mincho", "Hiragino Mincho ProN", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#faf2de';
  ctx.strokeText(label, w * 0.5, h * 0.69);
  ctx.fillStyle = '#1b1410';
  ctx.fillText(label, w * 0.5, h * 0.69);

  // Brush kanji subtitle inside bottom band
  ctx.fillStyle = '#faf2de';
  ctx.font = '700 30px "Yuji Syuku", "Shippori Mincho", serif';
  ctx.fillText('突 破', w * 0.5, h - 27);

  // Crisp inner ink border
  ctx.strokeStyle = '#3b2414';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildTornWashiRing(width: number, height: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const rng = makeRng(3319);
  const shardGeo = new THREE.ConeGeometry(0.42, 0.92, 3);
  shardGeo.scale(1, 1, 0.08);

  // Top & bottom jagged paper flaps left clinging to the wooden frame
  for (let i = 0; i < 6; i++) {
    const x = -width * 0.39 + (width * 0.78 * i) / 5;
    const topShard = new THREE.Mesh(shardGeo, mat);
    topShard.position.set(x, height * 0.48 - 0.18, 0.03);
    topShard.rotation.set(0.18 + rng() * 0.28, (rng() - 0.5) * 0.35, Math.PI + (rng() - 0.5) * 0.45);
    topShard.scale.set(0.9 + rng() * 0.5, 0.65 + rng() * 0.55, 1);
    g.add(topShard);

    const botShard = new THREE.Mesh(shardGeo, mat);
    botShard.position.set(x, -height * 0.48 + 0.18, 0.03);
    botShard.rotation.set(-(0.18 + rng() * 0.28), (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.45);
    botShard.scale.set(0.85 + rng() * 0.5, 0.55 + rng() * 0.45, 1);
    g.add(botShard);
  }

  // Left & right jagged flaps blown slightly forward/back
  for (let i = 0; i < 7; i++) {
    const y = -height * 0.4 + (height * 0.8 * i) / 6;
    const leftShard = new THREE.Mesh(shardGeo, mat);
    leftShard.position.set(-width * 0.48 + 0.2, y, 0.03);
    leftShard.rotation.set((rng() - 0.5) * 0.25, -0.42 - rng() * 0.35, -Math.PI / 2 + (rng() - 0.5) * 0.38);
    leftShard.scale.set(0.95 + rng() * 0.45, 0.65 + rng() * 0.55, 1);
    g.add(leftShard);

    const rightShard = new THREE.Mesh(shardGeo, mat);
    rightShard.position.set(width * 0.48 - 0.2, y, 0.03);
    rightShard.rotation.set((rng() - 0.5) * 0.25, 0.42 + rng() * 0.35, Math.PI / 2 + (rng() - 0.5) * 0.38);
    rightShard.scale.set(0.95 + rng() * 0.45, 0.65 + rng() * 0.55, 1);
    g.add(rightShard);
  }

  g.visible = false;
  return g;
}

export function createPracticeCorridor(maxAnisotropy: number): PracticeCorridorBundle {
  const group = new THREE.Group();
  const roomW = 16.4;
  const roomH = 7.4;
  const roomDepth = 20.0;
  const shojiZ = -10.0;
  const daisZ = -2.5;
  const catStandZ = 0.6;
  const camQuizZ = 6.4;

  const texturesToDispose: THREE.Texture[] = [];
  const tatamiTex = createTatamiTexture(maxAnisotropy);
  const hinokiTex = createHinokiTexture(maxAnisotropy);
  texturesToDispose.push(tatamiTex, hinokiTex);

  const woodDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 0.72,
    metalness: 0.06,
  });
  const woodWarmMat = new THREE.MeshStandardMaterial({
    color: 0x6f4728,
    roughness: 0.68,
    metalness: 0.05,
  });
  const tatamiMat = new THREE.MeshStandardMaterial({
    map: tatamiTex,
    roughness: 0.9,
    metalness: 0.02,
  });
  const hinokiMat = new THREE.MeshStandardMaterial({
    map: hinokiTex,
    roughness: 0.48,
    metalness: 0.08,
  });
  const plasterWallMat = new THREE.MeshStandardMaterial({
    color: 0x4b3d33,
    roughness: 0.95,
    metalness: 0.0,
  });
  const wallWindowMat = new THREE.MeshBasicMaterial({
    color: 0xffd79e,
    transparent: true,
    opacity: 0.34,
  });
  const lanternPaperMat = new THREE.MeshBasicMaterial({
    color: 0xffe4b0,
  });
  const tornWashiMat = new THREE.MeshStandardMaterial({
    color: 0xf7ecd4,
    emissive: 0x6b4f2d,
    emissiveIntensity: 0.25,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x2a1d17,
    roughness: 0.9,
  });

  // Build 3 continuous rooms extending into -Z for endless corridor depth
  const lanternLights: THREE.PointLight[] = [];
  const lanternMats: THREE.MeshBasicMaterial[] = [];
  const swayChochins: THREE.Group[] = [];

  const scrollTexts = ['分別', '道場', '一投', '循環'];
  const scrollAccents = ['#ef4444', '#f59e0b', '#10b981', '#38bdf8'];
  const scrollTextures = scrollTexts.map((t, idx) =>
    createHangingScrollTexture(t, scrollAccents[idx], maxAnisotropy),
  );
  texturesToDispose.push(...scrollTextures);

  const plaqueTex = createPlaqueTexture('分別道場', maxAnisotropy);
  texturesToDispose.push(plaqueTex);

  const crimsonRunnerMat = new THREE.MeshStandardMaterial({
    color: 0x8f1d1d,
    roughness: 0.9,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe5b95c,
    emissive: 0x7c4a0d,
    emissiveIntensity: 0.3,
    roughness: 0.35,
    metalness: 0.65,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2f6b3c,
    roughness: 0.85,
  });
  const potMat = new THREE.MeshStandardMaterial({
    color: 0x2b3f54,
    roughness: 0.38,
    metalness: 0.18,
  });
  const chochinPaperMat = new THREE.MeshBasicMaterial({
    color: 0xffd2a6,
  });
  const floorAndonPaperMat = new THREE.MeshBasicMaterial({
    color: 0xffe8bd,
  });
  const scrollRodMat = new THREE.MeshStandardMaterial({
    color: 0x24160e,
    roughness: 0.45,
  });

  for (let r = 0; r < 3; r++) {
    const cz = -r * roomDepth;
    const room = new THREE.Group();
    room.position.z = cz;

    // Tatami floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomDepth), tatamiMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    room.add(floor);

    // Central hinoki runway plank guiding eyes forward to the shoji wall
    const runway = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.03, roomDepth), hinokiMat);
    runway.position.y = 0.015;
    runway.receiveShadow = true;
    room.add(runway);

    // Crimson ceremonial mosen runner strip with thin gold trim borders
    const runner = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.036, roomDepth), crimsonRunnerMat);
    runner.position.y = 0.022;
    runner.receiveShadow = true;
    room.add(runner);
    for (const edgeX of [-1.1, 1.1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, roomDepth), goldTrimMat);
      trim.position.set(edgeX, 0.024, 0);
      room.add(trim);
    }

    // Subtle wooden side baseboards, lattice windows, hanging scrolls & lower wainscot trim
    for (const side of [-1, 1]) {
      const sideX = side * (roomW * 0.5);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, roomH, roomDepth), plasterWallMat);
      wall.position.set(sideX + side * 0.17, roomH * 0.5, 0);
      room.add(wall);

      // Lower cedar wainscot paneling + gold cloud trim band
      const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, roomDepth), woodWarmMat);
      wainscot.position.set(sideX - side * 0.05, 0.68, 0);
      room.add(wainscot);
      const wainGold = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, roomDepth), goldTrimMat);
      wainGold.position.set(sideX - side * 0.06, 1.36, 0);
      room.add(wainGold);

      // Warm glowing vertical lattice windows on side walls (spaced along the deeper 20m room)
      for (const wz of [-6.4, 0, 6.4]) {
        if (wz === 0 && r < 2) {
          // Place decorative hanging calligraphy scroll (kakejiku) at center wall bay!
          const sIdx = (r * 2 + (side > 0 ? 1 : 0)) % scrollTextures.length;
          const scrollGroup = new THREE.Group();
          scrollGroup.position.set(sideX - side * 0.07, 3.85, wz);
          scrollGroup.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;

          const body = new THREE.Mesh(
            new THREE.PlaneGeometry(1.48, 2.95),
            new THREE.MeshStandardMaterial({
              map: scrollTextures[sIdx],
              roughness: 0.85,
              emissive: 0x3b2c1a,
              emissiveIntensity: 0.18,
            }),
          );
          scrollGroup.add(body);
          const topRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.72, 10), scrollRodMat);
          topRod.rotation.z = Math.PI / 2;
          topRod.position.y = 1.5;
          scrollGroup.add(topRod);
          const botRod = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.82, 10), scrollRodMat);
          botRod.rotation.z = Math.PI / 2;
          botRod.position.y = -1.5;
          scrollGroup.add(botRod);
          for (const endS of [-1, 1]) {
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 10), goldTrimMat);
            cap.rotation.z = Math.PI / 2;
            cap.position.set(endS * 0.94, -1.5, 0);
            scrollGroup.add(cap);
          }
          room.add(scrollGroup);
          continue;
        }
        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.6), wallWindowMat);
        win.position.set(sideX - side * 0.02, 3.65, wz);
        win.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        room.add(win);

        // Wooden slat bars (kumiko)
        for (let b = -1; b <= 1; b++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.7, 0.08), woodDarkMat);
          bar.position.set(sideX - side * 0.04, 3.65, wz + b * 0.78);
          room.add(bar);
        }
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.85), woodDarkMat);
        hBar.position.set(sideX - side * 0.04, 3.65, wz);
        room.add(hBar);
      }

      // Corner & mid dark cedar pillars
      for (const pz of [-roomDepth * 0.5, -3.3, 3.3, roomDepth * 0.5]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, roomH, 0.46), woodDarkMat);
        pillar.position.set(sideX - side * 0.16, roomH * 0.5, pz);
        room.add(pillar);
      }

      // Baseboard & crown beam
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, roomDepth), woodDarkMat);
      base.position.set(sideX - side * 0.1, 0.21, 0);
      room.add(base);

      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, roomDepth), woodDarkMat);
      topBeam.position.set(sideX - side * 0.14, roomH - 0.22, 0);
      room.add(topBeam);
    }

    // Ceiling & cross beams
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomDepth), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = roomH;
    room.add(ceiling);

    for (const bz of [-6.6, -2.2, 2.2, 6.6]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.38, 0.34), woodDarkMat);
      beam.position.set(0, roomH - 0.19, bz);
      room.add(beam);
    }

    // Corner bonsai pots & warm floor andon lights in rooms 0 & 1
    if (r < 2) {
      const bonsaiL = buildBonsai(woodDarkMat, leafMat, potMat);
      bonsaiL.position.set(-6.95, 0, -7.85);
      bonsaiL.rotation.y = 0.45;
      room.add(bonsaiL);

      const bonsaiR = buildBonsai(woodDarkMat, leafMat, potMat);
      bonsaiR.position.set(6.95, 0, -7.85);
      bonsaiR.rotation.y = -2.1;
      bonsaiR.scale.setScalar(0.92);
      room.add(bonsaiR);

      const andonL = buildFloorAndon(woodDarkMat, floorAndonPaperMat);
      andonL.position.set(-6.85, 0, 2.4);
      room.add(andonL);

      const andonR = buildFloorAndon(woodDarkMat, floorAndonPaperMat);
      andonR.position.set(6.85, 0, 2.4);
      room.add(andonR);

      // Gentle swaying chochin lanterns hanging from front crossbeam
      for (const side of [-1, 1]) {
        const ch = buildChochin(woodDarkMat, chochinPaperMat);
        ch.position.set(side * 3.85, roomH - 0.25, -6.6);
        room.add(ch);
        swayChochins.push(ch);
      }
    }

    // Pedestal dais in room 0 and room 1 where the trash floats
    if (r < 2) {
      const daisRing = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.72, 0.16, 28),
        woodDarkMat,
      );
      daisRing.position.set(0, 0.08, daisZ);
      daisRing.receiveShadow = true;
      room.add(daisRing);

      const daisTop = new THREE.Mesh(
        new THREE.CylinderGeometry(1.32, 1.32, 0.05, 28),
        new THREE.MeshStandardMaterial({
          color: 0x991b1b,
          roughness: 0.85,
        }),
      );
      daisTop.position.set(0, 0.18, daisZ);
      daisTop.receiveShadow = true;
      room.add(daisTop);

      const goldRim = new THREE.Mesh(
        new THREE.TorusGeometry(1.34, 0.045, 8, 36),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0x92400e,
          emissiveIntensity: 0.45,
          roughness: 0.3,
          metalness: 0.7,
        }),
      );
      goldRim.rotation.x = Math.PI / 2;
      goldRim.position.set(0, 0.2, daisZ);
      room.add(goldRim);

      // Plush vermilion zabuton cushion with 4 golden corner tassels
      const zabuton = new THREE.Mesh(
        new THREE.BoxGeometry(1.88, 0.18, 1.88),
        crimsonRunnerMat,
      );
      zabuton.position.set(0, 0.29, daisZ);
      zabuton.receiveShadow = true;
      room.add(zabuton);
      for (const [tx, tz] of [
        [-0.96, -0.96],
        [0.96, -0.96],
        [-0.96, 0.96],
        [0.96, 0.96],
      ]) {
        const tassel = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), goldTrimMat);
        tassel.position.set(tx, 0.26, daisZ + tz);
        room.add(tassel);
      }
    }

    // Hanging warm washi paper lanterns (andon)
    for (const side of [-1, 1]) {
      const lx = side * 5.8;
      const lz = daisZ;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), woodDarkMat);
      cord.position.set(lx, roomH - 0.7, lz);
      room.add(cord);

      const shadeMat = lanternPaperMat.clone();
      lanternMats.push(shadeMat);
      const shade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.12, 0.76), shadeMat);
      shade.position.set(lx, roomH - 1.85, lz);
      room.add(shade);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.92), woodDarkMat);
      cap.position.set(lx, roomH - 1.25, lz);
      room.add(cap);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.92), woodDarkMat);
      bot.position.set(lx, roomH - 2.45, lz);
      room.add(bot);
    }

    // Warm interior room light
    if (r < 2) {
      const pLight = new THREE.PointLight(0xffcf87, r === 0 ? 20 : 15, 29, 1.45);
      pLight.position.set(0, 5.4, daisZ);
      room.add(pLight);
      lanternLights.push(pLight);
    }

    group.add(room);
  }

  // Far horizon warm glow backdrop at the end of the infinite corridor
  const farBack = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW, roomH),
    new THREE.MeshBasicMaterial({ color: 0x3b2a22 }),
  );
  farBack.position.set(0, roomH * 0.5, -roomDepth * 2.5);
  group.add(farBack);

  // Pre-build the 4 shoji panel textures so both the main wall and the next-room wall share crisp opaque washi artwork!
  const doorW = 3.72;
  const doorH = 5.85;
  const doorGap = 0.24;
  const totalSpan = ORDERED_CATS.length * doorW + (ORDERED_CATS.length - 1) * doorGap;
  const startX = -totalSpan * 0.5 + doorW * 0.5;
  const thick = 0.18;
  const shojiTextures = ORDERED_CATS.map((cat, i) => {
    const tex = createShojiPanelTexture(cat, i + 1, maxAnisotropy);
    texturesToDispose.push(tex);
    return tex;
  });

  // Next-room full shoji wall at z = shojiZ - roomDepth so breaching forward reveals real matching doors (never bare frosted glass!)
  const backWallGroup = new THREE.Group();
  backWallGroup.position.set(0, 0, shojiZ - roomDepth);
  const backHeader = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH - doorH + 0.1, 0.45), woodDarkMat);
  backHeader.position.set(0, doorH + (roomH - doorH) * 0.5, 0);
  backWallGroup.add(backHeader);
  const backNageshi = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.28, 0.56), woodWarmMat);
  backNageshi.position.set(0, doorH + 0.06, 0.08);
  backWallGroup.add(backNageshi);
  const backShikii = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.1, 0.48), woodWarmMat);
  backShikii.position.set(0, 0.05, 0);
  backWallGroup.add(backShikii);

  const backFrameMat = new THREE.MeshStandardMaterial({
    color: 0x4d2d18,
    roughness: 0.62,
  });
  for (let i = 0; i < 4; i++) {
    const bx = startX + i * (doorW + doorGap);
    const tex = shojiTextures[i];
    const backPaperMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: 0xe6dac5,
      emissive: 0xdfd0b4,
      emissiveMap: tex,
      emissiveIntensity: 0.28,
      roughness: 0.82,
    });
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW - thick * 1.6, doorH - thick * 1.6),
      backPaperMat,
    );
    panel.position.set(bx, doorH * 0.5, 0.02);
    backWallGroup.add(panel);

    const bfTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, thick, 0.22), backFrameMat);
    bfTop.position.set(bx, doorH - thick * 0.5, 0);
    const bfBot = new THREE.Mesh(new THREE.BoxGeometry(doorW, thick, 0.22), backFrameMat);
    bfBot.position.set(bx, thick * 0.5, 0);
    const bfLeft = new THREE.Mesh(new THREE.BoxGeometry(thick, doorH, 0.22), backFrameMat);
    bfLeft.position.set(bx - doorW * 0.5 + thick * 0.5, doorH * 0.5, 0);
    const bfRight = new THREE.Mesh(new THREE.BoxGeometry(thick, doorH, 0.22), backFrameMat);
    bfRight.position.set(bx + doorW * 0.5 - thick * 0.5, doorH * 0.5, 0);
    backWallGroup.add(bfTop, bfBot, bfLeft, bfRight);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, roomH, 0.42), woodDarkMat);
    pillar.position.set(bx - doorW * 0.5 - doorGap * 0.5, roomH * 0.5, 0);
    backWallGroup.add(pillar);
  }
  const lastBackPillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, roomH, 0.42), woodDarkMat);
  lastBackPillar.position.set(startX + 3 * (doorW + doorGap) + doorW * 0.5 + doorGap * 0.5, roomH * 0.5, 0);
  backWallGroup.add(lastBackPillar);
  const backPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 1.18, 0.18),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.4,
      metalness: 0.2,
      emissive: 0x3b2a10,
      emissiveIntensity: 0.26,
    }),
  );
  backPlaque.position.set(0, doorH + 0.86, 0.34);
  backPlaque.rotation.x = 0.08;
  backWallGroup.add(backPlaque);
  group.add(backWallGroup);

  // Foreground main breakable 4-panel Shoji Display Wall (at z = shojiZ)
  const mainHeader = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH - doorH + 0.1, 0.45), woodDarkMat);
  mainHeader.position.set(0, doorH + (roomH - doorH) * 0.5, shojiZ);
  group.add(mainHeader);

  // Decorative transom rail above doors (nageshi) + open ranma lattice + hengaku plaque!
  const nageshi = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.28, 0.56), woodWarmMat);
  nageshi.position.set(0, doorH + 0.06, shojiZ + 0.08);
  group.add(nageshi);

  // Delicate Kumiko ranma latticework across upper wall above the shoji screens
  const ranmaY = doorH + 0.85;
  for (let rx = -7.2; rx <= 7.2; rx += 0.6) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.08), woodWarmMat);
    slat.position.set(rx, ranmaY, shojiZ + 0.24);
    group.add(slat);
  }
  const ranmaGoldLine = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.06, 0.1), goldTrimMat);
  ranmaGoldLine.position.set(0, doorH + 0.28, shojiZ + 0.26);
  group.add(ranmaGoldLine);

  // Framed black-lacquer dojo nameplate plaque ("分別道場") centered above the 4 doors
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 1.18, 0.18),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.35,
      metalness: 0.25,
      emissive: 0x3b2a10,
      emissiveIntensity: 0.35,
    }),
  );
  plaque.position.set(0, doorH + 0.86, shojiZ + 0.38);
  plaque.rotation.x = 0.08;
  group.add(plaque);

  // Wooden floor threshold track (shikii)
  const shikii = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.1, 0.48), woodWarmMat);
  shikii.position.set(0, 0.05, shojiZ);
  group.add(shikii);

  const doors: ShojiDoorRig[] = [];
  const pickables: THREE.Mesh[] = [];

  for (let i = 0; i < ORDERED_CATS.length; i++) {
    const cat = ORDERED_CATS[i];
    const meta = CATEGORY_META[cat];
    const dx = startX + i * (doorW + doorGap);

    // Structural divider post between doors
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, roomH, 0.44), woodDarkMat);
    post.position.set(dx - doorW * 0.5 - doorGap * 0.5, roomH * 0.5, shojiZ);
    group.add(post);

    const doorRoot = new THREE.Group();
    doorRoot.position.set(dx, doorH * 0.5, shojiZ);

    // Outer wooden frame (stays standing when paper bursts!)
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x5c361d,
      emissive: meta.hex,
      emissiveIntensity: 0.08,
      roughness: 0.52,
    });
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, thick, 0.22), frameMat);
    fTop.position.y = doorH * 0.5 - thick * 0.5;
    const fBot = new THREE.Mesh(new THREE.BoxGeometry(doorW, thick, 0.22), frameMat);
    fBot.position.y = -doorH * 0.5 + thick * 0.5;
    const fLeft = new THREE.Mesh(new THREE.BoxGeometry(thick, doorH, 0.22), frameMat);
    fLeft.position.x = -doorW * 0.5 + thick * 0.5;
    const fRight = new THREE.Mesh(new THREE.BoxGeometry(thick, doorH, 0.22), frameMat);
    fRight.position.x = doorW * 0.5 - thick * 0.5;
    doorRoot.add(fTop, fBot, fLeft, fRight);

    // Inner breakable washi paper display mesh (reuses pre-built opaque texture)
    const tex = shojiTextures[i];
    const paperMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xfff1d6,
      emissiveMap: tex,
      emissiveIntensity: 0.36,
      roughness: 0.78,
      side: THREE.FrontSide,
    });
    const paperMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW - thick * 1.6, doorH - thick * 1.6),
      paperMat,
    );
    paperMesh.position.z = 0.02;
    doorRoot.add(paperMesh);

    // Additive selection glow frame around the door
    const glowMat = new THREE.MeshBasicMaterial({
      color: meta.hex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glowFrame = new THREE.Mesh(new THREE.PlaneGeometry(doorW + 0.14, doorH + 0.14), glowMat);
    glowFrame.position.z = -0.05;
    doorRoot.add(glowFrame);

    // Torn washi paper flaps (shown after breaking through!)
    const tornGroup = buildTornWashiRing(doorW - thick * 1.3, doorH - thick * 1.3, tornWashiMat);
    doorRoot.add(tornGroup);

    // Invisible raycast target for direct 3D tapping/clicking
    const pickMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW, doorH),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    pickMesh.position.z = 0.14;
    pickMesh.userData.shojiCat = cat;
    doorRoot.add(pickMesh);
    pickables.push(pickMesh);

    group.add(doorRoot);

    doors.push({
      category: cat,
      index: i,
      x: dx,
      width: doorW,
      height: doorH,
      root: doorRoot,
      paperMesh,
      paperMat,
      frameMat,
      glowMat,
      tornGroup,
      pickMesh,
      broken: false,
      shakeTimer: 0,
      hitFlash: 0,
    });
  }

  // Far-right closing post
  const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.26, roomH, 0.44), woodDarkMat);
  endPost.position.set(
    startX + 3 * (doorW + doorGap) + doorW * 0.5 + doorGap * 0.5,
    roomH * 0.5,
    shojiZ,
  );
  group.add(endPost);

  // Subtle ambient rim light right behind the 4 shoji screens so the corridor beyond glows invitingly
  const behindGlow = new THREE.PointLight(0xffdfb0, 16, 30, 1.35);
  behindGlow.position.set(0, 4.4, shojiZ - 6.0);
  group.add(behindGlow);

  group.visible = false;

  const frontPedestalPos = new THREE.Vector3(0, 1.12, daisZ);
  const backPedestalPos = new THREE.Vector3(0, 1.12, -roomDepth + daisZ);

  const setHighlight = (
    selected: TrashCategory | null,
    correct: TrashCategory | null,
    wrong: TrashCategory | null,
    elapsed: number,
  ) => {
    for (const d of doors) {
      const isCorrect = correct === d.category;
      const isWrong = wrong === d.category;
      const isSel = selected === d.category;

      if (isCorrect) {
        d.paperMat.emissive.setHex(0xf3d98b);
        d.paperMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 14) * 0.18;
        d.frameMat.emissive.setHex(0xe5c46c);
        d.frameMat.emissiveIntensity = 0.82;
        d.glowMat.color.setHex(0xe5c46c);
        d.glowMat.opacity = 0.5 + Math.sin(elapsed * 12) * 0.14;
      } else if (isWrong) {
        d.paperMat.emissive.setHex(0xd9685a);
        d.paperMat.emissiveIntensity = 0.42;
        d.frameMat.emissive.setHex(0xb83227);
        d.frameMat.emissiveIntensity = 0.55;
        d.glowMat.color.setHex(0xb83227);
        d.glowMat.opacity = 0.25;
      } else if (isSel) {
        d.paperMat.emissive.setHex(0xfaf0d6);
        d.paperMat.emissiveIntensity = 0.62 + Math.sin(elapsed * 8) * 0.12;
        d.frameMat.emissive.setHex(0xe5c46c);
        d.frameMat.emissiveIntensity = 0.65;
        d.glowMat.color.set(WA_DOOR_COLORS[d.category]);
        d.glowMat.opacity = 0.34 + Math.sin(elapsed * 8) * 0.08;
      } else {
        d.paperMat.emissive.setHex(0xf5e6c8);
        d.paperMat.emissiveIntensity = correct ? 0.12 : 0.3;
        d.frameMat.emissive.set(WA_DOOR_COLORS[d.category]);
        d.frameMat.emissiveIntensity = 0.06;
        d.glowMat.opacity = 0;
      }
    }
  };

  const breakDoor = (cat: TrashCategory): THREE.Vector3 => {
    const d = doors.find((item) => item.category === cat) ?? doors[0];
    d.broken = true;
    d.paperMesh.visible = false;
    d.tornGroup.visible = true;
    d.hitFlash = 1.0;
    d.shakeTimer = 0.4;
    return new THREE.Vector3(d.x, 2.75, shojiZ);
  };

  const shakeDoor = (cat: TrashCategory) => {
    const d = doors.find((item) => item.category === cat);
    if (!d) return;
    d.shakeTimer = 0.45;
    d.hitFlash = 0.65;
  };

  const resetDoors = () => {
    for (const d of doors) {
      d.broken = false;
      d.paperMesh.visible = true;
      d.tornGroup.visible = false;
      d.shakeTimer = 0;
      d.hitFlash = 0;
      d.root.position.set(d.x, doorH * 0.5, shojiZ);
      d.root.rotation.set(0, 0, 0);
    }
  };

  const update = (dt: number, elapsed: number, fever: boolean) => {
    for (const d of doors) {
      if (d.shakeTimer > 0) {
        d.shakeTimer = Math.max(0, d.shakeTimer - dt);
        const amp = d.shakeTimer * 0.48;
        d.root.position.x = d.x + Math.sin(elapsed * 65) * amp;
        d.root.position.z = shojiZ + Math.cos(elapsed * 52) * amp * 0.55;
      } else {
        d.root.position.x = d.x;
        d.root.position.z = shojiZ;
      }
      if (d.hitFlash > 0) {
        d.hitFlash = Math.max(0, d.hitFlash - dt * 3.0);
      }
    }

    // Gentle warm lantern breathing (shifts vibrant in fever!) + subtle chochin sway
    swayChochins.forEach((ch, i) => {
      ch.rotation.z = Math.sin(elapsed * 1.45 + i * 1.1) * 0.055;
      ch.rotation.x = Math.cos(elapsed * 1.15 + i * 0.8) * 0.035;
    });
    lanternLights.forEach((light, i) => {
      const base = i === 0 ? 20 : 15;
      light.intensity = base + Math.sin(elapsed * 3.5 + i * 1.3) * 1.8 + (fever ? 6 : 0);
    });
    lanternMats.forEach((mat, i) => {
      if (fever) {
        mat.color.setHSL(((elapsed * 0.4 + i * 0.18) % 1), 0.78, 0.76);
      } else {
        mat.color.setHex(0xffe4b0);
      }
    });
  };

  const dispose = () => {
    texturesToDispose.forEach((t) => t.dispose());
    group.traverse((obj) => {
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
  };

  return {
    group,
    doors,
    pickables,
    frontPedestalPos,
    backPedestalPos,
    shojiZ,
    roomDepth,
    catStandZ,
    camQuizZ,
    setHighlight,
    breakDoor,
    shakeDoor,
    resetDoors,
    update,
    dispose,
  };
}
