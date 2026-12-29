import { loadPlayerProgress, type PlayerProgress } from './catConfig';
import { SHIBUYA_META } from './shibuyaData';
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from './storage';
import type { GameSummary, TrashCategory } from './types';

export type AchievementCategory = 'sorting' | 'dojo' | 'feats' | 'ranking' | 'mastery';

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  title: string;
  description: string;
  sealChar: string;
  accentHex: string;
  getProgress: (p: PlayerProgress, c: DojoCodexState) => { current: number; target: number };
}

export interface DojoCodexState {
  totalNonburnOk: number;
  totalOtherOk: number;
  totalShojiCleared: number;
  maxShojiRoom: number;
  maxPracticeStreak: number;
  masteredItemIds: string[];
  scrollsRead: number;
  perfectGames: number;
  highRanks: number;
  unlockedIds: string[];
  unlockedAt: Record<string, number>;
  equippedTitleId: string | null;
}

export const CODEX_STORAGE_KEY = STORAGE_KEYS.codex;
export const CODEX_UNLOCK_EVENT = 'trashdunk:codex-unlocked';

export const ACHIEVEMENT_CATEGORIES: Array<{ id: AchievementCategory | 'all'; label: string }> = [
  { id: 'all', label: 'すべて' },
  { id: 'sorting', label: '分別修行' },
  { id: 'dojo', label: '障子道場' },
  { id: 'feats', label: '華麗なる技' },
  { id: 'ranking', label: 'ランキング' },
  { id: 'mastery', label: '道場極伝' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  // 分別修行 (Sorting Mastery)
  {
    id: 'first_sort',
    category: 'sorting',
    title: '分別見習い',
    description: 'はじめてゴミを正しく分別する',
    sealChar: '初',
    accentHex: '#c89e4b',
    getProgress: (p) => ({ current: Math.min(1, p.totalDunks), target: 1 }),
  },
  {
    id: 'burn_10',
    category: 'sorting',
    title: '赤の達人',
    description: '可燃ごみを累計10回正解する',
    sealChar: '燃',
    accentHex: '#b83227',
    getProgress: (p) => ({ current: Math.min(10, p.totalBurnOk), target: 10 }),
  },
  {
    id: 'res_10',
    category: 'sorting',
    title: '緑の守り手',
    description: '資源ごみを累計10回正解する',
    sealChar: '資',
    accentHex: '#2f6e49',
    getProgress: (p) => ({ current: Math.min(10, p.totalResOk), target: 10 }),
  },
  {
    id: 'nonburn_5',
    category: 'sorting',
    title: '藍の鑑定士',
    description: '不燃ごみを累計5回正解する',
    sealChar: '不',
    accentHex: '#26537e',
    getProgress: (_p, c) => ({ current: Math.min(5, c.totalNonburnOk), target: 5 }),
  },
  {
    id: 'other_5',
    category: 'sorting',
    title: '大物の目利き',
    description: '粗大・その他を累計5回正解する',
    sealChar: '大',
    accentHex: '#9e6720',
    getProgress: (_p, c) => ({ current: Math.min(5, c.totalOtherOk), target: 5 }),
  },

  // 障子道場 (Shoji Dojo)
  {
    id: 'dojo_first',
    category: 'dojo',
    title: '道場入門',
    description: '障子道場で1回正解して突破する',
    sealChar: '門',
    accentHex: '#b83227',
    getProgress: (_p, c) => ({ current: Math.min(1, c.totalShojiCleared), target: 1 }),
  },
  {
    id: 'dojo_room_10',
    category: 'dojo',
    title: '障子破り初段',
    description: '障子道場で第10の間へ到達する',
    sealChar: '破',
    accentHex: '#a34a28',
    getProgress: (_p, c) => ({ current: Math.min(10, c.maxShojiRoom), target: 10 }),
  },
  {
    id: 'dojo_streak_5',
    category: 'dojo',
    title: '五連破の猫',
    description: '障子道場で5問連続突破する',
    sealChar: '連',
    accentHex: '#c87f24',
    getProgress: (_p, c) => ({ current: Math.min(5, c.maxPracticeStreak), target: 5 }),
  },
  {
    id: 'dojo_scroll_3',
    category: 'dojo',
    title: '仙ネコの弟子',
    description: '仙ネコのTips巻物を3回読む',
    sealChar: '仙',
    accentHex: '#273558',
    getProgress: (_p, c) => ({ current: Math.min(3, c.scrollsRead), target: 3 }),
  },

  // 華麗なる技 (Arcade Feats)
  {
    id: 'combo_5',
    category: 'feats',
    title: 'フィーバー猫',
    description: '最大コンボ5以上を達成する',
    sealChar: '熱',
    accentHex: '#b83227',
    getProgress: (p) => ({ current: Math.min(5, p.maxCombo), target: 5 }),
  },
  {
    id: 'combo_10',
    category: 'feats',
    title: '怒涛の十連撃',
    description: '最大コンボ10以上を達成する',
    sealChar: '嵐',
    accentHex: '#9d2d4e',
    getProgress: (p) => ({ current: Math.min(10, p.maxCombo), target: 10 }),
  },
  {
    id: 'gold_5',
    category: 'feats',
    title: '黄金コレクター',
    description: '黄金ゴミを累計5回正解する',
    sealChar: '金',
    accentHex: '#b8861d',
    getProgress: (p) => ({ current: Math.min(5, p.totalGoldOk), target: 5 }),
  },
  {
    id: 'perfect_match',
    category: 'feats',
    title: '無双の分別士',
    description: 'ミス0・5問正解以上で試合を終える',
    sealChar: '完',
    accentHex: '#2f6e49',
    getProgress: (_p, c) => ({ current: Math.min(1, c.perfectGames), target: 1 }),
  },
  {
    id: 'rank_s',
    category: 'feats',
    title: '渋谷のエース',
    description: '試合でランクSまたはS+を獲得する',
    sealChar: '秀',
    accentHex: '#b8861d',
    getProgress: (_p, c) => ({ current: Math.min(1, c.highRanks), target: 1 }),
  },

  // ランキング (Leaderboard — 参加・継続・自己更新ベース)
  {
    id: 'lb_first_post',
    category: 'ranking',
    title: '全国デビュー',
    description: 'はじめてランキングにスコアを登録する',
    sealChar: '登',
    accentHex: '#e11d48',
    getProgress: (p) => ({ current: Math.min(1, p.lbPosts), target: 1 }),
  },
  {
    id: 'lb_daily_post',
    category: 'ranking',
    title: '日課のネコ',
    description: 'デイリーステージでランキングに登録する',
    sealChar: '日',
    accentHex: '#0284c7',
    getProgress: (p) => ({ current: Math.min(1, p.lbDailyDates.length), target: 1 }),
  },
  {
    id: 'lb_all_modes',
    category: 'ranking',
    title: '四冠挑戦者',
    description: '全4部門（通常・ハード・スピード・デイリー）で登録する',
    sealChar: '挑',
    accentHex: '#c87f24',
    getProgress: (p) => ({ current: Math.min(4, p.lbModesPosted.length), target: 4 }),
  },
  {
    id: 'lb_self_pb',
    category: 'ranking',
    title: '昨日の自分越え',
    description: '同じ部門で自己ベストを更新して再登録する',
    sealChar: '超',
    accentHex: '#2f6e49',
    getProgress: (p) => ({ current: Math.min(1, p.lbSelfPbCount), target: 1 }),
  },
  {
    id: 'lb_top10',
    category: 'ranking',
    title: '十傑入り',
    description: 'どの部門でもランキング Top 10 に1回入る',
    sealChar: '傑',
    accentHex: '#b8861d',
    getProgress: (p) => ({ current: Math.min(1, p.lbTop10Count), target: 1 }),
  },

  // 道場極伝 (Collection & Grandmaster)
  {
    id: 'items_25',
    category: 'mastery',
    title: '品目博士',
    description: '異なるゴミを25品目以上正しく分別する',
    sealChar: '博',
    accentHex: '#26537e',
    getProgress: (_p, c) => ({ current: Math.min(25, c.masteredItemIds.length), target: 25 }),
  },
  {
    id: 'menkyo_kaiden',
    category: 'mastery',
    title: '道場免許皆伝',
    description: '他の実績を10個以上達成する',
    sealChar: '伝',
    accentHex: '#b83227',
    getProgress: (_p, c) => {
      const others = c.unlockedIds.filter((id) => id !== 'menkyo_kaiden').length;
      return { current: Math.min(10, others), target: 10 };
    },
  },
];

export const DEFAULT_CODEX_STATE: DojoCodexState = {
  totalNonburnOk: 0,
  totalOtherOk: 0,
  totalShojiCleared: 0,
  maxShojiRoom: 0,
  maxPracticeStreak: 0,
  masteredItemIds: [],
  scrollsRead: 0,
  perfectGames: 0,
  highRanks: 0,
  unlockedIds: [],
  unlockedAt: {},
  equippedTitleId: null,
};

export function loadDojoCodex(): DojoCodexState {
  try {
    const p = readStorageJson<DojoCodexState>(CODEX_STORAGE_KEY);
    if (!p) return syncUnlocks({ ...DEFAULT_CODEX_STATE }, loadPlayerProgress()).state;
    const base: DojoCodexState = {
      totalNonburnOk: Math.max(0, Number(p.totalNonburnOk) || 0),
      totalOtherOk: Math.max(0, Number(p.totalOtherOk) || 0),
      totalShojiCleared: Math.max(0, Number(p.totalShojiCleared) || 0),
      maxShojiRoom: Math.max(0, Number(p.maxShojiRoom) || 0),
      maxPracticeStreak: Math.max(0, Number(p.maxPracticeStreak) || 0),
      masteredItemIds: Array.isArray(p.masteredItemIds)
        ? Array.from(new Set(p.masteredItemIds.filter((x): x is string => typeof x === 'string')))
        : [],
      scrollsRead: Math.max(0, Number(p.scrollsRead) || 0),
      perfectGames: Math.max(0, Number(p.perfectGames) || 0),
      highRanks: Math.max(0, Number(p.highRanks) || 0),
      unlockedIds: Array.isArray(p.unlockedIds)
        ? Array.from(new Set(p.unlockedIds.filter((x): x is string => typeof x === 'string')))
        : [],
      unlockedAt:
        p.unlockedAt && typeof p.unlockedAt === 'object' ? { ...p.unlockedAt } : {},
      equippedTitleId: typeof p.equippedTitleId === 'string' ? p.equippedTitleId : null,
    };
    return syncUnlocks(base, loadPlayerProgress()).state;
  } catch {
    return { ...DEFAULT_CODEX_STATE };
  }
}

export function saveDojoCodex(state: DojoCodexState): void {
  writeStorageJson(CODEX_STORAGE_KEY, state);
}

function syncUnlocks(
  state: DojoCodexState,
  progress: PlayerProgress,
): { state: DojoCodexState; newlyUnlocked: AchievementDef[] } {
  const newlyUnlocked: AchievementDef[] = [];
  const nextIds = new Set(state.unlockedIds);
  const nextAt = { ...state.unlockedAt };
  const now = Date.now();

  // Check standard achievements first, then menkyo_kaiden so chain unlocks immediately
  for (const a of ACHIEVEMENTS) {
    if (nextIds.has(a.id)) continue;
    const probe: DojoCodexState = { ...state, unlockedIds: Array.from(nextIds) };
    const prog = a.getProgress(progress, probe);
    if (prog.current >= prog.target) {
      nextIds.add(a.id);
      nextAt[a.id] = now;
      newlyUnlocked.push(a);
    }
  }

  const next: DojoCodexState = {
    ...state,
    unlockedIds: Array.from(nextIds),
    unlockedAt: nextAt,
    equippedTitleId:
      state.equippedTitleId && nextIds.has(state.equippedTitleId)
        ? state.equippedTitleId
        : state.equippedTitleId === null && nextIds.size > 0
          ? Array.from(nextIds)[0]
          : state.equippedTitleId,
  };
  return { state: next, newlyUnlocked };
}

function emitCodexUnlock(newlyUnlocked: AchievementDef[]): void {
  if (newlyUnlocked.length === 0 || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CODEX_UNLOCK_EVENT, { detail: newlyUnlocked }));
}

