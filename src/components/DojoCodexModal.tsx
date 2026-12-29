import { useEffect, useState } from 'react';
import { Award, Check, ScrollText, X } from 'lucide-react';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS,
  type AchievementCategory,
  type DojoCodexState,
  equipDojoTitle,
  getDojoMasterRank,
  loadDojoCodex,
} from '../game/achievements';
import { loadPlayerProgress, type PlayerProgress } from '../game/catConfig';
import { SHIBUYA_META } from '../game/shibuyaData';

interface DojoCodexModalProps {
  onClose: () => void;
  onTitleChange?: () => void;
}

export function DojoCodexModal({ onClose, onTitleChange }: DojoCodexModalProps) {
  const [codex, setCodex] = useState<DojoCodexState>(() => loadDojoCodex());
  const [progress] = useState<PlayerProgress>(() => loadPlayerProgress());
  const [filter, setFilter] = useState<AchievementCategory | 'all'>('all');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const unlockedCount = codex.unlockedIds.length;
  const totalCount = ACHIEVEMENTS.length;
  const rank = getDojoMasterRank(unlockedCount);
  const equipped = ACHIEVEMENTS.find((a) => a.id === codex.equippedTitleId) ?? null;

  const filtered =
    filter === 'all' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === filter);

  const handleEquip = (id: string) => {
    const next = equipDojoTitle(id);
    setCodex(next);
    onTitleChange?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0806]/82 backdrop-blur-[3px] p-3 sm:p-5"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-lg border-[3px] border-[#c89e4b] bg-[#1a110d] shadow-[0_24px_60px_rgba(0,0,0,0.82)] overflow-hidden">
        {/* Lacquer & gold-leaf header */}
        <div className="relative px-4 sm:px-6 pt-4 pb-3.5 border-b-2 border-[#c89e4b]/55 bg-gradient-to-b from-[#2b1c15] to-[#1a110d]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-wa font-bold tracking-[0.2em] text-[#e5c46c]">
                <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>分別障子道場 · 朱印実績録</span>
              </div>
              <h2 className="font-brush text-2xl sm:text-3xl font-bold text-[#faf2de] tracking-wider leading-tight mt-0.5">
                道場免許皆伝帳
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-wa font-bold">
                <span className="text-[#efe3c8]">
                  段位:
                  <span className="ml-1 text-sm" style={{ color: rank.color }}>
                    {rank.label}
                  </span>
                </span>
                {equipped && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#b83227]/90 border border-[#e5c46c]/70 text-[#faf2de] text-[11px]">
                    <Award className="w-3 h-3 text-[#f3d98b]" aria-hidden="true" />
                    名乗り: {equipped.title}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5 shrink-0">
              {/* Vermilion hanko achievement count stamp */}
              <div className="w-16 h-16 rounded-md border-2 border-[#b83227] bg-[#faf2de] text-[#b83227] flex flex-col items-center justify-center shadow-inner rotate-[-3deg]">
                <span className="font-wa text-[10px] font-extrabold leading-none tracking-widest">
                  免許印
                </span>
                <span className="font-wa text-lg font-black tabular-nums leading-tight mt-0.5">
                  {unlockedCount}/{totalCount}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="閉じる"
                className="w-9 h-9 rounded-md border border-[#c89e4b]/45 bg-[#2a1b14] hover:bg-[#3b261d] text-[#faf2de] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Compact stats bar */}
          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2 text-center rounded border border-[#c89e4b]/25 bg-black/25 py-1.5 px-1.5 sm:px-2 font-wa text-[10px] sm:text-[11px]">
            <div className="flex flex-col sm:block leading-tight">
              <span className="text-[#efe3c8]/65 sm:mr-1 whitespace-nowrap">図鑑制覇</span>
              <span className="font-extrabold text-[#f3d98b] tabular-nums whitespace-nowrap">
                {codex.masteredItemIds.length}/{SHIBUYA_META.totalItems}
              </span>
            </div>
            <div className="flex flex-col sm:block leading-tight">
              <span className="text-[#efe3c8]/65 sm:mr-1 whitespace-nowrap">最高到達</span>
              <span className="font-extrabold text-[#f3d98b] tabular-nums whitespace-nowrap">
                第{codex.maxShojiRoom}の間
              </span>
            </div>
            <div className="flex flex-col sm:block leading-tight">
              <span className="text-[#efe3c8]/65 sm:mr-1 whitespace-nowrap">道場連破</span>
              <span className="font-extrabold text-[#f3d98b] tabular-nums whitespace-nowrap">
                {codex.maxPracticeStreak}連続
              </span>
            </div>
          </div>

          {/* Category filter tabs */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {ACHIEVEMENT_CATEGORIES.map((c) => {
              const active = filter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFilter(c.id)}
                  className={`px-2.5 py-1 rounded-[3px] font-wa text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#b83227] border-[#e5c46c] text-[#faf2de]'
                      : 'bg-[#2a1b14] border-[#c89e4b]/30 text-[#efe3c8]/80 hover:bg-[#3a261d]'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Aged cream washi pages with stamped achievement grid */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 bg-gradient-to-b from-[#f8eed6] via-[#f2e4c2] to-[#ead8ad]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {filtered.map((a) => {
              const unlocked = codex.unlockedIds.includes(a.id);
              const isEquipped = codex.equippedTitleId === a.id;
              const prog = a.getProgress(progress, codex);
              const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));

              return (
                <div
                  key={a.id}
                  className={`relative rounded-[4px] p-3 border-2 transition-colors flex items-start gap-3 ${
                    unlocked
                      ? isEquipped
                        ? 'bg-[#fffaf0] border-[#b83227] shadow-[0_3px_12px_rgba(184,50,39,0.22)]'
                        : 'bg-[#fcf5e3] border-[#c89e4b]/80 shadow-sm'
                      : 'bg-[#e8dcc0]/80 border-[#8b7355]/35 opacity-80'
                  }`}
                >
                  {/* Hanko seal emblem */}
                  <div
                    className={`w-11 h-11 shrink-0 rounded-[4px] border-2 flex items-center justify-center font-brush text-xl font-bold select-none ${
                      unlocked
                        ? 'text-[#faf2de] shadow-sm rotate-[-4deg]'
                        : 'border-dashed border-[#8b7355]/60 text-[#8b7355]/60 bg-transparent'
                    }`}
                    style={
                      unlocked
                        ? {
                            backgroundColor: a.accentHex,
                            borderColor: a.accentHex,
                          }
                        : undefined
                    }
                  >
                    {a.sealChar}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-wa text-sm font-extrabold text-[#1f1511] leading-snug">
                        {a.title}
                      </div>
                      {unlocked && (
                        <button
                          type="button"
                          onClick={() => handleEquip(a.id)}
                          className={`shrink-0 px-2 py-0.5 rounded-[2px] font-wa text-[10px] font-bold border cursor-pointer whitespace-nowrap flex items-center gap-0.5 ${
                            isEquipped
                              ? 'bg-[#b83227] border-[#b83227] text-[#faf2de]'
                              : 'bg-white/70 border-[#c89e4b] text-[#6d451e] hover:bg-[#f3e1b6]'
                          }`}
                        >
                          {isEquipped && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                          {isEquipped ? '装備中' : '名乗る'}
                        </button>
                      )}
                    </div>
                    <div className="font-wa text-[11px] font-semibold text-[#5a4332] mt-0.5 leading-snug">
                      {a.description}
                    </div>

                    {unlocked ? (
                      <div className="mt-1.5 font-wa text-[10px] font-extrabold text-[#b83227] tracking-[0.14em]">
                        皆伝済
                      </div>
                    ) : (
                      <div className="mt-1.5">
                        <div className="flex items-center justify-between font-wa text-[10px] font-bold text-[#6e553f] mb-0.5 tabular-nums">
                          <span>進捗</span>
                          <span>
                            {prog.current} / {prog.target}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#cbbba0]/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#9e6720]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
