import type { GameMode } from './types';

/**
 * Centralized registry of all browser localStorage keys.
 * Legacy key names are preserved intentionally so existing player save data remains compatible.
 */
export const STORAGE_KEYS = {
  catConfig: 'trashdunk_cat_config_v1',
  progress: 'trashdunk_progress_v1',
  codex: 'trashdunk_dojo_codex_v1',
  muted: 'trashdunk.muted',
  bgmMuted: 'trashdunk.bgmMuted',
  dojoPromptAnim: 'trashdunk.dojoPromptAnim',
  dojoScroll: 'trashdunk.dojoScroll',
  playerName: 'trashdunk.playerName',
  onboardingDone: 'trashdunk.onboardingDone',
  practiceTourDone: 'trashdunk.practiceTourDone',
  assetReview: 'trashdunk.assetReview_v1',
  daily: 'trashdunk.daily_v1',
  reports: 'trashdunk.reports_v1',
  reportRateLimit: 'trashdunk.reportRateLimit_v1',
  scoreRateLimit: 'trashdunk.scoreRateLimit_v1',
  revengeMissed: 'trashdunk.revengeMissed_v1',
  autoPickup: 'trashdunk.autoPickup',
  vibrate: 'trashdunk.vibrate',
  bestScoreLegacy: 'dunkBest',
  bestScoreByMode: (mode: GameMode) => `dunkBest_${mode}`,
} as const;

const BEST_SCORE_PREFIX = 'dunkBest_';

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStorageString(key: string): string | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorageString(key: string, value: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function readStorageJson<T>(key: string): Partial<T> | null {
  const raw = readStorageString(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<T>) : null;
  } catch {
    return null;
  }
}

export function writeStorageJson<T>(key: string, value: T): void {
  writeStorageString(key, JSON.stringify(value));
}

export function readStorageFlag(key: string, defaultValue: boolean): boolean {
  const raw = readStorageString(key);
  if (raw === null) return defaultValue;
  return defaultValue ? raw !== '0' : raw === '1';
}

export function writeStorageFlag(key: string, value: boolean): void {
  writeStorageString(key, value ? '1' : '0');
}

export function clearGameStorage(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const staticKeys = [
      STORAGE_KEYS.catConfig,
      STORAGE_KEYS.progress,
      STORAGE_KEYS.codex,
      STORAGE_KEYS.muted,
      STORAGE_KEYS.bgmMuted,
      STORAGE_KEYS.dojoPromptAnim,
      STORAGE_KEYS.dojoScroll,
      STORAGE_KEYS.playerName,
      STORAGE_KEYS.onboardingDone,
      STORAGE_KEYS.practiceTourDone,
      STORAGE_KEYS.assetReview,
      STORAGE_KEYS.daily,
      STORAGE_KEYS.reports,
      STORAGE_KEYS.revengeMissed,
      STORAGE_KEYS.autoPickup,
      STORAGE_KEYS.vibrate,
      STORAGE_KEYS.bestScoreLegacy,
    ];
    for (const key of staticKeys) {
      storage.removeItem(key);
    }
    const modeKeys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(BEST_SCORE_PREFIX)) modeKeys.push(k);
    }
    for (const key of modeKeys) {
      storage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}
