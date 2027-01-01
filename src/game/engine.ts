import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArcadeAudio } from './audio';
import { recordMatchCodex, recordPracticeCodexStep } from './achievements';
import { getDailyStagePair, recordDailyMatch, recordDailyPracticeStep } from './daily';
import { loadRevengeItems, recordRevengeClear, recordRevengeMiss } from './revenge';
import {
  readStorageFlag,
  readStorageString,
  STORAGE_KEYS,
  writeStorageFlag,
  writeStorageString,
} from './storage';
import {
  CatConfig,
  getCostumeOption,
  loadCatConfig,
  recordMatchProgress,
  saveCatConfig,
} from './catConfig';
import {
  ArenaBundle,
  CatRig,
  createArena,
  createCatModel,
  createHoopModel,
  createTrashModel,
  HoopRig,
  TrashVisual,
} from './models';
import { createPracticeCorridor, PracticeCorridorBundle } from './practiceCorridor';
import { getShibuyaItemHint } from './shibuyaData';
import { has30cmBulkyRule, rollTrashSize, type TrashSizeInfo } from './sizeRules';
import { createShadowTexture } from './textures';
import { resolveTrashAsset } from './trashAssets';
import { Software3DRenderer } from './softwareRenderer';
import {
  calcRank,
  CATEGORY_META,
  FloatingText,
  GameMode,
  GamePhase,
  GameSummary,
  HARD_TRASH_KINDS,
  HighlightClip,
  HudSnapshot,
  MODE_CONFIGS,
  PracticeResultInfo,
  PracticeStage,
  ProjectedPoint,
  TRASH_KINDS,
  TrashCategory,
  TrashKind,
} from './types';

interface TrashEntity {
  id: number;
  kind: TrashKind;
  sizeInfo: TrashSizeInfo;
  gold: boolean;
  visual: TrashVisual;
  shadow: THREE.Mesh;
  x: number;
  z: number;
  bobPhase: number;
  rotSpeed: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  life: number;
  maxLife: number;
  gravity: number;
  scale: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface WorldPopup {
  id: number;
  text: string;
  sub?: string;
  color: string;
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface DunkState {
  hoop: HoopRig;
  from: THREE.Vector3;
  to: THREE.Vector3;
  p: number;
  duration: number;
  trick: 'spin' | 'flip' | 'twist' | 'windmill';
  powerSlam: boolean;
  isLead: boolean;
}

// Module-level reusable math helpers (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _bgBright = new THREE.Color(0x0c1926);
const _bgDim = new THREE.Color(0x02050d);
const _bgCur = new THREE.Color(0x0c1926);
const _bgDojo = new THREE.Color(0x231915);
const _bgDojoDim = new THREE.Color(0x0d0807);
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const NYAN_COLORS = [0xff1e4d, 0xff9900, 0xffe600, 0x33ff57, 0x00b4ff, 0x9b5cff];
const NYAN_SEGMENTS = 16;
const PRACTICE_CATS: TrashCategory[] = ['burn', 'res', 'nonburn', 'other'];
// Two-stage analysis pacing: size first (0.85s), then sorting category after 2x longer (1.70s -> 2.55s total)
const SIZE_MEASURE_SEC = 0.85;
const SORT_SCAN_DURATION_SEC = SIZE_MEASURE_SEC * 2;
const SORT_SCAN_TOTAL_SEC = SIZE_MEASURE_SEC + SORT_SCAN_DURATION_SEC;

function probeWebGL(): { available: boolean; isSoftware: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { available: false, isSoftware: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const disabled = /Disabled/i.test(gpu);
    const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (disabled) return { available: false, isSoftware: true };
    return { available: true, isSoftware };
  } catch {
    return { available: false, isSoftware: true };
  }
}

export class TrashDunkEngine {
  private readonly container: HTMLElement;
  private readonly onHud: (snap: HudSnapshot) => void;
  private readonly audio = new ArcadeAudio();
  private readonly isSoftwareGl: boolean;
  private useCanvas2D = false;

  private renderer: THREE.WebGLRenderer | null = null;
  private swRenderer: Software3DRenderer | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private arena!: ArenaBundle;
  private corridor!: PracticeCorridorBundle;
  private washiGeo!: THREE.BoxGeometry;
  private washiMat!: THREE.MeshBasicMaterial;
  private cat!: CatRig;
  private catShadow!: THREE.Mesh;
  private maxAnisotropy = 4;
  private catConfig: CatConfig = loadCatConfig();
  private previewMode = false;
  private ogpMode = false;
  private previewYaw = 0.42;
  private previewWide = true;
  private previewPanelHidden = false;
  private hoops: HoopRig[] = [];
  private currentHoopCount: 2 | 4 = 2;
  private arcBeads: THREE.Mesh[] = [];
  private shadowTex!: THREE.CanvasTexture;
  private shadowMat!: THREE.MeshBasicMaterial;

  // Shared particle geometries & materials
  private confettiGeo!: THREE.BoxGeometry;
  private streamerGeo!: THREE.BoxGeometry;
  private dustGeo!: THREE.SphereGeometry;
  private sparkGeo!: THREE.OctahedronGeometry;
  private ringGeo!: THREE.RingGeometry;
  private confettiMats: THREE.MeshBasicMaterial[] = [];
  private sparkMats: THREE.MeshBasicMaterial[] = [];
  private dustMat!: THREE.MeshBasicMaterial;
  private goldSparkMat!: THREE.MeshBasicMaterial;
  private rimFlashLight!: THREE.PointLight;
  private nyanSegGeo!: THREE.BoxGeometry;
  private nyanBandMats: THREE.MeshBasicMaterial[] = [];
  private nyanTrail: THREE.Group[] = [];
  private nyanHistory: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  private nyanScale = 0;
  private nyanSparkTimer = 0;
  private nyanColorTmp = new THREE.Color();

  private trashes: TrashEntity[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private popups: WorldPopup[] = [];
  private nextId = 1;
  private nextCalloutId = 1;
  private nextComboEventId = 1;
  private comboEvent: HudSnapshot['comboEvent'] = null;
  private highlights: HighlightClip[] = [];
  private pendingHighlight: Omit<HighlightClip, 'id' | 'dataUrl'> | null = null;
  private nextHighlightId = 1;
  private highlightCaptureCanvas: HTMLCanvasElement | null = null;
  private highlightRingCanvas: HTMLCanvasElement | null = null;
  private highlightRing: string[] = [];
  private highlightRingLastMs = 0;
  private highlightPostCaptures: Array<{ clip: HighlightClip; remaining: number }> = [];
  private ambientHighlightCaptured = false;

  // State
  private phase: GamePhase = 'title';
  private mode: GameMode = 'standard';
  private activeGoalCategories: TrashCategory[] = ['burn', 'res'];
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private okCount = 0;
  private burnOkCount = 0;
  private resOkCount = 0;
  private nonburnOkCount = 0;
  private otherOkCount = 0;
  private okItemIds: Set<string> = new Set();
  private missCount = 0;
  private goldenDunks = 0;
  private okStats: Record<string, number> = {};
  private missStats: Record<string, number> = {};
  private missKindMap: Record<string, TrashKind> = {};
  private timeLeft = 90;
  private lastWholeSec = 90;
  private hoopPhase = 0;
  private timeScale = 1;
  private held: { entity: TrashEntity; scanned: boolean; measureTime: number } | null = null;
  private near: TrashEntity | null = null;
  private lastNear: TrashEntity | null = null;
  private scanTime = 0;
  private scanTickTimer = 0;
  private scanLockPlayed = false;
  private autoPickup = readStorageFlag(STORAGE_KEYS.autoPickup, false);
  private vibrateEnabled = readStorageFlag(STORAGE_KEYS.vibrate, true);
  private autoPickupCooldown = 0;
  private aim: HoopRig | null = null;
  private aimTargetX = 0;
  private aimIsLead = false;
  private lastAim: HoopRig | null = null;
  private isPowerSlam = false;
  private dunk: DunkState | null = null;
  private hitstop = 0;
  private shake = 0;
  private shakeRoll = 0;
  private fovKick = 0;
  private screenFlashAlpha = 0;
  private screenFlashColor = '#fde047';
  private crowdWaveTime = -999;
  private dunkFlash = 0;
  private dunkGoldFlash = false;
  private houseDim = 0;
  private feverSparkTimer = 0;
  private feverCannonTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private lastCallout: HudSnapshot['lastCallout'] = null;
  private calloutTimer = 0;
  private stamina = 1;
  private dashing = false;
  private squeakCooldown = 0;
  private dustTimer = 0;
  private hasMoved = false;
  private finishedAt = 0;
  private summary: GameSummary | null = null;
  private webglError: string | null = null;
  private practiceStage: PracticeStage | null = null;
  private practiceFlyP = 0;
  private practiceFlyFrom = new THREE.Vector3();
  private practiceFlyTo = new THREE.Vector3();
  private practiceSelected: TrashCategory | null = null;
  private practiceResult: PracticeResultInfo | null = null;
  private practiceAnswered = 0;
  private practiceCorrect = 0;
  private practiceRoom = 1;
  private practiceQuizTime = 0;
  private practiceTargetDoor: TrashCategory = 'burn';
  private practiceBrokenMid = false;
  private practiceBouncedMid = false;
  private practiceCurrentItem: { kind: TrashKind; sizeInfo: TrashSizeInfo; gold: boolean; visual: TrashVisual } | null = null;
  private practiceNextItem: { kind: TrashKind; sizeInfo: TrashSizeInfo; gold: boolean; visual: TrashVisual } | null = null;
  private practiceItemGroup!: THREE.Group;
  private revengeActive = false;
  private revengeQueueIds = new Set<string>();
  private revengeInitialCount = 0;
  private revengeClearedCount = 0;
  private tutorialActive = false;
  private tutorialDashDone = false;
  private tutorialPickupDone = false;
  private tutorialDunkDone = false;
  private tutorialFeverDone = false;

  // Input
  private inputBlocked = false;
  private keys: Record<string, boolean> = {};
  private jx = 0;
  private jy = 0;
  private dashBtnHeld = false;
  private swipeDash = false;
  private doubleDash = false;
  private lastDirTap: Record<string, number> = { u: 0, d: 0, l: 0, r: 0 };
  private catPos = new THREE.Vector3(0, 0, 7);
  private catVel = new THREE.Vector3(0, 0, 0);
  private catYaw = Math.PI;
  private camPos = new THREE.Vector3(0, 8.8, 17.5);
  private camLook = new THREE.Vector3(0, 1.8, -2);
  private squashY = 1;
  private squashVel = 0;
  private rollAngle = 0;
  private rollVel = 0;
  private earTwitchTimer = 0;
  private earTwitchSide: -1 | 1 = -1;
  private nextEarTwitch = 2.4;
  private blinkTimer = 0;
  private nextBlink = 3.2;
  private happyTimer = 0;
  private width = 1;
  private height = 1;

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;

  constructor(container: HTMLElement, onHud: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;
    const probe = probeWebGL();
    this.isSoftwareGl = probe.isSoftware;
    this.useCanvas2D = !probe.available;
    this.initScene();
    this.bindEvents();
    this.spawnInitialTrash();
    this.lastTime = performance.now();
    this.emitHud();
    this.frameId = requestAnimationFrame(this.tick);
  }

  private getBestScore(mode: GameMode): number {
    const modeVal = readStorageString(STORAGE_KEYS.bestScoreByMode(mode));
    if (modeVal !== null) return Number(modeVal) || 0;
    if (mode === 'standard') return Number(readStorageString(STORAGE_KEYS.bestScoreLegacy) || 0);
    return 0;
  }

  private saveBestScore(mode: GameMode, value: number) {
    writeStorageString(STORAGE_KEYS.bestScoreByMode(mode), String(value));
    if (mode === 'standard') writeStorageString(STORAGE_KEYS.bestScoreLegacy, String(value));
  }

  private initScene() {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;

    let maxAnisotropy = 1;

    if (!this.useCanvas2D) {
      try {
        const glRenderer = new THREE.WebGLRenderer({
          antialias: !this.isSoftwareGl,
          powerPreference: 'high-performance',
        });
        glRenderer.outputColorSpace = THREE.SRGBColorSpace;
        glRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        glRenderer.toneMappingExposure = 1.08;
        glRenderer.setPixelRatio(
          this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
        );
        glRenderer.setSize(this.width, this.height);
        glRenderer.shadowMap.enabled = !this.isSoftwareGl;
        glRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
        glRenderer.domElement.style.display = 'block';
        glRenderer.domElement.style.width = '100%';
        glRenderer.domElement.style.height = '100%';
        this.renderer = glRenderer;
        this.container.appendChild(glRenderer.domElement);
        maxAnisotropy = Math.min(8, glRenderer.capabilities.getMaxAnisotropy() || 1);
      } catch {
        this.useCanvas2D = true;
        this.renderer = null;
      }
    }

    if (this.useCanvas2D) {
      const sw = new Software3DRenderer();
      sw.setSize(this.width, this.height);
      this.swRenderer = sw;
      this.container.appendChild(sw.domElement);
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1926);
    this.scene.fog = new THREE.FogExp2(0x0c1926, 0.0145);

    // Studio environment reflections (WebGL only)
    if (this.renderer) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    this.camera = new THREE.PerspectiveCamera(58, this.width / this.height, 0.1, 140);
    this.camera.position.copy(this.camPos);

    // Balanced warm/cool 3-point stadium lighting
    this.hemiLight = new THREE.HemisphereLight(0xbde0fe, 0x7c5130, 1.05);
    this.hemiLight.position.set(0, 28, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.15);
    this.keyLight.position.set(10, 22, 12);
    this.keyLight.castShadow = !this.isSoftwareGl && Boolean(this.renderer);
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 55;
    this.keyLight.shadow.camera.left = -20;
    this.keyLight.shadow.camera.right = 20;
    this.keyLight.shadow.camera.top = 22;
    this.keyLight.shadow.camera.bottom = -22;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    this.rimLight.position.set(-14, 12, -18);
    this.scene.add(this.rimLight);

    // Shared soft contact shadow material
    this.shadowTex = createShadowTexture();
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
    });

    this.maxAnisotropy = maxAnisotropy;

    // Build stadium arena & sorting hoops for initial mode
    this.rebuildArena(MODE_CONFIGS[this.mode].hoopCount === 4);

    // Build dedicated Japanese modern Shoji Corridor for Practice Mode
    this.corridor = createPracticeCorridor(maxAnisotropy);
    this.scene.add(this.corridor.group);
    this.practiceItemGroup = new THREE.Group();
    this.corridor.group.add(this.practiceItemGroup);
    this.washiGeo = new THREE.BoxGeometry(0.46, 0.34, 0.03);
    this.washiMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
    this.syncEnvironmentVisibility();

    // Build hero cat
    this.cat = createCatModel(maxAnisotropy, !this.isSoftwareGl && !this.useCanvas2D, this.catConfig);
    this.cat.root.position.copy(this.catPos);
    this.cat.root.rotation.y = this.catYaw;
    this.scene.add(this.cat.root);

    this.catShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.7),
      this.shadowMat.clone(),
    );
    this.catShadow.userData.isShadow = true;
    this.catShadow.rotation.x = -Math.PI / 2;
    this.catShadow.position.set(this.catPos.x, 0.02, this.catPos.z);
    this.scene.add(this.catShadow);