export function recordPracticeCodexStep(step: {
  category: TrashCategory;
  itemId: string;
  room: number;
  streak: number;
}): AchievementDef[] {
  const cur = loadDojoCodex();
  const next: DojoCodexState = {
    ...cur,
    totalNonburnOk: cur.totalNonburnOk + (step.category === 'nonburn' ? 1 : 0),
    totalOtherOk: cur.totalOtherOk + (step.category === 'other' ? 1 : 0),
    totalShojiCleared: cur.totalShojiCleared + 1,
    maxShojiRoom: Math.max(cur.maxShojiRoom, step.room),
    maxPracticeStreak: Math.max(cur.maxPracticeStreak, step.streak),
    masteredItemIds: cur.masteredItemIds.includes(step.itemId)
      ? cur.masteredItemIds
      : [...cur.masteredItemIds, step.itemId],
  };
  // Evaluate against live progress + bumped counts for instant dojo feedback
  const liveProgress = loadPlayerProgress();
  const previewProgress: PlayerProgress = {
    ...liveProgress,
    totalDunks: liveProgress.totalDunks + 1,
    totalBurnOk: liveProgress.totalBurnOk + (step.category === 'burn' ? 1 : 0),
    totalResOk: liveProgress.totalResOk + (step.category === 'res' ? 1 : 0),
    maxCombo: Math.max(liveProgress.maxCombo, step.streak),
  };
  const { state, newlyUnlocked } = syncUnlocks(next, previewProgress);
  saveDojoCodex(state);
  emitCodexUnlock(newlyUnlocked);
  return newlyUnlocked;
}

