import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, Award, BookOpen, CalendarCheck2, Cat, Check, Copy, Download, Eye, EyeOff, Film, Flag, Flame, HelpCircle, Image as ImageIcon, Info, Loader2, Music2, Pause, Play, RotateCcw, ScrollText, Share2, Sparkles, Trophy } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { type DailyOverview, formatDailyDateShort, getDailyStagePair } from '../game/daily';
import {
  downloadBlob,
  exportHighlightOgpPng,
  exportHighlightSlowMoVideo,
  pickSupportedVideoMimeType,
} from '../game/highlightVideo';
import { syncCodexFromLeaderboard } from '../game/achievements';
import { getCostumeOption, recordLeaderboardPostProgress } from '../game/catConfig';
import {
  getJstTodayDateKey,
  isScoreMode,
  SCORE_NAME_MAX_LEN,
  type ScoreMode,
  submitLeaderboardScore,
} from '../game/leaderboardDb';
import {
  buildShareText,
  buildTwitterIntentUrl,
  getResultQuip,
  getZeroMissMessage,
  renderShareCardBlob,
} from '../game/shareCard';
import { SHIBUYA_META } from '../game/shibuyaData';
import { CATEGORY_META, GameMode, GameSummary, getNextRankInfo, MODE_CONFIGS } from '../game/types';
import { SlowMoHighlightBg } from './SlowMoHighlightBg';

type MatchMode = Exclude<GameMode, 'practice'>;

export type TitleView = 'home' | 'modes';

interface TitleOverlayProps {
  view: TitleView;
  onChangeView: (view: TitleView) => void;
  mode: GameMode;
  matchMode: MatchMode;
  bestScore: number;
  playerName: string;
  catName: string;
  equippedTitle: string | null;
  codexUnlocked: number;
  codexTotal: number;
  dojoPromptAnim: boolean;
  showDojoScrollOnStart: boolean;
  onToggleDojoPromptAnim: () => void;
  onToggleShowDojoScrollOnStart: () => void;
  onSelectMode: (m: GameMode) => void;
  onFlipToDojo: () => void;
  onFlipToMatch: () => void;
  onStart: () => void;
  onOpenDict: () => void;
  onOpenCodex: () => void;
  onOpenCatEditor: () => void;
  onOpenOnboarding: () => void;
  onOpenNotice: () => void;
  onOpenDancingCat: () => void;
  onOpenDaily: () => void;
  onOpenReport: () => void;
  daily?: DailyOverview;
  revengeCount?: number;
  onStartRevenge?: () => void;
  autoPickup?: boolean;
  vibrate?: boolean;
  onToggleAutoPickup?: () => void;
  onToggleVibrate?: () => void;
}

const MATCH_MODES: MatchMode[] = ['standard', 'hard', 'blitz', 'daily'];

