import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatJstDateKey } from './daily';
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from './storage';
import { calcRank, type GameMode, type GameSummary } from './types';

export const SCORE_MODES = ['standard', 'hard', 'blitz', 'daily'] as const;
export type ScoreMode = (typeof SCORE_MODES)[number];

export const SCORE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const SCORE_NAME_MIN_LEN = 1;
export const SCORE_NAME_MAX_LEN = 16;
export const SCORE_MAX = 50_000;
export const SCORE_COMBO_MAX = 200;
export const SCORE_ACCURACY_MAX = 100;
export const SCORE_RANKS = ['S+', 'S', 'A', 'B', 'C'] as const;
export const SCORE_UID_PATTERN = /^(|[a-zA-Z0-9_-]+)$/;
export const SCORE_PRESET_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const SCORE_COOLDOWN_MS = 20_000;

export interface LeaderboardEntry {
  id: string;
  mode: ScoreMode;
  dateKey: string;
  playerName: string;
  score: number;
  rank: GameSummary['rank'];
  maxCombo: number;
  accuracy: number;
  catPresetId: string;
  ownerUid: string;
  createdAtMs: number;
}

export interface SubmitScoreInput {
  mode: ScoreMode;
  playerName: string;
  score: number;
  rank: GameSummary['rank'];
  maxCombo: number;
  accuracy: number;
  catPresetId: string;
  dateKey?: string;
}

export function getJstTodayDateKey(now: Date | number = Date.now()): string {
  return formatJstDateKey(now);
}

/** @deprecated Use getJstTodayDateKey() so all players share the JST daily board. */
export function getLocalTodayDateKey(now = new Date()): string {
  return formatJstDateKey(now);
}

export function isScoreMode(mode: GameMode): mode is ScoreMode {
  return (SCORE_MODES as readonly string[]).includes(mode);
}

