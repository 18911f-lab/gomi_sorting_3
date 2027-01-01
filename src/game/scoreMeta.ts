import { formatJstDateKey } from './daily';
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
