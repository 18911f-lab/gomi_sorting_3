import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Ban,
  BookOpen,
  Box,
  ChevronRight,
  Flame,
  Hexagon,
  MapPin,
  MessageSquareWarning,
  Package,
  Recycle,
  Ruler,
  Search,
  X,
} from 'lucide-react';
import {
  SHIBUYA_ALL_ITEMS,
  SHIBUYA_HARD_TRASH_KINDS,
  SHIBUYA_META,
  SHIBUYA_TRASH_KINDS,
} from '../game/shibuyaData';
import { TrashCardModal } from './TrashCardModal';

interface ShibuyaDictModalProps {
  onClose: () => void;
  onOpenAssetReview?: () => void;
  onOpenReport?: (itemName?: string) => void;
}

type FilterKey = 'all' | 'burn' | 'res' | 'nonburn' | 'bulky' | 'drop' | 'size30' | 'other';
type SortKey = 'category' | 'name';

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'すべて' },
  { key: 'burn', label: '可燃' },
  { key: 'res', label: '資源' },
  { key: 'nonburn', label: '不燃' },
  { key: 'bulky', label: '粗大' },
  { key: 'drop', label: '拠点回収' },
  { key: 'size30', label: '30cm基準' },
  { key: 'other', label: '収集外' },
];

const TWO_CHOICE_NAMES = new Set(SHIBUYA_TRASH_KINDS.map((k) => k.name));
const HARD_KIND_BY_NAME = new Map(SHIBUYA_HARD_TRASH_KINDS.map((k) => [k.name, k]));
const CATALOG_NUM_BY_ID = new Map(SHIBUYA_ALL_ITEMS.map((it, idx) => [it.id, idx + 1]));
const RULE_30_RE = /30\s*(?:cm|センチ)/i;
const STRICT_OVER_30_RE = /30\s*(?:cm|センチ)\s*超/i;

function is30cmRule(notes: string): boolean {
  return RULE_30_RE.test(notes);
}

function matchFilter(cat: string, notes: string, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'burn') return cat === '可燃ごみ' || cat === '拠点回収または可燃ごみ';
  if (filter === 'res') return cat === '資源' || cat === '拠点回収または資源';
  if (filter === 'nonburn') return cat === '不燃ごみ' || cat === '拠点回収または不燃ごみ';
  if (filter === 'bulky') return cat === '粗大ごみ';
  if (filter === 'drop') return cat.includes('拠点回収');
  if (filter === 'size30') return is30cmRule(notes);
  return (
    cat === '区では収集しません' ||
    cat === '区で収集できないもの' ||
    cat === '個別'
  );
}

interface CategoryStyle {
  bar: string;
  badge: string;
  text: string;
  order: number;
  icon: 'burn' | 'res' | 'nonburn' | 'bulky' | 'drop' | 'other';
}

function getCategoryStyle(cat: string): CategoryStyle {
  if (cat === '可燃ごみ' || cat === '拠点回収または可燃ごみ') {
    return {
      bar: 'bg-red-500',
      badge: 'bg-red-500/15 border-red-400/40 text-red-300',
      text: 'text-red-300',
      order: 0,
      icon: 'burn',
    };
  }
  if (cat === '資源' || cat === '拠点回収または資源') {
    return {
      bar: 'bg-emerald-500',
      badge: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
      text: 'text-emerald-300',
      order: 1,
      icon: 'res',
    };
  }
  if (cat === '不燃ごみ' || cat === '拠点回収または不燃ごみ') {
    return {
      bar: 'bg-sky-500',
      badge: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
      text: 'text-sky-300',
      order: 2,
      icon: 'nonburn',
    };
  }
  if (cat === '粗大ごみ') {
    return {
      bar: 'bg-amber-400',
      badge: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
      text: 'text-amber-300',
      order: 3,
      icon: 'bulky',
    };
  }
  if (cat === '拠点回収') {
    return {
      bar: 'bg-violet-400',
      badge: 'bg-violet-500/15 border-violet-400/40 text-violet-300',
      text: 'text-violet-300',
      order: 4,
      icon: 'drop',
    };
  }
  return {
    bar: 'bg-slate-500',
    badge: 'bg-slate-700/60 border-slate-500/40 text-slate-300',
    text: 'text-slate-300',
    order: 5,
    icon: 'other',
  };
}

