import { readStorageJson, STORAGE_KEYS, writeStorageJson } from './storage';
import type { TrashCategory } from './types';

export const DAILY_STAGE_PAIRS: ReadonlyArray<[TrashCategory, TrashCategory]> = [
  ['burn', 'res'],
  ['burn', 'nonburn'],
  ['burn', 'other'],
  ['res', 'nonburn'],
  ['res', 'other'],
  ['nonburn', 'other'],
];

export type DailyMissionKind = 'play' | 'dunk' | 'burn' | 'res' | 'gold' | 'combo' | 'dojo';

export interface DailyMissionDef {
  id: string;
  kind: DailyMissionKind;
  label: string;
  target: number;
}

export interface DailyMissionProgress extends DailyMissionDef {
  current: number;
  done: boolean;
}

interface StoredDailyState {
  lastPlayedDate: string | null;
  streakDays: number;
  bestStreakDays: number;
  missionDate: string;
  missionIds: string[];
  progress: Record<string, number>;
  completedDates: string[];
}

export interface DailyOverview {
  dateKey: string;
  streakDays: number;
  bestStreakDays: number;
  playedToday: boolean;
  missions: DailyMissionProgress[];
  completedCount: number;
  totalCount: number;
  stagePair: [TrashCategory, TrashCategory];
}