export function recordMatchCodex(match: {
  nonburnOk: number;
  otherOk: number;
  okItemIds: string[];
  okCount: number;
  missCount: number;
  rank: GameSummary['rank'];
  isPractice: boolean;
  maxShojiRoom: number;
}): AchievementDef[] {
  const cur = loadDojoCodex();
  const mergedItems = Array.from(new Set([...cur.masteredItemIds, ...match.okItemIds]));
  const next: DojoCodexState = {
    ...cur,
    totalNonburnOk: cur.totalNonburnOk + (match.isPractice ? 0 : match.nonburnOk),
    totalOtherOk: cur.totalOtherOk + (match.isPractice ? 0 : match.otherOk),
    maxShojiRoom: Math.max(cur.maxShojiRoom, match.maxShojiRoom),
    masteredItemIds: mergedItems,
    perfectGames:
      cur.perfectGames + (!match.isPractice && match.okCount >= 5 && match.missCount === 0 ? 1 : 0),
    highRanks:
      cur.highRanks + (!match.isPractice && (match.rank === 'S' || match.rank === 'S+') ? 1 : 0),
  };
  const { state, newlyUnlocked } = syncUnlocks(next, loadPlayerProgress());
  saveDojoCodex(state);
  emitCodexUnlock(newlyUnlocked);
  return newlyUnlocked;
}

