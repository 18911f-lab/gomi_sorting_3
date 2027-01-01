import { SHIBUYA_HARD_TRASH_KINDS, SHIBUYA_TRASH_KINDS } from './shibuyaData';

export type TrashCategory = 'burn' | 'res' | 'nonburn' | 'other';

export interface CategoryMeta {
  id: TrashCategory;
  label: string;
  shortLabel: string;
  hex: number;
  cssColor: string;
  textClass: string;
}

export const CATEGORY_META: Record<TrashCategory, CategoryMeta> = {
  burn: {
    id: 'burn',
    label: '可燃',
    shortLabel: '可燃',
    hex: 0xef4444,
    cssColor: '#ef4444',
    textClass: 'text-red-400',
  },
  res: {
    id: 'res',
    label: '資源',
    shortLabel: '資源',
    hex: 0x10b981,
    cssColor: '#10b981',
    textClass: 'text-emerald-400',
  },
  nonburn: {
    id: 'nonburn',
    label: '不燃',
    shortLabel: '不燃',
    hex: 0x3b82f6,
    cssColor: '#3b82f6',
    textClass: 'text-sky-400',
  },
  other: {
    id: 'other',
    label: '粗大/他',
    shortLabel: '粗大/他',
    hex: 0xf59e0b,
    cssColor: '#f59e0b',
    textClass: 'text-amber-300',
  },
};

export type GameMode = 'standard' | 'hard' | 'blitz' | 'daily' | 'practice';

export type GamePhase = 'title' | 'playing' | 'paused' | 'finished';

export interface ModeConfig {
  id: GameMode;
  label: string;
  sublabel: string;
  duration: number;
  movingHoopsAt: number;
  missPenaltySec: number;
  spawnCount: number;
  goldChance: number;
  hoopCount: 2 | 4;
  scoreMult: number;
}

export const MODE_CONFIGS: Record<GameMode, ModeConfig> = {
  standard: {
    id: 'standard',
    label: 'スタンダード',
    sublabel: '2択(120品目) · 90秒 · 残り30秒でゴール移動',
    duration: 90,
    movingHoopsAt: 30,
    missPenaltySec: 5,
    spawnCount: 12,
    goldChance: 0.16,
    hoopCount: 2,
    scoreMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'ハード(4択)',
    sublabel: '全221品目 · ワイド体育館 · 得点×1.5',
    duration: 90,
    movingHoopsAt: 30,
    missPenaltySec: 5,
    spawnCount: 16,
    goldChance: 0.18,
    hoopCount: 4,
    scoreMult: 1.5,
  },
  blitz: {
    id: 'blitz',
    label: 'スピード',
    sublabel: '2択(120品目) · 60秒 · 黄金多め',
    duration: 60,
    movingHoopsAt: 25,
    missPenaltySec: 4,
    spawnCount: 14,
    goldChance: 0.24,
    hoopCount: 2,
    scoreMult: 1.0,
  },
  daily: {
    id: 'daily',
    label: 'デイリー',
    sublabel: '日替わり2種ゴール · 75秒 · 得点×1.2',
    duration: 75,
    movingHoopsAt: 25,
    missPenaltySec: 5,
    spawnCount: 13,
    goldChance: 0.2,
    hoopCount: 2,
    scoreMult: 1.2,
  },
  practice: {
    id: 'practice',
    label: '練習(4択)',
    sublabel: '障子破り4択道場 · 全221品目 · 時間無制限',
    duration: 0,
    movingHoopsAt: -1,
    missPenaltySec: 0,
    spawnCount: 8,
    goldChance: 0.16,
    hoopCount: 4,
    scoreMult: 1.0,
  },
};

export interface TrashKind {
  id: string;
  modelId: string;
  name: string;
  category: TrashCategory;
  officialCategory: string;
  shortDesc: string;
  tip: string;
}

export const TRASH_KINDS: TrashKind[] = SHIBUYA_TRASH_KINDS;
export const HARD_TRASH_KINDS: TrashKind[] = SHIBUYA_HARD_TRASH_KINDS;

export interface MissEntry {
  kind: TrashKind;
  count: number;
}

export interface HighlightClip {
  id: number;
  dataUrl: string;
  frames?: string[];
  frameIntervalMs?: number;
  label: string;
  sub: string;
  color: string;
  weight: number;
}

export interface GameSummary {
  mode: GameMode;
  hoopCount: 2 | 4;
  activeCategories?: TrashCategory[];
  scoreMult: number;
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  rank: 'S+' | 'S' | 'A' | 'B' | 'C';
  maxCombo: number;
  okCount: number;
  missCount: number;
  accuracy: number;
  goldenDunks: number;
  topOkItem: { name: string; count: number } | null;
  misses: MissEntry[];
  newlyUnlockedCostumes: string[];
  newlyUnlockedTitles?: string[];
  highlights?: HighlightClip[];
  dailySummary?: {
    streakDays: number;
    completedCount: number;
    totalCount: number;
    newlyCompletedLabels: string[];
  };
  isRevenge?: boolean;
  revengeClearedCount?: number;
  revengeInitialCount?: number;
  isTutorial?: boolean;
}

export interface NextRankInfo {
  nextRank: GameSummary['rank'] | null;
  pointsNeeded: number;
  progress: number;
}

