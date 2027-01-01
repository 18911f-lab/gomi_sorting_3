import { ArrowRight, CheckCircle2, Ruler, XCircle } from 'lucide-react';
import { WA_DOOR_COLORS } from '../game/practiceCorridor';
import { CATEGORY_META, PracticeResultInfo, PracticeStage, TrashCategory } from '../game/types';
import { RulerMeasureUI } from './RulerMeasureUI';

interface PracticeQuizOverlayProps {
  stage: PracticeStage;
  itemName: string;
  isGold: boolean;
  room: number;
  selected: TrashCategory | null;
  result: PracticeResultInfo | null;
  streak: number;
  answered: number;
  correct: number;
  animateReveal: boolean;
  sizeCm: number;
  rulerMaxCm: number;
  measureProgress: number;
  onChoose: (cat: TrashCategory) => void;
  onNext: () => void;
}

export function PracticeQuizOverlay({
  stage,
  itemName,
  isGold,
  room,
  result,
  streak,
  animateReveal,
  sizeCm,
  rulerMaxCm,
  measureProgress,
  onNext,
}: PracticeQuizOverlayProps) {
  if (stage === 'breach' || stage === 'bounce') {
    return null;
  }

  if (stage !== 'quiz' && stage !== 'result') return null;

  const shouldSlam = stage === 'quiz' && animateReveal;
  const slamKey = `${room}-${itemName}`;

  return (
    <>
      {/* Brief center gold/vermilion impact ring when the new prompt slams in */}
      {shouldSlam && (
        <div
          key={`burst-${slamKey}`}
          className="dojo-prompt-burst fixed left-1/2 top-[43%] z-[19] pointer-events-none w-44 h-44 sm:w-56 sm:h-56 rounded-full border-solid border-[#e5c46c]"
          style={{
            boxShadow: '0 0 36px rgba(229,196,108,0.65), inset 0 0 28px rgba(184,50,39,0.5)',
          }}
        />
      )}

      {/* Top hanging wooden plaque (木札) prompt — slams into center then glides cleanly to top */}
      <div
        className="fixed inset-x-0 z-20 flex flex-col items-center px-2.5 sm:px-3 pointer-events-none"
        style={{ top: 'calc(44px + env(safe-area-inset-top, 0px))' }}
      >
        <div
          key={shouldSlam ? `slam-${slamKey}` : 'static-plaque'}
          data-dojo-tour="plaque"
          className={`${shouldSlam ? 'dojo-prompt-slam pointer-events-none ' : 'pointer-events-auto '}relative wa-plaque w-full max-w-[272px] sm:max-w-lg rounded-md border-2 border-[#c89e4b]/80 px-2.5 py-1 sm:px-5 sm:py-3 text-center`}
        >
          {/* Traditional gold-leaf corner rivets */}
          <span className="absolute top-1 left-1 sm:top-1.5 sm:left-1.5 w-1 h-1 sm:w-1.5 sm:h-1.5 rotate-45 bg-[#e5c46c]/80" aria-hidden="true" />
          <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-1 h-1 sm:w-1.5 sm:h-1.5 rotate-45 bg-[#e5c46c]/80" aria-hidden="true" />
          <span className="absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 w-1 h-1 sm:w-1.5 sm:h-1.5 rotate-45 bg-[#e5c46c]/80" aria-hidden="true" />
          <span className="absolute bottom-1 right-1 sm:bottom-1.5 sm:right-1.5 w-1 h-1 sm:w-1.5 sm:h-1.5 rotate-45 bg-[#e5c46c]/80" aria-hidden="true" />

          {/* Small decorative header line */}
          <div className="flex items-center justify-center gap-1 sm:gap-2 text-[9px] sm:text-[11px] font-wa font-bold tracking-[0.1em] sm:tracking-[0.18em] text-[#e5c46c] leading-none whitespace-nowrap">
            <span className="w-2.5 sm:w-5 h-px bg-[#c89e4b]/60 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">第{room}の間</span>
            <span>·</span>
            <span className="whitespace-nowrap">お題</span>
            {streak >= 2 && (
              <>
                <span>·</span>
                <span className="text-[#f09b7e] whitespace-nowrap">{streak}連破</span>
              </>
            )}
            <span className="w-2.5 sm:w-5 h-px bg-[#c89e4b]/60 shrink-0" aria-hidden="true" />
          </div>

          {/* Item name in crisp washi-cream Mincho typography */}
          <div
            className="font-wa text-[15px] sm:text-3xl font-extrabold text-[#faf2de] leading-tight sm:leading-snug tracking-wide mt-0.5 truncate"
            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.8)' }}
          >
            {isGold && <span className="text-[#f0d078] mr-1">黄金</span>}
            {itemName}
          </div>

          {/* Quiz call-to-action + animated bamboo ruler */}
          {stage === 'quiz' && (
            <>
              <div className="hidden sm:flex mt-1 items-center justify-center gap-2 text-sm font-brush tracking-[0.14em] text-[#f0d078] leading-tight">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#b83227]" aria-hidden="true" />
                正解の障子を選べ！
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#b83227]" aria-hidden="true" />
              </div>
              <div
                data-dojo-tour="ruler"
                className="mt-1 pt-1 sm:mt-2 sm:pt-2 border-t border-[#c89e4b]/30 flex justify-center"
              >
                <RulerMeasureUI
                  variant="dojo"
                  sizeCm={sizeCm}
                  maxCm={rulerMaxCm}
                  progress={measureProgress}
                />
              </div>
            </>
          )}

          {/* Compact result explanation anchored cleanly right inside the top plaque (cat remains clear) */}
          {stage === 'result' && result && (
            <div className="mt-1.5 pt-1.5 sm:mt-2.5 sm:pt-2.5 border-t border-[#c89e4b]/35 text-left flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-2.5">
              <div className="min-w-0 flex items-start gap-2">
                {result.isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-[#7ad096] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-5 h-5 text-[#e6786a] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="font-wa text-sm font-bold flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={result.isCorrect ? 'text-[#8ce0a8]' : 'text-[#f08b7e]'}>
                      {result.isCorrect ? '見事、正解！' : 'おしい、枠に弾かれた…'}
                    </span>
                    {!result.isCorrect && (
                      <span
                        className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[11px] font-wa font-bold text-rose-100/90 border border-rose-400/50 bg-rose-950/75 line-through"
                      >
                        あなた: {CATEGORY_META[result.picked].label}
                      </span>
                    )}
                    <span
                      className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[11px] font-wa font-bold text-[#faf2de] border border-[#e5c46c]/55"
                      style={{ backgroundColor: WA_DOOR_COLORS[result.correct] }}
                    >
                      正: {result.officialCategory || CATEGORY_META[result.correct].label}
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[11px] font-wa font-bold text-[#f3d98b] bg-[#2a1d14] border border-[#c89e4b]/45 tabular-nums">
                      <Ruler className="w-3 h-3" aria-hidden="true" />
                      実測 約{result.sizeCm}cm
                    </span>
                    {result.has30cmRule && (
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-wa font-bold border ${
                          result.isBulkyBySize
                            ? 'text-amber-200 bg-amber-950/80 border-amber-400/60'
                            : 'text-emerald-200 bg-emerald-950/75 border-emerald-400/50'
                        }`}
                      >
                        {result.isBulkyBySize
                          ? result.strictOver30
                            ? '30cm超 → 粗大ごみ'
                            : '30cm角以上 → 粗大ごみ'
                          : result.strictOver30
                            ? '30cm以下 → 通常区分'
                            : '30cm未満 → 通常区分'}
                      </span>
                    )}
                  </div>
                  <div className="font-wa text-xs text-[#efe3c8]/90 mt-1 leading-relaxed">
                    {result.tip}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-sfx="wa-confirm"
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onNext();
                }}
                className="w-full sm:w-auto shrink-0 py-2 px-3.5 rounded-sm bg-[#b83227] hover:bg-[#cc3c30] active:translate-y-0.5 border border-[#e5c46c]/85 text-[#faf2de] font-wa font-bold text-xs sm:text-sm tracking-wider flex items-center justify-center gap-1.5 shadow-[0_3px_0_#591712] cursor-pointer whitespace-nowrap"
              >
                正解を破る
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-sm bg-black/25 border border-[#e5c46c]/50 text-[10px] font-wa font-bold leading-none text-[#f3d98b]">
                  Enter
                </kbd>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Ultra-slim, boxless hint along very bottom edge so cat stays completely unobstructed */}
      {stage === 'quiz' && (
        <div
          data-dojo-tour="hint"
          className="fixed inset-x-0 z-10 pointer-events-none text-center font-wa text-[11px] sm:text-xs font-semibold tracking-[0.12em] text-[#f5ebd6]/80"
          style={{
            bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
            textShadow: '0 1px 4px rgba(0,0,0,0.92), 0 0 8px rgba(0,0,0,0.65)',
          }}
        >
          障子をタップ ／ ← → ＋ Enter ／ 1〜4キー
        </div>
      )}
    </>
  );
}