function makeScoreId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `scr_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

function mapDocToEntry(id: string, data: Record<string, unknown>): LeaderboardEntry | null {
  const mode = String(data.mode ?? '');
  if (!(SCORE_MODES as readonly string[]).includes(mode)) return null;
  const rank = String(data.rank ?? 'C');
  const validRank: GameSummary['rank'] = (SCORE_RANKS as readonly string[]).includes(rank)
    ? (rank as GameSummary['rank'])
    : 'C';
  const rawCreated = data.createdAt as Timestamp | undefined;
  const createdAtMs =
    rawCreated && typeof rawCreated.toMillis === 'function' ? rawCreated.toMillis() : 0;

  return {
    id,
    mode: mode as ScoreMode,
    dateKey: typeof data.dateKey === 'string' ? data.dateKey : '',
    playerName: typeof data.playerName === 'string' ? data.playerName : 'ねこ選手',
    score: Math.max(0, Math.round(Number(data.score) || 0)),
    rank: validRank,
    maxCombo: Math.max(0, Math.round(Number(data.maxCombo) || 0)),
    accuracy: Math.max(0, Math.min(100, Math.round(Number(data.accuracy) || 0))),
    catPresetId: typeof data.catPresetId === 'string' ? data.catPresetId : 'calico',
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    createdAtMs,
  };
}

// 60s memory cache + in-flight deduplication to minimize free-tier Firestore reads
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { at: number; fetchedLimit: number; items: LeaderboardEntry[] }>();
const inFlight = new Map<string, Promise<LeaderboardEntry[]>>();
const warnedIndexFallbacks = new Set<string>();

function isIndexMissingError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return code === 'failed-precondition' || msg.includes('failed-precondition') || msg.includes('index');
}

function warnIndexFallbackOnce(key: string, detail: string): void {
  if (warnedIndexFallbacks.has(key)) return;
  warnedIndexFallbacks.add(key);
  console.warn(`[Leaderboard] Falling back without composite index (${detail}).`);
}

export function clearLeaderboardCache(mode?: ScoreMode): void {
  if (!mode) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.startsWith(`${mode}:`)) cache.delete(key);
  }
}

export async function fetchLeaderboard(
  mode: ScoreMode,
  options?: { dateKey?: string; topN?: number; force?: boolean },
): Promise<LeaderboardEntry[]> {
  const topN = Math.max(1, Math.min(50, options?.topN ?? 10));
  const dateKey = mode === 'daily' ? (options?.dateKey ?? getJstTodayDateKey()) : 'all';
  const cacheKey = `${mode}:${dateKey}`;
  const reqKey = `${cacheKey}:${topN}`;
  const now = Date.now();

  if (!options?.force) {
    const cached = cache.get(cacheKey);
    if (cached && now - cached.at < CACHE_TTL_MS && cached.fetchedLimit >= topN) {
      return cached.items.slice(0, topN);
    }
    const existing = inFlight.get(reqKey);
    if (existing) {
      return existing;
    }
  }

  const task = (async (): Promise<LeaderboardEntry[]> => {
    const path = 'scores';
    const scoresRef = collection(db, path);
    try {
      let snap;
      if (mode === 'daily') {
        try {
          snap = await getDocs(
            query(
              scoresRef,
              where('mode', '==', 'daily'),
              where('dateKey', '==', dateKey),
              orderBy('score', 'desc'),
              limit(topN),
            ),
          );
        } catch (err) {
          if (!isIndexMissingError(err)) throw err;
          warnIndexFallbackOnce('daily_date_score', 'daily + dateKey + score DESC');
          try {
            snap = await getDocs(
              query(scoresRef, where('mode', '==', 'daily'), orderBy('score', 'desc'), limit(100)),
            );
          } catch (err2) {
            if (!isIndexMissingError(err2)) throw err2;
            warnIndexFallbackOnce('daily_score', 'daily + score DESC');
            try {
              snap = await getDocs(
                query(
                  scoresRef,
                  where('mode', '==', 'daily'),
                  where('dateKey', '==', dateKey),
                  limit(100),
                ),
              );
            } catch (err3) {
              if (!isIndexMissingError(err3)) throw err3;
              warnIndexFallbackOnce('daily_date', 'daily + dateKey');
              snap = await getDocs(query(scoresRef, where('mode', '==', 'daily'), limit(100)));
            }
          }
        }
      } else {
        try {
          snap = await getDocs(
            query(scoresRef, where('mode', '==', mode), orderBy('score', 'desc'), limit(topN)),
          );
        } catch (err) {
          if (!isIndexMissingError(err)) throw err;
          warnIndexFallbackOnce(`${mode}_score`, `${mode} + score DESC`);
          snap = await getDocs(query(scoresRef, where('mode', '==', mode), limit(100)));
        }
      }

      const items = snap.docs
        .map((d) => mapDocToEntry(d.id, d.data() as Record<string, unknown>))
        .filter((entry): entry is LeaderboardEntry => {
          if (!entry) return false;
          if (mode === 'daily' && entry.dateKey !== dateKey) return false;
          return true;
        })
        .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.createdAtMs - b.createdAtMs));

      cache.set(cacheKey, { at: Date.now(), fetchedLimit: topN, items });
      return items.slice(0, topN);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  })();

  if (!options?.force) {
    inFlight.set(reqKey, task);
  }
  try {
    return await task;
  } finally {
    if (inFlight.get(reqKey) === task) {
      inFlight.delete(reqKey);
    }
  }
}

async function estimateRankViaCount(
  mode: ScoreMode,
  dateKey: string,
  score: number,
  scoreId: string,
): Promise<number> {
  const scoresRef = collection(db, 'scores');
  try {
    const rankQuery =
      mode === 'daily'
        ? query(
            scoresRef,
            where('mode', '==', 'daily'),
            where('dateKey', '==', dateKey),
            where('score', '>', score),
          )
        : query(scoresRef, where('mode', '==', mode), where('score', '>', score));
    const snap = await getCountFromServer(rankQuery);
    return Math.max(1, snap.data().count + 1);
  } catch (err) {
    if (!isIndexMissingError(err)) {
      console.warn('[Leaderboard] Count aggregation failed; estimating via Top 10 list.');
    } else {
      warnIndexFallbackOnce(`${mode}_rank_count`, `${mode} rank count aggregation`);
    }
    const top = await fetchLeaderboard(mode, { dateKey, topN: 10, force: true });
    const idx = top.findIndex((entry) => entry.id === scoreId);
    if (idx >= 0) return idx + 1;
    const higherCount = top.filter((entry) => entry.score > score).length;
    return higherCount + 1;
  }
}

let lastSubmitAtMs = 0;

function readLastScoreSubmitAtMs(): number {
  const stored = readStorageJson<{ lastSentAt?: number }>(STORAGE_KEYS.scoreRateLimit);
  const fromStorage = typeof stored?.lastSentAt === 'number' && Number.isFinite(stored.lastSentAt)
    ? stored.lastSentAt
    : 0;
  return Math.max(lastSubmitAtMs, fromStorage);
}

function recordScoreSubmitted(now: number): void {
  lastSubmitAtMs = now;
  writeStorageJson(STORAGE_KEYS.scoreRateLimit, { lastSentAt: now });
}

export async function submitLeaderboardScore(
  input: SubmitScoreInput,
): Promise<{ id: string; estimatedRank: number }> {
  const now = Date.now();
  const prevSubmitAt = readLastScoreSubmitAtMs();
  const elapsed = Math.max(0, now - prevSubmitAt);
  if (prevSubmitAt > 0 && elapsed < SCORE_COOLDOWN_MS) {
    const waitSec = Math.ceil((SCORE_COOLDOWN_MS - elapsed) / 1000);
    throw new Error(`あと${waitSec}秒ほど待ってから登録してください`);
  }

  const cleanName = input.playerName.trim().slice(0, SCORE_NAME_MAX_LEN);
  if (cleanName.length < SCORE_NAME_MIN_LEN || !/\S/.test(cleanName)) {
    throw new Error('ニックネームを入力してください');
  }

  const mode: ScoreMode = SCORE_MODES.includes(input.mode) ? input.mode : 'standard';
  const rawDate = input.dateKey ?? getJstTodayDateKey();
  const dateKey = SCORE_DATE_PATTERN.test(rawDate) ? rawDate : getJstTodayDateKey();
  const score = Math.max(0, Math.min(SCORE_MAX, Math.round(input.score)));
  const rank: GameSummary['rank'] = calcRank(score, mode);
  const maxComboRaw = Math.max(0, Math.min(SCORE_COMBO_MAX, Math.round(input.maxCombo)));
  const accuracy = Math.max(0, Math.min(SCORE_ACCURACY_MAX, Math.round(input.accuracy)));
  const maxCombo = score === 0 ? 0 : maxComboRaw;
  const safePreset = SCORE_PRESET_PATTERN.test(input.catPresetId)
    ? input.catPresetId.slice(0, 24)
    : 'calico';

  const rawUid = auth.currentUser?.uid ?? '';
  const ownerUid = SCORE_UID_PATTERN.test(rawUid) && rawUid.length <= 128 ? rawUid : '';

  const scoreId = makeScoreId();
  const path = `scores/${scoreId}`;
  try {
    await setDoc(doc(db, 'scores', scoreId), {
      mode,
      dateKey,
      playerName: cleanName,
      score,
      rank,
      maxCombo,
      accuracy,
      catPresetId: safePreset,
      ownerUid,
      createdAt: serverTimestamp(),
    });
    recordScoreSubmitted(Date.now());
    clearLeaderboardCache(mode);
    const estimatedRank = await estimateRankViaCount(mode, dateKey, score, scoreId);
    return { id: scoreId, estimatedRank };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteLeaderboardScore(scoreId: string, mode: ScoreMode): Promise<void> {
  const path = `scores/${scoreId}`;
  try {
    await deleteDoc(doc(db, 'scores', scoreId));
    clearLeaderboardCache(mode);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
