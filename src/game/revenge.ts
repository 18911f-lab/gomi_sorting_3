import { HARD_TRASH_KINDS, type TrashKind } from './types';
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from './storage';

export interface RevengeEntryRaw {
  id: string;
  count: number;
  lastMissedAt: number;
}

export interface RevengeItem {
  kind: TrashKind;
  count: number;
  lastMissedAt: number;
}

const MAX_REVENGE_ITEMS = 60;

function loadRawMap(): Record<string, RevengeEntryRaw> {
  const raw = readStorageJson<Record<string, RevengeEntryRaw>>(STORAGE_KEYS.revengeMissed);
  if (!raw || typeof raw !== 'object') return {};
  const map: Record<string, RevengeEntryRaw> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!v || typeof v !== 'object') continue;
    const id = typeof v.id === 'string' ? v.id : k;
    const count = Math.max(1, Math.round(Number(v.count) || 1));
    const lastMissedAt = Math.max(0, Number(v.lastMissedAt) || 0);
    if (HARD_TRASH_KINDS.some((kind) => kind.id === id)) {
      map[id] = { id, count, lastMissedAt };
    }
  }
  return map;
}

function saveRawMap(map: Record<string, RevengeEntryRaw>): void {
  const entries = Object.values(map)
    .sort((a, b) => (b.lastMissedAt !== a.lastMissedAt ? b.lastMissedAt - a.lastMissedAt : b.count - a.count))
    .slice(0, MAX_REVENGE_ITEMS);
  const pruned: Record<string, RevengeEntryRaw> = {};
  for (const e of entries) {
    pruned[e.id] = e;
  }
  writeStorageJson(STORAGE_KEYS.revengeMissed, pruned);
}

export function loadRevengeItems(): RevengeItem[] {
  const map = loadRawMap();
  return Object.values(map)
    .map((entry) => {
      const kind = HARD_TRASH_KINDS.find((k) => k.id === entry.id);
      if (!kind) return null;
      return { kind, count: entry.count, lastMissedAt: entry.lastMissedAt };
    })
    .filter((x): x is RevengeItem => x !== null)
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : b.lastMissedAt - a.lastMissedAt));
}

export function getRevengeCount(): number {
  return loadRevengeItems().length;
}

export function recordRevengeMiss(itemId: string): void {
  if (!HARD_TRASH_KINDS.some((k) => k.id === itemId)) return;
  const map = loadRawMap();
  const prev = map[itemId];
  map[itemId] = {
    id: itemId,
    count: (prev?.count ?? 0) + 1,
    lastMissedAt: Date.now(),
  };
  saveRawMap(map);
}

export function recordRevengeClear(itemId: string): void {
  const map = loadRawMap();
  if (!(itemId in map)) return;
  delete map[itemId];
  saveRawMap(map);
}

export function clearRevengeItems(): void {
  writeStorageJson(STORAGE_KEYS.revengeMissed, {});
}
