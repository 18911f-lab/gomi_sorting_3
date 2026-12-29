import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { GameMode, GameSummary } from './types';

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

export function getLocalTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isScoreMode(mode: GameMode): mode is ScoreMode {
  return (SCORE_MODES as readonly string[]).includes(mode);
}

function makeScoreId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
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

// Lightweight 30s memory cache to keep free-tier Firestore reads minimal
const CACHE_TTL_MS = 30_000;
const cache = new Map<string, { at: number; items: LeaderboardEntry[] }>();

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
  const dateKey = mode === 'daily' ? (options?.dateKey ?? getLocalTodayDateKey()) : 'all';
  const cacheKey = `${mode}:${dateKey}`;
  const now = Date.now();

  if (!options?.force) {
    const cached = cache.get(cacheKey);
    if (cached && now - cached.at < CACHE_TTL_MS) {
      return cached.items.slice(0, topN);
    }
  }

  const path = 'scores';
  try {
    let snap;
    if (mode === 'daily') {
      try {
        const q = query(
          collection(db, path),
          where('mode', '==', 'daily'),
          where('dateKey', '==', dateKey),
          limit(100),
        );
        snap = await getDocs(q);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('failed-precondition') || msg.includes('index')) {
          const fallbackQ = query(
            collection(db, path),
            where('mode', '==', 'daily'),
            limit(100),
          );
          snap = await getDocs(fallbackQ);
        } else {
          throw err;
        }
      }
    } else {
      const q = query(
        collection(db, path),
        where('mode', '==', mode),
        limit(100),
      );
      snap = await getDocs(q);
    }

    const items = snap.docs
      .map((d) => mapDocToEntry(d.id, d.data() as Record<string, unknown>))
      .filter((entry): entry is LeaderboardEntry => {
        if (!entry) return false;
        if (mode === 'daily' && entry.dateKey !== dateKey) return false;
        return true;
      })
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.createdAtMs - b.createdAtMs));

    cache.set(cacheKey, { at: now, items });
    return items.slice(0, topN);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

let lastSubmitAtMs = 0;

export async function submitLeaderboardScore(
  input: SubmitScoreInput,
): Promise<{ id: string; estimatedRank: number }> {
  const now = Date.now();
  if (now - lastSubmitAtMs < SCORE_COOLDOWN_MS) {
    const waitSec = Math.ceil((SCORE_COOLDOWN_MS - (now - lastSubmitAtMs)) / 1000);
    throw new Error(`あと${waitSec}秒ほど待ってから登録してください`);
  }

  const cleanName = input.playerName.trim().slice(0, SCORE_NAME_MAX_LEN);
  if (cleanName.length < SCORE_NAME_MIN_LEN || !/\S/.test(cleanName)) {
    throw new Error('ニックネームを入力してください');
  }

  const mode: ScoreMode = SCORE_MODES.includes(input.mode) ? input.mode : 'standard';
  const rawDate = input.dateKey ?? getLocalTodayDateKey();
  const dateKey = SCORE_DATE_PATTERN.test(rawDate) ? rawDate : getLocalTodayDateKey();
  const score = Math.max(0, Math.min(SCORE_MAX, Math.round(input.score)));
  const rank: GameSummary['rank'] = SCORE_RANKS.includes(input.rank) ? input.rank : 'C';
  const maxCombo = Math.max(0, Math.min(SCORE_COMBO_MAX, Math.round(input.maxCombo)));
  const accuracy = Math.max(0, Math.min(SCORE_ACCURACY_MAX, Math.round(input.accuracy)));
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
    lastSubmitAtMs = Date.now();
    clearLeaderboardCache(mode);
    const updated = await fetchLeaderboard(mode, { dateKey, topN: 50, force: true });
    const idx = updated.findIndex((entry) => entry.id === scoreId);
    return { id: scoreId, estimatedRank: idx >= 0 ? idx + 1 : updated.length + 1 };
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