function DictCategoryIcon({ kind }: { kind: CategoryStyle['icon'] }) {
  if (kind === 'burn') return <Flame className="w-3.5 h-3.5 text-red-400 shrink-0" aria-hidden="true" />;
  if (kind === 'res') return <Recycle className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />;
  if (kind === 'nonburn') return <Hexagon className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />;
  if (kind === 'bulky') return <Package className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />;
  if (kind === 'drop') return <MapPin className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />;
  return <Ban className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
}

export function ShibuyaDictModal({ onClose, onOpenAssetReview, onOpenReport }: ShibuyaDictModalProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sortBy, setSortBy] = useState<SortKey>('category');
  const [notesOnly, setNotesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      all: SHIBUYA_ALL_ITEMS.length,
      burn: 0,
      res: 0,
      nonburn: 0,
      bulky: 0,
      drop: 0,
      size30: 0,
      other: 0,
    };
    for (const item of SHIBUYA_ALL_ITEMS) {
      if (matchFilter(item.officialCategory, item.notes, 'burn')) map.burn++;
      if (matchFilter(item.officialCategory, item.notes, 'res')) map.res++;
      if (matchFilter(item.officialCategory, item.notes, 'nonburn')) map.nonburn++;
      if (matchFilter(item.officialCategory, item.notes, 'bulky')) map.bulky++;
      if (matchFilter(item.officialCategory, item.notes, 'drop')) map.drop++;
      if (matchFilter(item.officialCategory, item.notes, 'size30')) map.size30++;
      if (matchFilter(item.officialCategory, item.notes, 'other')) map.other++;
    }
    return map;
  }, []);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = SHIBUYA_ALL_ITEMS.filter((item) => {
      if (!matchFilter(item.officialCategory, item.notes, filter)) return false;
      if (notesOnly && !item.notes.trim()) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.officialCategory.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });
    return filtered.sort((a, b) => {
      if (sortBy === 'category') {
        const oa = getCategoryStyle(a.officialCategory).order;
        const ob = getCategoryStyle(b.officialCategory).order;
        if (oa !== ob) return oa - ob;
      }
      return a.name.localeCompare(b.name, 'ja');
    });
  }, [query, filter, sortBy, notesOnly]);

  const selectedIndex = useMemo(() => {
    if (!selectedId) return -1;
    return items.findIndex((it) => it.id === selectedId);
  }, [items, selectedId]);

  const selectedItem = selectedIndex >= 0 ? items[selectedIndex] : null;

  const handlePrevCard = () => {
    if (items.length <= 1 || selectedIndex < 0) return;
    const prevIdx = (selectedIndex - 1 + items.length) % items.length;
    setSelectedId(items[prevIdx].id);
  };

  const handleNextCard = () => {
    if (items.length <= 1 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + 1) % items.length;
    setSelectedId(items[nextIdx].id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060f19]/88 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-[#0a1724] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-white/10 shrink-0 bg-[#0d1e2f]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-400/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-amber-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white leading-tight truncate">
                {SHIBUYA_META.municipality} 分別図鑑（非公式）
              </h2>
              <div className="text-[11px] text-slate-300/80">
                全{SHIBUYA_META.totalItems}品目 · 2択対象 {SHIBUYA_META.playableCount}品目 · {SHIBUYA_META.sourceUpdated}更新
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {import.meta.env.DEV && onOpenAssetReview && (
              <button
                type="button"
                onClick={onOpenAssetReview}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-xs font-bold text-amber-200 cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">3Dレビュー</span>
              </button>
            )}
            {onOpenReport && (
              <button
                type="button"
                onClick={() => onOpenReport(selectedItem?.name)}
                title="分別の誤りを報告"
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-amber-400/30 text-xs font-bold text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <MessageSquareWarning className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span className="hidden sm:inline">報告</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="w-9 h-9 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search + Filter + Sort Controls */}
        <div className="px-4 sm:px-5 pt-3 pb-3 border-b border-white/10 shrink-0 space-y-2.5 bg-[#091521]">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="品目名・区分・注意点で検索（例: クッション、電池、スプレー）"
                className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-900 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="検索をクリア"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSortBy((s) => (s === 'category' ? 'name' : 'category'))}
                className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-bold text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                {sortBy === 'category' ? '区分順' : '五十音順'}
              </button>
              <button
                type="button"
                onClick={() => setNotesOnly((v) => !v)}
                className={`px-2.5 py-2 rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  notesOnly
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-slate-900 hover:bg-slate-800 border-white/15 text-slate-300'
                }`}
              >
                注意点あり
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="区分フィルター">
            {FILTERS.map((f) => {
              const active = filter === f.key;
              const isSizeChip = f.key === 'size30';
              return (
                <button
                  key={f.key}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer transition-colors border ${
                    active
                      ? isSizeChip
                        ? 'bg-amber-300 border-amber-200 text-slate-950'
                        : 'bg-amber-400 border-amber-300 text-slate-950'
                      : isSizeChip
                        ? 'bg-amber-950/40 border-amber-400/35 text-amber-200 hover:bg-amber-900/50'
                        : 'bg-slate-900/80 border-white/10 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {isSizeChip && <Ruler className="w-3 h-3" aria-hidden="true" />}
                  <span>{f.label}</span>
                  <span
                    className={`tabular-nums text-[10px] ${
                      active ? 'text-slate-900/75' : 'text-slate-400'
                    }`}
                  >
                    {counts[f.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Structured Item Cards */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3">
          {items.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="text-sm font-bold text-slate-300">
                一致する品目が見つかりません。
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                  setNotesOnly(false);
                }}
                className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 cursor-pointer"
              >
                絞り込みをリセット
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {items.map((item) => {
                const st = getCategoryStyle(item.officialCategory);
                const inTwoChoice = TWO_CHOICE_NAMES.has(item.name);
                const has30 = is30cmRule(item.notes);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    aria-label={`${item.name} のゴミカードを開く`}
                    className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#0d1c2c] hover:bg-[#12263b] hover:border-amber-300/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 pl-3.5 pr-3 py-2.5 flex flex-col justify-between gap-2 text-left transition-colors cursor-pointer"
                  >
                    <span
                      className={`absolute inset-y-0 left-0 w-1 ${st.bar}`}
                      aria-hidden="true"
                    />
                    <div className="w-full">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-white group-hover:text-amber-100 leading-snug transition-colors">
                          {item.name}
                        </div>
                        <span
                          className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-black leading-tight whitespace-nowrap ${st.badge}`}
                        >
                          <DictCategoryIcon kind={st.icon} />
                          {item.officialCategory}
                        </span>
                      </div>
                      {item.notes && (
                        <div className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                          {item.notes}
                        </div>
                      )}
                    </div>

                    <div className="w-full flex items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[10px] font-bold">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!inTwoChoice && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-950/55 text-amber-200 border border-amber-400/30">
                            4択限定
                          </span>
                        )}
                        {has30 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-200 border border-rose-400/40">
                            <Ruler className="w-2.5 h-2.5" aria-hidden="true" />
                            {STRICT_OVER_30_RE.test(item.notes) ? '30cm超は粗大' : '30cm角以上は粗大'}
                          </span>
                        )}
                      </div>
                      <ChevronRight
                        className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-300 shrink-0 ml-auto transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-white/10 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[#08131e]">
          <span>
            表示中: <strong className="text-slate-200 tabular-nums">{items.length}</strong> / {SHIBUYA_ALL_ITEMS.length}件 · タップでゴミカード表示
          </span>
          <span>出典: {SHIBUYA_META.municipality} 家庭ごみ分別品目一覧（Escで閉じる）</span>
        </div>
      </div>

      {selectedItem && (
        <TrashCardModal
          item={selectedItem}
          catalogNumber={CATALOG_NUM_BY_ID.get(selectedItem.id) ?? selectedIndex + 1}
          kind={HARD_KIND_BY_NAME.get(selectedItem.name) ?? null}
          inTwoChoice={TWO_CHOICE_NAMES.has(selectedItem.name)}
          index={selectedIndex}
          total={items.length}
          onPrev={handlePrevCard}
          onNext={handleNextCard}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