function getRankThresholds(mode: GameMode): Array<{ rank: GameSummary['rank']; min: number }> {
  const scale = mode === 'blitz' ? 0.85 : mode === 'daily' ? 0.95 : mode === 'practice' ? 0.7 : 1;
  return [
    { rank: 'C', min: 0 },
    { rank: 'B', min: Math.round(900 * scale) },
    { rank: 'A', min: Math.round(1800 * scale) },
    { rank: 'S', min: Math.round(3000 * scale) },
    { rank: 'S+', min: Math.round(4500 * scale) },
  ];
}

export function calcRank(score: number, mode: GameMode): GameSummary['rank'] {
  const thresholds = getRankThresholds(mode);
  for (let i = thresholds.length - 1; i >= 0; i--) {
    if (score >= thresholds[i].min) return thresholds[i].rank;
  }
  return 'C';
}

export function getNextRankInfo(score: number, mode: GameMode): NextRankInfo {
  const thresholds = getRankThresholds(mode);
  for (let i = 0; i < thresholds.length - 1; i++) {
    const cur = thresholds[i];
    const next = thresholds[i + 1];
    if (score < next.min) {
      const span = Math.max(1, next.min - cur.min);
      return {
        nextRank: next.rank,
        pointsNeeded: Math.max(1, next.min - score),
        progress: Math.max(0, Math.min(1, (score - cur.min) / span)),
      };
    }
  }
  return { nextRank: null, pointsNeeded: 0, progress: 1 };
}

export interface ProjectedPoint {
  visible: boolean;
  x: number;
  y: number;
}

export interface FloatingText {
  id: number;
  text: string;
  sub?: string;
  color: string;
  x: number;
  y: number;
  opacity: number;
  scale: number;
}

export type PracticeStage = 'pickup' | 'toQuiz' | 'quiz' | 'breach' | 'bounce' | 'result' | 'toPickup';

export interface PracticeResultInfo {
  picked: TrashCategory;
  correct: TrashCategory;
  isCorrect: boolean;
  itemName: string;
  officialCategory: string;
  shortDesc: string;
  tip: string;
  sizeCm: number;
  has30cmRule: boolean;
  strictOver30: boolean;
  isBulkyBySize: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  hoopCount: 2 | 4;
  activeCategories?: TrashCategory[];
  scoreMult: number;
  score: number;
  bestScore: number;
  combo: number;
  fever: boolean;
  timeLeft: number;
  maxTime: number;
  timeScale: number;
  stamina: number;
  dashing: boolean;
  dunking: boolean;
  movingHoops: boolean;
  muted: boolean;
  bgmMuted: boolean;
  autoPickup: boolean;
  vibrate: boolean;
  hasMoved: boolean;
  lastCallout: { id: number; text: string; color: string } | null;
  held: {
    name: string;
    category: TrashCategory;
    officialCategory: string;
    shortDesc: string;
    tip: string;
    hint: string;
    gold: boolean;
    scanned: boolean;
    scanProgress: number;
    sizeCm: number;
    rulerMaxCm: number;
    measureProgress: number;
  } | null;
  nearTrash: {
    name: string;
    category: TrashCategory;
    officialCategory: string;
    shortDesc: string;
    tip: string;
    hint: string;
    gold: boolean;
    progress: number;
    locked: boolean;
    sizeCm: number;
    rulerMaxCm: number;
    measureProgress: number;
    screen: ProjectedPoint;
  } | null;
  aimGoal: {
    category: TrashCategory;
    isPowerSlam: boolean;
    isLead: boolean;
    leadOffset: number;
    screen: ProjectedPoint;
    currentScreen: ProjectedPoint;
  } | null;
  goals: Array<{
    category: TrashCategory;
    label: string;
    locked: boolean;
    screen: ProjectedPoint;
  }>;
  popups: FloatingText[];
  canAct: boolean;
  actLabel: '拾う' | 'ダンク' | 'スラム';
  summary: GameSummary | null;
  webglError: string | null;
  practiceStage: PracticeStage | null;
  practiceSelected: TrashCategory | null;
  practiceResult: PracticeResultInfo | null;
  practiceAnswered: number;
  practiceCorrect: number;
  practiceRoom: number;
  practiceMeasureProgress: number;
  revengeActive?: boolean;
  revengeRemaining?: number;
  revengeCleared?: number;
  tutorialActive?: boolean;
  tutorialSteps?: {
    moved: boolean;
    dashed: boolean;
    picked: boolean;
    dunked: boolean;
    fevered: boolean;
    feverThreshold: number;
  };
  practiceDoorRect: {
    left: number;
    top: number;
    width: number;
    height: number;
    category: TrashCategory;
    isResultCorrect: boolean;
  } | null;
  practiceWrongDoorRect: {
    left: number;
    top: number;
    width: number;
    height: number;
    category: TrashCategory;
  } | null;
  comboEvent: {
    id: number;
    combo: number;
    isFeverStart: boolean;
    isMilestone: boolean;
    isGold: boolean;
    isPowerSlam: boolean;
    color: string;
    x: number;
    y: number;
  } | null;
  screenFlash: {
    opacity: number;
    color: string;
  };
  shakeAmount: number;
  feverIntensity: number;
  streakHeat: number;
}