export function TitleOverlay({
  view,
  onChangeView,
  mode,
  matchMode,
  bestScore,
  playerName,
  catName,
  equippedTitle,
  codexUnlocked,
  codexTotal,
  dojoPromptAnim,
  showDojoScrollOnStart,
  onToggleDojoPromptAnim,
  onToggleShowDojoScrollOnStart,
  onSelectMode,
  onFlipToDojo,
  onFlipToMatch,
  onStart,
  onOpenDict,
  onOpenCodex,
  onOpenCatEditor,
  onOpenOnboarding,
  onOpenNotice,
  onOpenDancingCat,
  onOpenDaily,
  onOpenReport,
  daily,
  revengeCount = 0,
  onStartRevenge,
  autoPickup = false,
  vibrate = true,
  onToggleAutoPickup,
  onToggleVibrate,
}: TitleOverlayProps) {
  const isDojoSide = view === 'modes' && mode === 'practice';
  const matchCfg = MODE_CONFIGS[matchMode];
  const dailyPair = daily?.stagePair ?? getDailyStagePair();
  const dailyDateLabel = formatDailyDateShort(daily?.dateKey);
  const displayName = playerName.trim() || catName;

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between px-4 sm:px-5 pt-[calc(72px+env(safe-area-inset-top,0px))] pb-[calc(24px+env(safe-area-inset-bottom,0px))] sm:pt-20 sm:pb-10 pointer-events-none">
      {/* Upper brand header — kept cleanly below top-left/top-right utility buttons */}
      <div className="relative text-center w-full max-w-md min-h-[84px] flex flex-col items-center justify-start">
        <div
          aria-hidden={isDojoSide}
          className={`transition-all duration-300 ${
            isDojoSide ? 'opacity-0 -translate-y-2 pointer-events-none absolute inset-x-0 top-0' : 'opacity-100 translate-y-0'
          }`}
        >
          <div
            className="text-xs sm:text-sm font-bold tracking-widest text-amber-300 mb-1.5"
            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
          >
            {view === 'modes' ? 'SELECT MODE' : '3D TRASH SORTING BASKETBALL'}
          </div>
          <h1
            className="text-5xl sm:text-6xl font-black tracking-tight text-white"
            style={{
              textShadow: '0 4px 0 #0a1624, 0 10px 28px rgba(0,0,0,0.75)',
              textWrap: 'balance',
            }}
          >
            {view === 'modes' ? (
              <>モード選択</>
            ) : (
              <>
                分別ダンク <span className="font-num text-amber-400">DX</span>
              </>
            )}
          </h1>
        </div>

        <div
          aria-hidden={!isDojoSide}
          className={`transition-all duration-300 ${
            isDojoSide ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none absolute inset-x-0 top-0'
          }`}
        >
          <div
            className="font-wa text-xs sm:text-sm font-bold tracking-[0.26em] text-[#f3d98b] mb-1.5"
            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.9)' }}
          >
            裏・四択稽古モード
          </div>
          <h1
            className="font-wa text-4xl sm:text-5xl font-extrabold tracking-wider text-[#faf2de]"
            style={{
              textShadow: '0 4px 0 #2a140f, 0 0 20px rgba(184,50,39,0.5), 0 10px 28px rgba(0,0,0,0.82)',
              textWrap: 'balance',
            }}
          >
            分別障子道場
          </h1>
        </div>
      </div>

      {/* Top-left compact Daily Mission pill on Home */}
      {view === 'home' && daily && (
        <button
          data-tour="daily"
          type="button"
          onClick={onOpenDaily}
          className="fixed left-4 z-40 pointer-events-auto inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#08131f]/88 hover:bg-[#10243a] border border-white/15 text-xs font-bold text-white cursor-pointer shadow-lg transition-colors whitespace-nowrap"
          style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))' }}
        >
          <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="text-amber-300 tabular-nums">
            {daily.streakDays > 0 ? `${daily.streakDays}日` : '目標'}
          </span>
          <span className="text-slate-500">·</span>
          <CalendarCheck2
            className={`w-3.5 h-3.5 shrink-0 ${
              daily.completedCount === daily.totalCount ? 'text-emerald-300' : 'text-sky-300'
            }`}
            aria-hidden="true"
          />
          <span
            className={`font-num text-[11px] tabular-nums ${
              daily.completedCount === daily.totalCount ? 'text-emerald-300' : 'text-slate-100'
            }`}
          >
            {daily.completedCount}/{daily.totalCount}
          </span>
        </button>
      )}

      {/* Back button on Mode Select top-left */}
      {view === 'modes' && (
        <button
          type="button"
          onClick={() => onChangeView('home')}
          className="fixed left-4 z-40 pointer-events-auto inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-[#08131f]/88 hover:bg-slate-800 border border-white/15 text-sm font-bold text-white cursor-pointer shadow-lg transition-colors"
          style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))' }}
        >
          <ArrowLeft className="w-4 h-4 text-amber-300" aria-hidden="true" />
          ホーム
        </button>
      )}

      {/* VIEW 1: Clean, open Home screen keeping the live 3D arena & cat center stage */}
      {view === 'home' && (
        <div className="w-full max-w-sm pointer-events-auto flex flex-col gap-3">
          <button
            data-tour="start"
            type="button"
            onClick={() => onChangeView('modes')}
            className="w-full py-4 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-black text-xl tracking-wider flex items-center justify-center gap-2.5 shadow-[0_6px_0_#92400e,0_16px_32px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
          >
            <Play className="w-6 h-6 fill-current shrink-0" aria-hidden="true" />
            スタート
          </button>

          <div className="grid grid-cols-4 gap-2">
            <button
              data-tour="cat"
              type="button"
              onClick={onOpenCatEditor}
              className="py-2.5 px-1.5 rounded-xl bg-[#08131f]/85 hover:bg-[#10243a] border border-white/15 text-white flex flex-col items-center justify-center gap-1 shadow-lg transition-colors cursor-pointer"
            >
              <Cat className="w-5 h-5 text-amber-300" aria-hidden="true" />
              <span className="text-[11px] font-bold leading-none whitespace-nowrap">選手</span>
            </button>

            <button
              type="button"
              onClick={onOpenOnboarding}
              className="py-2.5 px-1.5 rounded-xl bg-[#08131f]/85 hover:bg-[#10243a] border border-white/15 text-white flex flex-col items-center justify-center gap-1 shadow-lg transition-colors cursor-pointer"
            >
              <HelpCircle className="w-5 h-5 text-emerald-300" aria-hidden="true" />
              <span className="text-[11px] font-bold leading-none whitespace-nowrap">遊び方</span>
            </button>

            <button
              data-tour="codex"
              type="button"
              onClick={onOpenCodex}
              className="py-2.5 px-1.5 rounded-xl bg-[#1a110d]/88 hover:bg-[#2a1d16] border border-[#c89e4b]/45 text-[#faf2de] flex flex-col items-center justify-center gap-1 shadow-lg transition-colors cursor-pointer"
            >
              <ScrollText className="w-5 h-5 text-[#e5c46c]" aria-hidden="true" />
              <span className="font-wa text-[11px] font-bold leading-none whitespace-nowrap">皆伝帳</span>
            </button>

            <button
              data-tour="dict"
              type="button"
              onClick={onOpenDict}
              className="py-2.5 px-1.5 rounded-xl bg-[#08131f]/85 hover:bg-[#10243a] border border-sky-400/35 text-white flex flex-col items-center justify-center gap-1 shadow-lg transition-colors cursor-pointer"
            >
              <BookOpen className="w-5 h-5 text-sky-300" aria-hidden="true" />
              <span className="text-[11px] font-bold leading-none whitespace-nowrap">図鑑</span>
            </button>
          </div>

          {/* Compact bottom bar for Notice, Report & Dancing Cat */}
          <div className="flex items-center justify-between gap-1 rounded-xl bg-[#08131f]/82 backdrop-blur-sm border border-white/15 px-1.5 py-1 shadow-lg text-[11px] sm:text-xs font-bold">
            <button
              type="button"
              onClick={onOpenNotice}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-slate-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Info className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              ※非公式・ご案内
            </button>
            <span className="h-4 w-px bg-white/15 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={onOpenReport}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-amber-300 hover:text-amber-200 hover:bg-amber-400/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              報告
            </button>
            <span className="h-4 w-px bg-white/15 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={onOpenDancingCat}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-fuchsia-300 hover:text-fuchsia-200 hover:bg-fuchsia-400/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Music2 className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" aria-hidden="true" />
              ダンスするネコ
            </button>
          </div>

          <PWAInstallButton />
        </div>
      )}

      {/* VIEW 2: Focused Mode Select (Match vs Practice Shoji Dojo with 3D card flip) */}
      {view === 'modes' && (
        <div className="w-full max-w-md pointer-events-auto relative">
          {/* Corner flip sign attached cleanly above the card's right edge (Front: hinoki kifuda / Back: LED scoreboard) */}
          <div className="relative h-12 flex items-center justify-end pr-1 sm:pr-2 mb-1 z-20 pointer-events-none">
            <button
              data-tour="practice"
              type="button"
              aria-hidden={isDojoSide}
              aria-label="裏・分別障子道場へ切り替える"
              tabIndex={isDojoSide ? -1 : 0}
              onClick={onFlipToDojo}
              className={`kifuda-swing group relative flex items-center cursor-pointer focus:outline-none ${
                isDojoSide ? 'opacity-0 pointer-events-none scale-90' : 'opacity-100 pointer-events-auto'
              }`}
            >
              <svg
                width="24"
                height="34"
                viewBox="0 0 24 34"
                className="block -mr-[5px] drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]"
                aria-hidden="true"
              >
                <path
                  d="M0 5 C8 9, 14 13, 23 15"
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
                <path
                  d="M0 5 C8 9, 14 13, 23 15"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="2.6"
                  strokeDasharray="3.2 2.8"
                  strokeLinecap="round"
                />
                <path
                  d="M0 29 C8 25, 14 21, 23 19"
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
                <path
                  d="M0 29 C8 25, 14 21, 23 19"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="2.6"
                  strokeDasharray="3.2 2.8"
                  strokeDashoffset="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span
                className="wood-bead relative z-10 w-[14px] h-[16px] rounded-full -mr-[4px] shrink-0"
                aria-hidden="true"
              />
              <span
                className="relative z-[5] w-[8px] h-[10px] -mr-[5px] flex flex-col justify-between py-[1px] shrink-0"
                aria-hidden="true"
              >
                <span className="h-[3px] w-full rounded-full bg-gradient-to-r from-amber-300 to-amber-600 rotate-[14deg]" />
                <span className="h-[3px] w-full rounded-full bg-gradient-to-r from-amber-300 to-amber-600 rotate-[-14deg]" />
              </span>
              <span className="kifuda-wood relative pl-[9px] pr-[6px] py-[4px] rounded-[5px] flex items-center select-none">
                <span
                  className="w-[5px] h-[8px] rounded-full bg-[#361c09] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9),0_0.5px_0_rgba(255,240,220,0.55)] mr-[4px] shrink-0"
                  aria-hidden="true"
                />
                <span className="kifuda-groove rounded-[5px] p-[1.5px]">
                  <span className="kifuda-bed rounded-[3.5px] px-[10px] py-[3px] flex items-center gap-1.5 leading-none whitespace-nowrap">
                    <span className="kifuda-text font-brush font-bold text-[19px] tracking-[0.1em] leading-none">
                      練習・障子道場
                    </span>
                    <ArrowLeftRight className="w-3 h-3 text-[#f3d98b]" aria-hidden="true" />
                  </span>
                </span>
              </span>
            </button>

            <button
              type="button"
              aria-hidden={!isDojoSide}
              tabIndex={isDojoSide ? 0 : -1}
              onClick={onFlipToMatch}
              className={`led-board group absolute right-1 sm:right-2 inline-flex items-center gap-2.5 px-4 py-2 rounded-[8px] border-2 border-slate-500/85 hover:border-transparent focus-visible:border-transparent active:border-transparent focus-visible:outline-none text-amber-300 transition-all duration-300 cursor-pointer whitespace-nowrap ${
                isDojoSide
                  ? 'opacity-100 pointer-events-auto scale-100 delay-150'
                  : 'opacity-0 pointer-events-none scale-90'
              }`}
            >
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute -inset-[5px] w-[calc(100%+10px)] h-[calc(100%+10px)] overflow-visible opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100 transition-opacity duration-200"
              >
                <rect
                  x="2"
                  y="2"
                  rx="9"
                  ry="9"
                  pathLength={100}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray="0.1 12.4"
                  className="led-chase-dot"
                  style={{
                    width: 'calc(100% - 4px)',
                    height: 'calc(100% - 4px)',
                    animationDelay: '0s, 0s',
                    filter: 'drop-shadow(0 0 4px #ef4444)',
                  }}
                />
                <rect
                  x="2"
                  y="2"
                  rx="9"
                  ry="9"
                  pathLength={100}
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray="0.1 12.4"
                  className="led-chase-dot"
                  style={{
                    width: 'calc(100% - 4px)',
                    height: 'calc(100% - 4px)',
                    animationDelay: '-0.217s, 0s',
                    filter: 'drop-shadow(0 0 4px #fde047)',
                  }}
                />
                <rect
                  x="2"
                  y="2"
                  rx="9"
                  ry="9"
                  pathLength={100}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray="0.1 12.4"
                  className="led-chase-dot"
                  style={{
                    width: 'calc(100% - 4px)',
                    height: 'calc(100% - 4px)',
                    animationDelay: '-0.433s, 0s',
                    filter: 'drop-shadow(0 0 4px #ffffff)',
                  }}
                />
              </svg>

              <span className="px-2 py-0.5 rounded-[3px] bg-amber-400/20 border border-amber-400/55 font-num text-[11px] font-black tracking-widest text-amber-300 leading-none led-text">
                GAME
              </span>
              <span className="text-sm font-black tracking-wider text-amber-200 led-text">
                試合へ戻る
              </span>
              <ArrowLeftRight className="w-4 h-4 text-amber-300" aria-hidden="true" />
            </button>
          </div>

          {/* Main 3D Flip Card — ONLY Match vs Practice selection */}
          <div className="flip-scene">
            <div className={`flip-card grid ${isDojoSide ? 'is-flipped' : ''}`}>
              {/* FRONT FACE: Match mode selector */}
              <div
                aria-hidden={isDojoSide}
                className={`flip-face col-start-1 row-start-1 rounded-2xl border border-white/15 bg-[#08131f]/90 p-5 sm:p-6 shadow-2xl flex flex-col justify-between ${
                  isDojoSide ? 'pointer-events-none' : ''
                }`}
              >
                <div>
                  <p className="text-sm sm:text-[15px] text-slate-200 leading-relaxed text-center mb-3.5">
                    {matchMode === 'daily' ? (
                      <>
                        <span className="font-num text-xs font-black text-amber-300 mr-1.5">
                          {dailyDateLabel}限定
                        </span>
                        <span className={`font-bold ${CATEGORY_META[dailyPair[0]].textClass}`}>
                          {CATEGORY_META[dailyPair[0]].label}(左)
                        </span>
                        ・
                        <span className={`font-bold ${CATEGORY_META[dailyPair[1]].textClass}`}>
                          {CATEGORY_META[dailyPair[1]].label}(右)
                        </span>
                        <span className="whitespace-nowrap">にダンク！</span>
                      </>
                    ) : matchCfg.hoopCount === 4 ? (
                      <>
                        ゴミを拾って{' '}
                        <span className="font-bold text-red-400">可燃</span>・
                        <span className="font-bold text-emerald-400">資源</span>・
                        <span className="font-bold text-sky-400">不燃</span>・
                        <span className="font-bold text-amber-300">粗大/他</span>
                        <span className="whitespace-nowrap">にダンク！</span>
                      </>
                    ) : (
                      <>
                        ゴミを拾って{' '}
                        <span className="font-bold text-red-400">可燃(左)</span>・
                        <span className="font-bold text-emerald-400">資源(右)</span>
                        <span className="whitespace-nowrap">にダンク！</span>
                      </>
                    )}
                  </p>

                  <div
                    data-tour="modes"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 mb-2.5"
                    role="tablist"
                    aria-label="試合モード"
                  >
                    {MATCH_MODES.map((m) => {
                      const active = m === matchMode;
                      return (
                        <button
                          key={m}
                          role="tab"
                          aria-selected={active}
                          tabIndex={isDojoSide ? -1 : 0}
                          onClick={() => onSelectMode(m)}
                          className={`py-2.5 px-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-slate-950 shadow-sm'
                              : m === 'daily'
                                ? 'text-amber-200 hover:text-white hover:bg-amber-400/10'
                                : 'text-slate-300 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          {MODE_CONFIGS[m].label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="text-sm text-slate-300 text-center mb-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
                    <span>{matchCfg.sublabel}</span>
                    {!isDojoSide && bestScore > 0 && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-300 font-bold tabular-nums">
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                          BEST {bestScore}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    tabIndex={isDojoSide ? -1 : 0}
                    onClick={onStart}
                    className="w-full py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-black text-lg tracking-wide flex items-center justify-center gap-2 shadow-[0_5px_0_#92400e] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
                    試合スタート
                  </button>
                  {(onToggleAutoPickup || onToggleVibrate) && (
                    <div className="flex items-center justify-center gap-2 pt-1">
                      {onToggleAutoPickup && (
                        <button
                          type="button"
                          tabIndex={isDojoSide ? -1 : 0}
                          onClick={onToggleAutoPickup}
                          title="ゴミに近づくだけで自動取得（黄金を意図的に選ぶのは難しくなります）"
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                            autoPickup
                              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                              : 'bg-slate-900/70 border-white/15 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          自動取得: {autoPickup ? 'ON' : 'OFF'}
                        </button>
                      )}
                      {onToggleVibrate && (
                        <button
                          type="button"
                          tabIndex={isDojoSide ? -1 : 0}
                          onClick={onToggleVibrate}
                          title="ダンク・ミス等のバイブレーション（対応端末のみ）"
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                            vibrate
                              ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                              : 'bg-slate-900/70 border-white/15 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          バイブ: {vibrate ? 'ON' : 'OFF'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* BACK FACE: Practice Shoji Dojo */}
              <div
                aria-hidden={!isDojoSide}
                className={`flip-face flip-face-back col-start-1 row-start-1 relative wa-plaque rounded-2xl border-2 border-[#c89e4b]/85 p-5 sm:p-6 shadow-2xl flex flex-col justify-between ${
                  !isDojoSide ? 'pointer-events-none' : ''
                }`}
              >
                <span className="absolute top-2 left-2 w-1.5 h-1.5 rotate-45 bg-[#e5c46c]/75" aria-hidden="true" />
                <span className="absolute top-2 right-2 w-1.5 h-1.5 rotate-45 bg-[#e5c46c]/75" aria-hidden="true" />
                <span className="absolute bottom-2 left-2 w-1.5 h-1.5 rotate-45 bg-[#e5c46c]/75" aria-hidden="true" />
                <span className="absolute bottom-2 right-2 w-1.5 h-1.5 rotate-45 bg-[#e5c46c]/75" aria-hidden="true" />

                <div>
                  <p className="font-wa text-sm sm:text-[15px] text-[#faf2de] leading-relaxed text-center mb-3">
                    時間無制限の<span className="font-extrabold text-[#f3d98b]">4択障子道場</span>。
                    <br className="hidden sm:inline" />
                    全{SHIBUYA_META.totalItems}品目の分別をじっくり極めよう！
                  </p>

                  {isDojoSide && bestScore > 0 && (
                    <div className="mb-3 flex items-center justify-center gap-1.5 font-wa text-xs font-bold text-[#f3d98b] tabular-nums">
                      <Trophy className="w-3.5 h-3.5 text-[#e5c46c]" aria-hidden="true" />
                      <span>道場 BEST {bestScore}点</span>
                    </div>
                  )}

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#c89e4b]/35 bg-[#1a110d]/85 px-3 py-2 text-xs">
                      <span className="font-wa font-bold text-[#efe3c8]">お題の登場演出</span>
                      <button
                        type="button"
                        tabIndex={isDojoSide ? 0 : -1}
                        onClick={onToggleDojoPromptAnim}
                        className={`px-2.5 py-1 rounded font-wa font-bold text-[11px] border cursor-pointer transition-colors whitespace-nowrap ${
                          dojoPromptAnim
                            ? 'bg-[#b83227] border-[#e5c46c]/80 text-[#faf2de]'
                            : 'bg-[#2a1d16] border-white/15 text-[#efe3c8]/80 hover:bg-[#3a281e]'
                        }`}
                      >
                        {dojoPromptAnim ? '中央→上（ON）' : '最初から上（OFF）'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#c89e4b]/35 bg-[#1a110d]/85 px-3 py-2 text-xs">
                      <span className="font-wa font-bold text-[#efe3c8]">開始前の仙ネコ巻物</span>
                      <button
                        type="button"
                        tabIndex={isDojoSide ? 0 : -1}
                        onClick={onToggleShowDojoScrollOnStart}
                        className={`px-2.5 py-1 rounded font-wa font-bold text-[11px] border cursor-pointer transition-colors whitespace-nowrap ${
                          showDojoScrollOnStart
                            ? 'bg-[#b83227] border-[#e5c46c]/80 text-[#faf2de]'
                            : 'bg-[#2a1d16] border-white/15 text-[#efe3c8]/80 hover:bg-[#3a281e]'
                        }`}
                      >
                        {showDojoScrollOnStart ? '表示（ON）' : 'スキップ（OFF）'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    tabIndex={isDojoSide ? 0 : -1}
                    onClick={onStart}
                    className="w-full py-3.5 px-6 rounded-xl bg-[#b83227] hover:bg-[#cc3c30] active:translate-y-0.5 border border-[#e5c46c] text-[#faf2de] font-wa font-black text-lg tracking-wider flex items-center justify-center gap-2 shadow-[0_5px_0_#591712] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
                    道場へ入る
                  </button>

                  {onStartRevenge && revengeCount > 0 ? (
                    <button
                      type="button"
                      tabIndex={isDojoSide ? 0 : -1}
                      onClick={onStartRevenge}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#2f1712] hover:bg-[#432018] border border-amber-400/70 text-amber-200 font-wa font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Flame className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                      リベンジ道場（残り {revengeCount} 品目）
                    </button>
                  ) : (
                    <div className="text-center font-wa text-[11px] font-bold text-[#efe3c8]/60 py-1">
                      リベンジ道場：苦手な品目はまだありません
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface PauseOverlayProps {
  isPractice?: boolean;
  dojoPromptAnim?: boolean;
  onToggleDojoPromptAnim?: () => void;
  autoPickup?: boolean;
  vibrate?: boolean;
  onToggleAutoPickup?: () => void;
  onToggleVibrate?: () => void;
  onOpenDojoGuide?: () => void;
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
  autoPickup = false,
  vibrate = true,
  onToggleAutoPickup,
  onToggleVibrate,
  onOpenDojoGuide,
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
        {(onToggleAutoPickup || onToggleVibrate || (isPractice && onToggleDojoPromptAnim)) && (
          <div className="mb-4 space-y-2 text-left">
            {onToggleAutoPickup && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/75 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-slate-100">自動取得</div>
                  <div className="text-[10px] text-slate-400 leading-tight">
                    近づくと拾う（黄金は選べません）
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleAutoPickup}
                  className={`shrink-0 px-2.5 py-1 rounded font-bold text-[11px] border cursor-pointer transition-colors whitespace-nowrap ${
                    autoPickup
                      ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                      : 'bg-slate-800 border-white/15 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {autoPickup ? 'ON' : 'OFF'}
                </button>
              </div>
            )}
            {onToggleVibrate && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/75 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-slate-100">バイブ機能</div>
                  <div className="text-[10px] text-slate-400 leading-tight">
                    対応端末のみ（iOS Safari非対応）
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleVibrate}
                  className={`shrink-0 px-2.5 py-1 rounded font-bold text-[11px] border cursor-pointer transition-colors whitespace-nowrap ${
                    vibrate
                      ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                      : 'bg-slate-800 border-white/15 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {vibrate ? 'ON' : 'OFF'}
                </button>
              </div>
            )}
            {isPractice && onToggleDojoPromptAnim && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#c89e4b]/40 bg-[#1a110d]/90 px-3 py-2 text-xs">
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
          </div>
        )}
        <div className="flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base cursor-pointer whitespace-nowrap"
          >
            ゲームに戻る
          </button>
          {isPractice && onOpenDojoGuide && (
            <button
              type="button"
              onClick={onOpenDojoGuide}
              className="w-full py-2 px-4 rounded-xl bg-[#3a2419] hover:bg-[#4d3022] border border-[#e5c46c]/65 text-[#faf2de] font-wa font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              道場の遊び方ガイドを見る
            </button>
          )}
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
  playerName?: string;
  catName?: string;
  catPresetId?: string;
  equippedTitle?: string | null;
  onReplay: () => void;
  onTitle: () => void;
  onOpenDict: () => void;
  onOpenCodex: () => void;
  onOpenCostumes: () => void;
  onOpenDancingCat: () => void;
  onOpenLeaderboard?: (mode: ScoreMode) => void;
  onUpdatePlayerName?: (name: string) => void;
  onStartRevenge?: (itemIds?: string[]) => void;
  onOpenDojoGuide?: () => void;
}

export function ResultOverlay({
  summary,
  playerName,
  catName,
  catPresetId = 'calico',
  equippedTitle,
  onReplay,
  onTitle,
  onOpenDict,
  onOpenCodex,
  onOpenCostumes,
  onOpenDancingCat,
  onOpenLeaderboard,
  onUpdatePlayerName,
  onStartRevenge,
  onOpenDojoGuide,
}: ResultOverlayProps) {
  const [copied, setCopied] = useState(false);
  const [cardStatus, setCardStatus] = useState<'idle' | 'generating' | 'saved' | 'shared' | 'error'>('idle');
  const [videoStatus, setVideoStatus] = useState<'idle' | 'exporting' | 'saved' | 'error'>('idle');
  const [videoProgress, setVideoProgress] = useState(0);
  const [ogpStatus, setOgpStatus] = useState<'idle' | 'exporting' | 'saved' | 'error'>('idle');
  const [exportError, setExportError] = useState('');
  const highlights = summary.highlights ?? [];
  const hasHighlights = highlights.length > 0;
  const hasSlowMoFrames = highlights.some((h) => (h.frames?.length ?? 0) > 1);
  const videoSupported = useMemo(() => pickSupportedVideoMimeType() !== null, []);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [hideCard, setHideCard] = useState(false);
  const [rankName, setRankName] = useState((playerName?.trim() || catName || 'ねこ選手').slice(0, SCORE_NAME_MAX_LEN));
  const [rankSubmitState, setRankSubmitState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [rankResultPos, setRankResultPos] = useState<number | null>(null);
  const [rankError, setRankError] = useState('');
  const [rankBeatPb, setRankBeatPb] = useState(false);
  const [rankNewCostumes, setRankNewCostumes] = useState<string[]>([]);
  const [rankNewTitles, setRankNewTitles] = useState<string[]>([]);

  useEffect(() => {
    setHighlightIdx(0);
    setHideCard(false);
    setVideoStatus('idle');
    setVideoProgress(0);
    setOgpStatus('idle');
    setExportError('');
    setRankSubmitState('idle');
    setRankResultPos(null);
    setRankError('');
    setRankBeatPb(false);
    setRankNewCostumes([]);
    setRankNewTitles([]);
  }, [summary]);

  useEffect(() => {
    if (playerName?.trim()) {
      setRankName(playerName.trim().slice(0, SCORE_NAME_MAX_LEN));
    }
  }, [playerName]);

  const canRegisterScore = !summary.isTutorial && isScoreMode(summary.mode) && summary.score > 0;

  const handleSubmitRanking = async () => {
    if (!canRegisterScore || !isScoreMode(summary.mode) || rankSubmitState === 'sending' || rankSubmitState === 'sent') return;
    const trimmed = rankName.trim().slice(0, SCORE_NAME_MAX_LEN);
    if (!trimmed) {
      setRankSubmitState('error');
      setRankError('名前を入力してください');
      return;
    }
    setRankSubmitState('sending');
    setRankError('');
    try {
      onUpdatePlayerName?.(trimmed);
      const dateKey = getJstTodayDateKey();
      const res = await submitLeaderboardScore({
        mode: summary.mode,
        playerName: trimmed,
        score: summary.score,
        rank: summary.rank,
        maxCombo: summary.maxCombo,
        accuracy: summary.accuracy,
        catPresetId,
        dateKey,
      });
      const lbProg = recordLeaderboardPostProgress({
        mode: summary.mode,
        dateKey,
        score: summary.score,
        estimatedRank: res.estimatedRank,
      });
      const lbTitles = syncCodexFromLeaderboard();
      setRankBeatPb(lbProg.beatSelfPb);
      setRankNewCostumes(lbProg.newlyUnlocked.map((id) => getCostumeOption(id).label));
      setRankNewTitles(lbTitles.map((a) => a.title));
      setRankResultPos(res.estimatedRank);
      setRankSubmitState('sent');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setRankSubmitState('error');
      setRankError(
        msg.includes('Quota exceeded')
          ? '本日の無料登録上限に達しました'
          : msg.includes('待ってから')
            ? msg
            : '登録に失敗しました。時間をおいてお試しください',
      );
    }
  };

  const activeHighlight = hasHighlights ? highlights[highlightIdx % highlights.length] : null;

  const quip = useMemo(() => getResultQuip(summary), [summary]);
  const zeroMissMsg = useMemo(() => getZeroMissMessage(summary), [summary]);
  const nextRankInfo = useMemo(
    () => getNextRankInfo(summary.score, summary.mode),
    [summary.score, summary.mode],
  );
  const shareText = useMemo(
    () => buildShareText(summary, { playerName, catName, equippedTitle }),
    [summary, playerName, catName, equippedTitle],
  );
  const xIntentUrl = useMemo(() => buildTwitterIntentUrl(shareText), [shareText]);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleShareCard = async () => {
    if (cardStatus === 'generating') return;
    setCardStatus('generating');
    try {
      const blob = await renderShareCardBlob(summary, { playerName, catName, equippedTitle });
      if (!blob) {
        setCardStatus('error');
        window.setTimeout(() => setCardStatus('idle'), 2200);
        return;
      }
      const fileName = `bunbetsu-dunk-${summary.mode}-${summary.score}.png`;
      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };
      const file = typeof File !== 'undefined' ? new File([blob], fileName, { type: 'image/png' }) : null;
      if (file && nav.canShare?.({ files: [file] }) && typeof nav.share === 'function') {
        try {
          await nav.share({ files: [file], text: shareText });
          setCardStatus('shared');
          window.setTimeout(() => setCardStatus('idle'), 2200);
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            setCardStatus('idle');
            return;
          }
          // Fall through to PNG download if Web Share rejects
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setCardStatus('saved');
      window.setTimeout(() => setCardStatus('idle'), 2400);
    } catch {
      setCardStatus('error');
      window.setTimeout(() => setCardStatus('idle'), 2200);
    }
  };

  const handleExportVideo = async () => {
    if (!hasHighlights || videoStatus === 'exporting') return;
    setVideoStatus('exporting');
    setVideoProgress(0);
    setExportError('');
    try {
      const { blob, ext } = await exportHighlightSlowMoVideo(
        highlights,
        {
          title: '分別ダンク DX',
          score: summary.score,
          rank: summary.rank,
          modeLabel: MODE_CONFIGS[summary.mode].label,
        },
        (ratio) => setVideoProgress(Math.round(ratio * 100)),
      );
      downloadBlob(blob, `bunbetsu-dunk-slowmo-${summary.mode}-${summary.score}.${ext}`);
      setVideoStatus('saved');
      window.setTimeout(() => setVideoStatus('idle'), 2600);
    } catch (err) {
      setVideoStatus('error');
      setExportError(err instanceof Error ? err.message : '動画の書き出しに失敗しました');
      window.setTimeout(() => {
        setVideoStatus('idle');
        setExportError('');
      }, 3200);
    }
  };

  const handleExportOgp = async () => {
    if (!activeHighlight || ogpStatus === 'exporting') return;
    setOgpStatus('exporting');
    setExportError('');
    try {
      const blob = await exportHighlightOgpPng(activeHighlight, {
        title: '分別ダンク DX',
        score: summary.score,
        rank: summary.rank,
        modeLabel: MODE_CONFIGS[summary.mode].label,
      });
      downloadBlob(blob, `bunbetsu-dunk-ogp-${summary.mode}-${summary.score}.png`);
      setOgpStatus('saved');
      window.setTimeout(() => setOgpStatus('idle'), 2400);
    } catch (err) {
      setOgpStatus('error');
      setExportError(err instanceof Error ? err.message : 'OGP画像の書き出しに失敗しました');
      window.setTimeout(() => {
        setOgpStatus('idle');
        setExportError('');
      }, 3200);
    }
  };

  const rankColor =
    summary.rank === 'S+' || summary.rank === 'S'
      ? 'text-amber-300'
      : summary.rank === 'A'
        ? 'text-sky-300'
        : summary.rank === 'B'
          ? 'text-emerald-300'
          : 'text-slate-300';

  return (
    <div
      className={`fixed inset-0 z-30 flex items-center justify-center p-4 overflow-hidden ${
        hasHighlights ? 'bg-[#060f19]/58' : 'bg-[#060f19]/82'
      }`}
    >
      {/* Background slow-motion highlight video canvas */}
      {hasHighlights && (
        <SlowMoHighlightBg
          highlights={highlights}
          hideCard={hideCard}
          onActiveIndexChange={setHighlightIdx}
        />
      )}

      {/* Highlight reel caption + export + fullscreen peek controls */}
      {activeHighlight && (
        <div
          className="fixed left-3 right-3 sm:left-5 sm:right-5 z-[32] flex flex-wrap items-center justify-between gap-2 pointer-events-none"
          style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))' }}
        >
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/70 border border-white/20 backdrop-blur-sm text-xs font-bold text-white shadow-lg max-w-full sm:max-w-[55%]"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: activeHighlight.color, boxShadow: `0 0 8px ${activeHighlight.color}` }}
            />
            {hasSlowMoFrames && (
              <span className="font-num text-[9px] px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200 shrink-0 leading-none">
                SLOW
              </span>
            )}
            <span className="font-num text-[10px] text-amber-300 shrink-0 tabular-nums">
              {String((highlightIdx % highlights.length) + 1).padStart(2, '0')}/{String(highlights.length).padStart(2, '0')}
            </span>
            <span className="font-black truncate" style={{ color: activeHighlight.color }}>
              {activeHighlight.label}
            </span>
            <span className="text-slate-200 truncate hidden md:inline">
              {activeHighlight.sub}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {videoSupported && (
              <button
                type="button"
                onClick={() => void handleExportVideo()}
                disabled={videoStatus === 'exporting'}
                title="スローモーション動画(1280×720)を書き出し"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/90 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap shadow-lg disabled:opacity-75 transition-colors"
              >
                {videoStatus === 'exporting' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : videoStatus === 'saved' ? (
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="tabular-nums">
                  {videoStatus === 'exporting'
                    ? `動画生成 ${videoProgress}%`
                    : videoStatus === 'saved'
                      ? '動画保存済'
                      : videoStatus === 'error'
                        ? '失敗'
                        : 'スロモ動画'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleExportOgp()}
              disabled={ogpStatus === 'exporting'}
              title="表示中フレームをOGP用PNG(1200×630)で書き出し"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-lg disabled:opacity-70 transition-colors"
            >
              {ogpStatus === 'exporting' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : ogpStatus === 'saved' ? (
                <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              )}
              <span>{ogpStatus === 'saved' ? 'PNG保存済' : 'OGP静止画'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHideCard((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-lg"
            >
              {hideCard ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  結果を表示
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                  全画面
                </>
              )}
            </button>
          </div>

          {exportError && (
            <div className="w-full text-right text-[11px] font-bold text-rose-200">
              <span className="inline-block px-2.5 py-1 rounded-md bg-rose-950/90 border border-rose-400/50">
                {exportError}
              </span>
            </div>
          )}
        </div>
      )}

      <div
        className={`relative z-[31] w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-white/15 p-5 sm:p-6 shadow-2xl transition-all duration-300 ${
          hasHighlights ? 'bg-[#0a1724]/88 backdrop-blur-md' : 'bg-[#0a1724]'
        } ${hideCard ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'}`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3.5 mb-3">
          <div>
            <div className="text-xs text-slate-400 font-bold">
              {playerName?.trim() ? `${playerName.trim()} · ` : ''}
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
          <div className="text-center shrink-0 rank-stamp-in">
            <div className="text-[11px] font-bold text-slate-400">RANK</div>
            <div className={`font-num text-5xl font-black leading-none ${rankColor}`}>
              {summary.rank}
            </div>
          </div>
        </div>

        {/* Next rank near-miss progress bar */}
        <div className="mb-3 rounded-lg bg-slate-900/75 border border-white/10 px-3 py-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1">
            {nextRankInfo.nextRank ? (
              <>
                <span className="text-slate-300">
                  次のランク <span className="font-num text-amber-300">{nextRankInfo.nextRank}</span> まで
                </span>
                <span className="font-num text-amber-300 tabular-nums">
                  あと {nextRankInfo.pointsNeeded}点
                </span>
              </>
            ) : (
              <span className="text-amber-300 font-black">
                最高ランク S+ 到達！
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                nextRankInfo.nextRank
                  ? 'bg-gradient-to-r from-sky-400 to-amber-300'
                  : 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400'
              }`}
              style={{ width: `${Math.round(nextRankInfo.progress * 100)}%` }}
            />
          </div>
        </div>

        {/* Special celebratory banner for Zero-Miss players */}
        {zeroMissMsg && (
          <div className="mb-3.5 rounded-xl border-2 border-amber-300/80 bg-gradient-to-r from-amber-500/20 via-emerald-500/18 to-amber-500/20 px-3.5 py-2.5 shadow-[0_0_24px_rgba(251,191,36,0.2)]">
            <div className="flex items-center justify-center gap-1.5 text-sm sm:text-[15px] font-black text-amber-200 tracking-wide">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>{zeroMissMsg.headline}</span>
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            </div>
            <div className="text-[11px] sm:text-xs font-bold text-emerald-100/95 text-center mt-1 leading-snug">
              {zeroMissMsg.subline}
            </div>
          </div>
        )}

        {/* Revenge Dojo progress banner */}
        {summary.isRevenge && (
          <div className="mb-3.5 rounded-lg border border-amber-400/45 bg-[#2a1712]/85 px-3 py-2 flex items-center justify-between gap-2 text-xs font-wa font-bold text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              リベンジ道場
            </span>
            <span className="tabular-nums text-emerald-300">
              克服 {summary.revengeClearedCount ?? 0} / {summary.revengeInitialCount ?? 0} 品目
            </span>
          </div>
        )}

        {/* Shareable one-liner / memeable highlight */}
        <div
          className={`mb-3.5 rounded-lg border px-3 py-2 text-center text-xs sm:text-sm font-extrabold leading-snug ${
            summary.mode === 'practice'
              ? 'border-[#e5c46c]/55 bg-[#2a1b14]/85 text-[#f3d98b] font-wa'
              : 'border-sky-400/35 bg-sky-500/10 text-sky-100'
          }`}
        >
          「{quip}」
        </div>

        {summary.dailySummary && (
          <div
            className={`mb-3.5 rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-bold ${
              summary.dailySummary.newlyCompletedLabels.length > 0
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                : 'border-white/10 bg-slate-900/60 text-slate-300'
            }`}
          >
            <span className="inline-flex items-center gap-1 min-w-0 truncate">
              <CalendarCheck2 className="w-3.5 h-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
              {summary.dailySummary.newlyCompletedLabels.length > 0
                ? `達成: ${summary.dailySummary.newlyCompletedLabels.join(' / ')}`
                : `今日の目標 ${summary.dailySummary.completedCount}/${summary.dailySummary.totalCount}`}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 text-amber-300 tabular-nums">
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              連続{summary.dailySummary.streakDays}日
            </span>
          </div>
        )}

        {/* Clean unboxed stats row */}
        <div className="grid grid-cols-3 gap-3 text-center mb-4 py-2 border-b border-white/10">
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
              {summary.okCount > 0
                ? zeroMissMsg
                  ? `全${summary.okCount}問ノーミス！お見事すぎる分別プレーでした。`
                  : '全問正解！見事な分別プレーでした。'
                : '次はゴミを拾ってダンクしよう！'}
            </div>
          ) : (
            <>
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
              {onStartRevenge && (
                <button
                  type="button"
                  onClick={() => onStartRevenge(summary.misses.map((m) => m.kind.id))}
                  className="mt-2.5 w-full py-2.5 px-3.5 rounded-xl bg-[#3a1a13] hover:bg-[#4f2419] border border-amber-400/65 text-amber-200 font-wa font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Flame className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  間違えた {summary.misses.length} 品目をリベンジ道場で特訓！
                </button>
              )}
            </>
          )}
        </div>

        {/* Viral SNS share row */}
        <div className="mb-3 grid grid-cols-[1fr_auto_auto] gap-2">
          <a
            href={xIntentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3.5 rounded-xl bg-black hover:bg-neutral-900 border border-white/25 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            Xで結果をシェア
          </a>
          <button
            type="button"
            onClick={handleShareCard}
            disabled={cardStatus === 'generating'}
            title="結果カード画像(1200×630)を保存・共有"
            className="py-2.5 px-3 rounded-xl bg-sky-600/90 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-60 transition-colors"
          >
            {cardStatus === 'saved' || cardStatus === 'shared' ? (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {cardStatus === 'generating'
                ? '作成中'
                : cardStatus === 'saved'
                  ? '保存済'
                  : cardStatus === 'shared'
                    ? '共有済'
                    : cardStatus === 'error'
                      ? '失敗'
                      : '画像保存'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            title="シェア文面をコピー"
            className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{copied ? 'コピー済' : 'コピー'}</span>
          </button>
        </div>

        {hasHighlights && (videoSupported || activeHighlight) && (
          <div className="mb-3 grid grid-cols-2 gap-2">
            {videoSupported && (
              <button
                type="button"
                onClick={() => void handleExportVideo()}
                disabled={videoStatus === 'exporting'}
                className="py-2 px-3 rounded-xl bg-amber-400/18 hover:bg-amber-400/28 border border-amber-300/45 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-65 transition-colors"
              >
                {videoStatus === 'exporting' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : videoStatus === 'saved' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                ) : (
                  <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="tabular-nums">
                  {videoStatus === 'exporting'
                    ? `動画生成 ${videoProgress}%`
                    : videoStatus === 'saved'
                      ? 'スロモ保存済'
                      : 'スロモ動画保存'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleExportOgp()}
              disabled={ogpStatus === 'exporting'}
              className={`py-2 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-65 transition-colors ${
                videoSupported ? '' : 'col-span-2'
              }`}
            >
              {ogpStatus === 'exporting' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : ogpStatus === 'saved' ? (
                <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              )}
              <span>{ogpStatus === 'saved' ? 'OGP保存済' : 'OGP静止画(1200×630)'}</span>
            </button>
          </div>
        )}

        {/* Tutorial completion / skip transition card -> Shoji Dojo guide */}
        {summary.isTutorial && (
          <div className="mb-3 rounded-xl border border-[#e5c46c]/70 bg-[#2a1b14]/92 p-3.5 space-y-2">
            <div className="flex items-start gap-2">
              <ScrollText className="w-4 h-4 text-[#f3d98b] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-wa text-xs sm:text-sm font-black text-[#f3d98b]">
                  {summary.misses.length > 0
                    ? `間違えた ${summary.misses.length} 品目は道場で復習しよう！`
                    : '次は「分別障子道場」を見てみよう！'}
                </div>
                <div className="text-[11px] font-bold text-[#efe3c8]/85 leading-snug mt-0.5">
                  時間無制限・4択でじっくり解説が見られます。設定（自動取得・バイブ・BGM）も一時停止やモード選択からいつでも変更できます。
                </div>
              </div>
            </div>
            <div className="text-[10px] font-bold text-slate-400">
              ※チュートリアル試合はランキング・ベスト記録の対象外です
            </div>
            {onOpenDojoGuide && (
              <button
                type="button"
                onClick={onOpenDojoGuide}
                className="w-full py-2.5 px-4 rounded-lg bg-[#b83227] hover:bg-[#cc3c30] border border-[#e5c46c]/80 text-[#faf2de] font-wa font-black text-xs sm:text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                障子道場の案内へ進む →
              </button>
            )}
          </div>
        )}

        {/* Online Leaderboard submission & viewer (match & daily modes, excluding tutorial) */}
        {!summary.isTutorial && isScoreMode(summary.mode) && (
          <div className="mb-3 rounded-xl border border-amber-400/30 bg-amber-500/8 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-200">
                <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                {summary.mode === 'daily' ? '今日のデイリーランキング' : `${MODE_CONFIGS[summary.mode].label}ランキング`}
              </span>
              {onOpenLeaderboard && (
                <button
                  type="button"
                  onClick={() => onOpenLeaderboard(summary.mode as ScoreMode)}
                  className="text-[11px] font-bold text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                >
                  Top 10を見る
                </button>
              )}
            </div>
            {summary.score > 0 && (
              rankSubmitState === 'sent' && rankResultPos !== null ? (
                <div className="space-y-2 py-0.5">
                  <div className="text-xs font-bold text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                      ランキング登録完了！（現在 {rankResultPos}位）
                    </span>
                    {rankBeatPb && (
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-300/40 text-emerald-200">
                        自己ベスト更新！
                      </span>
                    )}
                  </div>
                  {rankNewCostumes.length > 0 && (
                    <div className="rounded-lg border border-amber-300/60 bg-amber-400/15 px-2.5 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-black text-amber-300">
                          ランキングいしょう開放！
                        </div>
                        <div className="text-xs font-black text-white truncate">
                          {rankNewCostumes.join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenCostumes}
                        className="shrink-0 py-1 px-2.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer whitespace-nowrap"
                      >
                        着替える
                      </button>
                    </div>
                  )}
                  {rankNewTitles.length > 0 && (
                    <div className="rounded-lg border border-[#e5c46c]/70 bg-[#2a1b14]/90 px-2.5 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-wa text-[10px] font-bold text-[#f3d98b]">
                          新しい称号を開放！
                        </div>
                        <div className="font-wa text-xs font-extrabold text-[#faf2de] truncate">
                          {rankNewTitles.join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenCodex}
                        className="shrink-0 py-1 px-2.5 rounded-[3px] bg-[#b83227] hover:bg-[#cc3c30] border border-[#e5c46c]/80 text-[#faf2de] font-wa text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        皆伝帳へ
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={SCORE_NAME_MAX_LEN}
                    value={rankName}
                    onChange={(e) => {
                      setRankName(e.target.value);
                      if (rankSubmitState === 'error') {
                        setRankSubmitState('idle');
                        setRankError('');
                      }
                    }}
                    placeholder="登録名"
                    aria-label="ランキング登録名"
                    className="min-w-0 flex-1 rounded-lg bg-slate-900/90 border border-white/15 px-2.5 py-1.5 text-xs font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={rankSubmitState === 'sending' || !rankName.trim()}
                    onClick={() => void handleSubmitRanking()}
                    className="shrink-0 py-1.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-xs font-black cursor-pointer whitespace-nowrap transition-colors"
                  >
                    {rankSubmitState === 'sending' ? '登録中...' : '登録する'}
                  </button>
                </div>
              )
            )}
            {rankSubmitState === 'error' && rankError && (
              <div className="text-[11px] font-bold text-rose-300">{rankError}</div>
            )}
          </div>
        )}

        <div className="flex gap-2.5">
          <button
            onClick={onReplay}
            className="flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            もう一回
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-black/15 text-[10px] font-bold leading-none">
              R / Enter
            </kbd>
          </button>
          <button
            type="button"
            onClick={onOpenDancingCat}
            title="意味はないけどダンスするネコを眺める"
            className="py-3 px-3.5 rounded-xl bg-fuchsia-700/85 hover:bg-fuchsia-600 border border-fuchsia-300/40 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Music2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            踊る猫
          </button>
          <button
            onClick={onTitle}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            タイトル
          </button>
        </div>
      </div>
    </div>
  );
}