    // 3D trajectory guide beads
    const beadGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const beadMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(beadGeo, beadMat);
      m.visible = false;
      this.scene.add(m);
      this.arcBeads.push(m);
    }

    // Shared particle assets (high-saturation arcade neon palette)
    this.confettiGeo = new THREE.BoxGeometry(0.28, 0.28, 0.045);
    this.streamerGeo = new THREE.BoxGeometry(0.11, 0.62, 0.04);
    this.dustGeo = new THREE.SphereGeometry(0.22, 6, 6);
    this.sparkGeo = new THREE.OctahedronGeometry(0.22, 0);
    this.sparkGeo.scale(0.55, 2.35, 0.55);
    this.ringGeo = new THREE.RingGeometry(0.72, 1.12, 36);
    this.confettiMats = [
      0xffe033, // solar gold
      0x00e5ff, // electric cyan
      0xff2e97, // hot magenta
      0x39ff14, // neon lime
      0xff6b35, // vivid orange
      0xb56bff, // violet
      0xffffff, // crisp white
    ].map((c) => new THREE.MeshBasicMaterial({ color: c }));
    this.sparkMats = [
      0xfff59d, // bright gold
      0x00e5ff, // electric cyan
      0xff3fa4, // neon pink
      0x4ade80, // vivid emerald
      0xc084fc, // violet glow
      0xffffff, // pure white
    ].map(
      (c) =>
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.98,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
    );
    this.dustMat = new THREE.MeshBasicMaterial({ color: 0xffe4c4, transparent: true, opacity: 0.55 });
    this.goldSparkMat = new THREE.MeshBasicMaterial({
      color: 0xffe033,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Dynamic rim impact flash light
    this.rimFlashLight = new THREE.PointLight(0xfde047, 0, 26, 1.4);
    this.rimFlashLight.position.set(0, 4.2, -13.2);
    this.scene.add(this.rimFlashLight);

    // FEVER Nyan Cat 6-band stepped rainbow ribbon trail (shared geo & mats)
    this.nyanSegGeo = new THREE.BoxGeometry(0.14, 0.13, 0.44);
    this.nyanBandMats = NYAN_COLORS.map(
      (c) =>
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.92,
        }),
    );
    for (let i = 0; i < NYAN_SEGMENTS; i++) {
      const seg = new THREE.Group();
      for (let b = 0; b < 6; b++) {
        const bar = new THREE.Mesh(this.nyanSegGeo, this.nyanBandMats[b]);
        bar.position.y = (2.5 - b) * 0.125;
        seg.add(bar);
      }
      seg.visible = false;
      this.scene.add(seg);
      this.nyanTrail.push(seg);
      this.nyanHistory.push({ x: 0, y: 0.52, z: 7, yaw: Math.PI });
    }

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('pointerdown', this.handleFirstGesture, { passive: true });
    if (this.renderer?.domElement) {
      this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
      this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    }
  }

  private handleFirstGesture = () => {
    if (this.disposed || this.ogpMode) return;
    this.audio.unlock();
    this.syncBgmMood();
  };

  private handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden' && this.phase === 'playing') {
      this.setPaused(true);
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.webglError = '描画コンテキストが一時停止しました。自動で復元を試みます。';
    this.emitHud();
  };

  private handleContextRestored = () => {
    this.webglError = null;
    this.emitHud();
  };

  private handleResize = () => {
    if (!this.camera) return;
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      this.renderer.setSize(this.width, this.height);
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    }
    if (this.swRenderer) {
      this.swRenderer.setSize(this.width, this.height);
    }
  };

  private handleBlur = () => {
    this.keys = {};
    this.dashBtnHeld = false;
    this.doubleDash = false;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const isTextField = Boolean(
      target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable),
    );
    if (this.inputBlocked || isTextField) return;

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.phase === 'playing') this.setPaused(true);
      else if (this.phase === 'paused') this.setPaused(false);
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (e.code === 'KeyR' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'finished') {
        e.preventDefault();
        this.restartCurrentMode();
        return;
      }
    }

    // Mode switching with Left/Right arrows on title screen (front match side only)
    if (
      this.phase === 'title' &&
      this.mode !== 'practice' &&
      !e.repeat &&
      (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
    ) {
      const modes: GameMode[] = ['standard', 'hard', 'blitz', 'daily'];
      const idx = Math.max(0, modes.indexOf(this.mode));
      const nextMode = modes[(idx + (e.code === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length];
      this.setMode(nextMode);
      this.audio.playPop();
      return;
    }

    if (!e.repeat) {
      const now = performance.now();
      const map: Record<string, string> = {
        ArrowUp: 'u',
        KeyW: 'u',
        ArrowDown: 'd',
        KeyS: 'd',
        ArrowLeft: 'l',
        KeyA: 'l',
        ArrowRight: 'r',
        KeyD: 'r',
      };
      const dir = map[e.code];
      if (dir) {
        if (now - this.lastDirTap[dir] < 270) {
          this.doubleDash = true;
        }
        this.lastDirTap[dir] = now;
      }
    }

    this.keys[e.code] = true;
    // Practice quiz room keyboard controls (1-4 instant pick, Left/Right select, Space/Enter confirm/next)
    if (this.phase === 'playing' && this.mode === 'practice' && !e.repeat) {
      if (this.practiceStage === 'quiz') {
        const keyMap: Record<string, TrashCategory> = {
          Digit1: 'burn',
          Numpad1: 'burn',
          Digit2: 'res',
          Numpad2: 'res',
          Digit3: 'nonburn',
          Numpad3: 'nonburn',
          Digit4: 'other',
          Numpad4: 'other',
        };
        const direct = keyMap[e.code];
        if (direct) {
          this.submitPracticeChoice(direct);
          return;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          const curIdx = Math.max(0, PRACTICE_CATS.indexOf(this.practiceSelected ?? 'burn'));
          this.practiceSelected = PRACTICE_CATS[(curIdx + 3) % 4];
          this.audio.playWaSelect();
          this.emitHud();
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          const curIdx = Math.max(0, PRACTICE_CATS.indexOf(this.practiceSelected ?? 'burn'));
          this.practiceSelected = PRACTICE_CATS[(curIdx + 1) % 4];
          this.audio.playWaSelect();
          this.emitHud();
          return;
        }
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          this.submitPracticeChoice(this.practiceSelected ?? 'burn');
          return;
        }
        return;
      }
      if (this.practiceStage === 'result') {
        const keyMap: Record<string, TrashCategory> = {
          Digit1: 'burn',
          Numpad1: 'burn',
          Digit2: 'res',
          Numpad2: 'res',
          Digit3: 'nonburn',
          Numpad3: 'nonburn',
          Digit4: 'other',
          Numpad4: 'other',
        };
        const direct = keyMap[e.code];
        const matchesCorrect = Boolean(direct && this.practiceResult?.correct === direct);
        if (e.code === 'Space' || e.code === 'Enter' || matchesCorrect) {
          e.preventDefault();
          this.nextPracticeRound();
          return;
        }
      }
    }

    const fromButton = Boolean(target?.closest('button'));
    if ((e.code === 'Space' || (e.code === 'Enter' && !fromButton)) && !e.repeat) {
      if (this.phase === 'title') {
        e.preventDefault();
        this.startGame(this.mode);
      } else if (this.phase === 'paused' && !fromButton) {
        e.preventDefault();
        this.setPaused(false);
      } else if (this.phase === 'finished' && !fromButton) {
        e.preventDefault();
        if (performance.now() - this.finishedAt >= 650) {
          this.restartCurrentMode();
        }
      } else if (this.phase === 'playing' && e.code === 'Space') {
        this.triggerAction();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private disposeObjectTree(root: THREE.Object3D) {
    root.traverse((obj) => {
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
  }

  private getActiveCategories(mode: GameMode = this.mode): TrashCategory[] {
    if (MODE_CONFIGS[mode].hoopCount === 4) {
      return ['burn', 'res', 'nonburn', 'other'];
    }
    if (mode === 'daily') {
      return getDailyStagePair();
    }
    return ['burn', 'res'];
  }

  private areCategoriesEqual(a: TrashCategory[], b: TrashCategory[]): boolean {
    return a.length === b.length && a.every((c, i) => c === b[i]);
  }

  private rebuildArena(wide: boolean, categories?: TrashCategory[]) {
    if (this.arena) {
      this.arena.scoreboard.dispose();
      this.arena.ribbonTex.dispose();
      this.arena.disposeCrowd();
      this.scene.remove(this.arena.group);
      this.disposeObjectTree(this.arena.group);
    }
    for (const h of this.hoops) {
      this.scene.remove(h.root);
      this.disposeObjectTree(h.root);
    }

    const activeCats = categories ?? this.getActiveCategories();
    this.activeGoalCategories = [...activeCats];
    this.currentHoopCount = wide ? 4 : 2;
    this.arena = createArena(this.scene, this.maxAnisotropy, this.isSoftwareGl || this.useCanvas2D, wide);

    const usePbr = !this.isSoftwareGl && !this.useCanvas2D;
    this.hoops = wide
      ? [
          createHoopModel('burn', -11.4, this.maxAnisotropy, usePbr),
          createHoopModel('res', -3.8, this.maxAnisotropy, usePbr),
          createHoopModel('nonburn', 3.8, this.maxAnisotropy, usePbr),
          createHoopModel('other', 11.4, this.maxAnisotropy, usePbr),
        ]
      : [
          createHoopModel(activeCats[0] ?? 'burn', -5.4, this.maxAnisotropy, usePbr),
          createHoopModel(activeCats[1] ?? 'res', 5.4, this.maxAnisotropy, usePbr),
        ];

    for (const h of this.hoops) {
      this.scene.add(h.root);
    }

    if (this.keyLight) {
      const bound = wide ? 26 : 20;
      this.keyLight.shadow.camera.left = -bound;
      this.keyLight.shadow.camera.right = bound;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    }

    if (this.swRenderer) {
      this.swRenderer.wide = wide;
      this.swRenderer.hoopRefs = this.hoops.map((h) => ({ x: h.x, category: h.category }));
    }
  }

  // --- Public controls for React UI ---
  public setMode(mode: GameMode) {
    this.mode = mode;
    const cfg = MODE_CONFIGS[mode];
    this.timeLeft = cfg.duration;
    const targetCats = this.getActiveCategories(mode);
    if (
      cfg.hoopCount !== this.currentHoopCount ||
      !this.areCategoriesEqual(targetCats, this.activeGoalCategories)
    ) {
      this.rebuildArena(cfg.hoopCount === 4, targetCats);
      this.clearTrashes();
      this.spawnInitialTrash();
    }
    if (mode === 'practice' && !this.practiceCurrentItem) {
      this.preparePracticeItems();
    }
    this.syncEnvironmentVisibility();
    this.emitHud();
  }

  private getFeverThreshold(): number {
    return this.tutorialActive ? 3 : 5;
  }

  public startTutorialMatch() {
    this.tutorialActive = true;
    this.tutorialDashDone = false;
    this.tutorialPickupDone = false;
    this.tutorialDunkDone = false;
    this.tutorialFeverDone = false;
    this.startGame('standard', { preserveTutorial: true });
  }

  public finishTutorialEarly() {
    if (!this.tutorialActive || (this.phase !== 'playing' && this.phase !== 'paused')) return;
    this.finishGame();
  }

  public startRevengeDojo(itemIds?: string[]): boolean {
    const ids =
      itemIds && itemIds.length > 0
        ? Array.from(new Set(itemIds.filter((id) => HARD_TRASH_KINDS.some((k) => k.id === id))))
        : loadRevengeItems().map((entry) => entry.kind.id);
    if (ids.length === 0) return false;
    this.revengeActive = true;
    this.revengeQueueIds = new Set(ids);
    this.revengeInitialCount = ids.length;
    this.revengeClearedCount = 0;
    this.tutorialActive = false;
    this.startGame('practice', { preserveRevenge: true });
    return true;
  }

  public restartCurrentMode() {
    if (this.tutorialActive) {
      this.startTutorialMatch();
      return;
    }
    if (this.revengeActive) {
      if (this.startRevengeDojo()) return;
    }
    this.startGame(this.mode);
  }

  public startGame(mode?: GameMode, options?: { preserveRevenge?: boolean; preserveTutorial?: boolean }) {
    if (mode) this.mode = mode;
    if (!options?.preserveRevenge) {
      this.revengeActive = false;
      this.revengeQueueIds.clear();
      this.revengeInitialCount = 0;
      this.revengeClearedCount = 0;
    }
    if (!options?.preserveTutorial) {
      this.tutorialActive = false;
      this.tutorialDashDone = false;
      this.tutorialPickupDone = false;
      this.tutorialDunkDone = false;
      this.tutorialFeverDone = false;
    }
    this.previewMode = false;
    const cfg = MODE_CONFIGS[this.mode];
    this.audio.unlock();
    if (this.mode === 'practice') {
      this.audio.playDojoStart();
    } else {
      this.audio.playStart();
    }

    const targetCats = this.getActiveCategories(this.mode);
    if (
      cfg.hoopCount !== this.currentHoopCount ||
      !this.areCategoriesEqual(targetCats, this.activeGoalCategories)
    ) {
      this.rebuildArena(cfg.hoopCount === 4, targetCats);
    }

    // Clear held & particles & trash
    if (this.held) {
      this.cat.holdAnchor.remove(this.held.entity.visual.group);
      this.scene.remove(this.held.entity.shadow);
      this.held = null;
    }
    this.clearTrashes();
    this.clearParticles();
    this.popups.length = 0;

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.okCount = 0;
    this.burnOkCount = 0;
    this.resOkCount = 0;
    this.nonburnOkCount = 0;
    this.otherOkCount = 0;
    this.okItemIds.clear();
    this.missCount = 0;
    this.goldenDunks = 0;
    this.okStats = {};
    this.missStats = {};
    this.missKindMap = {};
    this.timeLeft = this.tutorialActive ? 45 : cfg.duration;
    this.lastWholeSec = this.tutorialActive ? 45 : cfg.duration;
    this.hoopPhase = 0;
    this.timeScale = 1;
    this.stamina = 1;
    this.dashing = false;
    this.doubleDash = false;
    this.swipeDash = false;
    this.dunk = null;
    this.hitstop = 0;
    this.shake = 0;
    this.shakeRoll = 0;
    this.fovKick = 0;
    this.screenFlashAlpha = 0;
    this.comboEvent = null;
    this.crowdWaveTime = this.elapsed;
    this.dunkFlash = 0;
    this.dunkGoldFlash = false;
    this.houseDim = 0;
    this.feverSparkTimer = 0;
    this.feverCannonTimer = 0;
    this.nyanScale = 0;
    this.nyanSparkTimer = 0;
    this.resetNyanTrail();
    this.near = null;
    this.lastNear = null;
    this.aim = null;
    this.aimIsLead = false;
    this.lastAim = null;
    this.scanTime = 0;
    this.scanLockPlayed = false;
    this.autoPickupCooldown = 0.28;
    this.hasMoved = false;
    this.summary = null;
    this.highlights = [];
    this.pendingHighlight = null;
    this.highlightRing = [];
    this.highlightRingLastMs = 0;
    this.highlightPostCaptures = [];
    this.ambientHighlightCaptured = false;
    this.practiceStage = this.mode === 'practice' ? 'quiz' : null;
    this.practiceFlyP = 0;
    this.practiceSelected = 'burn';
    this.practiceResult = null;
    this.practiceAnswered = 0;
    this.practiceCorrect = 0;
    this.practiceRoom = 1;
    this.practiceQuizTime = 0;
    this.practiceBrokenMid = false;
    this.practiceBouncedMid = false;

    if (this.mode === 'practice') {
      this.corridor.resetDoors();
      this.preparePracticeItems();
      this.catPos.set(0, 0, this.corridor.catStandZ);
      this.catYaw = Math.PI;
      this.camPos.set(0, 4.35, this.corridor.camQuizZ);
      this.camLook.set(0, 2.55, this.corridor.shojiZ);
      this.fovKick = 0;
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.updateMatrixWorld();
    } else {
      this.catPos.set(0, 0, 7.5);
      this.catYaw = Math.PI;
    }
    this.catVel.set(0, 0, 0);
    this.squashY = 1;
    this.squashVel = 0;
    this.rollAngle = 0;
    this.rollVel = 0;
    this.happyTimer = 0;

    for (const h of this.hoops) {
      h.x = h.baseX;
      h.root.position.x = h.baseX;
      h.bend = 0;
      h.netWave = 0;
    }

    this.phase = 'playing';
    this.syncEnvironmentVisibility();
    if (this.mode === 'practice') {
      this.showBanner('第1の間 · 障子を選んで突き破ろう！', 2.2);
      this.showCallout('いざ、分別！', '#fde047');
    } else {
      this.spawnInitialTrash();
      if (this.tutorialActive) {
        this.showBanner('TUTORIAL · 45秒', 2.0);
      } else {
        this.showBanner('TIP OFF!', 1.8);
        this.showCallout('TIP OFF!', '#fbbf24');
      }
    }
    this.syncBgmMood();
    this.triggerVibrate([15, 25, 25]);
    this.emitHud();
  }

  public returnToTitle() {
    this.phase = 'title';
    this.dunk = null;
    this.revengeActive = false;
    this.revengeQueueIds.clear();
    this.revengeInitialCount = 0;
    this.revengeClearedCount = 0;
    this.tutorialActive = false;
    this.syncBgmMood();
    if (this.held) {
      this.cat.holdAnchor.remove(this.held.entity.visual.group);
      this.scene.remove(this.held.entity.shadow);
      this.held = null;
    }
    this.clearTrashes();
    this.spawnInitialTrash();
    this.dunkFlash = 0;
    this.houseDim = 0;
    this.screenFlashAlpha = 0;
    this.shake = 0;
    this.shakeRoll = 0;
    this.fovKick = 0;
    this.comboEvent = null;
    this.nyanScale = 0;
    this.resetNyanTrail();
    this.highlights = [];
    this.pendingHighlight = null;
    this.highlightRing = [];
    this.highlightRingLastMs = 0;
    this.highlightPostCaptures = [];
    this.ambientHighlightCaptured = false;
    this.practiceStage = null;
    this.practiceResult = null;
    this.corridor?.resetDoors();
    this.syncEnvironmentVisibility();
    this.catPos.set(0, 0, 4.5);
    this.catYaw = 0;
    this.emitHud();
  }

  public setPaused(paused: boolean) {
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      this.keys = {};
      this.jx = 0;
      this.jy = 0;
      this.dashBtnHeld = false;
      this.syncBgmMood();
      this.emitHud();
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.syncBgmMood();
      this.emitHud();
    }
  }

  public setInputBlocked(blocked: boolean) {
    this.inputBlocked = blocked;
    if (blocked) {
      this.keys = {};
      this.jx = 0;
      this.jy = 0;
      this.dashBtnHeld = false;
      this.swipeDash = false;
      this.doubleDash = false;
    }
  }

  public toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this.syncBgmMood();
    this.emitHud();
  }

  public toggleBgm() {
    this.audio.setBgmMuted(!this.audio.bgmMuted);
    this.syncBgmMood();
    this.emitHud();
  }

  public playUiHover() {
    this.audio.playUiHover();
  }

  public playUiSelect() {
    this.audio.playUiSelect();
  }

  public playUiBack() {
    this.audio.playUiBack();
  }

  public playUiFlip() {
    this.audio.playUiFlip();
  }

  public playWaHover() {
    this.audio.playWaHover();
  }

  public playWaSelect() {
    this.audio.playWaSelect();
  }

  public playWaConfirm() {
    this.audio.playWaConfirm();
  }

  public playWaBack() {
    this.audio.playWaBack();
  }

  public playWaFlip() {
    this.audio.playWaFlip();
  }

  public toggleAutoPickup() {
    this.autoPickup = !this.autoPickup;
    writeStorageFlag(STORAGE_KEYS.autoPickup, this.autoPickup);
    this.emitHud();
  }

  public toggleVibrate() {
    this.vibrateEnabled = !this.vibrateEnabled;
    writeStorageFlag(STORAGE_KEYS.vibrate, this.vibrateEnabled);
    if (this.vibrateEnabled) {
      this.triggerVibrate(25);
    }
    this.emitHud();
  }

  private triggerVibrate(pattern: number | number[]) {
    if (!this.vibrateEnabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported or blocked haptics
    }
  }

  private syncBgmMood() {
    if (this.phase !== 'playing') {
      this.audio.setBgmMood('off');
      return;
    }
    if (this.mode === 'practice') {
      this.audio.setBgmMood('dojo');
    } else if (this.combo >= this.getFeverThreshold()) {
      this.audio.setBgmMood('fever');
    } else if (this.timeLeft <= 15 && this.timeLeft > 0) {
      this.audio.setBgmMood('urgent');
    } else {
      this.audio.setBgmMood('match');
    }
  }

  public getCatConfig(): CatConfig {
    return { ...this.catConfig };
  }

  public setCatConfig(next: CatConfig, bounce = true, persist = true) {
    this.catConfig = { ...next };
    if (persist) saveCatConfig(this.catConfig);

    const heldGroup = this.held?.entity.visual.group ?? null;
    if (heldGroup) this.cat.holdAnchor.remove(heldGroup);

    this.scene.remove(this.cat.root);
    this.cat.dispose();
    this.cat = createCatModel(
      this.maxAnisotropy,
      !this.isSoftwareGl && !this.useCanvas2D,
      this.catConfig,
    );
    this.cat.root.position.copy(this.catPos);
    this.cat.root.rotation.y = this.catYaw;
    if (heldGroup) this.cat.holdAnchor.add(heldGroup);
    this.scene.add(this.cat.root);

    if (bounce) {
      this.bouncePreview();
    }
  }

  public setPreviewMode(active: boolean) {
    this.previewMode = active;
    if (active) {
      this.previewYaw = 0.42;
      this.previewWide = true;
      this.previewPanelHidden = false;
      this.happyTimer = 0.35;
      this.squashY = 0.86;
      this.squashVel = 4.2;
    }
    this.syncEnvironmentVisibility();
  }

  public setOgpCaptureMode(active: boolean) {
    this.ogpMode = active;
    if (active && this.phase === 'title') {
      const wide = this.currentHoopCount === 4;
      this.catPos.set(0, 0, 3.2);
      this.catYaw = 0;
      this.camPos.set(0, wide ? 3.4 : 2.9, wide ? 12.4 : 10.2);
      this.camLook.set(0, wide ? 2.1 : 1.85, -2.8);
      if (this.camera) {
        this.camera.fov = wide ? 56 : 52;
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
        this.camera.updateProjectionMatrix();
      }
      this.arena.scoreboard.drawBlank();
    } else if (!active) {
      this.updateScoreboard(performance.now());
    }
  }

  public setPreviewCamera(wide: boolean, panelHidden: boolean) {
    this.previewWide = wide;
    this.previewPanelHidden = panelHidden;
  }

  public rotatePreview(deltaYaw: number) {
    this.previewYaw += deltaYaw;
  }

  public bouncePreview() {
    this.squashY = 0.78;
    this.squashVel = 6.2;
    this.happyTimer = 0.55;
    this.audio.playPop();
  }

  public setJoystick(x: number, y: number, fastSwipe: boolean) {
    this.jx = x;
    this.jy = y;
    if (fastSwipe) this.swipeDash = true;
    if (Math.hypot(x, y) < 0.08) this.swipeDash = false;
  }

  public setDashButton(held: boolean) {
    this.dashBtnHeld = held;
    if (held) this.audio.unlock();
  }

  public triggerAction() {
    if (this.phase !== 'playing' || this.dunk) return;
    this.audio.unlock();

    if (!this.held && this.near) {
      const entity = this.near;
      const scanned = this.scanTime >= SORT_SCAN_TOTAL_SEC;
      const idx = this.trashes.indexOf(entity);
      if (idx >= 0) this.trashes.splice(idx, 1);

      this.held = { entity, scanned, measureTime: this.scanTime };
      entity.shadow.visible = false;
      entity.visual.spinTarget.rotation.set(0, 0, 0);
      entity.visual.group.position.set(0, -0.35, 0);
      const holdScale = 0.88 * Math.max(0.82, Math.min(1.16, entity.sizeInfo.visualScale));
      entity.visual.group.scale.setScalar(holdScale);
      if (entity.visual.goldAura) {
        entity.visual.goldAura.group.visible = false;
      } else if (entity.visual.halo) {
        entity.visual.halo.visible = false;
      }
      this.cat.holdAnchor.add(entity.visual.group);

      this.squashY = 0.78;
      this.squashVel = -1.2;
      this.earTwitchTimer = 0.3;
      this.happyTimer = Math.max(this.happyTimer, 0.35);
      this.near = null;
      this.lastNear = null;
      this.scanTime = 0;
      this.scanLockPlayed = false;
      this.audio.playPickup(entity.gold);
      this.triggerVibrate(entity.gold ? [18, 18, 28] : 18);
      if (this.tutorialActive) this.tutorialPickupDone = true;

      // In 2-room Practice Mode, picking up a trash item zooms the cat straight to the back quiz room!
      if (this.mode === 'practice' && this.practiceStage === 'pickup') {
        this.practiceStage = 'toQuiz';
        this.practiceFlyP = 0;
        this.practiceFlyFrom.copy(this.catPos);
        this.practiceFlyTo.set(0, 0, -8.2);
        this.practiceSelected = 'burn';
        this.practiceResult = null;
        this.squashY = 1.24;
        this.squashVel = 2.6;
        this.happyTimer = 0.85;
        this.audio.playJump(false);
        this.spawnBurst(this.catPos.x, 0.25, this.catPos.z, 10, 'dust');
      }

      this.emitHud();
      return;
    }

    if (this.held && this.aim) {
      const cfg = MODE_CONFIGS[this.mode];
      const moving = cfg.movingHoopsAt > 0 && this.timeLeft <= cfg.movingHoopsAt;
      const dist = Math.hypot(this.aimTargetX - this.catPos.x, -13.8 - this.catPos.z);
      const powerSlam = dist < 6.4;
      const duration = powerSlam ? 0.68 : 0.78;
      // Compute exact future intercept coordinate using shared simulation time (this.hoopPhase)
      const targetX = moving ? this.hoopXAt(this.aim, this.hoopPhase + duration) : this.aim.x;
      const isLead = moving && Math.abs(targetX - this.aim.x) >= 0.45;
      const tricks: DunkState['trick'][] = ['spin', 'flip', 'twist', 'windmill'];
      this.dunk = {
        hoop: this.aim,
        from: this.catPos.clone(),
        to: new THREE.Vector3(targetX, 2.2, -13.78),
        p: 0,
        duration,
        trick: tricks[Math.floor(Math.random() * tricks.length)],
        powerSlam,
        isLead,
      };
      this.squashY = 1.24;
      this.squashVel = 2.4;
      this.happyTimer = Math.max(this.happyTimer, 0.9);
      this.audio.playJump(powerSlam);
      this.triggerVibrate(18);
      this.autoPickupCooldown = 0.28;
      this.spawnBurst(this.catPos.x, 0.25, this.catPos.z, 8, 'dust');
      this.emitHud();
    }
  }

  private syncEnvironmentVisibility() {
    if (!this.corridor || !this.arena) return;
    const isDojo = this.mode === 'practice' && !this.previewMode;
    this.arena.group.visible = !isDojo;
    for (const h of this.hoops) {
      h.root.visible = !isDojo;
    }
    this.corridor.group.visible = isDojo;
    for (const t of this.trashes) {
      t.visual.group.visible = !isDojo;
      t.shadow.visible = !isDojo;
    }
    if (isDojo) {
      for (const b of this.arcBeads) b.visible = false;
    }
  }

  private rollPracticeTrash(
    excludeName?: string,
  ): { kind: TrashKind; sizeInfo: TrashSizeInfo; gold: boolean; visual: TrashVisual } {
    let kind: TrashKind;
    let sizeOpts: { allowBulkyOverride: boolean; forceBulky?: boolean; forceNonBulky?: boolean } = {
      allowBulkyOverride: true,
    };
    if (this.revengeActive && this.revengeQueueIds.size > 0) {
      const queuePool = HARD_TRASH_KINDS.filter((k) => this.revengeQueueIds.has(k.id));
      const fresh = excludeName ? queuePool.filter((k) => k.name !== excludeName) : queuePool;
      const pickPool = fresh.length > 0 ? fresh : queuePool;
      kind = pickPool[Math.floor(Math.random() * pickPool.length)] ?? HARD_TRASH_KINDS[0];
    } else {
      const categories: TrashCategory[] = ['burn', 'res', 'nonburn', 'other'];
      const targetCat = categories[Math.floor(Math.random() * categories.length)];
      const pool =
        targetCat === 'other'
          ? HARD_TRASH_KINDS.filter(
              (k) => (k.category === 'other' || has30cmBulkyRule(k)) && k.name !== excludeName,
            )
          : HARD_TRASH_KINDS.filter((k) => k.category === targetCat && k.name !== excludeName);
      kind = pool[Math.floor(Math.random() * pool.length)] ?? HARD_TRASH_KINDS[0];
    }
    const sizeInfo = rollTrashSize(kind, sizeOpts);
    const gold = Math.random() < MODE_CONFIGS.practice.goldChance;
    const asset = resolveTrashAsset(kind);
    const visual = createTrashModel(asset.modelId, gold, !this.isSoftwareGl, asset.spriteUrl);
    visual.group.scale.setScalar(1.38 * sizeInfo.visualScale);
    return { kind, sizeInfo, gold, visual };
  }

  private clearPracticeItems() {
    if (this.practiceCurrentItem) {
      this.practiceItemGroup.remove(this.practiceCurrentItem.visual.group);
      this.practiceCurrentItem = null;
    }
    if (this.practiceNextItem) {
      this.practiceItemGroup.remove(this.practiceNextItem.visual.group);
      this.practiceNextItem = null;
    }
  }

  private preparePracticeItems() {
    this.clearPracticeItems();
    this.practiceCurrentItem = this.rollPracticeTrash();
    this.practiceCurrentItem.visual.group.position.copy(this.corridor.frontPedestalPos);
    this.practiceItemGroup.add(this.practiceCurrentItem.visual.group);

    this.practiceNextItem = this.rollPracticeTrash(this.practiceCurrentItem.kind.name);
    this.practiceNextItem.visual.group.position.copy(this.corridor.backPedestalPos);
    this.practiceItemGroup.add(this.practiceNextItem.visual.group);
  }

  private advancePracticeRoom() {
    if (this.revengeActive && this.revengeQueueIds.size === 0) {
      this.showBanner('リベンジ制覇！', 2.4);
      this.showCallout('苦手品目すべて克服！', '#34d399');
      this.finishPractice();
      return;
    }
    if (this.practiceCurrentItem) {
      this.practiceItemGroup.remove(this.practiceCurrentItem.visual.group);
    }
    if (
      this.revengeActive &&
      this.practiceNextItem &&
      !this.revengeQueueIds.has(this.practiceNextItem.kind.id)
    ) {
      this.practiceItemGroup.remove(this.practiceNextItem.visual.group);
      this.practiceNextItem = this.rollPracticeTrash();
      this.practiceItemGroup.add(this.practiceNextItem.visual.group);
    }
    this.practiceCurrentItem = this.practiceNextItem;
    if (this.practiceCurrentItem) {
      this.practiceCurrentItem.visual.group.position.copy(this.corridor.frontPedestalPos);
    }
    this.practiceNextItem = this.rollPracticeTrash(this.practiceCurrentItem?.kind.name);
    this.practiceNextItem.visual.group.position.copy(this.corridor.backPedestalPos);
    this.practiceItemGroup.add(this.practiceNextItem.visual.group);

    this.practiceRoom++;
    this.practiceQuizTime = 0;
    this.corridor.resetDoors();
    this.practiceResult = null;
    this.practiceStage = 'quiz';
    this.catPos.set(0, 0, this.corridor.catStandZ);
    this.catYaw = Math.PI;
    this.cat.body.rotation.set(0, 0, 0);
    // Snap camera to match the seamless infinite-corridor loop (prevents flying backwards through the shoji wall!)
    this.camPos.set(0, 4.35, this.corridor.camQuizZ);
    this.camLook.set(0, 2.55, this.corridor.shojiZ);
    this.fovKick = 0;
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.updateMatrixWorld();
    this.squashY = 0.78;
    this.squashVel = 3.8;
    this.emitHud();
  }

  private spawnWashiBurst(x: number, y: number, z: number, colorHex: number, count: number) {
    const cap = this.isSoftwareGl ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < cap; i++) {
      const isWhite = i % 3 !== 0;
      const mat = isWhite
        ? this.washiMat
        : i % 2 === 0
          ? this.goldSparkMat
          : this.confettiMats[i % this.confettiMats.length];
      const geo = isWhite ? this.washiGeo : this.sparkGeo;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x + (Math.random() - 0.5) * 2.2, y + (Math.random() - 0.5) * 3.4, z);
      const scale = isWhite ? 0.8 + Math.random() * 1.15 : 0.95 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 10.5,
        vy: 1.5 + Math.random() * 7.6,
        vz: -(3.5 + Math.random() * 9.5), // flutter naturally into the deeper next room!
        vrx: (Math.random() - 0.5) * 20,
        vry: (Math.random() - 0.5) * 20,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.85,
        gravity: isWhite ? 6.8 : 9.2,
        scale,
      });
    }
    this.spawnShockwave(x, y, z + 0.1, colorHex, 6.2, false);
    this.spawnShockwave(x, y, z + 0.15, 0xfff8e7, 4.6, false);
  }

  public pickShojiAt(clientX: number, clientY: number): boolean {
    if (
      this.phase !== 'playing' ||
      this.mode !== 'practice' ||
      (this.practiceStage !== 'quiz' && this.practiceStage !== 'result')
    ) {
      return false;
    }
    const rect = this.container.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    const hits = _raycaster.intersectObjects(this.corridor.pickables, false);
    if (hits.length > 0) {
      const cat = hits[0].object.userData.shojiCat as TrashCategory | undefined;
      if (cat) {
        if (this.practiceStage === 'result') {
          if (this.practiceResult?.correct === cat) {
            this.nextPracticeRound();
            return true;
          }
          return false;
        }
        this.submitPracticeChoice(cat);
        return true;
      }
    }
    return false;
  }

  public submitPracticeChoice(cat: TrashCategory) {
    if (this.phase !== 'playing' || this.mode !== 'practice' || this.practiceStage !== 'quiz') return;
    const cur = this.practiceCurrentItem;
    if (!cur) return;
    this.audio.unlock();
    this.audio.playWaConfirm();

    const effCat = cur.sizeInfo.effectiveCategory;
    const isCorrect = effCat === cat;
    const door = this.corridor.doors.find((d) => d.category === cat) ?? this.corridor.doors[0];

    this.practiceSelected = cat;
    this.practiceTargetDoor = cat;
    this.practiceAnswered++;
    this.practiceResult = {
      picked: cat,
      correct: effCat,
      isCorrect,
      itemName: cur.kind.name,
      officialCategory: cur.sizeInfo.officialCategory,
      shortDesc: cur.sizeInfo.shortDesc,
      tip: cur.sizeInfo.tip,
      sizeCm: cur.sizeInfo.sizeCm,
      has30cmRule: cur.sizeInfo.has30cmRule,
      strictOver30: cur.sizeInfo.strictOver30,
      isBulkyBySize: cur.sizeInfo.isBulkyBySize,
    };

    this.practiceFlyP = 0;
    this.practiceFlyFrom.copy(this.catPos);
    this.practiceBrokenMid = false;
    this.practiceBouncedMid = false;

    if (isCorrect) {
      this.practiceCorrect++;
      this.combo++;
      this.okCount++;
      if (effCat === 'burn') this.burnOkCount++;
      else if (effCat === 'res') this.resOkCount++;
      else if (effCat === 'nonburn') this.nonburnOkCount++;
      else this.otherOkCount++;
      this.okItemIds.add(cur.kind.id);
      if (this.revengeActive && this.revengeQueueIds.has(cur.kind.id)) {
        this.revengeQueueIds.delete(cur.kind.id);
        this.revengeClearedCount++;
        recordRevengeClear(cur.kind.id);
      }
      if (cur.gold) this.goldenDunks++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.okStats[cur.kind.name] = (this.okStats[cur.kind.name] || 0) + 1;
      recordPracticeCodexStep({
        category: effCat,
        itemId: cur.kind.id,
        room: this.practiceRoom,
        streak: this.combo,
      });
      recordDailyPracticeStep();
      const pts = 100 * this.combo * (cur.gold ? 2 : 1);
      this.score += pts;

      this.practiceFlyTo.set(0, 0, -this.corridor.roomDepth + this.corridor.catStandZ);
      this.practiceStage = 'breach';
      this.squashY = 1.24;
      this.squashVel = 2.8;
      this.happyTimer = 1.2;
      this.audio.playJump(false);
    } else {
      this.combo = 0;
      this.missCount++;
      recordRevengeMiss(cur.kind.id);
      const missKey = cur.sizeInfo.has30cmRule
        ? `${cur.kind.name} (${cur.sizeInfo.sizeCm}cm)`
        : cur.kind.name;
      this.missStats[missKey] = (this.missStats[missKey] || 0) + 1;
      this.missKindMap[missKey] = {
        ...cur.kind,
        name: missKey,
        category: effCat,
        officialCategory: cur.sizeInfo.officialCategory,
        shortDesc: cur.sizeInfo.shortDesc,
        tip: cur.sizeInfo.tip,
      };
      this.practiceFlyTo.set(door.x * 0.72, 0, this.corridor.shojiZ + 2.2);
      this.practiceStage = 'bounce';
      this.squashY = 1.18;
      this.squashVel = 1.8;
      this.audio.playJump(false);
    }

    this.emitHud();
  }

  public nextPracticeRound() {
    if (this.phase !== 'playing' || this.mode !== 'practice' || this.practiceStage !== 'result') return;
    this.audio.unlock();
    const rightCat = this.practiceResult?.correct ?? this.practiceCurrentItem?.kind.category ?? 'burn';
    this.practiceTargetDoor = rightCat;
    this.practiceSelected = rightCat;
    this.practiceFlyP = 0;
    this.practiceFlyFrom.copy(this.catPos);
    this.practiceFlyTo.set(0, 0, -this.corridor.roomDepth + this.corridor.catStandZ);
    this.practiceBrokenMid = false;
    this.practiceStage = 'breach';
    this.squashY = 1.24;
    this.squashVel = 2.8;
    this.happyTimer = 1.1;
    this.audio.playJump(true);
    this.emitHud();
  }

  public finishPractice() {
    if (this.mode !== 'practice') return;
    this.practiceStage = null;
    this.finishGame();
  }

  // --- Spawning ---
  private clearTrashes() {
    for (const t of this.trashes) {
      this.scene.remove(t.visual.group);
      this.scene.remove(t.shadow);
      t.shadow.geometry?.dispose();
    }
    this.trashes.length = 0;
  }

  private clearParticles() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles.length = 0;
    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mat.dispose();
    }
    this.shockwaves.length = 0;
  }

  private resetNyanTrail() {
    const bx = -Math.sin(this.catYaw);
    const bz = -Math.cos(this.catYaw);
    for (let i = 0; i < this.nyanTrail.length; i++) {
      this.nyanTrail[i].visible = false;
      this.nyanHistory[i] = {
        x: this.catPos.x + bx * (0.95 + i * 0.34),
        y: Math.max(0.48, this.catPos.y + 0.52),
        z: this.catPos.z + bz * (0.95 + i * 0.34),
        yaw: this.catYaw,
      };
    }
  }

  private spawnInitialTrash() {
    const count = MODE_CONFIGS[this.mode].spawnCount;
    for (let i = 0; i < count; i++) {
      if (this.tutorialActive && i === 0) {
        this.spawnTrash({ forceGold: true, fixedPos: { x: 0, z: 2.2 } });
      } else {
        this.spawnTrash();
      }
    }
  }

  private spawnTrash(options?: { forceGold?: boolean; fixedPos?: { x: number; z: number } }) {
    const cfg = MODE_CONFIGS[this.mode];
    const wide = cfg.hoopCount === 4;
    const categories = this.getActiveCategories();
    const allowBulkyOverride = categories.includes('other');

    // Keep effective categories (after 30cm bulky rule) balanced across the active hoops
    const counts = categories.map((cat) => ({
      cat,
      n: this.trashes.filter((t) => t.sizeInfo.effectiveCategory === cat).length,
    }));
    const minCount = Math.min(...counts.map((c) => c.n));
    const leastCats = counts.filter((c) => c.n === minCount).map((c) => c.cat);
    const targetCat = leastCats[Math.floor(Math.random() * leastCats.length)];

    const catalog = wide || this.mode === 'daily' ? HARD_TRASH_KINDS : TRASH_KINDS;
    const pool =
      targetCat === 'other' && allowBulkyOverride
        ? catalog.filter((k) => k.category === 'other' || has30cmBulkyRule(k))
        : catalog.filter((k) => k.category === targetCat);
    const activeNames = new Set(this.trashes.map((t) => t.kind.name));
    const freshPool = pool.filter((k) => !activeNames.has(k.name));
    const pickPool = freshPool.length > 0 ? freshPool : pool;
    const kind = pickPool[Math.floor(Math.random() * pickPool.length)];
    const isRule30 = has30cmBulkyRule(kind);
    const hasBothCategories = allowBulkyOverride && categories.includes(kind.category);
    const sizeInfo = rollTrashSize(kind, {
      allowBulkyOverride,
      // When both 粗大 and the item's <=30cm category are active, let the random roll decide.
      // Only force bulky if the base category has no goal in this rule (e.g., Daily with ['res', 'other'] picking アイロン).
      forceBulky: targetCat === 'other' && allowBulkyOverride && isRule30 && !hasBothCategories,
    });
    const gold = options?.forceGold ? true : Math.random() < cfg.goldChance;
    const asset = resolveTrashAsset(kind);
    const visual = createTrashModel(asset.modelId, gold, !this.isSoftwareGl, asset.spriteUrl);
    visual.group.scale.setScalar(sizeInfo.visualScale);

    // Find a spot not overlapping player or existing trash
    const isPractice = this.mode === 'practice';
    const spanX = isPractice ? 22 : wide ? 33 : 21;
    const halfX = isPractice ? 11 : wide ? 16.5 : 10.5;
    let x = options?.fixedPos?.x ?? 0;
    let z = options?.fixedPos?.z ?? 0;
    if (!options?.fixedPos) {
      for (let attempt = 0; attempt < 20; attempt++) {
        x = Math.random() * spanX - halfX;
        // In Practice Mode, cluster all trash inside the front "pickup room"
        z = isPractice ? 2.2 + Math.random() * 10.2 : Math.random() * 21 - 8.5;
        if (Math.hypot(x - this.catPos.x, z - this.catPos.z) < 2.6) continue;
        let tooClose = false;
        for (const other of this.trashes) {
          if (Math.hypot(x - other.x, z - other.z) < 2.15) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) break;
      }
    }

    visual.group.position.set(x, 0, z);
    this.scene.add(visual.group);

    const shadowSize = 1.4 * Math.max(0.8, Math.min(1.45, sizeInfo.visualScale));
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(shadowSize, shadowSize), this.shadowMat);
    shadow.userData.isShadow = true;
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.02, z);
    this.scene.add(shadow);

    this.trashes.push({
      id: this.nextId++,
      kind,
      sizeInfo,
      gold,
      visual,
      shadow,
      x,
      z,
      bobPhase: Math.random() * Math.PI * 2,
      rotSpeed: gold ? 1.5 : 0.45 + Math.random() * 0.4,
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    kind: 'confetti' | 'dust' | 'gold' | 'spark' | 'streamer',
  ) {
    const cap = this.isSoftwareGl ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < cap; i++) {
      const mat =
        kind === 'confetti' || kind === 'streamer'
          ? this.confettiMats[i % this.confettiMats.length]
          : kind === 'gold'
            ? i % 3 === 0
              ? this.sparkMats[0]
              : this.goldSparkMat
            : kind === 'spark'
              ? this.sparkMats[i % this.sparkMats.length]
              : this.dustMat;
      const geo =
        kind === 'confetti'
          ? this.confettiGeo
          : kind === 'streamer'
            ? this.streamerGeo
            : kind === 'spark'
              ? this.sparkGeo
              : this.dustGeo;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      const scale =
        kind === 'dust'
          ? 0.55 + Math.random() * 0.45
          : kind === 'spark'
            ? 1.05 + Math.random() * 1.15
            : kind === 'streamer'
              ? 1.0 + Math.random() * 0.8
              : 0.9 + Math.random() * 0.85;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd =
        kind === 'dust'
          ? 1.2 + Math.random() * 1.8
          : kind === 'spark'
            ? 7.8 + Math.random() * 11.5
            : kind === 'streamer'
              ? 4.2 + Math.random() * 8.2
              : 3.4 + Math.random() * 8.8;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy:
          kind === 'dust'
            ? 0.8 + Math.random() * 1.4
            : kind === 'spark'
              ? 3.8 + Math.random() * 9.2
              : 4.0 + Math.random() * 9.0,
        vz: Math.sin(angle) * spd + (kind === 'confetti' || kind === 'streamer' ? 3.2 : 0),
        vrx: (Math.random() - 0.5) * (kind === 'spark' ? 20 : 16),
        vry: (Math.random() - 0.5) * (kind === 'spark' ? 20 : 16),
        life: 0,
        maxLife:
          kind === 'dust'
            ? 0.36 + Math.random() * 0.2
            : kind === 'spark'
              ? 0.52 + Math.random() * 0.36
              : kind === 'streamer'
                ? 1.35 + Math.random() * 0.8
                : 1.15 + Math.random() * 0.85,
        gravity: kind === 'dust' ? 1.2 : kind === 'spark' ? 9.5 : kind === 'streamer' ? 7.8 : 11.5,
        scale,
      });
    }
  }

  private spawnFountain(x: number, y: number, z: number, count: number, rainbow: boolean) {
    const cap = this.isSoftwareGl ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < cap; i++) {
      const mat = rainbow
        ? i % 2 === 0
          ? this.sparkMats[i % this.sparkMats.length]
          : this.confettiMats[i % this.confettiMats.length]
        : i % 2 === 0
          ? this.goldSparkMat
          : this.confettiMats[i % this.confettiMats.length];
      const geo = i % 3 === 0 ? this.streamerGeo : i % 3 === 1 ? this.sparkGeo : this.confettiGeo;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6);
      const scale = 0.95 + Math.random() * 0.85;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spread = 1.6 + Math.random() * 4.4;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spread,
        vy: 10.5 + Math.random() * 7.5,
        vz: Math.sin(angle) * spread + 1.8,
        vrx: (Math.random() - 0.5) * 18,
        vry: (Math.random() - 0.5) * 18,
        life: 0,
        maxLife: 1.35 + Math.random() * 0.85,
        gravity: 11.2,
        scale,
      });
    }
  }

  private spawnShockwave(x: number, y: number, z: number, colorHex: number, maxScale = 6.2, flat = true) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, y, z);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    mesh.scale.setScalar(0.35);
    mesh.userData.isDecal = true;
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, mat, life: 0, maxLife: 0.56, maxScale });
  }

  private spawnConfettiCannons(gold: boolean) {
    const halfW = this.currentHoopCount === 4 ? 19.5 : 12.8;
    const count = this.isSoftwareGl ? 12 : gold ? 36 : 26;
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const isSpark = i % 4 === 0;
        const isStreamer = i % 4 === 1;
        const mat = isSpark
          ? gold
            ? this.goldSparkMat
            : this.sparkMats[i % this.sparkMats.length]
          : gold && i % 2 === 0
            ? this.goldSparkMat
            : this.confettiMats[i % this.confettiMats.length];
        const geo = isSpark ? this.sparkGeo : isStreamer ? this.streamerGeo : this.confettiGeo;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(side * halfW, 2.2 + Math.random() * 1.4, -10.5 + (Math.random() - 0.5) * 4);
        const scale = 1.0 + Math.random() * 0.9;
        mesh.scale.setScalar(scale);
        this.scene.add(mesh);
        this.particles.push({
          mesh,
          vx: -side * (6.2 + Math.random() * 10.5),
          vy: 10.0 + Math.random() * 7.8,
          vz: 1.5 + (Math.random() - 0.4) * 5.6,
          vrx: (Math.random() - 0.5) * 18,
          vry: (Math.random() - 0.5) * 18,
          life: 0,
          maxLife: 1.7 + Math.random() * 0.95,
          gravity: isStreamer ? 7.8 : 9.4,
          scale,
        });
      }
    }
  }

  private emitComboEvent(
    worldX: number,
    worldY: number,
    worldZ: number,
    isFeverStart: boolean,
    isMilestone: boolean,
    isGold: boolean,
    isPowerSlam: boolean,
    color: string,
  ) {
    const pt = this.project(worldX, worldY, worldZ);
    this.comboEvent = {
      id: this.nextComboEventId++,
      combo: this.combo,
      isFeverStart,
      isMilestone,
      isGold,
      isPowerSlam,
      color,
      x: pt.visible ? pt.x : this.width * 0.5,
      y: pt.visible ? pt.y : this.height * 0.32,
    };
  }

  private queueHighlight(label: string, sub: string, color: string, weight: number) {
    if (!this.pendingHighlight || weight >= this.pendingHighlight.weight) {
      this.pendingHighlight = { label, sub, color, weight };
    }
  }

  private captureRingFrame(nowMs: number) {
    if (this.isSoftwareGl || this.phase !== 'playing') return;
    if (nowMs - this.highlightRingLastMs < 83) return;
    this.highlightRingLastMs = nowMs;

    const src = this.renderer?.domElement;
    if (!src || src.width < 16 || src.height < 16) return;
    try {
      const targetW = Math.min(src.width, 960);
      const targetH = Math.max(180, Math.round((src.height / src.width) * targetW));
      if (!this.highlightRingCanvas) {
        this.highlightRingCanvas = document.createElement('canvas');
      }
      const c = this.highlightRingCanvas;
      if (c.width !== targetW || c.height !== targetH) {
        c.width = targetW;
        c.height = targetH;
      }
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, targetW, targetH);
      const frameUrl = c.toDataURL('image/jpeg', 0.84);
      if (!frameUrl || frameUrl.length < 800) return;

      this.highlightRing.push(frameUrl);
      if (this.highlightRing.length > 18) {
        this.highlightRing.shift();
      }
      if (this.highlightPostCaptures.length > 0) {
        for (let i = this.highlightPostCaptures.length - 1; i >= 0; i--) {
          const tracker = this.highlightPostCaptures[i];
          if (tracker.clip.frames && tracker.remaining > 0) {
            tracker.clip.frames.push(frameUrl);
            tracker.remaining -= 1;
          }
          if (tracker.remaining <= 0) {
            this.highlightPostCaptures.splice(i, 1);
          }
        }
      }
    } catch {
      // Ignore canvas readback failures (e.g., restricted GPU contexts)
    }
  }

  private captureHighlightFrame(meta: Omit<HighlightClip, 'id' | 'dataUrl'>) {
    const src = this.renderer?.domElement;
    if (!src || src.width < 16 || src.height < 16) return;
    try {
      const targetW = Math.min(src.width, 1280);
      const targetH = Math.max(240, Math.round((src.height / src.width) * targetW));
      if (!this.highlightCaptureCanvas) {
        this.highlightCaptureCanvas = document.createElement('canvas');
      }
      const c = this.highlightCaptureCanvas;
      if (c.width !== targetW || c.height !== targetH) {
        c.width = targetW;
        c.height = targetH;
      }
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, targetW, targetH);
      const dataUrl = c.toDataURL('image/jpeg', 0.92);
      if (!dataUrl || dataUrl.length < 1000) return;

      const preFrames = this.isSoftwareGl ? [] : [...this.highlightRing];
      const clip: HighlightClip = {
        id: this.nextHighlightId++,
        dataUrl,
        frames: preFrames.length > 0 ? [...preFrames, dataUrl] : undefined,
        frameIntervalMs: 83,
        ...meta,
      };
      let kept = false;
      if (this.highlights.length < 4) {
        this.highlights.push(clip);
        kept = true;
      } else {
        // Replace lowest-weight (or oldest tied) highlight so best moments stay
        let worstIdx = 0;
        for (let i = 1; i < this.highlights.length; i++) {
          if (this.highlights[i].weight < this.highlights[worstIdx].weight) {
            worstIdx = i;
          }
        }
        if (meta.weight >= this.highlights[worstIdx].weight) {
          const removed = this.highlights[worstIdx];
          this.highlightPostCaptures = this.highlightPostCaptures.filter(
            (t) => t.clip.id !== removed.id,
          );
          this.highlights.splice(worstIdx, 1);
          this.highlights.push(clip);
          kept = true;
        }
      }
      if (kept && clip.frames && !this.isSoftwareGl) {
        this.highlightPostCaptures.push({ clip, remaining: 8 });
      }
    } catch {
      // Ignore canvas readback failures (e.g., restricted GPU contexts)
    }
  }

  private addPopup(text: string, x: number, y: number, z: number, color: string, sub?: string) {
    this.popups.push({
      id: this.nextId++,
      text,
      sub,
      color,
      pos: new THREE.Vector3(x, y, z),
      life: 0,
      maxLife: 1.15,
    });
  }

  private showBanner(text: string, dur: number) {
    this.bannerText = text;
    this.bannerTimer = dur;
  }

  private showCallout(text: string, color: string) {
    this.lastCallout = { id: this.nextCalloutId++, text, color };
    this.calloutTimer = 1.3;
  }

  private hoopXAt(hoop: HoopRig, phase: number): number {
    if (this.currentHoopCount === 4) {
      const idx = this.hoops.indexOf(hoop);
      const dir = idx % 2 === 0 ? 1 : -1;
      return hoop.baseX + Math.sin(phase * 1.1) * 1.35 * dir;
    }
    const offset = Math.sin(phase * 1.25) * 2.1;
    return hoop.category === 'burn' ? hoop.baseX + offset : hoop.baseX - offset;
  }

  private resolveSlam(hoop: HoopRig, powerSlam: boolean, _isLead: boolean) {
    if (!this.held) return;
    const { entity } = this.held;
    const cfg = MODE_CONFIGS[this.mode];
    const effCat = entity.sizeInfo.effectiveCategory;
    const ok = effCat === hoop.category;
    const name = entity.kind.name;

    this.cat.holdAnchor.remove(entity.visual.group);

    if (ok) {
      this.combo++;
      this.okCount++;
      if (effCat === 'burn') this.burnOkCount++;
      else if (effCat === 'res') this.resOkCount++;
      else if (effCat === 'nonburn') this.nonburnOkCount++;
      else this.otherOkCount++;
      this.okItemIds.add(entity.kind.id);
      if (entity.gold) this.goldenDunks++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.okStats[name] = (this.okStats[name] || 0) + 1;

      // Balanced scoring formula (×1.5 in 4-hoop Hard mode to match Standard)
      const mult = entity.gold ? 2 : 1;
      const pts = Math.round(100 * this.combo * mult * cfg.scoreMult);
      this.score += pts;

      const feverThreshold = this.getFeverThreshold();
      const isFeverStart = this.combo === feverThreshold;
      const isMilestone = this.combo > feverThreshold && this.combo % 5 === 0;
      const isFever = this.combo >= feverThreshold;
      if (this.tutorialActive) {
        this.tutorialDunkDone = true;
        if (isFeverStart || isFever) this.tutorialFeverDone = true;
      }
      const hoopHex = entity.gold ? 0xfde047 : isFeverStart ? 0xff2e97 : CATEGORY_META[hoop.category].hex;
      const hoopCss = entity.gold
        ? '#fde047'
        : isFeverStart
          ? '#ff4fa3'
          : isFever
            ? '#ffe033'
            : CATEGORY_META[hoop.category].cssColor;

      if (this.timeLeft <= 0) {
        this.showCallout('BUZZER BEATER!!', '#fde047');
        this.showBanner('BUZZER BEATER!!', 2.4);
      } else if (entity.gold) {
        this.timeLeft = Math.min(99, this.timeLeft + 5);
        this.showCallout('GOLDEN DUNK! +5s', '#fbbf24');
        this.showBanner('GOLDEN DUNK! +5秒 & 2倍', 1.9);
      } else if (isFeverStart) {
        this.showCallout('FEVER! NYAN!!', '#ff85c8');
        this.showBanner(`NYAN FEVER ×${this.combo}!`, 2.2);
        this.audio.playFeverStart();
        this.resetNyanTrail();
        this.spawnShockwave(hoop.x, 3.85, -13.7, 0xff2e97, 8.8, true);
        this.spawnShockwave(hoop.x, 3.85, -13.7, 0x00e5ff, 6.8, true);
        this.spawnShockwave(hoop.x, 3.85, -13.4, 0xfde047, 7.8, false);
        this.spawnFountain(hoop.x, 3.7, -13.6, 38, true);
      } else if (isMilestone) {
        this.showCallout(`SUPER ×${this.combo}!!`, '#00e5ff');
        this.showBanner(`SUPER FEVER ×${this.combo}!`, 2.0);
        this.spawnShockwave(hoop.x, 3.85, -13.7, 0x00e5ff, 8.4, true);
        this.spawnShockwave(hoop.x, 3.85, -13.7, 0xff2e97, 6.6, true);
        this.spawnFountain(hoop.x, 3.7, -13.6, 30, true);
      } else {
        this.showCallout(this.combo > 1 ? `ドゴォン ×${this.combo}` : 'ドゴォン！', '#fbbf24');
      }

      const subParts: string[] = [];
      if (entity.gold) subParts.push('2倍 +5秒');
      if (cfg.scoreMult > 1) subParts.push(`×${cfg.scoreMult}`);

      this.addPopup(
        `+${pts}`,
        hoop.x,
        4.9,
        -13.6,
        entity.gold ? '#fde047' : '#38bdf8',
        subParts.length > 0 ? subParts.join(' ') : undefined,
      );

      hoop.bend = powerSlam || isFeverStart ? 1.38 : 0.92;
      hoop.netWave = 1.45;
      this.hitstop = isFeverStart ? 0.085 : powerSlam ? 0.06 : 0.036;
      const comboShakeBonus = Math.min(0.32, this.combo * 0.032);
      this.shake = Math.min(
        1.25,
        (powerSlam ? 0.72 : 0.44) + comboShakeBonus + (isFeverStart ? 0.46 : 0) + (entity.gold ? 0.2 : 0),
      );
      this.shakeRoll = (Math.random() < 0.5 ? -1 : 1) * (isFeverStart ? 0.095 : powerSlam ? 0.055 : 0.032);
      this.fovKick = isFeverStart ? 9.5 : powerSlam ? 6.8 : 4.0 + Math.min(3.0, this.combo * 0.3);
      this.screenFlashAlpha = isFeverStart ? 0.65 : entity.gold ? 0.46 : powerSlam ? 0.34 : 0.22;
      this.screenFlashColor = hoopCss;
      this.crowdWaveTime = this.elapsed;
      this.dunkFlash = 1.0;
      this.dunkGoldFlash = entity.gold || isFever;
      this.houseDim = entity.gold || powerSlam || isFever ? 1.0 : 0.88;
      this.rimFlashLight.position.set(hoop.x, 4.1, -13.1);
      this.rimFlashLight.color.setHex(hoopHex);
      this.rimFlashLight.intensity = isFeverStart || entity.gold || powerSlam ? 68 : 44;
      this.squashY = 0.66;
      this.squashVel = -2.4;
      this.rollVel = (Math.random() < 0.5 ? -1 : 1) * 4.5;
      this.earTwitchTimer = 0.38;
      this.happyTimer = 0.9;

      this.audio.playDunk(this.combo, entity.gold, powerSlam);
      this.triggerVibrate(
        isFeverStart ? [55, 25, 85, 25, 65] : powerSlam ? [45, 25, 70] : [30, 20, 45],
      );

      // Flashy multi-layer dunk celebration particles scaled by combo!
      const comboMult = Math.min(1.9, 1 + Math.max(0, this.combo - 1) * 0.12);
      this.spawnBurst(
        hoop.x,
        3.85,
        -13.8,
        Math.round((powerSlam ? 46 : 32) * comboMult),
        entity.gold ? 'gold' : 'confetti',
      );
      this.spawnBurst(hoop.x, 3.9, -13.6, Math.round((powerSlam ? 26 : 16) * comboMult), 'spark');
      this.spawnBurst(hoop.x, 3.85, -13.7, isFeverStart ? 28 : isFever || powerSlam ? 16 : 8, 'streamer');
      this.spawnShockwave(hoop.x, 3.9, -13.78, hoopHex, powerSlam || isFever ? 6.6 : 4.8, true);
      this.spawnShockwave(hoop.x, 0.08, -13.5, hoopHex, powerSlam || isFever ? 8.2 : 5.8, true);
      if (this.combo >= 3) {
        this.spawnShockwave(hoop.x, 3.95, -13.4, 0xffffff, 5.8 + this.combo * 0.2, false);
      }
      if (entity.gold) {
        this.spawnBurst(hoop.x, 4.2, -13.8, 28, 'confetti');
        this.spawnFountain(hoop.x, 3.6, -13.5, 24, false);
        this.spawnShockwave(hoop.x, 4.1, -13.4, 0xffffff, 7.6, false);
        this.spawnConfettiCannons(true);
      } else if (powerSlam || this.combo >= 3 || this.timeLeft <= 0) {
        this.spawnConfettiCannons(isFever);
      }

      this.emitComboEvent(
        hoop.x,
        3.9,
        -13.78,
        isFeverStart,
        isMilestone,
        entity.gold,
        powerSlam,
        hoopCss,
      );
      this.queueHighlight(
        isFeverStart
          ? 'FEVER突入!'
          : entity.gold
            ? '黄金ダンク!'
            : powerSlam
              ? 'POWER SLAM!'
              : this.combo >= 3
                ? `${this.combo}連続コンボ!`
                : 'ナイスダンク!',
        entity.kind.name,
        hoopCss,
        isFeverStart ? 10 : entity.gold ? 8 : powerSlam ? 7 : this.combo >= 3 ? 6 : 3,
      );

      this.scene.remove(entity.shadow);
      entity.shadow.geometry?.dispose();
      this.held = null;
      this.spawnTrash();
    } else {
      // Wrong category
      const effCat = entity.sizeInfo.effectiveCategory;
      const rightLabel = CATEGORY_META[effCat].label;
      this.combo = 0;
      this.missCount++;
      recordRevengeMiss(entity.kind.id);
      const missKey = entity.sizeInfo.has30cmRule
        ? `${name} (${entity.sizeInfo.sizeCm}cm)`
        : name;
      this.missStats[missKey] = (this.missStats[missKey] || 0) + 1;
      this.missKindMap[missKey] = {
        ...entity.kind,
        name: missKey,
        category: effCat,
        officialCategory: entity.sizeInfo.officialCategory,
        shortDesc: entity.sizeInfo.shortDesc,
        tip: entity.sizeInfo.tip,
      };
      const pen = cfg.missPenaltySec;
      if (pen > 0) {
        this.timeLeft = Math.max(0, this.timeLeft - pen);
        this.showCallout(`分別ミス -${pen}秒`, '#fb7185');
        this.addPopup(`-${pen}s`, hoop.x, 4.8, -13.6, '#fb7185', `正: ${rightLabel}`);
      } else {
        this.showCallout('惜しい！', '#fb7185');
        const dirHint =
          cfg.hoopCount === 2 ? (this.hoops[0]?.category === effCat ? ' (左)' : ' (右)') : '';
        this.addPopup(`正: ${rightLabel}${dirHint}`, hoop.x, 4.8, -13.6, '#fb7185');
      }
      this.showBanner(`惜しい！ ${missKey} は ${rightLabel}`, 2.0);
      this.shake = 0.35;
      this.audio.playMiss();
      this.triggerVibrate(120);

      // Bounce trash back onto court so player can re-sort
      const dropBound = cfg.hoopCount === 4 ? 16.5 : 10.5;
      const dropX = THREE.MathUtils.clamp(this.catPos.x + (Math.random() - 0.5) * 2.4, -dropBound, dropBound);
      const dropZ = THREE.MathUtils.clamp(this.catPos.z + 2.6, -9, 12);
      entity.x = dropX;
      entity.z = dropZ;
      entity.visual.group.scale.setScalar(entity.sizeInfo.visualScale);
      entity.visual.group.position.set(dropX, 0, dropZ);
      if (entity.visual.goldAura) {
        entity.visual.goldAura.group.visible = true;
      } else if (entity.visual.halo) {
        entity.visual.halo.visible = true;
      }
      entity.shadow.position.set(dropX, 0.02, dropZ);
      entity.shadow.visible = true;
      this.scene.add(entity.visual.group);
      this.trashes.push(entity);
      this.held = null;
    }

    this.emitHud();
  }

  private finishGame() {
    this.phase = 'finished';
    this.finishedAt = performance.now();
    this.dunk = null;
    this.syncBgmMood();
    if (this.mode === 'practice') {
      this.audio.playDojoFinish();
      this.showBanner('稽古終了！', 3.0);
      this.showCallout('稽古終了！', '#f3d98b');
    } else {
      this.audio.playBuzzer();
      this.triggerVibrate([80, 40, 120]);
      this.showBanner('TIME UP!', 3.0);
      this.showCallout('TIME UP!', '#fbbf24');
    }

    if (this.held) {
      this.cat.holdAnchor.remove(this.held.entity.visual.group);
      this.scene.remove(this.held.entity.shadow);
      this.held.entity.shadow.geometry?.dispose();
      this.held = null;
    }

    const prevBest = this.getBestScore(this.mode);
    const isNewRecord = !this.tutorialActive && this.score > prevBest;
    const bestScore = this.tutorialActive ? prevBest : isNewRecord ? this.score : prevBest;
    if (isNewRecord) this.saveBestScore(this.mode, bestScore);

    const cfg = MODE_CONFIGS[this.mode];
    const topEntry = Object.entries(this.okStats).sort((a, b) => b[1] - a[1])[0];
    const misses = Object.entries(this.missStats)
      .map(([name, count]) => ({
        kind: this.missKindMap[name] ?? HARD_TRASH_KINDS.find((k) => k.name === name)!,
        count,
      }))
      .filter((x) => Boolean(x.kind))
      .sort((a, b) => b.count - a.count);

    const { newlyUnlocked } = recordMatchProgress({
      burnOk: this.burnOkCount,
      resOk: this.resOkCount,
      nonburnOk: this.nonburnOkCount,
      otherOk: this.otherOkCount,
      goldOk: this.goldenDunks,
      maxCombo: this.maxCombo,
      score: this.score,
    });

    const rank = calcRank(this.score, this.mode);
    const newlyUnlockedTitles = recordMatchCodex({
      nonburnOk: this.nonburnOkCount,
      otherOk: this.otherOkCount,
      okItemIds: Array.from(this.okItemIds),
      okCount: this.okCount,
      missCount: this.missCount,
      rank,
      isPractice: this.mode === 'practice',
      maxShojiRoom: this.mode === 'practice' ? this.practiceRoom : 0,
    }).map((a) => a.title);

    const daily = recordDailyMatch({
      isPractice: this.mode === 'practice',
      burnOk: this.burnOkCount,
      resOk: this.resOkCount,
      okCount: this.okCount,
      goldOk: this.goldenDunks,
      maxCombo: this.maxCombo,
    });

    const total = this.okCount + this.missCount;
    this.summary = {
      mode: this.mode,
      hoopCount: cfg.hoopCount,
      activeCategories: [...this.activeGoalCategories],
      scoreMult: cfg.scoreMult,
      score: this.score,
      bestScore,
      isNewRecord,
      rank,
      maxCombo: this.maxCombo,
      okCount: this.okCount,
      missCount: this.missCount,
      accuracy: total > 0 ? Math.round((this.okCount / total) * 100) : 0,
      goldenDunks: this.goldenDunks,
      topOkItem: topEntry ? { name: topEntry[0], count: topEntry[1] } : null,
      misses,
      newlyUnlockedCostumes: newlyUnlocked.map((id) => getCostumeOption(id).label),
      newlyUnlockedTitles,
      highlights: [...this.highlights].sort((a, b) => a.id - b.id),
      dailySummary: {
        streakDays: daily.overview.streakDays,
        completedCount: daily.overview.completedCount,
        totalCount: daily.overview.totalCount,
        newlyCompletedLabels: daily.newlyCompletedLabels,
      },
      isRevenge: this.revengeActive || undefined,
      revengeClearedCount: this.revengeActive ? this.revengeClearedCount : undefined,
      revengeInitialCount: this.revengeActive ? this.revengeInitialCount : undefined,
      isTutorial: this.tutorialActive || undefined,
    };
    this.emitHud();
  }

  // --- Loop ---
  private afterDraw(cb: () => void) {
    if (!this.renderer) {
      this.frameId = requestAnimationFrame(cb);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.webglError) {
      this.update(rawDt, now);
      if (this.renderer) {
        this.renderer.render(this.scene, this.camera);
        this.captureRingFrame(now);
        if (this.pendingHighlight) {
          const meta = this.pendingHighlight;
          this.pendingHighlight = null;
          this.captureHighlightFrame(meta);
        } else if (
          this.phase === 'playing' &&
          !this.ambientHighlightCaptured &&
          this.highlights.length === 0 &&
          this.elapsed > 4.5
        ) {
          this.ambientHighlightCaptured = true;
          this.captureHighlightFrame({
            label: this.mode === 'practice' ? '障子道場 稽古中!' : '試合ハイライト',
            sub: this.mode === 'practice' ? `第${this.practiceRoom}の間` : `${this.score}点`,
            color: this.mode === 'practice' ? '#f3d98b' : '#38bdf8',
            weight: 1,
          });
        }
      } else if (this.swRenderer) {
        this.swRenderer.hoopRefs = this.hoops.map((h) => ({ x: h.x, category: h.category }));
        this.swRenderer.render(this.scene, this.camera, {
          fever: this.combo >= this.getFeverThreshold() && this.phase === 'playing',
          score: this.score,
          timeLeft: this.timeLeft,
          combo: this.combo,
          urgentBlink:
            this.phase === 'playing' && this.timeLeft <= 15 && Math.floor(now / 220) % 2 === 0,
          banner: this.bannerText,
          dim: this.houseDim,
        });
      }
    }

    if (this.renderer && this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private update(dt: number, now: number) {
    // Hitstop impact freeze (camera still vibrates hard during freeze-frame for meaty slam feel!)
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      const buzz = Math.min(0.85, this.shake * 0.95);
      const t = now * 0.08;
      this.camera.position.set(
        this.camPos.x + Math.sin(t * 2.3) * buzz * 0.72,
        this.camPos.y + Math.cos(t * 3.1) * buzz * 0.56,
        this.camPos.z + (Math.random() - 0.5) * buzz * 0.4,
      );
      this.camera.lookAt(this.camLook);
      this.camera.rotation.z += Math.sin(t * 4.2) * this.shakeRoll * 1.15;
      this.camera.updateMatrixWorld();
      return;
    }

    if (this.phase === 'paused') {
      this.updateScoreboard(now);
      return;
    }

    // Compute slow-motion bullet-time factor (shared by dunk, moving hoops & clock!)
    if (this.dunk) {
      const inSlow = this.dunk.p > 0.48 && this.dunk.p < 0.8;
      this.timeScale = inSlow ? (this.dunk.powerSlam ? 0.3 : 0.42) : 1.0;
    } else {
      this.timeScale = 1.0;
    }
    const simDt = dt * this.timeScale;

    this.elapsed += dt;
    const cfg = MODE_CONFIGS[this.mode];
    const fever = this.combo >= this.getFeverThreshold() && this.phase === 'playing';

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerText = '';
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer = Math.max(0, this.calloutTimer - dt);
      if (this.calloutTimer === 0) this.lastCallout = null;
    }

    // Timer ticks smoothly in real time OR in bullet-time slow-mo during a dunk (paused in Practice Mode or while a modal/guide is open)
    if (this.phase === 'playing' && this.mode !== 'practice' && !this.inputBlocked) {
      this.timeLeft = Math.max(0, this.timeLeft - simDt);
      const whole = Math.ceil(this.timeLeft);
      if (whole < this.lastWholeSec) {
        this.lastWholeSec = whole;
        if (cfg.movingHoopsAt > 0 && whole === cfg.movingHoopsAt) {
          this.showBanner(`ラスト${cfg.movingHoopsAt}秒！ゴール移動開始`, 2.2);
          this.showCallout('MOVING HOOPS!', '#fb7185');
        }
        if (whole > 0 && whole <= 10) {
          this.audio.playCountdown(whole <= 3);
        }
      }
      // Allow mid-air buzzer-beater dunks to finish before calling Time Up!
      if (this.timeLeft <= 0 && !this.dunk) {
        this.finishGame();
      }
    }

    // Moving hoops in final stretch (phase synced to simDt so lead-dunk intercepts with 100% precision!)
    const movingHoops =
      this.phase === 'playing' &&
      cfg.movingHoopsAt > 0 &&
      (this.timeLeft <= cfg.movingHoopsAt || Boolean(this.dunk && this.dunk.isLead));
    if (movingHoops) {
      this.hoopPhase += simDt;
      for (const h of this.hoops) {
        h.x = this.hoopXAt(h, this.hoopPhase);
      }
    } else {
      for (const h of this.hoops) {
        h.x = THREE.MathUtils.damp(h.x, h.baseX, 4, dt);
      }
    }
    for (const h of this.hoops) {
      h.root.position.x = h.x;
    }

    // Scroll LED ribbon banner (blazing fast during dunk flash / Fever!)
    this.dunkFlash = Math.max(0, this.dunkFlash - dt * 0.95);
    this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dt * 2.6);
    this.arena.ribbonTex.offset.x += simDt * (fever ? 1.1 : this.dunkFlash > 0.1 ? 0.75 : 0.16);

    // Arena house-light blackout on successful dunk so spotlights & particles pop!
    const targetDim =
      this.phase === 'playing' && this.dunkFlash > 0.22
        ? Math.min(1, this.dunkFlash * 1.15)
        : fever
          ? 0.28
          : 0;
    const dimSpeed = targetDim > this.houseDim ? 14 : 2.6;
    this.houseDim = THREE.MathUtils.damp(this.houseDim, targetDim, dimSpeed, dt);

    const isDojo = this.mode === 'practice' && !this.previewMode;
    this.syncEnvironmentVisibility();

    const dm = this.houseDim;
    if (isDojo) {
      this.hemiLight.intensity = THREE.MathUtils.lerp(1.18, 0.55, dm * 0.5);
      this.keyLight.intensity = THREE.MathUtils.lerp(1.85, 1.0, dm * 0.5);
      this.rimLight.intensity = 0.85;
      this.scene.environmentIntensity = 0.82;
      _bgCur.copy(_bgDojo).lerp(_bgDojoDim, dm * 0.45);
      this.corridor.update(dt, this.elapsed, fever);
      // Spin current & next practice trash on their tatami pedestals
      if (this.practiceCurrentItem) {
        this.practiceCurrentItem.visual.spinTarget.rotation.y += dt * 1.15;
        this.practiceCurrentItem.visual.group.position.y =
          this.corridor.frontPedestalPos.y + Math.sin(this.elapsed * 2.8) * 0.12;
        if (this.practiceCurrentItem.visual.goldAura) {
          this.practiceCurrentItem.visual.goldAura.update(this.elapsed, 0, dt);
        } else if (this.practiceCurrentItem.visual.halo) {
          this.practiceCurrentItem.visual.halo.rotation.z += dt * 2.6;
        }
      }
      if (this.practiceNextItem) {
        this.practiceNextItem.visual.spinTarget.rotation.y += dt * 0.9;
        this.practiceNextItem.visual.group.position.y =
          this.corridor.backPedestalPos.y + Math.sin(this.elapsed * 2.4 + 1.1) * 0.12;
        this.practiceNextItem.visual.goldAura?.update(this.elapsed, 1.3, dt);
      }
      const resCorrect = this.practiceStage === 'result' ? this.practiceResult?.correct ?? null : null;
      const resWrong =
        this.practiceStage === 'result' && this.practiceResult && !this.practiceResult.isCorrect
          ? this.practiceResult.picked
          : null;
      this.corridor.setHighlight(this.practiceSelected, resCorrect, resWrong, this.elapsed);
    } else {
      this.hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.2, dm);
      this.keyLight.intensity = THREE.MathUtils.lerp(2.15, 0.42, dm);
      this.rimLight.intensity = THREE.MathUtils.lerp(0.72, 0.26, dm);
      this.scene.environmentIntensity = THREE.MathUtils.lerp(1.0, 0.22, dm);
      _bgCur.copy(_bgBright).lerp(_bgDim, dm);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_bgCur);
    }
    if (this.scene.fog) {
      this.scene.fog.color.copy(_bgCur);
    }

    // Main overhead gym lamps dim down during the blackout so colored beams & jumbotron blaze!
    for (const sm of this.arena.spotLights) {
      if (dm > 0.35) {
        sm.emissive.setHex(this.dunkGoldFlash ? 0x6b5a1e : 0x334155);
        sm.emissiveIntensity = THREE.MathUtils.lerp(0.9, 0.16, dm);
      } else {
        sm.emissive.setHex(fever ? 0xfde047 : 0xfff1c9);
        sm.emissiveIntensity = fever ? 1.25 + Math.sin(this.elapsed * 12) * 0.2 : 1.1;
      }
    }

    // Jumbotron outer neon halo glow (extra vivid against dimmed arena)
    const haloIntensity = fever
      ? 0.72 + Math.sin(this.elapsed * 12) * 0.22
      : this.dunkFlash > 0.05
        ? 0.35 + this.dunkFlash * 0.65
        : 0.22;
    this.arena.boardGlowMat.opacity = Math.min(1, haloIntensity);
    this.arena.boardGlowMat.color.setHex(
      fever || (this.dunkGoldFlash && this.dunkFlash > 0.15)
        ? 0xfde047
        : 0x38bdf8,
    );

    // Dynamic rim impact light fade
    this.rimFlashLight.intensity = THREE.MathUtils.damp(this.rimFlashLight.intensity, 0, 6.2, dt);

    // Sweeping stadium celebration light cones pop strongly during blackout & Fever (rainbow in FEVER!)
    const beamPower = Math.max(
      this.dunkFlash * 0.42,
      fever ? 0.2 + Math.sin(this.elapsed * 7) * 0.05 : 0,
    );
    for (const b of this.arena.partyBeams) {
      b.mesh.visible = beamPower > 0.01;
      if (b.mesh.visible) {
        b.mat.opacity = beamPower;
        b.mat.color.setHex(
          this.dunkGoldFlash && this.dunkFlash > 0.15
            ? 0xfde047
            : fever
              ? NYAN_COLORS[Math.floor(this.elapsed * 4.5 + b.phase * 1.3) % NYAN_COLORS.length]
              : b.phase % 2.8 < 1.4
                ? 0x38bdf8
                : 0xfde047,
        );
        b.mesh.rotation.z = b.baseRotZ + Math.sin(this.elapsed * (fever ? 3.2 : 5.2) + b.phase) * 0.42;
        b.mesh.rotation.x = 0.24 + Math.cos(this.elapsed * 2.4 + b.phase) * 0.18;
      }
    }

    // Pulse hoop accent point lights during Fever & dunk flash
    this.arena.courtKeyMat.forEach((pl, idx) => {
      const base = this.currentHoopCount === 4 ? 7.5 : 8;
      const boost = fever ? 12 + Math.sin(this.elapsed * 10 + idx * 1.6) * 6 : this.dunkFlash * 28;
      pl.intensity = base + boost;
    });

    // Ambient vivid rainbow ceiling sparkles & corner fountain jets during Fever!
    if (fever && this.phase === 'playing') {
      const fBoost = Math.min(1.6, 1 + (this.combo - 5) * 0.1);
      this.feverSparkTimer -= dt;
      if (this.feverSparkTimer <= 0) {
        this.feverSparkTimer = (this.isSoftwareGl ? 0.24 : 0.068) / fBoost;
        const spreadX = this.currentHoopCount === 4 ? 34 : 22;
        const burstN = this.isSoftwareGl ? 1 : 2;
        for (let k = 0; k < burstN; k++) {
          const sx = (Math.random() - 0.5) * spreadX;
          const sz = (Math.random() - 0.5) * 22 - 2;
          const isRibbon = Math.random() < 0.35;
          const mat =
            isRibbon
              ? this.confettiMats[Math.floor(Math.random() * this.confettiMats.length)]
              : Math.random() < 0.4
                ? this.goldSparkMat
                : this.sparkMats[Math.floor(Math.random() * this.sparkMats.length)];
          const geo = isRibbon ? this.streamerGeo : this.sparkGeo;
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(sx, 9.8 + Math.random() * 2.2, sz);
          mesh.scale.setScalar(0.95 + Math.random() * 0.75);
          this.scene.add(mesh);
          this.particles.push({
            mesh,
            vx: (Math.random() - 0.5) * 2.8,
            vy: -2.0 - Math.random() * 2.2,
            vz: (Math.random() - 0.5) * 2.8,
            vrx: (Math.random() - 0.5) * 11,
            vry: (Math.random() - 0.5) * 11,
            life: 0,
            maxLife: 1.65 + Math.random() * 0.7,
            gravity: isRibbon ? 1.1 : 1.7,
            scale: mesh.scale.x,
          });
        }
      }

      // Periodic celebratory stage fountain jets from left/right arena edges during FEVER
      this.feverCannonTimer -= dt;
      if (this.feverCannonTimer <= 0) {
        this.feverCannonTimer = this.isSoftwareGl ? 2.2 : 1.15;
        const halfW = this.currentHoopCount === 4 ? 17.8 : 11.4;
        this.spawnFountain(-halfW, 0.9, -11.5, 10, true);
        this.spawnFountain(halfW, 0.9, -11.5, 10, true);
      }
    }

    // Damped spring physics for juicy volume-preserving squash & stretch ("ぷるんっ!")
    const targetBaseSquash = 1.0;
    const springK = 145;
    const springDamp = 13.5;
    const acc = (targetBaseSquash - this.squashY) * springK - this.squashVel * springDamp;
    this.squashVel += acc * dt;
    this.squashY = THREE.MathUtils.clamp(this.squashY + this.squashVel * dt, 0.58, 1.48);

    // Damped roly-poly roll recovery on sharp turns & landings
    const rollAcc = -this.rollAngle * 95 - this.rollVel * 11;
    this.rollVel += rollAcc * dt;
    this.rollAngle = THREE.MathUtils.clamp(this.rollAngle + this.rollVel * dt, -0.45, 0.45);

    let targetFov = 58;
    let poseSquash = 1.0;
    let leanX = 0;
    let wiggleZ = 0;
    const wantCam = _v1.set(0, 8.8, 17.5);
    const wantLook = _v2.set(0, 1.8, -2);

    if (this.phase === 'title') {
      if (this.previewMode) {
        // Adapt camera framing cleanly so the entire cat (ears/hat/cape/tail) stays visible on desktop AND portrait phones!
        const isPortrait = this.camera.aspect < 0.95;
        const portraitDistMul = isPortrait
          ? THREE.MathUtils.clamp(0.95 / Math.max(0.45, this.camera.aspect), 1.08, 1.75)
          : 1.0;
        if (this.previewPanelHidden) {
          const dist = (this.previewWide ? 7.2 : 4.6) * portraitDistMul;
          wantCam.set(0, this.previewWide ? 2.65 : 1.9, 3.2 + dist);
          wantLook.set(0, 0.55, 3.2);
          targetFov = this.previewWide ? 50 : 46;
        } else {
          // Shift look target down so the cat sits clearly in the upper viewport above the sheet
          const dist = (this.previewWide ? 7.4 : 5.4) * (isPortrait ? portraitDistMul * 0.92 : 1.0);
          wantCam.set(0, (this.previewWide ? 3.1 : 2.25) + (isPortrait ? 0.35 : 0), 3.2 + dist);
          wantLook.set(
            0,
            this.previewWide ? (isPortrait ? -1.45 : -1.15) : isPortrait ? -0.9 : -0.45,
            3.2,
          );
          targetFov = this.previewWide ? (isPortrait ? 52 : 50) : isPortrait ? 50 : 48;
        }
        const breath = Math.sin(this.elapsed * 2.6);
        poseSquash = 1.0 + breath * 0.04;
        const hopY = this.happyTimer > 0 ? Math.sin(Math.min(1, this.happyTimer / 0.55) * Math.PI) * 0.34 : 0;
        this.catPos.set(0, hopY, 3.2);
        this.catYaw = this.previewYaw;
        this.cat.body.rotation.set(Math.cos(this.elapsed * 2.6) * 0.025, 0, Math.sin(this.elapsed * 1.9) * 0.03);
        this.cat.tail.rotation.y = Math.sin(this.elapsed * 4.8) * 0.52;
      } else if (this.mode === 'practice') {
        // Warm Shoji Dojo preview right on the title screen!
        wantCam.set(Math.sin(this.elapsed * 0.35) * 2.2, 3.8 + Math.sin(this.elapsed * 0.5) * 0.22, 8.8);
        wantLook.set(0, 2.55, -7.0);
        targetFov = 58;
        const breath = Math.sin(this.elapsed * 2.5);
        poseSquash = 1.0 + breath * 0.045;
        this.catPos.set(0, Math.max(0, Math.sin(this.elapsed * 3.2)) * 0.14, 3.6);
        this.catYaw = Math.PI + Math.sin(this.elapsed * 0.7) * 0.25;
        this.cat.body.rotation.set(0, 0, Math.sin(this.elapsed * 2.1) * 0.04);
        this.cat.tail.rotation.y = Math.sin(this.elapsed * 4.4) * 0.48;
      } else if (this.ogpMode) {
        // Dead-center straight-on hero shot of the cat with symmetrical hoops behind for OGP capture
        const wide = this.currentHoopCount === 4;
        wantCam.set(0, wide ? 3.4 : 2.9, wide ? 12.4 : 10.2);
        wantLook.set(0, wide ? 2.1 : 1.85, -2.8);
        targetFov = wide ? 56 : 52;

        const breath = Math.sin(this.elapsed * 2.2);
        poseSquash = 1.0 + breath * 0.025;
        this.catPos.set(0, 0, 3.2);
        this.catYaw = 0;
        this.cat.body.rotation.set(0, 0, 0);
        this.cat.tail.rotation.y = Math.sin(this.elapsed * 3.8) * 0.3;
      } else {
        // Lively attract camera orbiting the warm-up arena (pulled back wider for 4-hoop gym)
        const wide = this.currentHoopCount === 4;
        const a = Math.sin(this.elapsed * 0.34) * (wide ? 0.32 : 0.42);
        wantCam.set(
          Math.sin(a) * (wide ? 21.5 : 16.5),
          (wide ? 8.2 : 6.8) + Math.sin(this.elapsed * 0.6) * 0.5,
          Math.cos(a) * (wide ? 19.5 : 14.5) + 1.5,
        );
        wantLook.set(0, 2.3, -4.5);

        // Cute loaf-cat warm-up breathing & tiny joyful hop facing player
        const breath = Math.sin(this.elapsed * 2.5);
        poseSquash = 1.0 + breath * 0.045;
        this.catPos.set(0, Math.max(0, Math.sin(this.elapsed * 3.4)) * 0.16, 3.2);
        this.catYaw = Math.sin(this.elapsed * 0.72) * 0.52;
        this.cat.body.rotation.set(Math.cos(this.elapsed * 3.4) * 0.05, 0, Math.sin(this.elapsed * 2.1) * 0.055);
        this.cat.tail.rotation.y = Math.sin(this.elapsed * 4.4) * 0.48;
        targetFov = wide ? 60 : 56;
      }
    } else if (this.dunk) {
      // Cinematic slam dunk arc with slow-mo peak!
      const d = this.dunk;
      d.p = Math.min(1, d.p + simDt / d.duration);
      const p = d.p;
      const easeP = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

      this.catPos.lerpVectors(d.from, d.to, easeP);
      const arcH = d.powerSlam ? 3.8 : 3.2;
      this.catPos.y = d.to.y * p + Math.sin(p * Math.PI) * arcH;

      // Anticipation squash -> stretch flight -> landing anticipation
      if (p < 0.12) {
        poseSquash = 0.8 + (p / 0.12) * 0.3;
      } else if (p < 0.82) {
        poseSquash = 1.08 + Math.sin(((p - 0.12) / 0.7) * Math.PI) * 0.18;
      } else {
        poseSquash = 1.1 - ((p - 0.82) / 0.18) * 0.18;
      }

      // Trick rotations on the boneless mochi loaf
      if (d.trick === 'spin') {
        this.cat.body.rotation.set(0, p * Math.PI * 2, 0);
      } else if (d.trick === 'flip') {
        this.cat.body.rotation.set(p * Math.PI * 2, 0, 0);
      } else if (d.trick === 'twist') {
        this.cat.body.rotation.set(Math.sin(p * Math.PI) * 0.55, p * Math.PI * 4, 0);
      } else {
        this.cat.body.rotation.set(Math.sin(p * Math.PI) * 0.35, 0, Math.sin(p * Math.PI * 2) * 0.35);
      }
      this.catYaw = Math.atan2(d.to.x - d.from.x, d.to.z - d.from.z);
      this.cat.tail.rotation.y = Math.sin(this.elapsed * 22) * 0.65;

      // Dramatic side-angle dunk cam framing both cat and intercept rim
      const focusX = d.to.x;
      const sideSign = focusX < 0 ? 1 : -1;
      wantCam.set(focusX + sideSign * 6.0, 3.2, -7.0);
      wantLook.set(focusX, 3.8, -14.2);
      targetFov = d.powerSlam ? 66 : 62;

      if (p >= 1) {
        this.cat.body.rotation.set(0, 0, 0);
        const hoop = d.hoop;
        const ps = d.powerSlam;
        const isLead = d.isLead;
        this.dunk = null;
        this.resolveSlam(hoop, ps, isLead);
        if (this.timeLeft <= 0 && this.phase === 'playing') {
          this.finishGame();
        }
      }
    } else if (this.phase === 'playing' && this.mode === 'practice' && this.practiceStage) {
      // Shoji-breaking infinite corridor practice choreography!
      const door =
        this.corridor.doors.find((d) => d.category === this.practiceTargetDoor) ??
        this.corridor.doors[0];

      if (this.practiceStage === 'breach') {
        // Charge through the chosen shoji door -> SMASH washi paper -> glide into the deeper next room!
        this.practiceFlyP = Math.min(1, this.practiceFlyP + dt / 1.18);
        const p = this.practiceFlyP;
        const doorX = door.x;

        if (p < 0.38) {
          const t = p / 0.38;
          const ease = t * t;
          this.catPos.x = THREE.MathUtils.lerp(this.practiceFlyFrom.x, doorX, ease);
          this.catPos.z = THREE.MathUtils.lerp(this.practiceFlyFrom.z, this.corridor.shojiZ + 0.2, ease);
          this.catPos.y = Math.sin(t * Math.PI) * 1.75;
          this.catYaw = Math.atan2(doorX - this.practiceFlyFrom.x, this.corridor.shojiZ - this.practiceFlyFrom.z);
          this.cat.body.rotation.set(0.28 * t, 0, 0);
          poseSquash = 1.16 + t * 0.14;
          wantCam.set(this.catPos.x * 0.38, 3.45 + t * 0.35, this.catPos.z + 6.0);
          wantLook.set(doorX * 0.68, 2.5, this.corridor.shojiZ - 6.0);
          targetFov = 63 + t * 7;
        } else {
          // Trigger explosive shoji paper smash right at impact!
          if (!this.practiceBrokenMid) {
            this.practiceBrokenMid = true;
            const impact = this.corridor.breakDoor(this.practiceTargetDoor);
            const cur = this.practiceCurrentItem;
            const isCorrect = this.practiceResult?.isCorrect ?? true;
            const isFeverStart = isCorrect && this.combo === 5;
            const isMilestone = isCorrect && this.combo > 5 && this.combo % 5 === 0;
            const hoopHex = cur?.gold ? 0xfde047 : isFeverStart ? 0xff2e97 : CATEGORY_META[door.category].hex;
            const hoopCss = cur?.gold ? '#fde047' : isFeverStart ? '#ff4fa3' : CATEGORY_META[door.category].cssColor;

            this.hitstop = isFeverStart ? 0.08 : 0.055;
            this.shake = Math.min(1.05, (isFeverStart ? 0.9 : 0.56) + this.combo * 0.035);
            this.shakeRoll = (Math.random() < 0.5 ? -1 : 1) * (isFeverStart ? 0.08 : 0.042);
            this.fovKick = isFeverStart ? 8.0 : 5.2;
            this.screenFlashAlpha = isFeverStart ? 0.62 : cur?.gold ? 0.48 : 0.34;
            this.screenFlashColor = hoopCss;
            this.dunkFlash = 0.95;
            this.dunkGoldFlash = Boolean(cur?.gold || this.combo >= 5);
            this.squashY = 0.72;
            this.squashVel = 5.0;

            this.spawnWashiBurst(impact.x, impact.y, impact.z, hoopHex, isFeverStart ? 56 : 38);
            this.spawnBurst(impact.x, impact.y, impact.z - 0.3, isFeverStart ? 30 : 18, 'spark');
            this.spawnBurst(impact.x, impact.y, impact.z - 0.2, 16, 'streamer');
            if (isCorrect) {
              this.audio.playShojiBreak(this.combo, Boolean(cur?.gold));
              this.triggerVibrate(isFeverStart ? [45, 20, 75] : [35, 20, 50]);
              if (isFeverStart) {
                this.showCallout('FEVER! NYAN!!', '#ff85c8');
                this.audio.playFeverStart();
                this.resetNyanTrail();
                this.spawnFountain(impact.x, 1.2, impact.z - 2.2, 30, true);
              } else {
                this.showCallout(this.combo > 1 ? `破ッ！×${this.combo}` : '見事、突破！', '#fde047');
              }
              this.emitComboEvent(
                impact.x,
                impact.y,
                impact.z,
                isFeverStart,
                isMilestone,
                Boolean(cur?.gold),
                true,
                hoopCss,
              );
              this.queueHighlight(
                isFeverStart
                  ? 'FEVER突入!'
                  : cur?.gold
                    ? '黄金の障子破り!'
                    : this.combo >= 3
                      ? `${this.combo}連破!`
                      : '見事、突破!',
                cur?.kind.name ?? `第${this.practiceRoom}の間`,
                hoopCss,
                isFeverStart ? 10 : cur?.gold ? 8 : this.combo >= 3 ? 6 : 4,
              );
            } else {
              this.audio.playShojiBreak(1, false);
              this.showCallout('正解の扉へ！', '#fde047');
            }
          }

          const t = (p - 0.38) / 0.62;
          const easeOut = 1 - Math.pow(1 - t, 3);
          this.catPos.x = THREE.MathUtils.lerp(doorX, 0, easeOut);
          this.catPos.z = THREE.MathUtils.lerp(this.corridor.shojiZ + 0.2, this.practiceFlyTo.z, easeOut);
          this.catPos.y = Math.sin((1 - t) * Math.PI * 0.5) * 1.45;
          this.catYaw = Math.PI + Math.atan2(-doorX * (1 - easeOut), -6.0) * 0.45;
          this.cat.body.rotation.set(0.16 * (1 - t), t * Math.PI * 2, 0);
          poseSquash = 1.0 + Math.sin(t * Math.PI) * 0.12;
          wantCam.set(this.catPos.x * 0.28, 3.8 + t * 0.55, this.catPos.z + 5.8);
          wantLook.set(0, 2.35, -this.corridor.roomDepth + this.corridor.shojiZ);
          targetFov = 69 - easeOut * 7;
        }

        this.cat.tail.rotation.y = Math.sin(this.elapsed * 20) * 0.6;
        if (p >= 1) {
          this.advancePracticeRoom();
        }
      } else if (this.practiceStage === 'bounce') {
        // Bump into the wrong shoji frame and bounce back comically with readable momentum!
        this.practiceFlyP = Math.min(1, this.practiceFlyP + dt / 0.92);
        const p = this.practiceFlyP;
        const doorX = door.x;

        if (p < 0.40) {
          const t = p / 0.40;
          const ease = t * t;
          this.catPos.x = THREE.MathUtils.lerp(this.practiceFlyFrom.x, doorX, ease);
          this.catPos.z = THREE.MathUtils.lerp(this.practiceFlyFrom.z, this.corridor.shojiZ + 1.0, ease);
          this.catPos.y = Math.sin(t * Math.PI) * 1.1;
          this.catYaw = Math.atan2(doorX - this.practiceFlyFrom.x, this.corridor.shojiZ - this.practiceFlyFrom.z);
          this.cat.body.rotation.set(0.2 * t, 0, 0);
          poseSquash = 1.1;
        } else {
          if (!this.practiceBouncedMid) {
            this.practiceBouncedMid = true;
            this.corridor.shakeDoor(this.practiceTargetDoor);
            this.shake = 0.32;
            this.shakeRoll = (Math.random() < 0.5 ? -1 : 1) * 0.032;
            this.squashY = 0.7;
            this.squashVel = -1.8;
            this.audio.playShojiThud();
            this.showCallout('おしい！', '#fb7185');
            this.triggerVibrate(110);
          }
          const t = (p - 0.40) / 0.60;
          const easeOut = 1 - Math.pow(1 - t, 2.2);
          this.catPos.x = THREE.MathUtils.lerp(doorX, 0, easeOut);
          this.catPos.z = THREE.MathUtils.lerp(this.corridor.shojiZ + 1.0, this.corridor.catStandZ, easeOut);
          this.catPos.y = Math.sin(t * Math.PI) * 1.15;
          this.catYaw = Math.PI;
          this.cat.body.rotation.set(-0.2 * (1 - t), 0, Math.sin(t * Math.PI * 3) * 0.1);
          poseSquash = 0.93 + Math.sin(t * Math.PI) * 0.12;
        }
        wantCam.set(this.catPos.x * 0.22, 4.35, this.corridor.camQuizZ - 0.2);
        wantLook.set(0, 2.55, this.corridor.shojiZ);
        targetFov = 62;
        if (p >= 1) {
          this.cat.body.rotation.set(0, 0, 0);
          this.catPos.set(0, 0, this.corridor.catStandZ);
          this.practiceStage = 'result';
          this.emitHud();
        }
      } else {
        // quiz or result stage: frame all 4 huge shoji displays filling the wall behind the floating trash!
        const targetDoor =
          this.corridor.doors.find(
            (d) =>
              d.category ===
              (this.practiceStage === 'result' && this.practiceResult
                ? this.practiceResult.correct
                : this.practiceSelected),
          ) ?? this.corridor.doors[0];
        const lookYaw = Math.atan2(targetDoor.x - this.catPos.x, this.corridor.shojiZ - this.catPos.z);
        let diff = lookYaw - this.catYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.catYaw += diff * Math.min(1, dt * 8);

        this.catPos.set(0, THREE.MathUtils.damp(this.catPos.y, 0, 10, dt), this.corridor.catStandZ);
        poseSquash = 1.0 + Math.sin(this.elapsed * 2.8) * 0.04;
        this.cat.body.rotation.set(0, 0, Math.sin(this.elapsed * 2.4) * 0.035);
        this.cat.tail.rotation.y = Math.sin(this.elapsed * 4.8) * 0.55;
        wantCam.set(0, 4.35, this.corridor.camQuizZ);
        wantLook.set(0, 2.55, this.corridor.shojiZ);
        targetFov = 62;
        if (!this.inputBlocked) {
          this.practiceQuizTime = Math.min(2, this.practiceQuizTime + dt);
        }
      }
    } else {
      // Standard playable court movement
      let mx =
        this.jx +
        (this.keys.ArrowRight || this.keys.KeyD ? 1 : 0) -
        (this.keys.ArrowLeft || this.keys.KeyA ? 1 : 0);
      let mz =
        this.jy +
        (this.keys.ArrowDown || this.keys.KeyS ? 1 : 0) -
        (this.keys.ArrowUp || this.keys.KeyW ? 1 : 0);
      const len = Math.hypot(mx, mz);
      if (len > 1) {
        mx /= len;
        mz /= len;
      }

      if (len > 0.12 && this.phase === 'playing') this.hasMoved = true;
      if (len <= 0.1) this.doubleDash = false;

      const wantDash =
        this.phase === 'playing' &&
        len > 0.1 &&
        (this.dashBtnHeld ||
          this.swipeDash ||
          this.doubleDash ||
          Boolean(this.keys.ShiftLeft || this.keys.ShiftRight));
      this.dashing = wantDash && this.stamina > 0.04;

      if (this.dashing) {
        this.stamina = Math.max(0, this.stamina - dt * 0.42);
        targetFov = 68;
        if (this.tutorialActive && this.phase === 'playing') {
          this.tutorialDashDone = true;
        }
      } else {
        this.stamina = Math.min(1, this.stamina + dt * 0.36);
      }

      const speed = this.phase === 'playing' ? (this.dashing ? 15.2 : 10.0) * (fever ? 1.08 : 1) : 0;
      const targetVx = mx * speed;
      const targetVz = mz * speed;

      // Crisp sneaker squeak + cute roly-poly roll wobble when changing direction sharply!
      this.squeakCooldown = Math.max(0, this.squeakCooldown - dt);
      const dot = this.catVel.x * targetVx + this.catVel.z * targetVz;
      if (this.phase === 'playing' && dot < -25 && this.squeakCooldown <= 0) {
        this.audio.playSqueak();
        this.squeakCooldown = 0.22;
        this.squashVel -= 1.8;
        this.rollVel += (mx >= 0 ? -1 : 1) * 4.5;
        this.spawnBurst(this.catPos.x, 0.12, this.catPos.z, 3, 'dust');
      }

      this.catVel.x = THREE.MathUtils.damp(this.catVel.x, targetVx, 14, dt);
      this.catVel.z = THREE.MathUtils.damp(this.catVel.z, targetVz, 14, dt);

      const isPracticePickup = this.mode === 'practice' && this.practiceStage === 'pickup';
      const maxCatX = isPracticePickup ? 13.5 : this.currentHoopCount === 4 ? 18.6 : 12.3;
      const minCatZ = isPracticePickup ? 0.8 : -12.8;
      this.catPos.x = THREE.MathUtils.clamp(this.catPos.x + this.catVel.x * dt, -maxCatX, maxCatX);
      this.catPos.z = THREE.MathUtils.clamp(this.catPos.z + this.catVel.z * dt, minCatZ, 15.8);
      this.catPos.y = THREE.MathUtils.damp(this.catPos.y, 0, 12, dt);

      // Gentle magnetic lane alignment when locked onto a hoop and running forward
      if (this.held && this.aim && this.phase === 'playing' && !(Math.abs(mx) > Math.abs(mz) && len > 0.28)) {
        this.catPos.x = THREE.MathUtils.damp(this.catPos.x, this.aimTargetX, 1.9, dt);
      }

      const moveSpeed = Math.hypot(this.catVel.x, this.catVel.z);
      if (moveSpeed > 0.35) {
        const targetYaw = Math.atan2(this.catVel.x, this.catVel.z);
        let diff = targetYaw - this.catYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.catYaw += diff * Math.min(1, dt * 14);
        // Subtle rolling bank on sharp turns!
        this.rollVel += THREE.MathUtils.clamp(-diff, -1, 1) * moveSpeed * 0.26 * dt * 10;
      }

      // Boneless motion: Idle 3-set breathing / Caterpillar undulation / Hopping dash!
      if (this.dashing && moveSpeed > 1.2) {
        const hopPhase = this.elapsed * 16;
        const hopWave = Math.sin(hopPhase);
        this.catPos.y = Math.max(0, hopWave) * 0.28;
        poseSquash = 1.0 + hopWave * 0.14;
        leanX = Math.cos(hopPhase) * 0.14 + 0.08;
        wiggleZ = Math.sin(hopPhase * 0.5) * 0.09;
      } else if (moveSpeed > 0.5) {
        const normSpd = Math.min(1, moveSpeed / 9.5);
        const crawlPhase = this.elapsed * 12.5;
        // Caterpillar ("尺取り虫") stretch-squash undulation along movement
        poseSquash = 1.0 + Math.sin(crawlPhase) * 0.085 * normSpd;
        leanX = 0.055 * normSpd + Math.cos(crawlPhase) * 0.05 * normSpd;
        wiggleZ = Math.sin(crawlPhase * 0.5) * 0.075 * normSpd;
      } else {
        // Cozy idle breathing (period ~2.5s)
        poseSquash = 1.0 + Math.sin(this.elapsed * 2.5) * 0.036;
        leanX = Math.sin(this.elapsed * 1.4) * 0.015;
        wiggleZ = Math.sin(this.elapsed * 1.9) * 0.02;
      }

      this.cat.body.rotation.set(leanX, 0, wiggleZ + this.rollAngle);

      // Subtle dash dust puffs
      this.dustTimer -= dt;
      if (this.dashing && this.dustTimer <= 0) {
        this.dustTimer = 0.09;
        this.spawnBurst(this.catPos.x, 0.14, this.catPos.z, 2, 'dust');
      }

      this.cat.tail.rotation.y = Math.sin(this.elapsed * (this.dashing ? 14 : moveSpeed > 0.5 ? 7 : 3.2)) * 0.5;
      if (this.mode === 'practice' && this.practiceStage === 'pickup') {
        wantCam.set(this.catPos.x * 0.4, 8.6, this.catPos.z + 11.2);
        wantLook.set(this.catPos.x * 0.4, 1.5, this.catPos.z - 3.0);
        targetFov = this.dashing ? 66 : 60;
      } else if (this.currentHoopCount === 4) {
        wantCam.set(this.catPos.x * 0.42, 10.6, this.catPos.z + 14.8);
        wantLook.set(this.catPos.x * 0.48, 2.0, this.catPos.z - 6.0);
        targetFov = this.dashing ? 69 : 62;
      } else {
        wantCam.set(this.catPos.x * 0.48, 8.2, this.catPos.z + 11.4);
        wantLook.set(this.catPos.x * 0.58, 1.8, this.catPos.z - 5.2);
      }
    }

    // Idle random ear twitch ("耳ピク")
    this.nextEarTwitch -= dt;
    if (this.nextEarTwitch <= 0) {
      this.earTwitchTimer = 0.28;
      this.earTwitchSide = Math.random() < 0.5 ? -1 : 1;
      this.nextEarTwitch = 2.0 + Math.random() * 2.6;
    }
    const eb = this.cat.earBaseZ;
    if (this.earTwitchTimer > 0) {
      this.earTwitchTimer -= dt;
      const tw = Math.sin(this.earTwitchTimer * 38) * 0.24;
      this.cat.earL.rotation.z = this.earTwitchSide === -1 ? eb + tw : eb;
      this.cat.earR.rotation.z = this.earTwitchSide === 1 ? -eb - tw : -eb;
    } else if (this.dunk) {
      // Pin ears happily back during flight
      this.cat.earL.rotation.z = Math.min(1.55, eb + 0.18);
      this.cat.earR.rotation.z = Math.max(-1.55, -eb - 0.18);
    } else {
      this.cat.earL.rotation.z = eb;
      this.cat.earR.rotation.z = -eb;
    }

    // Facial expressions: happy ＞ω＜ during dunk/celebration, excited during dash, random blink!
    this.happyTimer = Math.max(0, this.happyTimer - dt);
    if (this.dunk || this.happyTimer > 0) {
      this.cat.setExpression('happy');
    } else if (this.dashing) {
      this.cat.setExpression('dash');
    } else {
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) {
        this.blinkTimer = 0.14;
        this.nextBlink = 3.0 + Math.random() * 2.2;
      }
      if (this.blinkTimer > 0) {
        this.blinkTimer -= dt;
        this.cat.setExpression('blink');
      } else {
        this.cat.setExpression('normal');
      }
    }

    // Apply volume-preserving squash & stretch strictly around bottom-center pivot (y = 0)
    const finalSy = THREE.MathUtils.clamp(this.squashY * poseSquash, 0.58, 1.48);
    const invSq = 1 / Math.sqrt(finalSy);
    const cs = this.cat.chonkScale;
    this.cat.root.position.copy(this.catPos);
    this.cat.root.rotation.y = this.catYaw;
    this.cat.body.scale.set(invSq * cs.sx, finalSy * cs.sy, invSq * cs.sz);

    // Push mochi ground-bulge, hero rim boost & FEVER rainbow shimmer uniforms to custom GLSL shaders
    const bulgeVal = Math.max(0, 1.0 - finalSy) * 2.2;
    const feverVal = fever ? 1.0 : 0.0;
    const rimBoost = 0.72 + this.houseDim * 0.34;
    if (fever) {
      this.nyanColorTmp.setHSL((this.elapsed * 0.65) % 1, 0.95, 0.68);
    }
    for (const sm of this.cat.shaderMaterials) {
      sm.uniforms.uBulge.value = bulgeVal;
      sm.uniforms.uFever.value = THREE.MathUtils.damp(sm.uniforms.uFever.value, feverVal, 6, dt);
      if (sm.uniforms.uRimStrength) {
        sm.uniforms.uRimStrength.value = rimBoost;
      }
      if (fever && sm.uniforms.uFeverColor) {
        sm.uniforms.uFeverColor.value.copy(this.nyanColorTmp);
      }
    }

    // FEVER Nyan Cat Pop-Tart armor pop-in & iconic stepped 6-band rainbow trail!
    const targetNyan = fever ? 1.0 : 0.0;
    this.nyanScale = THREE.MathUtils.damp(this.nyanScale, targetNyan, fever ? 13 : 11, dt);
    this.cat.nyanArmor.visible = this.nyanScale > 0.025;
    if (this.cat.nyanArmor.visible) {
      // Subtle bouncy pop while transformed!
      const wobble = fever ? 1 + Math.sin(this.elapsed * 16) * 0.035 : 1;
      this.cat.nyanArmor.scale.setScalar(this.nyanScale * wobble);
    }

    const backX = -Math.sin(this.catYaw);
    const backZ = -Math.cos(this.catYaw);
    if (fever) {
      // Anchor head of the ribbon right behind the Pop-Tart tail
      const headX = this.catPos.x + backX * 0.92;
      const headY = this.catPos.y + 0.52 * finalSy;
      const headZ = this.catPos.z + backZ * 0.92;
      const h0 = this.nyanHistory[0];
      const moved = Math.hypot(headX - h0.x, headZ - h0.z);
      if (moved > 0.22) {
        for (let i = this.nyanHistory.length - 1; i > 0; i--) {
          const prev = this.nyanHistory[i - 1];
          this.nyanHistory[i].x = prev.x;
          this.nyanHistory[i].y = prev.y;
          this.nyanHistory[i].z = prev.z;
          this.nyanHistory[i].yaw = prev.yaw;
        }
        h0.x = headX;
        h0.y = headY;
        h0.z = headZ;
        h0.yaw = this.catYaw;
      } else {
        // Keep rainbow gently billowing straight back when hovering/standing still!
        h0.x = headX;
        h0.y = headY;
        h0.z = headZ;
        h0.yaw = this.catYaw;
        for (let i = 1; i < this.nyanHistory.length; i++) {
          const desiredX = headX + backX * i * 0.34;
          const desiredY = headY;
          const desiredZ = headZ + backZ * i * 0.34;
          const cur = this.nyanHistory[i];
          cur.x = THREE.MathUtils.damp(cur.x, desiredX, 6.5, dt);
          cur.y = THREE.MathUtils.damp(cur.y, desiredY, 7.5, dt);
          cur.z = THREE.MathUtils.damp(cur.z, desiredZ, 6.5, dt);
          cur.yaw = this.catYaw;
        }
      }

      for (let i = 0; i < this.nyanTrail.length; i++) {
        const seg = this.nyanTrail[i];
        const pt = this.nyanHistory[i];
        seg.visible = true;
        // Iconic retro stepped 8-bit Nyan wave!
        const waveStep = Math.round(Math.sin(this.elapsed * 14 - i * 0.72) * 1.15) * 0.085;
        const fadeScale = Math.max(0.32, (1 - i / (this.nyanTrail.length * 1.35)) * this.nyanScale);
        seg.position.set(pt.x, Math.max(0.32, pt.y + waveStep), pt.z);
        seg.rotation.y = pt.yaw;
        seg.scale.set(1, fadeScale, 1.05);
      }

      // Cute trailing pixel star sparkles along the rainbow!
      this.nyanSparkTimer -= dt;
      if (this.nyanSparkTimer <= 0) {
        this.nyanSparkTimer = this.isSoftwareGl ? 0.18 : 0.065;
        const pick = this.nyanHistory[Math.min(this.nyanHistory.length - 1, 2 + Math.floor(Math.random() * 10))];
        const smat =
          Math.random() < 0.45
            ? this.sparkMats[4]
            : this.sparkMats[Math.floor(Math.random() * this.sparkMats.length)];
        const mesh = new THREE.Mesh(this.sparkGeo, smat);
        mesh.position.set(
          pick.x + (Math.random() - 0.5) * 0.9,
          Math.max(0.35, pick.y + (Math.random() - 0.5) * 0.75),
          pick.z + (Math.random() - 0.5) * 0.9,
        );
        const sc = 0.55 + Math.random() * 0.55;
        mesh.scale.setScalar(sc);
        this.scene.add(mesh);
        this.particles.push({
          mesh,
          vx: (Math.random() - 0.5) * 1.6,
          vy: 0.4 + Math.random() * 1.4,
          vz: (Math.random() - 0.5) * 1.6,
          vrx: (Math.random() - 0.5) * 10,
          vry: (Math.random() - 0.5) * 10,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.25,
          gravity: 1.5,
          scale: sc,
        });
      }
    } else if (this.nyanTrail[0]?.visible) {
      for (const seg of this.nyanTrail) {
        seg.visible = false;
      }
    }

    // Aura ring color & scale (rainbow cycle during FEVER!)
    const ringMat = this.cat.auraRing.material as THREE.MeshBasicMaterial;
    if (fever) {
      ringMat.color.copy(this.nyanColorTmp);
      ringMat.opacity = 0.92;
    } else if (this.held) {
      ringMat.color.setHex(this.held.entity.gold ? 0xfde047 : 0xfbbf24);
      ringMat.opacity = 0.85;
    } else {
      ringMat.color.setHex(0x38bdf8);
      ringMat.opacity = 0.58;
    }
    this.cat.auraRing.scale.setScalar(invSq * (1 + Math.sin(this.elapsed * (fever ? 10 : 4)) * 0.05));

    // Dynamic blob contact shadow (follows ground squash & softens with jump height!)
    this.catShadow.position.set(this.catPos.x, 0.02, this.catPos.z);
    const shScale = Math.max(0.45, 1 - this.catPos.y * 0.14);
    this.catShadow.scale.set(shScale * invSq, shScale * invSq, 1);
    const shMat = this.catShadow.material as THREE.MeshBasicMaterial;
    shMat.opacity = Math.max(0.18, 0.92 - this.catPos.y * 0.22);

    // Smooth camera tracking + punchy FOV kick + multi-axis damped shake & roll!
    this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 9.5, dt);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt) + this.fovKick;
    this.camera.updateProjectionMatrix();
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, wantCam.x, 6.5, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, wantCam.y, 6.5, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, wantCam.z, 6.5, dt);
    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, wantLook.x, 8.5, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, wantLook.y, 8.5, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, wantLook.z, 8.5, dt);

    this.shake = Math.max(0, this.shake - dt * 1.85);
    this.shakeRoll = THREE.MathUtils.damp(this.shakeRoll, 0, 10, dt);
    const shakePow = this.shake * this.shake * 1.35 + this.shake * 0.35;
    const tShake = this.elapsed * 58;
    const offX = (Math.sin(tShake * 1.13) * 0.65 + (Math.random() - 0.5) * 0.7) * shakePow;
    const offY = (Math.cos(tShake * 1.41) * 0.65 + (Math.random() - 0.5) * 0.7) * shakePow;
    const offZ = Math.sin(tShake * 0.92) * shakePow * 0.55;
    this.camera.position.set(
      this.camPos.x + offX,
      this.camPos.y + offY,
      this.camPos.z + offZ,
    );
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.shakeRoll) > 0.0005 || this.shake > 0.02) {
      this.camera.rotation.z +=
        this.shakeRoll + Math.sin(tShake * 1.7) * Math.min(0.04, this.shake * 0.032);
    }
    this.camera.updateMatrixWorld();

    // Update trash idle animation
    for (const t of this.trashes) {
      t.visual.spinTarget.rotation.y += t.rotSpeed * dt;
      t.visual.group.position.y = Math.sin(this.elapsed * 2.8 + t.bobPhase) * 0.09;
      if (t.visual.goldAura) {
        t.visual.goldAura.update(this.elapsed, t.bobPhase, dt);
      } else if (t.visual.halo) {
        t.visual.halo.rotation.z += dt * 2.5;
        t.visual.halo.scale.setScalar(1 + Math.sin(this.elapsed * 6 + t.bobPhase) * 0.12);
      }
    }
    this.held?.entity.visual.goldAura?.update(this.elapsed, this.held.entity.bobPhase, dt);

    // Nearest trash scanning & optional mobile auto-pickup (paused while a modal/guide is open)
    if (this.autoPickupCooldown > 0 && !this.inputBlocked) {
      this.autoPickupCooldown = Math.max(0, this.autoPickupCooldown - dt);
    }
    this.near = null;
    let nearestDist = Infinity;
    if (!this.held && this.phase === 'playing') {
      let minDist = 3.1;
      for (const t of this.trashes) {
        const d = Math.hypot(t.x - this.catPos.x, t.z - this.catPos.z);
        if (d < minDist) {
          minDist = d;
          nearestDist = d;
          this.near = t;
        }
      }
    }

    if (!this.inputBlocked) {
      if (
        this.autoPickup &&
        !this.held &&
        this.near &&
        !this.dunk &&
        this.autoPickupCooldown <= 0 &&
        this.phase === 'playing' &&
        nearestDist < 2.25 &&
        (this.mode !== 'practice' || this.practiceStage === 'pickup')
      ) {
        this.triggerAction();
      } else if (this.near !== this.lastNear) {
        this.lastNear = this.near;
        this.scanTime = 0;
        this.scanTickTimer = 0;
        this.scanLockPlayed = false;
      } else if (this.near) {
        this.scanTime += dt;
        if (this.scanTime < SORT_SCAN_TOTAL_SEC) {
          this.scanTickTimer -= dt;
          if (this.scanTickTimer <= 0) {
            this.audio.playScanTick();
            this.scanTickTimer = this.scanTime < SIZE_MEASURE_SEC ? 0.16 : 0.24;
          }
        } else if (!this.scanLockPlayed) {
          this.scanLockPlayed = true;
          this.audio.playScanLock();
          this.triggerVibrate(12);
        }
      }
      if (this.held && this.phase === 'playing') {
        const prevTime = this.held.measureTime;
        this.held.measureTime = Math.min(SORT_SCAN_TOTAL_SEC + 0.5, this.held.measureTime + dt);
        if (!this.held.scanned && this.mode !== 'practice' && prevTime < SORT_SCAN_TOTAL_SEC && this.held.measureTime >= SORT_SCAN_TOTAL_SEC) {
          this.held.scanned = true;
          this.audio.playScanLock();
          this.triggerVibrate(10);
        }
      }
    }

    // Hoop lock-on & predictive lead-dunk trajectory beads
    this.aim = null;
    this.aimIsLead = false;
    this.isPowerSlam = false;
    if (
      this.mode === 'practice' &&
      (this.practiceStage === 'quiz' || this.practiceStage === 'result')
    ) {
      const targetCat =
        this.practiceStage === 'result' && this.practiceResult
          ? this.practiceResult.correct
          : this.practiceSelected;
      this.aim = this.hoops.find((h) => h.category === targetCat) ?? null;
      if (this.aim) this.aimTargetX = this.aim.x;
    } else if (this.held && !this.dunk && this.phase === 'playing' && this.catPos.z < -0.6) {
      const mx =
        this.jx +
        (this.keys.ArrowRight || this.keys.KeyD ? 1 : 0) -
        (this.keys.ArrowLeft || this.keys.KeyA ? 1 : 0);
      const mz =
        this.jy +
        (this.keys.ArrowDown || this.keys.KeyS ? 1 : 0) -
        (this.keys.ArrowUp || this.keys.KeyW ? 1 : 0);

      if (this.currentHoopCount === 4) {
        const bias = Math.hypot(mx, mz) > 0.25 ? mx * 4.5 : 0;
        const aimX = this.catPos.x + bias;
        let best = this.hoops[0];
        let bestDist = Infinity;
        for (const h of this.hoops) {
          const d = Math.abs(aimX - h.x);
          if (d < bestDist) {
            bestDist = d;
            best = h;
          }
        }
        this.aim = best;
      } else if (Math.abs(mx) > Math.abs(mz) && Math.hypot(mx, mz) > 0.28) {
        this.aim = mx > 0 ? this.hoops[1] : this.hoops[0];
      } else {
        const d0 = Math.abs(this.catPos.x - this.hoops[0].x);
        const d1 = Math.abs(this.catPos.x - this.hoops[1].x);
        this.aim = d0 <= d1 ? this.hoops[0] : this.hoops[1];
      }
      if (this.aim) {
        const rawDist = Math.hypot(this.aim.x - this.catPos.x, -13.8 - this.catPos.z);
        this.isPowerSlam = rawDist < 6.4;
        const estDuration = this.isPowerSlam ? 0.68 : 0.78;
        this.aimTargetX = movingHoops
          ? this.hoopXAt(this.aim, this.hoopPhase + estDuration)
          : this.aim.x;
        this.aimIsLead = movingHoops && Math.abs(this.aimTargetX - this.aim.x) >= 0.45;
      }
    }

    if (this.aim && this.aim !== this.lastAim) {
      this.audio.playHoopLock();
    }
    this.lastAim = this.aim;

    // Update 3D dunk arc beads pointing to predicted future rim coordinate (偏差ダンク軌道!)
    for (let i = 0; i < this.arcBeads.length; i++) {
      const bead = this.arcBeads[i];
      if (this.aim && this.held && !this.dunk) {
        const t = (i + 0.5) / this.arcBeads.length;
        const px = THREE.MathUtils.lerp(this.catPos.x, this.aimTargetX, t);
        const pz = THREE.MathUtils.lerp(this.catPos.z, -13.78, t);
        const py = THREE.MathUtils.lerp(1.9, 4.0, t) + Math.sin(t * Math.PI) * 3.1;
        bead.position.set(px, py, pz);
        (bead.material as THREE.MeshBasicMaterial).color.setHex(
          this.aimIsLead ? 0x38bdf8 : 0xfde047,
        );
        const pulse = 0.78 + Math.sin(this.elapsed * 10 - i * 0.65) * 0.28;
        bead.scale.setScalar(pulse);
        bead.visible = true;
      } else {
        bead.visible = false;
      }
    }

    // Update hoop springs, glow & woven net ripple
    for (const h of this.hoops) {
      h.bend = Math.max(0, h.bend - dt * 1.45);
      h.rimPivot.rotation.x = h.bend * 0.42 * Math.cos(this.elapsed * 26);

      const locked = this.aim === h;
      h.glowMat.emissiveIntensity = locked
        ? 1.55 + Math.sin(this.elapsed * 12) * 0.35
        : h.bend > 0.05
          ? 1.8
          : 0.38;

      if (h.netWave > 0) {
        h.netWave = Math.max(0, h.netWave - dt * 1.25);
        const pos = h.netMesh.geometry.attributes.position as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        const base = h.netBasePos;
        for (let i = 0; i < arr.length; i += 3) {
          const by = base[i + 1];
          const depth = Math.min(1, Math.abs(by) / 1.15);
          const wave = Math.sin(this.elapsed * 20 - depth * 4) * h.netWave * 0.24 * depth;
          arr[i] = base[i] * (1 + h.netWave * 0.22 * depth) + wave;
          arr[i + 2] = base[i + 2] * (1 + h.netWave * 0.22 * depth);
          arr[i + 1] = by + Math.abs(wave) * 0.15;
        }
        pos.needsUpdate = true;
      }
    }

    // Update cheering penguin crowd instances (squash & stretch + dunk wave!)
    this.arena.updateCrowd(this.elapsed, this.elapsed - this.crowdWaveTime, fever);

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.vrx * dt;
      p.mesh.rotation.y += p.vry * dt;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale * ratio);
    }

    // Update expanding shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.scene.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = sw.life / sw.maxLife;
      const easeOut = 1 - Math.pow(1 - p, 3);
      sw.mesh.scale.setScalar(0.35 + easeOut * sw.maxScale);
      sw.mat.opacity = (1 - p) * 0.9;
    }

    // Update world popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      pop.pos.y += dt * 2.2;
      if (pop.life >= pop.maxLife) this.popups.splice(i, 1);
    }

    if (!isDojo) {
      this.updateScoreboard(now);
    }

    // Emit HUD snapshot every frame during play (explicit state changes on title/finished emit immediately)
    if (this.phase === 'playing') {
      this.hudEmitAccum += dt;
      if (this.dunk || this.hudEmitAccum >= 0.016 || this.isSoftwareGl) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }
  }

  private updateScoreboard(now: number) {
    if (this.ogpMode && this.phase === 'title') {
      this.arena.scoreboard.drawBlank();
      return;
    }
    const urgent =
      this.phase === 'playing' && this.timeLeft <= 15 && Math.floor(now / 220) % 2 === 0;
    this.arena.scoreboard.draw(
      this.score,
      this.timeLeft,
      this.combo,
      this.combo >= this.getFeverThreshold() && this.phase === 'playing',
      urgent,
      this.bannerText,
      this.timeScale < 0.99,
      {
        animTime: this.elapsed,
        dunkFlash: this.dunkFlash,
        goldFlash: this.dunkGoldFlash,
        hoopCount: this.currentHoopCount,
      },
    );
  }

  private project(x: number, y: number, z: number): ProjectedPoint {
    _v1.set(x, y, z).project(this.camera);
    if (_v1.z > 1 || _v1.z < -1) {
      return { visible: false, x: 0, y: 0 };
    }
    return {
      visible: true,
      x: (_v1.x * 0.5 + 0.5) * this.width,
      y: (-_v1.y * 0.5 + 0.5) * this.height,
    };
  }

  private emitHud() {
    const cfg = MODE_CONFIGS[this.mode];
    const movingHoops =
      this.phase === 'playing' && cfg.movingHoopsAt > 0 && this.timeLeft <= cfg.movingHoopsAt;

    let nearTrash: HudSnapshot['nearTrash'] = null;
    if (this.near) {
      const measureProgress = Math.min(1, this.scanTime / SIZE_MEASURE_SEC);
      const progress =
        this.scanTime <= SIZE_MEASURE_SEC
          ? 0
          : Math.min(1, (this.scanTime - SIZE_MEASURE_SEC) / SORT_SCAN_DURATION_SEC);
      nearTrash = {
        name: this.near.kind.name,
        category: this.near.sizeInfo.effectiveCategory,
        officialCategory: this.near.sizeInfo.officialCategory,
        shortDesc: this.near.sizeInfo.shortDesc,
        tip: this.near.sizeInfo.tip,
        hint: getShibuyaItemHint(this.near.kind.name, this.near.kind.tip),
        gold: this.near.gold,
        progress,
        locked: progress >= 1,
        sizeCm: this.near.sizeInfo.sizeCm,
        rulerMaxCm: this.near.sizeInfo.rulerMaxCm,
        measureProgress,
        screen: this.project(this.near.x, 0.72, this.near.z),
      };
    }

    let aimGoal: HudSnapshot['aimGoal'] = null;
    if (this.aim && this.mode !== 'practice') {
      aimGoal = {
        category: this.aim.category,
        isPowerSlam: this.isPowerSlam,
        isLead: this.aimIsLead,
        leadOffset: this.aimTargetX - this.aim.x,
        screen: this.project(this.aimTargetX, 3.92, -13.78),
        currentScreen: this.project(this.aim.x, 3.92, -13.78),
      };
    }

    let practiceDoorRect: HudSnapshot['practiceDoorRect'] = null;
    let practiceWrongDoorRect: HudSnapshot['practiceWrongDoorRect'] = null;
    const projectDoorRect = (cat: TrashCategory) => {
      const door = this.corridor.doors.find((d) => d.category === cat);
      if (!door) return null;
      const z = this.corridor.shojiZ + 0.08;
      const halfW = door.width * 0.5;
      const corners = [
        this.project(door.x - halfW, 0.06, z),
        this.project(door.x + halfW, 0.06, z),
        this.project(door.x - halfW, door.height, z),
        this.project(door.x + halfW, door.height, z),
      ];
      if (!corners.every((c) => c.visible)) return null;
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      const left = Math.min(...xs);
      const right = Math.max(...xs);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      if (right - left <= 12 || bottom - top <= 12) return null;
      return { left, top, width: right - left, height: bottom - top };
    };
    if (
      this.phase === 'playing' &&
      this.mode === 'practice' &&
      this.corridor &&
      (this.practiceStage === 'quiz' || this.practiceStage === 'result')
    ) {
      const isResultCorrect = this.practiceStage === 'result' && Boolean(this.practiceResult);
      const targetCat = isResultCorrect
        ? this.practiceResult!.correct
        : (this.practiceSelected ?? 'burn');
      const box = projectDoorRect(targetCat);
      if (box) {
        practiceDoorRect = { ...box, category: targetCat, isResultCorrect };
      }
      if (
        this.practiceStage === 'result' &&
        this.practiceResult &&
        !this.practiceResult.isCorrect
      ) {
        const wBox = projectDoorRect(this.practiceResult.picked);
        if (wBox) {
          practiceWrongDoorRect = { ...wBox, category: this.practiceResult.picked };
        }
      }
    }

    const goals =
      this.mode === 'practice'
        ? []
        : this.hoops.map((h) => ({
            category: h.category as TrashCategory,
            label: CATEGORY_META[h.category].label,
            locked: this.aim === h,
            screen: this.project(h.x, 6.65, -14.8),
          }));

    const popups: FloatingText[] = this.popups
      .map((p) => {
        const pt = this.project(p.pos.x, p.pos.y, p.pos.z);
        const r = p.life / p.maxLife;
        return {
          id: p.id,
          text: p.text,
          sub: p.sub,
          color: p.color,
          x: pt.x,
          y: pt.y,
          opacity: pt.visible ? Math.min(1, (1 - r) * 2.2) : 0,
          scale: r < 0.15 ? 0.7 + (r / 0.15) * 0.4 : 1.0,
        };
      })
      .filter((p) => p.opacity > 0.02);

    const canAct =
      this.phase === 'playing' &&
      !this.dunk &&
      (this.mode === 'practice'
        ? this.practiceStage === 'pickup' && Boolean(this.near)
        : Boolean(this.held ? this.aim : this.near));

    this.syncBgmMood();
    this.onHud({
      phase: this.phase,
      mode: this.mode,
      hoopCount: cfg.hoopCount,
      activeCategories: [...this.activeGoalCategories],
      scoreMult: cfg.scoreMult,
      score: this.score,
      bestScore: this.getBestScore(this.mode),
      combo: this.combo,
      fever: this.combo >= this.getFeverThreshold() && this.phase === 'playing',
      timeLeft: this.timeLeft,
      maxTime: this.tutorialActive ? 45 : cfg.duration,
      timeScale: this.timeScale,
      stamina: this.stamina,
      dashing: this.dashing,
      dunking: Boolean(this.dunk),
      movingHoops,
      muted: this.audio.muted,
      bgmMuted: this.audio.bgmMuted,
      autoPickup: this.autoPickup,
      vibrate: this.vibrateEnabled,
      hasMoved: this.hasMoved,
      lastCallout: this.lastCallout,
      held:
        this.mode === 'practice' && this.practiceCurrentItem
          ? {
              name: this.practiceCurrentItem.kind.name,
              category: this.practiceCurrentItem.sizeInfo.effectiveCategory,
              officialCategory: this.practiceCurrentItem.sizeInfo.officialCategory,
              shortDesc: this.practiceCurrentItem.sizeInfo.shortDesc,
              tip: this.practiceCurrentItem.sizeInfo.tip,
              hint: getShibuyaItemHint(
                this.practiceCurrentItem.kind.name,
                this.practiceCurrentItem.kind.tip,
              ),
              gold: this.practiceCurrentItem.gold,
              scanned: false,
              scanProgress: 0,
              sizeCm: this.practiceCurrentItem.sizeInfo.sizeCm,
              rulerMaxCm: this.practiceCurrentItem.sizeInfo.rulerMaxCm,
              measureProgress: Math.min(1, this.practiceQuizTime / 1.05),
            }
          : this.held
            ? {
                name: this.held.entity.kind.name,
                category: this.held.entity.sizeInfo.effectiveCategory,
                officialCategory: this.held.entity.sizeInfo.officialCategory,
                shortDesc: this.held.entity.sizeInfo.shortDesc,
                tip: this.held.entity.sizeInfo.tip,
                hint: getShibuyaItemHint(
                  this.held.entity.kind.name,
                  this.held.entity.kind.tip,
                ),
                gold: this.held.entity.gold,
                scanned: this.held.scanned,
                scanProgress:
                  this.held.measureTime <= SIZE_MEASURE_SEC
                    ? 0
                    : Math.min(1, (this.held.measureTime - SIZE_MEASURE_SEC) / SORT_SCAN_DURATION_SEC),
                sizeCm: this.held.entity.sizeInfo.sizeCm,
                rulerMaxCm: this.held.entity.sizeInfo.rulerMaxCm,
                measureProgress: Math.min(1, this.held.measureTime / SIZE_MEASURE_SEC),
              }
            : null,
      nearTrash,
      aimGoal,
      goals,
      popups,
      canAct,
      actLabel: this.held ? (this.isPowerSlam ? 'スラム' : 'ダンク') : '拾う',
      summary: this.summary,
      webglError: this.webglError,
      practiceStage: this.practiceStage,
      practiceSelected: this.practiceSelected,
      practiceResult: this.practiceResult,
      practiceAnswered: this.practiceAnswered,
      practiceCorrect: this.practiceCorrect,
      practiceRoom: this.practiceRoom,
      practiceMeasureProgress: Math.min(1, this.practiceQuizTime / 1.05),
      revengeActive: this.revengeActive || undefined,
      revengeRemaining: this.revengeActive ? this.revengeQueueIds.size : undefined,
      revengeCleared: this.revengeActive ? this.revengeClearedCount : undefined,
      tutorialActive: this.tutorialActive || undefined,
      tutorialSteps: this.tutorialActive
        ? {
            moved: this.hasMoved,
            dashed: this.tutorialDashDone,
            picked: this.tutorialPickupDone,
            dunked: this.tutorialDunkDone,
            fevered: this.tutorialFeverDone,
            feverThreshold: this.getFeverThreshold(),
          }
        : undefined,
      practiceDoorRect,
      practiceWrongDoorRect,
      comboEvent: this.comboEvent,
      screenFlash: {
        opacity: this.screenFlashAlpha,
        color: this.screenFlashColor,
      },
      shakeAmount: Math.min(1, this.shake),
      feverIntensity:
        this.combo >= this.getFeverThreshold() && this.phase === 'playing'
          ? Math.min(1.5, 0.55 + (this.combo - this.getFeverThreshold()) * 0.16)
          : 0,
      streakHeat: this.phase === 'playing' ? Math.min(1, this.combo / 5) : 0,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pointerdown', this.handleFirstGesture);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    this.audio.dispose();

    if (this.arena) {
      this.arena.scoreboard.dispose();
      this.arena.ribbonTex.dispose();
      this.arena.disposeCrowd();
    }
    this.corridor?.dispose();
    this.cat?.dispose();
    this.shadowTex?.dispose();
    this.shadowMat?.dispose();
    this.confettiGeo?.dispose();
    this.streamerGeo?.dispose();
    this.washiGeo?.dispose();
    this.washiMat?.dispose();
    this.dustGeo?.dispose();
    this.sparkGeo?.dispose();
    this.ringGeo?.dispose();
    this.confettiMats.forEach((m) => m.dispose());
    this.sparkMats.forEach((m) => m.dispose());
    this.dustMat?.dispose();
    this.goldSparkMat?.dispose();
    this.nyanSegGeo?.dispose();
    this.nyanBandMats.forEach((m) => m.dispose());

    this.scene?.traverse((obj) => {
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

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }
    if (this.swRenderer) {
      this.swRenderer.dispose();
      if (this.swRenderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.swRenderer.domElement);
      }
      this.swRenderer = null;
    }
  }
}
