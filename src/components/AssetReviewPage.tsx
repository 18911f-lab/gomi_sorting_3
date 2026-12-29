import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Flame,
  Hexagon,
  Layers,
  Link2,
  Package,
  Recycle,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { createTrashModel } from '../game/models';
import { SHIBUYA_HARD_TRASH_KINDS } from '../game/shibuyaData';
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from '../game/storage';
import { resolveTrashAsset } from '../game/trashAssets';
import { CATEGORY_META, type TrashCategory, type TrashKind } from '../game/types';
import { TrashModel3DViewer } from './TrashModel3DViewer';

interface AssetReviewPageProps {
  onExit: () => void;
}

type ReviewStatus = 'ok' | 'fix';
interface ReviewEntry {
  status?: ReviewStatus;
  note?: string;
}
type ReviewMap = Record<string, ReviewEntry>;
type ViewMode = 'items' | 'models';
type CatFilter = 'all' | TrashCategory;

interface AssetRecord {
  key: string;
  kind: TrashKind;
  modelId: string;
  spriteUrl: string | null;
  isOverridden: boolean;
  sharedKinds: TrashKind[];
}

function disposeThreeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material?.dispose();
      }
    }
  });
}

function CategoryGlyph({ category, className = 'w-3.5 h-3.5' }: { category: TrashCategory; className?: string }) {
  if (category === 'burn') return <Flame className={`${className} text-red-400`} aria-hidden="true" />;
  if (category === 'res') return <Recycle className={`${className} text-emerald-400`} aria-hidden="true" />;
  if (category === 'nonburn') return <Hexagon className={`${className} text-sky-400`} aria-hidden="true" />;
  return <Package className={`${className} text-amber-300`} aria-hidden="true" />;
}

const CAT_BADGE_CLASSES: Record<TrashCategory, string> = {
  burn: 'bg-red-500/15 border-red-400/40 text-red-300',
  res: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
  nonburn: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
  other: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
};

const ALL_RECORDS: AssetRecord[] = (() => {
  const byModel = new Map<string, TrashKind[]>();
  for (const kind of SHIBUYA_HARD_TRASH_KINDS) {
    const resolved = resolveTrashAsset(kind);
    const list = byModel.get(resolved.modelId) ?? [];
    list.push(kind);
    byModel.set(resolved.modelId, list);
  }
  return SHIBUYA_HARD_TRASH_KINDS.map((kind) => {
    const resolved = resolveTrashAsset(kind);
    return {
      key: kind.id,
      kind,
      modelId: resolved.modelId,
      spriteUrl: resolved.spriteUrl,
      isOverridden: resolved.isOverridden,
      sharedKinds: byModel.get(resolved.modelId) ?? [kind],
    };
  });
})();

const UNIQUE_MODEL_RECORDS: AssetRecord[] = (() => {
  const seen = new Set<string>();
  const list: AssetRecord[] = [];
  for (const rec of ALL_RECORDS) {
    if (seen.has(rec.modelId)) continue;
    seen.add(rec.modelId);
    list.push(rec);
  }
  return list;
})();

const UNIQUE_MODEL_IDS = UNIQUE_MODEL_RECORDS.map((r) => r.modelId);

function loadReviews(): ReviewMap {
  const parsed = readStorageJson<ReviewMap>(STORAGE_KEYS.assetReview);
  if (!parsed) return {};
  const clean: ReviewMap = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (!v || typeof v !== 'object') continue;
    const entry: ReviewEntry = {};
    if (v.status === 'ok' || v.status === 'fix') entry.status = v.status;
    if (typeof v.note === 'string' && v.note.length > 0) entry.note = v.note;
    if (entry.status || entry.note) clean[k] = entry;
  }
  return clean;
}