const MISSION_POOL: DailyMissionDef[] = [
  { id: 'play_1', kind: 'play', label: '試合を1回プレイ', target: 1 },
  { id: 'play_3', kind: 'play', label: '試合を3回プレイ', target: 3 },
  { id: 'dunk_8', kind: 'dunk', label: 'ゴミを8回正解', target: 8 },
  { id: 'dunk_15', kind: 'dunk', label: 'ゴミを15回正解', target: 15 },
  { id: 'burn_5', kind: 'burn', label: '可燃を5回正解', target: 5 },
  { id: 'res_5', kind: 'res', label: '資源を5回正解', target: 5 },
  { id: 'gold_1', kind: 'gold', label: '黄金ゴミを1回正解', target: 1 },
  { id: 'gold_2', kind: 'gold', label: '黄金ゴミを2回正解', target: 2 },
  { id: 'combo_4', kind: 'combo', label: 'コンボ4以上を達成', target: 4 },
  { id: 'combo_6', kind: 'combo', label: 'コンボ6以上を達成', target: 6 },
  { id: 'dojo_3', kind: 'dojo', label: '障子道場で3問突破', target: 3 },
];

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function formatJstDateKey(now: Date | number = Date.now()): string {
  const ms = typeof now === 'number' ? now : now.getTime();
  const jst = new Date(ms + JST_OFFSET_MS);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, '0');
  const day = String(jst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayKey(): string {
  return formatJstDateKey(Date.now());
}

function getYesterdayKey(): string {
  return formatJstDateKey(Date.now() - DAY_MS);
}

export function formatDailyDateShort(dateKey = getTodayKey()): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

export function getDailyStagePair(dateKey = getTodayKey()): [TrashCategory, TrashCategory] {
  const seed = hashString(`bunbetsu-daily-stage:${dateKey}`);
  const pair = DAILY_STAGE_PAIRS[seed % DAILY_STAGE_PAIRS.length];
  // Deterministically decide left/right ordering too for fresh court feel
  return ((seed >>> 4) & 1) === 1 ? [pair[1], pair[0]] : [pair[0], pair[1]];
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDailyMissionIds(dateKey: string): string[] {
  const seed = hashString(`bunbetsu-daily:${dateKey}`);
  const easyPool = MISSION_POOL.filter((m) => m.id === 'play_1' || m.id === 'dunk_8' || m.id === 'burn_5' || m.id === 'res_5');
  const actionPool = MISSION_POOL.filter((m) => m.kind === 'gold' || m.kind === 'combo');
  const extraPool = MISSION_POOL.filter((m) => m.kind === 'dojo' || m.id === 'play_3' || m.id === 'dunk_15');

  const first = easyPool[seed % easyPool.length];
  const second = actionPool[(seed >>> 5) % actionPool.length];
  const third = extraPool[(seed >>> 11) % extraPool.length];
  return [first.id, second.id, third.id];
}

function getMissionsByIds(ids: string[]): DailyMissionDef[] {
  return ids
    .map((id) => MISSION_POOL.find((m) => m.id === id))
    .filter((m): m is DailyMissionDef => Boolean(m));
}

function normalizeState(today: string): StoredDailyState {
  const raw = readStorageJson<StoredDailyState>(STORAGE_KEYS.daily);
  const yesterday = getYesterdayKey();

  const lastPlayedDate = typeof raw?.lastPlayedDate === 'string' ? raw.lastPlayedDate : null;
  let streakDays = Math.max(0, Number(raw?.streakDays) || 0);
  const bestStreakDays = Math.max(streakDays, Number(raw?.bestStreakDays) || 0);
  if (lastPlayedDate && lastPlayedDate !== today && lastPlayedDate !== yesterday) {
    streakDays = 0;
  }

  const expectedIds = pickDailyMissionIds(today);
  const sameDay = raw?.missionDate === today && Array.isArray(raw?.missionIds) && raw.missionIds.length === 3;
  const missionIds = sameDay ? (raw!.missionIds as string[]) : expectedIds;
  const progress: Record<string, number> = sameDay && raw?.progress && typeof raw.progress === 'object'
    ? { ...raw.progress }
    : {};
  const completedDates = Array.isArray(raw?.completedDates)
    ? raw!.completedDates.filter((x): x is string => typeof x === 'string').slice(-30)
    : [];

  return {
    lastPlayedDate,
    streakDays,
    bestStreakDays,
    missionDate: today,
    missionIds,
    progress,
    completedDates,
  };
}

function toOverview(state: StoredDailyState): DailyOverview {
  const defs = getMissionsByIds(state.missionIds);
  const missions: DailyMissionProgress[] = defs.map((def) => {
    const rawVal = Math.max(0, Number(state.progress[def.id]) || 0);
    const current = Math.min(def.target, rawVal);
    return { ...def, current, done: current >= def.target };
  });
  const completedCount = missions.filter((m) => m.done).length;
  return {
    dateKey: state.missionDate,
    streakDays: state.streakDays,
    bestStreakDays: state.bestStreakDays,
    playedToday: state.lastPlayedDate === state.missionDate,
    missions,
    completedCount,
    totalCount: missions.length,
    stagePair: getDailyStagePair(state.missionDate),
  };
}

function bumpStreak(state: StoredDailyState, today: string): StoredDailyState {
  const yesterday = getYesterdayKey();
  if (state.lastPlayedDate === today) return state;
  const nextStreak = state.lastPlayedDate === yesterday ? state.streakDays + 1 : 1;
  return {
    ...state,
    lastPlayedDate: today,
    streakDays: nextStreak,
    bestStreakDays: Math.max(state.bestStreakDays, nextStreak),
  };
}

export function getDailyOverview(): DailyOverview {
  return toOverview(normalizeState(getTodayKey()));
}

export function recordDailyPracticeStep(): {
  overview: DailyOverview;
  newlyCompletedLabels: string[];
} {
  const today = getTodayKey();
  const base = normalizeState(today);
  const before = toOverview(base);
  const prevDone = new Set(before.missions.filter((m) => m.done).map((m) => m.id));

  let state = bumpStreak(base, today);
  const nextProgress = { ...state.progress };
  for (const def of getMissionsByIds(state.missionIds)) {
    if (def.kind === 'dojo' || def.kind === 'dunk') {
      nextProgress[def.id] = (Number(nextProgress[def.id]) || 0) + 1;
    }
  }
  state = { ...state, progress: nextProgress };
  const after = toOverview(state);
  if (after.completedCount === after.totalCount && !state.completedDates.includes(today)) {
    state.completedDates = [...state.completedDates, today].slice(-30);
  }
  writeStorageJson(STORAGE_KEYS.daily, state);

  const newlyCompletedLabels = after.missions
    .filter((m) => m.done && !prevDone.has(m.id))
    .map((m) => m.label);

  return { overview: after, newlyCompletedLabels };
}

export function recordDailyMatch(match: {
  isPractice: boolean;
  burnOk: number;
  resOk: number;
  okCount: number;
  goldOk: number;
  maxCombo: number;
}): {
  overview: DailyOverview;
  newlyCompletedLabels: string[];
} {
  const today = getTodayKey();
  const base = normalizeState(today);
  const before = toOverview(base);
  const prevDone = new Set(before.missions.filter((m) => m.done).map((m) => m.id));

  let state = bumpStreak(base, today);
  const nextProgress = { ...state.progress };
  for (const def of getMissionsByIds(state.missionIds)) {
    const cur = Number(nextProgress[def.id]) || 0;
    if (def.kind === 'play' && !match.isPractice) {
      nextProgress[def.id] = cur + 1;
    } else if (def.kind === 'dunk' && !match.isPractice) {
      nextProgress[def.id] = cur + match.okCount;
    } else if (def.kind === 'burn' && !match.isPractice) {
      nextProgress[def.id] = cur + match.burnOk;
    } else if (def.kind === 'res' && !match.isPractice) {
      nextProgress[def.id] = cur + match.resOk;
    } else if (def.kind === 'gold' && !match.isPractice) {
      nextProgress[def.id] = cur + match.goldOk;
    } else if (def.kind === 'combo') {
      nextProgress[def.id] = Math.max(cur, match.maxCombo);
    }
  }
  state = { ...state, progress: nextProgress };
  const after = toOverview(state);
  if (after.completedCount === after.totalCount && !state.completedDates.includes(today)) {
    state.completedDates = [...state.completedDates, today].slice(-30);
  }
  writeStorageJson(STORAGE_KEYS.daily, state);

  const newlyCompletedLabels = after.missions
    .filter((m) => m.done && !prevDone.has(m.id))
    .map((m) => m.label);

  return { overview: after, newlyCompletedLabels };
}
