import { useEffect, useState } from 'react';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Flame,
  Hexagon,
  MapPin,
  Package,
  Recycle,
  RotateCcw,
  Ruler,
  X,
} from 'lucide-react';
import type { ShibuyaCatalogItem } from '../game/shibuyaData';
import { SHIBUYA_META } from '../game/shibuyaData';
import type { TrashKind } from '../game/types';
import { resolveTrashAsset } from '../game/trashAssets';
import { TrashModel3DViewer } from './TrashModel3DViewer';

interface TrashCardModalProps {
  item: ShibuyaCatalogItem;
  catalogNumber: number;
  kind: TrashKind | null;
  inTwoChoice: boolean;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

interface CardTheme {
  accentHex: number;
  topBar: string;
  cardBorder: string;
  stageGlow: string;
  labelText: string;
  icon: 'burn' | 'res' | 'nonburn' | 'bulky' | 'drop' | 'other';
}

function getCardTheme(cat: string): CardTheme {
  if (cat === '可燃ごみ' || cat === '拠点回収または可燃ごみ') {
    return {
      accentHex: 0xef4444,
      topBar: 'bg-red-500',
      cardBorder: 'border-red-400/35',
      stageGlow: 'radial-gradient(circle at 50% 42%, rgba(239,68,68,0.22) 0%, rgba(12,24,38,0) 68%)',
      labelText: 'text-red-300',
      icon: 'burn',
    };
  }
  if (cat === '資源' || cat === '拠点回収または資源') {
    return {
      accentHex: 0x10b981,
      topBar: 'bg-emerald-500',
      cardBorder: 'border-emerald-400/35',
      stageGlow: 'radial-gradient(circle at 50% 42%, rgba(16,185,129,0.22) 0%, rgba(12,24,38,0) 68%)',
      labelText: 'text-emerald-300',
      icon: 'res',
    };
  }
  if (cat === '不燃ごみ' || cat === '拠点回収または不燃ごみ') {
    return {
      accentHex: 0x38bdf8,
      topBar: 'bg-sky-500',
      cardBorder: 'border-sky-400/35',
      stageGlow: 'radial-gradient(circle at 50% 42%, rgba(56,189,248,0.22) 0%, rgba(12,24,38,0) 68%)',
      labelText: 'text-sky-300',
      icon: 'nonburn',
    };
  }
  if (cat === '粗大ごみ') {
    return {
      accentHex: 0xfbbf24,
      topBar: 'bg-amber-400',
      cardBorder: 'border-amber-400/40',
      stageGlow: 'radial-gradient(circle at 50% 42%, rgba(251,191,36,0.22) 0%, rgba(12,24,38,0) 68%)',
      labelText: 'text-amber-300',
      icon: 'bulky',
    };
  }
  if (cat === '拠点回収') {
    return {
      accentHex: 0xa78bfa,
      topBar: 'bg-violet-400',
      cardBorder: 'border-violet-400/35',
      stageGlow: 'radial-gradient(circle at 50% 42%, rgba(167,139,250,0.22) 0%, rgba(12,24,38,0) 68%)',
      labelText: 'text-violet-300',
      icon: 'drop',
    };
  }
  return {
    accentHex: 0x94a3b8,
    topBar: 'bg-slate-400',
    cardBorder: 'border-white/20',
    stageGlow: 'radial-gradient(circle at 50% 42%, rgba(148,163,184,0.18) 0%, rgba(12,24,38,0) 68%)',
    labelText: 'text-slate-300',
    icon: 'other',
  };
}

function CardCategoryIcon({
  kind,
  className = 'w-4 h-4 shrink-0',
}: {
  kind: CardTheme['icon'];
  className?: string;
}) {
  if (kind === 'burn') return <Flame className={`${className} text-red-400`} aria-hidden="true" />;
  if (kind === 'res') return <Recycle className={`${className} text-emerald-400`} aria-hidden="true" />;
  if (kind === 'nonburn') return <Hexagon className={`${className} text-sky-400`} aria-hidden="true" />;
  if (kind === 'bulky') return <Package className={`${className} text-amber-300`} aria-hidden="true" />;
  if (kind === 'drop') return <MapPin className={`${className} text-violet-300`} aria-hidden="true" />;
  return <Ban className={`${className} text-slate-400`} aria-hidden="true" />;
}

const RULE_30_RE = /30\s*(?:cm|センチ)/i;
const STRICT_OVER_RE = /30\s*(?:cm|センチ)\s*超/i;

export function TrashCardModal({
  item,
  catalogNumber,
  kind,
  inTwoChoice,
  index,
  total,
  onPrev,
  onNext,
  onClose,
}: TrashCardModalProps) {
  const [hasDragged, setHasDragged] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const theme = getCardTheme(item.officialCategory);
  const has30 = RULE_30_RE.test(item.notes);
  const strictOver = has30 && STRICT_OVER_RE.test(item.notes);
  const asset = resolveTrashAsset(kind ?? { id: item.id, modelId: 'paper' });
  const canNavigate = total > 1;
  const formattedNo = String(catalogNumber).padStart(3, '0');

  useEffect(() => {
    setHasDragged(false);
  }, [item.id]);

  // Capture-phase keyboard handler so Escape closes ONLY this card first (not the dictionary behind it)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.code === 'ArrowLeft' && canNavigate) {
        e.preventDefault();
        onPrev();
      } else if (e.code === 'ArrowRight' && canNavigate) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, onPrev, onNext, canNavigate]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#040a12]/80 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      data-nested-modal="true"
      aria-label={`${item.name} のゴミカード`}
    >
      <article
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[396px] my-auto rounded-2xl overflow-hidden bg-[#0c1a28] border ${theme.cardBorder} shadow-[0_24px_70px_-12px_rgba(0,0,0,0.75)] flex flex-col`}
      >
        {/* Top category accent hairline */}
        <div className={`h-1 w-full shrink-0 ${theme.topBar}`} aria-hidden="true" />

        {/* Card Header Strip */}
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 bg-[#0d1e2f]/90">
          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300/85 tabular-nums min-w-0">
            <span>No.{formattedNo}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="truncate">{SHIBUYA_META.municipality}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="カードを閉じる"
            className="w-8 h-8 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Seamless 3D Model Stage */}
        <div
          className="relative h-[248px] sm:h-[268px] w-full bg-[#091521] border-b border-white/10"
          style={{ backgroundImage: theme.stageGlow }}
        >
          <TrashModel3DViewer
            modelId={asset.modelId}
            spriteUrl={asset.spriteUrl}
            accentHex={theme.accentHex}
            label={item.name}
            fallbackIcon={<CardCategoryIcon kind={theme.icon} className="w-8 h-8" />}
            resetSignal={resetSignal}
            onUserInteract={() => setHasDragged(true)}
          />

          {/* Subtle interactive hint / angle reset */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold text-slate-300/70 transition-opacity duration-200 ${
                hasDragged ? 'opacity-0' : 'opacity-100'
              }`}
            >
              ドラッグで360°回転
            </span>
            {hasDragged && (
              <button
                type="button"
                onClick={() => {
                  setResetSignal((s) => s + 1);
                  setHasDragged(false);
                }}
                className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/75 hover:bg-slate-800 text-[10px] font-bold text-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                正面へ戻す
              </button>
            )}
          </div>
        </div>

        {/* Integrated Card Body: Title, unboxed metadata/tags, description */}
        <div className="px-5 pt-4 pb-4 space-y-3.5 bg-[#0c1a28]">
          <div className="space-y-1.5">
            <h3 className="text-xl font-black text-white leading-snug text-balance">
              {item.name}
            </h3>

            {/* Unboxed metadata line (zero pills) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold">
              <span className={`inline-flex items-center gap-1 ${theme.labelText}`}>
                <CardCategoryIcon kind={theme.icon} className="w-3.5 h-3.5" />
                {item.officialCategory}
              </span>
              {!inTwoChoice && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-amber-200">4択限定</span>
                </>
              )}
              {has30 && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <Ruler className="w-3 h-3" aria-hidden="true" />
                    30cm基準
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="h-px bg-white/10" aria-hidden="true" />

          {/* Rule Description */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-400">
              分別メモ・出し方
            </div>
            <p className="text-sm text-slate-100 leading-relaxed">
              {item.notes
                ? item.notes
                : `${SHIBUYA_META.municipality}の公式区分は「${item.officialCategory}」です。特別な注意点はありません。`}
            </p>
          </div>

          {/* Integrated miniature 30cm threshold ruler guide */}
          {has30 && (
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                <span className="text-slate-300">
                  {strictOver ? '30cm以下: ' : '30cm未満: '}
                  <strong className={theme.labelText}>{item.officialCategory}</strong>
                </span>
                <span className="text-amber-300">
                  {strictOver ? '30cm超: 粗大ごみ' : '30cm以上: 粗大ごみ'}
                </span>
              </div>
              <div className="relative h-2.5 w-full rounded-full overflow-hidden bg-slate-800">
                <div className="absolute inset-y-0 left-0 w-[60%] bg-emerald-500/55" />
                <div className="absolute inset-y-0 right-0 w-[40%] bg-amber-400/70" />
                <div
                  className="absolute inset-y-0 left-[60%] w-0.5 -translate-x-1/2 bg-white shadow"
                  aria-hidden="true"
                />
              </div>
              <div className="relative h-3.5 text-[10px] font-bold text-slate-400 tabular-nums">
                <span className="absolute left-0 top-0">0cm</span>
                <span className="absolute left-[60%] -translate-x-1/2 top-0 text-white">30cm</span>
                <span className="absolute right-0 top-0">50cm</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Card Flip Navigation */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-white/10 bg-[#08131e]">
          <button
            type="button"
            disabled={!canNavigate}
            onClick={onPrev}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/85 hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-bold text-slate-200 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            前の品目
          </button>

          <span className="text-[11px] font-bold text-slate-400 tabular-nums whitespace-nowrap">
            {index + 1} / {total}
          </span>

          <button
            type="button"
            disabled={!canNavigate}
            onClick={onNext}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/85 hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-bold text-slate-200 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            次の品目
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </article>
    </div>
  );
}