export function AssetReviewPage({ onExit }: AssetReviewPageProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('models');
  const [catFilter, setCatFilter] = useState<CatFilter>('all');
  const [sharedOnly, setSharedOnly] = useState(false);
  const [fixOnly, setFixOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [reviews, setReviews] = useState<ReviewMap>(() => loadReviews());
  const [selectedKey, setSelectedKey] = useState<string>(() => UNIQUE_MODEL_RECORDS[0]?.key ?? '');
  const [resetSignal, setResetSignal] = useState(0);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [thumbProgress, setThumbProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: UNIQUE_MODEL_IDS.length,
  });
  const [thumbFailed, setThumbFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(toastTimerRef.current);
  }, []);

  // Generate 3D thumbnails with ONE offscreen WebGLRenderer in small chunks
  useEffect(() => {
    let cancelled = false;
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'default',
      });
    } catch {
      setThumbFailed(true);
      return;
    }

    const size = 192;
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.45, 2.75);
    camera.lookAt(0, -0.02, 0);

    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x1e293b, 1.25);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.9);
    keyLight.position.set(3.8, 5.2, 4.4);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-4.0, 2.4, -3.6);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let idx = 0;
    let rafId = 0;
    const total = UNIQUE_MODEL_IDS.length;
    const pending: Record<string, string> = {};

    const step = () => {
      if (cancelled || !renderer) return;
      const batchEnd = Math.min(idx + 5, total);
      while (idx < batchEnd) {
        const modelId = UNIQUE_MODEL_IDS[idx++];
        const visual = createTrashModel(modelId, false, false, null);
        const holder = new THREE.Group();
        holder.add(visual.group);

        const box = new THREE.Box3().setFromObject(visual.group);
        const bSize = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(bSize);
        box.getCenter(center);
        const maxDim = Math.max(bSize.x, bSize.y, bSize.z, 0.25);
        visual.group.position.set(-center.x, -center.y, -center.z);
        holder.scale.setScalar(1.48 / maxDim);
        holder.rotation.set(0.24, 0.56, 0);

        pivot.add(holder);
        renderer.render(scene, camera);
        try {
          pending[modelId] = renderer.domElement.toDataURL('image/png');
        } catch {
          // ignore dataURL failure
        }
        pivot.remove(holder);
        disposeThreeGroup(holder);
      }

      if (Object.keys(pending).length > 0) {
        const chunk = { ...pending };
        for (const k of Object.keys(pending)) delete pending[k];
        setThumbs((prev) => ({ ...prev, ...chunk }));
      }
      setThumbProgress({ done: idx, total });

      if (idx < total) {
        rafId = requestAnimationFrame(step);
      } else {
        renderer.dispose();
        renderer = null;
      }
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
    };
  }, []);

  const updateReview = useCallback((key: string, patch: Partial<ReviewEntry>) => {
    setReviews((prev) => {
      const next: ReviewMap = { ...prev };
      const cur = next[key] ?? {};
      const updated: ReviewEntry = { ...cur, ...patch };
      if (!updated.status) delete updated.status;
      if (!updated.note || updated.note.trim() === '') delete updated.note;
      if (!updated.status && !updated.note) {
        delete next[key];
      } else {
        next[key] = updated;
      }
      writeStorageJson(STORAGE_KEYS.assetReview, next);
      return next;
    });
  }, []);

  const clearAllReviews = useCallback(() => {
    setReviews({});
    writeStorageJson(STORAGE_KEYS.assetReview, {});
    showToast('レビュー印をリセットしました');
  }, [showToast]);

  const baseRecords = viewMode === 'models' ? UNIQUE_MODEL_RECORDS : ALL_RECORDS;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseRecords.filter((rec) => {
      if (catFilter !== 'all') {
        if (viewMode === 'models') {
          if (!rec.sharedKinds.some((k) => k.category === catFilter)) return false;
        } else if (rec.kind.category !== catFilter) {
          return false;
        }
      }
      if (sharedOnly && rec.sharedKinds.length < 2) return false;
      if (fixOnly) {
        const isFix =
          viewMode === 'models'
            ? rec.sharedKinds.some((k) => reviews[k.id]?.status === 'fix')
            : reviews[rec.key]?.status === 'fix';
        if (!isFix) return false;
      }
      if (q) {
        const hay = [
          rec.modelId,
          rec.kind.id,
          rec.kind.name,
          rec.kind.officialCategory,
          ...rec.sharedKinds.map((k) => `${k.name} ${k.id}`),
          reviews[rec.key]?.note ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [baseRecords, catFilter, sharedOnly, fixOnly, query, viewMode, reviews]);

  const selectedIndex = useMemo(
    () => filtered.findIndex((r) => r.key === selectedKey),
    [filtered, selectedKey],
  );

  const selectedRecord =
    (selectedIndex >= 0 ? filtered[selectedIndex] : null) ??
    ALL_RECORDS.find((r) => r.key === selectedKey) ??
    filtered[0] ??
    ALL_RECORDS[0];

  const handleStep = useCallback(
    (delta: number) => {
      if (filtered.length === 0) return;
      const baseIdx = filtered.findIndex((r) => r.key === selectedRecord.key);
      const nextIdx = baseIdx < 0 ? 0 : (baseIdx + delta + filtered.length) % filtered.length;
      setSelectedKey(filtered[nextIdx].key);
    },
    [filtered, selectedRecord.key],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStep(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStep(-1);
      } else if (e.key === '1') {
        updateReview(selectedRecord.key, { status: 'ok' });
      } else if (e.key === '2') {
        updateReview(selectedRecord.key, { status: 'fix' });
      } else if (e.key === '0') {
        updateReview(selectedRecord.key, { status: undefined });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleStep, selectedRecord.key, updateReview]);

  const stats = useMemo(() => {
    let ok = 0;
    let fix = 0;
    let notes = 0;
    for (const r of ALL_RECORDS) {
      const e = reviews[r.key];
      if (!e) continue;
      if (e.status === 'ok') ok++;
      if (e.status === 'fix') fix++;
      if (e.note?.trim()) notes++;
    }
    const sharedModels = UNIQUE_MODEL_RECORDS.filter((r) => r.sharedKinds.length >= 2).length;
    return { ok, fix, notes, sharedModels };
  }, [reviews]);

  const copyShareUrl = useCallback(async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'assets');
      await navigator.clipboard.writeText(url.toString());
      showToast('レビュー用URLをコピーしました');
    } catch {
      showToast('URLのコピーに失敗しました');
    }
  }, [showToast]);

  const copyReport = useCallback(async () => {
    const flagged = ALL_RECORDS.filter((r) => {
      const e = reviews[r.key];
      return e?.status === 'fix' || Boolean(e?.note?.trim());
    });
    const lines: string[] = [
      '## 3Dアセットレビュー結果',
      `- 確認済(OK): ${stats.ok} / ${ALL_RECORDS.length}`,
      `- 要修正: ${stats.fix}件`,
      '',
    ];
    if (flagged.length === 0) {
      lines.push('指摘項目はまだありません。');
    } else {
      for (const r of flagged) {
        const e = reviews[r.key];
        const tag = e?.status === 'fix' ? '[要修正]' : e?.status === 'ok' ? '[OK]' : '[メモ]';
        const note = e?.note?.trim() ? ` — ${e.note.trim()}` : '';
        lines.push(`- ${tag} ${r.kind.name} (\`${r.kind.id}\` / model: \`${r.modelId}\`)${note}`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('レビュー結果をコピーしました');
    } catch {
      showToast('コピーに失敗しました');
    }
  }, [reviews, stats.fix, stats.ok, showToast]);

  const selectedReview = reviews[selectedRecord.key] ?? {};
  const selectedMeta = CATEGORY_META[selectedRecord.kind.category];

  return (
    <div className="fixed inset-0 flex flex-col bg-[#08111a] text-slate-100 overflow-hidden select-text">
      {/* Top Header */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-3 border-b border-white/10 bg-[#0d1c2b]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-100 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ゲームへ戻る</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Box className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-white leading-tight truncate">
                3Dアセットレビュー
              </h1>
              <div className="text-[11px] text-slate-300/80 flex items-center gap-2">
                <span>
                  {UNIQUE_MODEL_IDS.length}モデル / {ALL_RECORDS.length}品目
                </span>
                <span className="hidden sm:inline text-emerald-300">OK {stats.ok}</span>
                <span className="hidden sm:inline text-rose-300">要修正 {stats.fix}</span>
                {thumbProgress.done < thumbProgress.total && !thumbFailed && (
                  <span className="text-sky-300">
                    サムネ生成中 {thumbProgress.done}/{thumbProgress.total}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={copyShareUrl}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-100 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span className="hidden sm:inline">共有URL</span>
          </button>
          <button
            type="button"
            onClick={copyReport}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-bold text-amber-200 cursor-pointer"
          >
            <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>指摘リストをコピー</span>
          </button>
          {(stats.ok > 0 || stats.fix > 0 || stats.notes > 0) && (
            <button
              type="button"
              onClick={clearAllReviews}
              title="レビュー印をリセット"
              aria-label="レビュー印をリセット"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-rose-950 border border-white/10 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* Main Split Layout */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left: Filter Bar + Thumbnail Grid */}
        <section className="flex-1 min-h-0 flex flex-col border-b lg:border-b-0 lg:border-r border-white/10">
          {/* Controls */}
          <div className="shrink-0 p-3 sm:px-4 space-y-2 border-b border-white/10 bg-[#0a1724]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="品目名・モデルID・メモで検索"
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="検索をクリア"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex rounded-lg overflow-hidden border border-white/15 bg-slate-900 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setViewMode('models')}
                  className={`px-2.5 py-1.5 cursor-pointer ${
                    viewMode === 'models' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  モデル別 ({UNIQUE_MODEL_IDS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('items')}
                  className={`px-2.5 py-1.5 cursor-pointer ${
                    viewMode === 'items' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  品目別 ({ALL_RECORDS.length})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'すべて'],
                  ['burn', '可燃'],
                  ['res', '資源'],
                  ['nonburn', '不燃'],
                  ['other', '粗大/他'],
                ] as Array<[CatFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCatFilter(key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold border cursor-pointer ${
                    catFilter === key
                      ? 'bg-slate-100 text-slate-950 border-white'
                      : 'bg-slate-900/80 text-slate-300 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setSharedOnly((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                  sharedOnly
                    ? 'bg-violet-500/30 border-violet-400/70 text-violet-100'
                    : 'bg-slate-900/80 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3 h-3" aria-hidden="true" />
                <span>共用のみ ({stats.sharedModels})</span>
              </button>

              <button
                type="button"
                onClick={() => setFixOnly((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                  fixOnly
                    ? 'bg-rose-500/30 border-rose-400/70 text-rose-100'
                    : 'bg-slate-900/80 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                <span>要修正 ({stats.fix})</span>
              </button>

              <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
                {filtered.length}件表示
              </span>
            </div>
          </div>

          {/* Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
            {filtered.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-sm text-slate-400">
                条件に一致するアセットがありません
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                {filtered.map((rec) => {
                  const isSelected = rec.key === selectedRecord.key;
                  const entry = reviews[rec.key];
                  const thumb = thumbs[rec.modelId];
                  const sharedCount = rec.sharedKinds.length;
                  return (
                    <button
                      key={rec.key}
                      type="button"
                      onClick={() => setSelectedKey(rec.key)}
                      className={`group relative flex flex-col rounded-xl border p-2 text-left transition cursor-pointer ${
                        isSelected
                          ? 'bg-amber-400/12 border-amber-400 ring-1 ring-amber-400/60'
                          : 'bg-[#0d1c2b] border-white/10 hover:border-white/30 hover:bg-[#112438]'
                      }`}
                    >
                      {/* Top badges */}
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="flex items-center gap-1 min-w-0">
                          <CategoryGlyph category={rec.kind.category} className="w-3 h-3 shrink-0" />
                          <span className="text-[10px] font-mono text-slate-400 truncate">
                            {rec.modelId}
                          </span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {sharedCount >= 2 && (
                            <span className="px-1 py-0.5 rounded bg-violet-500/25 text-[9px] font-bold text-violet-200 tabular-nums">
                              ×{sharedCount}
                            </span>
                          )}
                          {entry?.status === 'ok' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-label="OK" />
                          )}
                          {entry?.status === 'fix' && (
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" aria-label="要修正" />
                          )}
                        </div>
                      </div>

                      {/* Thumbnail */}
                      <div className="relative aspect-square w-full rounded-lg bg-[#08131f] flex items-center justify-center overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={rec.kind.name}
                            className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                          />
                        ) : thumbFailed ? (
                          <CategoryGlyph category={rec.kind.category} className="w-8 h-8 opacity-60" />
                        ) : (
                          <div className="w-5 h-5 rounded-full border-2 border-white/15 border-t-amber-400 animate-spin" />
                        )}
                      </div>

                      {/* Label */}
                      <div className="mt-1.5 text-[11px] font-bold text-slate-100 leading-tight line-clamp-2 min-h-[28px]">
                        {rec.kind.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right: Interactive 3D Inspector */}
        <aside className="lg:w-[390px] xl:w-[420px] shrink-0 max-h-[50vh] lg:max-h-none overflow-y-auto bg-[#0a1724] flex flex-col">
          {/* 3D Canvas Stage */}
          <div className="relative h-[220px] sm:h-[260px] lg:h-[290px] shrink-0 bg-gradient-to-b from-[#0f2236] to-[#08111a] border-b border-white/10">
            <TrashModel3DViewer
              modelId={selectedRecord.modelId}
              spriteUrl={selectedRecord.spriteUrl}
              accentHex={selectedMeta.hex}
              label={selectedRecord.kind.name}
              resetSignal={resetSignal}
              fallbackIcon={<CategoryGlyph category={selectedRecord.kind.category} className="w-8 h-8" />}
            />

            <button
              type="button"
              onClick={() => setResetSignal((n) => n + 1)}
              aria-label="角度をリセット"
              title="角度をリセット"
              className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
              <span className="px-2 py-0.5 rounded bg-slate-950/75 border border-white/10 text-[10px] font-mono text-slate-300">
                model: {selectedRecord.modelId}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950/75 border border-white/10 text-[10px] text-slate-300">
                ドラッグで回転
              </span>
            </div>
          </div>

          {/* Details & Review Controls */}
          <div className="p-4 space-y-3.5 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${CAT_BADGE_CLASSES[selectedRecord.kind.category]}`}
                  >
                    {selectedRecord.kind.officialCategory}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{selectedRecord.kind.id}</span>
                </div>
                <h2 className="text-lg font-black text-white leading-snug">{selectedRecord.kind.name}</h2>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="前のアセット"
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="次のアセット"
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {selectedRecord.kind.shortDesc && (
              <p className="text-xs text-slate-300 leading-relaxed">{selectedRecord.kind.shortDesc}</p>
            )}

            {/* Shared Items List */}
            {selectedRecord.sharedKinds.length >= 2 && (
              <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-2.5 space-y-1.5">
                <div className="text-[11px] font-bold text-violet-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>このモデルを共用中の品目（{selectedRecord.sharedKinds.length}件）</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRecord.sharedKinds.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        setViewMode('items');
                        setSelectedKey(k.id);
                      }}
                      className={`px-2 py-0.5 rounded-md border text-[11px] cursor-pointer ${
                        k.id === selectedRecord.key
                          ? 'bg-violet-400/30 border-violet-300 text-white font-bold'
                          : 'bg-slate-900/70 border-white/10 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {k.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Review Status Buttons */}
            <div className="space-y-2 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-bold text-slate-200">レビュー評価</span>
                <span>キー: ←/→ 移動 ・ 1 OK ・ 2 要修正 ・ 0 解除</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => updateReview(selectedRecord.key, { status: 'ok' })}
                  className={`py-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    selectedReview.status === 'ok'
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>OK</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateReview(selectedRecord.key, { status: 'fix' })}
                  className={`py-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    selectedReview.status === 'fix'
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>要修正</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateReview(selectedRecord.key, { status: undefined })}
                  className="py-2 rounded-lg border bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800 text-xs font-bold cursor-pointer"
                >
                  未確認
                </button>
              </div>

              <textarea
                value={selectedReview.note ?? ''}
                onChange={(e) => updateReview(selectedRecord.key, { note: e.target.value })}
                rows={3}
                placeholder="気になるところ（例: 色をもう少し明るく、取っ手を追加 など）"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>
          </div>
        </aside>
      </div>

      {/* Inline Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-900/95 border border-amber-400/50 text-xs font-bold text-amber-200 shadow-2xl flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
