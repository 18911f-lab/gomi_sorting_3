import { Award, BookOpen, Cat, Pause, Play, RotateCcw, ScrollText, Trophy } from 'lucide-react';
import { SHIBUYA_META } from '../game/shibuyaData';
import { CATEGORY_META, GameMode, GameSummary, MODE_CONFIGS } from '../game/types';

interface TitleOverlayProps {
  mode: GameMode;
  bestScore: number;
  catName: string;
  equippedTitle: string | null;
  codexUnlocked: number;
  codexTotal: number;
  dojoPromptAnim: boolean;
  onToggleDojoPromptAnim: () => void;
  onSelectMode: (m: GameMode) => void;
  onStart: () => void;
  onOpenDict: () => void;
  onOpenCodex: () => void;
  onOpenCatEditor: () => void;
}

const MODES: GameMode[] = ['standard', 'hard', 'blitz', 'practice'];

export function TitleOverlay({
  mode,
  bestScore,
  catName,
  equippedTitle,
  codexUnlocked,
  codexTotal,
  dojoPromptAnim,
  onToggleDojoPromptAnim,
  onSelectMode,
  onStart,
  onOpenDict,
  onOpenCodex,
  onOpenCatEditor,
}: TitleOverlayProps) {
  const cfg = MODE_CONFIGS[mode];

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between px-5 py-8 sm:py-12 pointer-events-none">
      {/* Upper brand title over live 3D arena */}
      <div className="text-center mt-2 sm:mt-4">
        <div
          className="text-xs sm:text-sm font-bold tracking-widest text-amber-300 mb-1.5"
          style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
        >
          3D TRASH SORTING BASKETBALL
        </div>
        <h1
          className="text-5xl sm:text-6xl font-black tracking-tight text-white"
          style={{
            textShadow: '0 4px 0 #0a1624, 0 10px 28px rgba(0,0,0,0.75)',
            textWrap: 'balance',
          }}
        >
          分別ダンク <span className="font-num text-amber-400">DX</span>
        </h1>
        {equippedTitle && (
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-[3px] bg-[#1a110d]/90 border border-[#e5c46c]/75 font-wa text-xs font-bold tracking-[0.12em] text-[#f3d98b] shadow-lg">
            <Award className="w-3.5 h-3.5 text-[#e5c46c]" aria-hidden="true" />
            称号: {equippedTitle}
          </div>
        )}
      </div>

      {/* Bottom control card keeping the live warm-up cat & arena hoops visible in center */}
      <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-white/15 bg-[#08131f]/90 p-5 sm:p-6 shadow-2xl">
        <p className="text-sm text-slate-200 leading-relaxed text-center mb-4">
          {mode === 'practice' ? (
            <>
              別空間の<span className="font-bold text-amber-300">分別障子道場</span>で全{SHIBUYA_META.totalItems}品目に挑戦！
              <br />
              <span className="text-sky-300 font-bold">
                壁一面の4択障子を破って、奥に待つ新たなゴミへ進もう
              </span>
            </>
          ) : (
            <>
              <span className="font-bold text-sky-300">{SHIBUYA_META.municipality}ルール</span>でゴミを拾い、
              {cfg.hoopCount === 4 ? (
                <>
                  <span className="font-bold text-red-400">可燃</span>・
                  <span className="font-bold text-emerald-400">資源</span>・
                  <span className="font-bold text-sky-400">不燃</span>・
                  <span className="font-bold text-amber-300">粗大/他</span> にダンク！
                </>
              ) : (
                <>
                  <span className="font-bold text-red-400">可燃 (左)</span> と{' '}
                  <span className="font-bold text-emerald-400">資源 (右)</span> にダンク！
                </>
              )}
              <br />
              <span className="text-amber-300 font-bold">
                {cfg.hoopCount === 4
                  ? `全${SHIBUYA_META.totalItems}品目出題 · 黄金は +5秒 & 得点2倍`
                  : `2択 ${SHIBUYA_META.playableCount}品目 · 4択ハードは全${SHIBUYA_META.totalItems}品目`}
              </span>
            </>
          )}
        </p>

        {/* Interactive mode selector */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 mb-2.5"
          role="tablist"
          aria-label="ゲームモード"
        >
          {MODES.map((m) => {
            const active = m === mode;
            return (
              <button
                key={m}
                role="tab"
                aria-selected={active}
                onClick={() => onSelectMode(m)}
                className={`py-2 px-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {MODE_CONFIGS[m].label}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-300 text-center mb-3 flex items-center justify-center gap-2">
          <span>{cfg.sublabel}</span>
          {bestScore > 0 && (
            <>
              <span className="text-slate-500">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-bold tabular-nums">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                BEST {bestScore}
              </span>
            </>
          )}
        </div>

        {mode === 'practice' && (
          <div className="mb-3.5 flex items-center justify-between gap-2 rounded-lg border border-[#c89e4b]/35 bg-[#1b120e]/85 px-3 py-1.5 text-xs">
            <span className="font-wa font-bold text-[#efe3c8]">お題の登場演出</span>
            <button
              type="button"
              onClick={onToggleDojoPromptAnim}
              className={`px-2.5 py-1 rounded font-wa font-bold text-[11px] border cursor-pointer transition-colors whitespace-nowrap ${
                dojoPromptAnim
                  ? 'bg-[#b83227] border-[#e5c46c]/80 text-[#faf2de]'
                  : 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {dojoPromptAnim ? '中央→上（ON）' : '最初から上（OFF）'}
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onOpenCatEditor}
            className="py-3.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:translate-y-0.5 text-white border border-white/15 font-bold text-xs sm:text-sm flex flex-col items-center justify-center leading-tight shadow-[0_5px_0_#0f172a] transition-all cursor-pointer whitespace-nowrap min-w-[92px]"
          >
            <Cat className="w-4 h-4 text-amber-300 mb-0.5" aria-hidden="true" />
            <span>{catName}</span>
          </button>
          <button
            onClick={onStart}
            className="flex-1 py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-black text-lg tracking-wide flex items-center justify-center gap-2 shadow-[0_5px_0_#92400e] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            {mode === 'practice' ? '道場へ入る' : '試合スタート'}
          </button>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <button
            type="button"
            onClick={onOpenCodex}
            className="shrink-0 inline-flex items-center gap-1 text-[#f3d98b] hover:text-[#faf2de] font-wa font-bold cursor-pointer whitespace-nowrap"
          >
            <ScrollText className="w-3.5 h-3.5 text-[#e5c46c]" aria-hidden="true" />
            皆伝帳({codexUnlocked}/{codexTotal})
          </button>
          <button
            type="button"
            onClick={onOpenDict}
            className="shrink-0 inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-bold cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            品目一覧({SHIBUYA_META.totalItems})
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseOverlayProps {
  isPractice?: boolean;
  dojoPromptAnim?: boolean;
  onToggleDojoPromptAnim?: () => void;
  onOpenScroll?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onFinish?: () => void;
  onTitle: () => void;
}

export function PauseOverlay({
  isPractice,
  dojoPromptAnim = true,
  onToggleDojoPromptAnim,
  onOpenScroll,
  onResume,
  onRestart,
  onFinish,
  onTitle,
}: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060f19]/80 p-4">
      <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#0b1826] p-6 text-center shadow-2xl">
        <div className="flex items-center justify-center gap-2 text-xl font-black text-white mb-5">
          <Pause className="w-5 h-5 text-amber-400" aria-hidden="true" />
          一時停止
        </div>
        {isPractice && onToggleDojoPromptAnim && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-[#c89e4b]/40 bg-[#1a110d]/90 px-3 py-2 text-xs">
            <span className="font-wa font-bold text-[#efe3c8]">お題演出</span>
            <button
              type="button"
              onClick={onToggleDojoPromptAnim}
              className={`px-2.5 py-1 rounded font-wa font-bold text-[11px] border cursor-pointer transition-colors whitespace-nowrap ${
                dojoPromptAnim
                  ? 'bg-[#b83227] border-[#e5c46c]/80 text-[#faf2de]'
                  : 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {dojoPromptAnim ? '中央→上（ON）' : '最初から上（OFF）'}
            </button>
          </div>
        )}
        <div className="flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base cursor-pointer whitespace-nowrap"
          >
            ゲームに戻る
          </button>
          {isPractice && onOpenScroll && (
            <button
              type="button"
              onClick={onOpenScroll}
              className="w-full py-2 px-4 rounded-xl bg-[#2c1e16] hover:bg-[#3d2a1f] border border-[#c89e4b]/60 text-[#f3d98b] font-wa font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              仙ネコのTips巻物を見る
            </button>
          )}
          {isPractice && onFinish && (
            <button
              onClick={onFinish}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              練習を終えて結果を見る
            </button>
          )}
          <button
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            やり直す
          </button>
          <button
            onClick={onTitle}
            className="w-full py-2.5 px-4 rounded-xl bg-transparent hover:bg-white/5 text-slate-300 font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            タイトルへ
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultOverlayProps {
  summary: GameSummary;
  onReplay: () => void;
  onTitle: () => void;
  onOpenDict: () => void;
  onOpenCodex: () => void;
  onOpenCostumes: () => void;
}

export function ResultOverlay({
  summary,
  onReplay,
  onTitle,
  onOpenDict,
  onOpenCodex,
  onOpenCostumes,
}: ResultOverlayProps) {
  const rankColor =
    summary.rank === 'S+' || summary.rank === 'S'
      ? 'text-amber-300'
      : summary.rank === 'A'
        ? 'text-sky-300'
        : summary.rank === 'B'
          ? 'text-emerald-300'
          : 'text-slate-300';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060f19]/82 p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0a1724] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4 mb-4">
          <div>
            <div className="text-xs text-slate-400 font-bold">
              {MODE_CONFIGS[summary.mode].label}
              {summary.scoreMult > 1 ? ` (×${summary.scoreMult})` : ''} · {summary.mode === 'practice' ? '稽古終了' : '試合終了'}
            </div>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="font-num text-4xl font-black text-amber-400 tabular-nums">
                {summary.score}
              </span>
              <span className="text-sm font-bold text-slate-300">点</span>
            </div>
            <div className="text-xs text-slate-300 mt-1 tabular-nums">
              BEST {summary.bestScore}点
              {summary.isNewRecord && (
                <span className="ml-2 font-black text-rose-400">NEW RECORD</span>
              )}
            </div>
          </div>
          <div className="text-center shrink-0">
            <div className="text-[11px] font-bold text-slate-400">RANK</div>
            <div className={`font-num text-5xl font-black leading-none ${rankColor}`}>
              {summary.rank}
            </div>
          </div>
        </div>

        {/* Clean unboxed stats row */}
        <div className="grid grid-cols-3 gap-3 text-center mb-5 py-2 border-b border-white/10">
          <div>
            <div className="text-[11px] text-slate-400">最大コンボ</div>
            <div className="font-num text-xl font-bold text-white tabular-nums">
              {summary.maxCombo}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">正答率</div>
            <div className="font-num text-xl font-bold text-emerald-400 tabular-nums">
              {summary.accuracy}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">黄金ダンク</div>
            <div className="font-num text-xl font-bold text-amber-300 tabular-nums">
              {summary.goldenDunks}
            </div>
          </div>
        </div>

        <div className="text-sm text-slate-300 mb-4 flex items-center justify-between gap-2">
          <span>{summary.mode === 'practice' ? 'よく突破した品目' : 'よくダンクしたゴミ'}</span>
          <span className="font-bold text-white">
            {summary.topOkItem
              ? `${summary.topOkItem.name} (${summary.topOkItem.count}回)`
              : 'なし'}
          </span>
        </div>

        {/* Newly unlocked costume banner */}
        {summary.newlyUnlockedCostumes.length > 0 && (
          <div className="mb-3 rounded-xl border border-amber-300/60 bg-amber-400/15 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-black text-amber-300">
                新しいいしょう開放！
              </div>
              <div className="text-sm font-black text-white truncate">
                {summary.newlyUnlockedCostumes.join(' · ')}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCostumes}
              className="shrink-0 py-1.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap"
            >
              着替える
            </button>
          </div>
        )}

        {/* Newly unlocked dojo title banner */}
        {summary.newlyUnlockedTitles && summary.newlyUnlockedTitles.length > 0 && (
          <div className="mb-4 rounded-xl border border-[#e5c46c]/75 bg-[#2a1b14]/90 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-wa text-[11px] font-bold text-[#f3d98b] tracking-wider">
                新しい道場称号を開放！
              </div>
              <div className="font-wa text-sm font-extrabold text-[#faf2de] truncate">
                {summary.newlyUnlockedTitles.join(' · ')}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCodex}
              className="shrink-0 py-1.5 px-3 rounded-[3px] bg-[#b83227] hover:bg-[#cc3c30] border border-[#e5c46c]/80 text-[#faf2de] font-wa text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              皆伝帳へ
            </button>
          </div>
        )}

        {/* Educational sorting review */}
        <div className="mb-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-400">
              分別振り返り（{SHIBUYA_META.municipality}基準）
            </span>
            <button
              type="button"
              onClick={onOpenDict}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              全{SHIBUYA_META.totalItems}品目を確認
            </button>
          </div>
          {summary.misses.length === 0 ? (
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-300 py-2">
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
              {summary.okCount > 0 ? '全問正解！見事な分別プレーでした。' : '次はゴミを拾ってダンクしよう！'}
            </div>
          ) : (
            <ul className="divide-y divide-white/10 text-sm">
              {summary.misses.map(({ kind, count }) => (
                <li key={kind.id} className="py-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-white leading-snug">
                      {kind.name}
                      <span className="ml-1.5 text-xs font-normal text-slate-400">
                        ({count}回ミス)
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5 leading-relaxed">{kind.tip}</div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-black text-right leading-tight ${CATEGORY_META[kind.category].textClass}`}
                  >
                    正: {CATEGORY_META[kind.category].label}
                    {kind.officialCategory.startsWith('拠点回収') && (
                      <div className="text-[10px] font-bold text-slate-400 mt-0.5">
                        拠点回収あり
                      </div>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex gap-2.5">
          <button
            onClick={onReplay}
            className="flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            もう一回
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-black/15 text-[10px] font-bold leading-none">
              Enter
            </kbd>
          </button>
          <button
            onClick={onTitle}
            className="py-3 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            タイトル
          </button>
        </div>
      </div>
    </div>
  );
}