export function recordScrollRead(): AchievementDef[] {
  const cur = loadDojoCodex();
  const next: DojoCodexState = {
    ...cur,
    scrollsRead: cur.scrollsRead + 1,
  };
  const { state, newlyUnlocked } = syncUnlocks(next, loadPlayerProgress());
  saveDojoCodex(state);
  emitCodexUnlock(newlyUnlocked);
  return newlyUnlocked;
}

export function syncCodexFromLeaderboard(): AchievementDef[] {
  const cur = loadDojoCodex();
  const { state, newlyUnlocked } = syncUnlocks(cur, loadPlayerProgress());
  if (newlyUnlocked.length > 0) {
    saveDojoCodex(state);
    emitCodexUnlock(newlyUnlocked);
  }
  return newlyUnlocked;
}

export function equipDojoTitle(id: string): DojoCodexState {
  const cur = loadDojoCodex();
  if (!cur.unlockedIds.includes(id)) return cur;
  const next: DojoCodexState = { ...cur, equippedTitleId: id };
  saveDojoCodex(next);
  return next;
}

export function getAchievementById(id: string | null): AchievementDef | null {
  if (!id) return null;
  return ACHIEVEMENTS.find((a) => a.id === id) ?? null;
}

export function getDojoMasterRank(unlockedCount: number): { label: string; color: string } {
  if (unlockedCount >= 15) return { label: '免許皆伝', color: '#f3d98b' };
  if (unlockedCount >= 12) return { label: '師範代', color: '#e89b72' };
  if (unlockedCount >= 9) return { label: '二段', color: '#8ce0a8' };
  if (unlockedCount >= 6) return { label: '初段', color: '#7db7e8' };
  if (unlockedCount >= 3) return { label: '入門', color: '#efe3c8' };
  return { label: '見習い', color: '#cbd5e1' };
}

export function getCodexSummary(): {
  unlocked: number;
  total: number;
  rank: { label: string; color: string };
  equippedTitle: string | null;
  itemCount: number;
  totalItems: number;
} {
  const state = loadDojoCodex();
  const unlocked = state.unlockedIds.length;
  const titleDef = getAchievementById(state.equippedTitleId);
  return {
    unlocked,
    total: ACHIEVEMENTS.length,
    rank: getDojoMasterRank(unlocked),
    equippedTitle: titleDef?.title ?? null,
    itemCount: state.masteredItemIds.length,
    totalItems: SHIBUYA_META.totalItems,
  };
}
