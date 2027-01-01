import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Flame, HelpCircle, Hexagon, Music, Package, Pause, Recycle, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { CatEditorTab } from './components/CatEditorModal';
import { PauseOverlay, ResultOverlay, TitleOverlay, type TitleView } from './components/Overlays';
import { PracticeQuizOverlay } from './components/PracticeQuizOverlay';
import { RulerMeasureUI } from './components/RulerMeasureUI';
import { ScreenFxLayer } from './components/ScreenFxLayer';
import {
  DOJO_SPOTLIGHT_STEPS,
  SpotlightTour,
  TUTORIAL_MATCH_SPOTLIGHT_STEPS,
} from './components/SpotlightTour';
import { TutorialMatchHud } from './components/TutorialMatchHud';
import { COMMUNITY_LINKS } from './game/communityLinks';

const AssetReviewPage = lazy(() =>
  import('./components/AssetReviewPage').then((m) => ({ default: m.AssetReviewPage })),
);
const BgmKeyPreviewPage = lazy(() =>
  import('./components/BgmKeyPreviewPage').then((m) => ({ default: m.BgmKeyPreviewPage })),
);
const CatEditorModal = lazy(() =>
  import('./components/CatEditorModal').then((m) => ({ default: m.CatEditorModal })),
);
const DailyMissionModal = lazy(() =>
  import('./components/DailyMissionModal').then((m) => ({ default: m.DailyMissionModal })),
);
const DancingCatModal = lazy(() =>
  import('./components/DancingCatModal').then((m) => ({ default: m.DancingCatModal })),
);
const DojoCodexModal = lazy(() =>
  import('./components/DojoCodexModal').then((m) => ({ default: m.DojoCodexModal })),
);
const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal })),
);
const OnboardingModal = lazy(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal })),
);
const ReportModal = lazy(() =>
  import('./components/ReportModal').then((m) => ({ default: m.ReportModal })),
);
const SenNekoScrollModal = lazy(() =>
  import('./components/SenNekoScrollModal').then((m) => ({ default: m.SenNekoScrollModal })),
);
const ShibuyaDictModal = lazy(() =>
  import('./components/ShibuyaDictModal').then((m) => ({ default: m.ShibuyaDictModal })),
);
import {
  type AchievementDef,
  CODEX_UNLOCK_EVENT,
  getCodexSummary,
} from './game/achievements';
import {
  CatConfig,
  getCatDisplayName,
  loadCatConfig,
  loadPlayerProgress,
  PlayerProgress,
} from './game/catConfig';
import { getDailyOverview } from './game/daily';
import { TrashDunkEngine } from './game/engine';
import type { ScoreMode } from './game/scoreMeta';
import { WA_DOOR_COLORS } from './game/practiceCorridor';
import { getRevengeCount } from './game/revenge';
import { readStorageFlag, readStorageString, STORAGE_KEYS, writeStorageFlag, writeStorageString } from './game/storage';
import { CATEGORY_META, type GameMode, type HudSnapshot, type TrashCategory } from './game/types';

function CategoryIcon({ category }: { category: TrashCategory }) {
  if (category === 'burn') return <Flame className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />;
  if (category === 'res') return <Recycle className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />;
  if (category === 'nonburn') return <Hexagon className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />;
  return <Package className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />;
}

function clampX(x: number, halfWidth: number): number {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  return Math.max(halfWidth + 8, Math.min(vw - halfWidth - 8, x));
}

function GameApp({ onOpenAssetReview, ogpMode = false }: { onOpenAssetReview: () => void; ogpMode?: boolean }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TrashDunkEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [dictOpen, setDictOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardMode, setLeaderboardMode] = useState<ScoreMode>('daily');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportPresetItem, setReportPresetItem] = useState('');
  const [titleView, setTitleView] = useState<TitleView>('home');
  const [dancingCatOpen, setDancingCatOpen] = useState(false);
  const [codexSummary, setCodexSummary] = useState(() => getCodexSummary());
  const [dailyOverview, setDailyOverview] = useState(() => getDailyOverview());
  const [revengeCount, setRevengeCount] = useState(() => getRevengeCount());
  const [unlockToast, setUnlockToast] = useState<{ titles: string[]; seal: string } | null>(null);
  const [catEditorOpen, setCatEditorOpen] = useState(false);
  const [catEditorTab, setCatEditorTab] = useState<CatEditorTab>('preset');
  const [catConfig, setCatConfig] = useState<CatConfig>(() => loadCatConfig());
  const [playerName, setPlayerName] = useState<string>(() =>
    readStorageString(STORAGE_KEYS.playerName) ?? '',
  );
  const [onboardingMode, setOnboardingMode] = useState<'closed' | 'notice' | 'profile' | 'tour'>(() =>
    !ogpMode && !readStorageFlag(STORAGE_KEYS.onboardingDone, false) ? 'notice' : 'closed',
  );
  const [practiceTourDone, setPracticeTourDone] = useState<boolean>(() =>
    readStorageFlag(STORAGE_KEYS.practiceTourDone, false),
  );
  const [practiceTourOpen, setPracticeTourOpen] = useState(false);
  const [tutorialTourOpen, setTutorialTourOpen] = useState(false);
  const tutorialTourShownRef = useRef<boolean>(false);
  const [progress, setProgress] = useState<PlayerProgress>(() => loadPlayerProgress());
  const [dojoPromptAnim, setDojoPromptAnim] = useState<boolean>(() =>
    readStorageFlag(STORAGE_KEYS.dojoPromptAnim, true),
  );
  const [showDojoScrollOnStart, setShowDojoScrollOnStart] = useState<boolean>(() =>
    readStorageFlag(STORAGE_KEYS.dojoScroll, true),
  );
  const [dojoScrollOpen, setDojoScrollOpen] = useState(false);
  const [dojoScrollMode, setDojoScrollMode] = useState<'loading' | 'peek'>('loading');
  const lastDojoRoundRef = useRef<string | null>(null);
  const [dojoRevealKey, setDojoRevealKey] = useState<string | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const [lastMatchMode, setLastMatchMode] = useState<Exclude<GameMode, 'practice'>>('standard');
  const bestAtMatchStartRef = useRef<number>(0);
  const bestToastShownRef = useRef<boolean>(false);
  const [newBestToast, setNewBestToast] = useState<number | null>(null);

  const toggleDojoPromptAnim = () => {
    setDojoPromptAnim((prev) => {
      const next = !prev;
      writeStorageFlag(STORAGE_KEYS.dojoPromptAnim, next);
      return next;
    });
  };

  const handleCloseDojoScroll = useCallback(() => {
    setDojoScrollOpen(false);
  }, []);

  const handleClosePracticeTour = useCallback(() => {
    writeStorageFlag(STORAGE_KEYS.practiceTourDone, true);
    setPracticeTourDone(true);
    setPracticeTourOpen(false);
  }, []);

  const handleCloseCodex = useCallback(() => {
    setCodexOpen(false);
  }, []);

  const handleCloseDict = useCallback(() => {
    setDictOpen(false);
  }, []);

  const openReport = useCallback((itemName?: string) => {
    setReportPresetItem(itemName ?? '');
    setReportOpen(true);
  }, []);

  const openLeaderboard = useCallback((targetMode: ScoreMode = 'daily') => {
    setLeaderboardMode(targetMode);
    setLeaderboardOpen(true);
  }, []);

  const handlePreviewCameraChange = useCallback((wide: boolean, hidden: boolean) => {
    engineRef.current?.setPreviewCamera(wide, hidden);
  }, []);

  const refreshCodexSummary = useCallback(() => {
    setCodexSummary(getCodexSummary());
  }, []);

  useEffect(() => {
    let timer = 0;
    const onUnlock = (e: Event) => {
      const list = (e as CustomEvent<AchievementDef[]>).detail;
      if (!Array.isArray(list) || list.length === 0) return;
      setCodexSummary(getCodexSummary());
      setUnlockToast({
        titles: list.map((a) => a.title),
        seal: list[0].sealChar,
      });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setUnlockToast(null), 3400);
    };
    window.addEventListener(CODEX_UNLOCK_EVENT, onUnlock);
    return () => {
      window.removeEventListener(CODEX_UNLOCK_EVENT, onUnlock);
      window.clearTimeout(timer);
    };
  }, []);

  const toggleShowDojoScrollOnStart = () => {
    setShowDojoScrollOnStart((prev) => {
      const next = !prev;
      writeStorageFlag(STORAGE_KEYS.dojoScroll, next);
      return next;
    });
  };

  const hudPhase = hud?.phase ?? null;
  const hudMode = hud?.mode ?? null;

  useEffect(() => {
    if (hudMode && hudMode !== 'practice') {
      setLastMatchMode(hudMode);
    }
  }, [hudMode]);

  useEffect(() => {
    if (hudPhase === 'title' || hudPhase === 'finished') {
      setDailyOverview(getDailyOverview());
      setRevengeCount(getRevengeCount());
    }
    if (hudPhase === 'title') {
      setTitleView('home');
      setDailyOpen(false);
    }
  }, [hudPhase]);

  const hudPracticeKey =
    hud?.mode === 'practice' && hud.practiceStage === 'quiz' && hud.held
      ? `${hud.practiceRoom}:${hud.held.name}`
      : null;

  useEffect(() => {
    if (!hudPhase || !hudMode) return;
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = hudPhase;

    if (hudPhase === 'title' || hudPhase === 'finished' || hudMode !== 'practice') {
      lastDojoRoundRef.current = null;
      setDojoRevealKey((prev) => (prev === null ? prev : null));
      setDojoScrollOpen((prev) => (prev ? false : prev));
      setPracticeTourOpen((prev) => (prev ? false : prev));
      return;
    }
    // Entering Practice Dojo from Title (works for both button click and Enter/Space start)
    if (prevPhase === 'title' && hudPhase === 'playing' && showDojoScrollOnStart) {
      setDojoScrollMode('loading');
      setDojoScrollOpen(true);
      setDojoRevealKey((prev) => (prev === null ? prev : null));
      return;
    }
    if (hudPhase === 'paused' || dojoScrollOpen || practiceTourOpen) {
      setDojoRevealKey((prev) => (prev === null ? prev : null));
      return;
    }
    if (hudPhase === 'playing' && hudPracticeKey) {
      if (!practiceTourDone) {
        lastDojoRoundRef.current = hudPracticeKey;
        setPracticeTourOpen(true);
        setDojoRevealKey((prev) => (prev === null ? prev : null));
        return;
      }
      if (lastDojoRoundRef.current !== hudPracticeKey) {
        lastDojoRoundRef.current = hudPracticeKey;
        setDojoRevealKey(hudPracticeKey);
      }
    }
  }, [hudPhase, hudMode, hudPracticeKey, dojoScrollOpen, showDojoScrollOnStart, practiceTourDone, practiceTourOpen]);

  const hudTutorialActive = Boolean(hud?.tutorialActive);
  useEffect(() => {
    if (hudPhase === 'title' || hudPhase === 'finished' || !hudTutorialActive) {
      tutorialTourShownRef.current = false;
      setTutorialTourOpen((prev) => (prev ? false : prev));
      return;
    }
    if (hudPhase === 'playing' && !tutorialTourShownRef.current) {
      tutorialTourShownRef.current = true;
      setTutorialTourOpen(true);
    }
  }, [hudPhase, hudTutorialActive]);

  // Mid-game NEW BEST! hype toast when player overtakes their stored best score
  const hudScore = hud?.score ?? 0;
  const hudBestScore = hud?.bestScore ?? 0;
  useEffect(() => {
    if (hudPhase === 'title' || hudPhase === 'finished') {
      bestAtMatchStartRef.current = hudBestScore;
      bestToastShownRef.current = false;
      if (hudPhase === 'title') setNewBestToast(null);
      return;
    }
    if (hudPhase !== 'playing' || hudMode === 'practice') return;
    if (hudScore === 0) {
      bestAtMatchStartRef.current = hudBestScore;
      bestToastShownRef.current = false;
      return;
    }
    const targetBest = bestAtMatchStartRef.current;
    if (!bestToastShownRef.current && targetBest > 0 && hudScore > targetBest) {
      bestToastShownRef.current = true;
      setNewBestToast(hudScore);
      const timer = window.setTimeout(() => setNewBestToast(null), 2450);
      return () => window.clearTimeout(timer);
    }
  }, [hudPhase, hudMode, hudScore, hudBestScore]);

  // Touch joystick state (DOM ref driven for zero latency)
  const stickRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const stickOrigin = useRef<{ x: number; y: number; id: number; lastX: number; lastY: number; lastT: number } | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new TrashDunkEngine(el, (snap) => {
      setHud(snap);
    });
    engine.setOgpCaptureMode(ogpMode);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setOgpCaptureMode(ogpMode);
  }, [ogpMode]);

  const anyModalOpen =
    dictOpen ||
    codexOpen ||
    dailyOpen ||
    leaderboardOpen ||
    reportOpen ||
    catEditorOpen ||
    dancingCatOpen ||
    dojoScrollOpen ||
    practiceTourOpen ||
    tutorialTourOpen ||
    onboardingMode !== 'closed';

  useEffect(() => {
    engineRef.current?.setInputBlocked(anyModalOpen);
  }, [anyModalOpen]);

  useEffect(() => {
    if (hudPhase !== 'title' || anyModalOpen) return;
    const onTitleKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      const target = e.target as HTMLElement | null;
      const isText = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'),
      );
      if (isText) return;
      if (titleView === 'modes' && e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setTitleView('home');
      } else if (titleView === 'home' && !target?.closest('button') && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        e.stopPropagation();
        setTitleView('modes');
      }
    };
    window.addEventListener('keydown', onTitleKey, true);
    return () => window.removeEventListener('keydown', onTitleKey, true);
  }, [hudPhase, titleView, anyModalOpen]);

  // Tactile UI button SFX across the silent home screen & menus
  // (automatically switches to Japanese wa-fu wooden clapper / koto / bamboo inside the Sorting Dojo!)
  useEffect(() => {
    const isDojoContext = hudMode === 'practice' && (hudPhase === 'playing' || (hudPhase === 'title' && titleView === 'modes'));
    let lastHoverAt = 0;
    let lastHoveredBtn: Element | null = null;
    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (hudPhase === 'playing' && !isDojoContext) return;
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled || btn.getAttribute('data-sfx') === 'none') {
        lastHoveredBtn = null;
        return;
      }
      if (btn === lastHoveredBtn) return;
      lastHoveredBtn = btn;
      const now = performance.now();
      if (now - lastHoverAt < 65) return;
      lastHoverAt = now;
      const sfx = btn.getAttribute('data-sfx');
      if (isDojoContext || sfx?.startsWith('wa')) {
        engineRef.current?.playWaHover();
      } else {
        engineRef.current?.playUiHover();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled) return;
      const sfx = btn.getAttribute('data-sfx');
      if (sfx === 'none') return;
      if (sfx === 'wa-flip') {
        engineRef.current?.playWaFlip();
        return;
      }
      if (sfx === 'flip') {
        engineRef.current?.playUiFlip();
        return;
      }
      if (sfx === 'wa-confirm') {
        engineRef.current?.playWaConfirm();
        return;
      }
      if (sfx === 'wa-back') {
        engineRef.current?.playWaBack();
        return;
      }
      if (sfx === 'wa') {
        engineRef.current?.playWaSelect();
        return;
      }
      const label = `${btn.getAttribute('aria-label') ?? ''} ${btn.textContent ?? ''}`;
      if (sfx === 'back' || /閉じる|戻る|キャンセル/.test(label)) {
        if (isDojoContext) {
          engineRef.current?.playWaBack();
        } else {
          engineRef.current?.playUiBack();
        }
        return;
      }
      if (isDojoContext) {
        engineRef.current?.playWaSelect();
      } else {
        engineRef.current?.playUiSelect();
      }
    };
    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [hudPhase, hudMode, titleView]);

  useEffect(() => {
    if (!dictOpen && !codexOpen && !dailyOpen && !leaderboardOpen && !reportOpen && !catEditorOpen && !dancingCatOpen && !practiceTourOpen && !tutorialTourOpen && onboardingMode === 'closed') return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.defaultPrevented) return;
      if (reportOpen) {
        e.preventDefault();
        setReportOpen(false);
        return;
      }
      if (leaderboardOpen) {
        e.preventDefault();
        setLeaderboardOpen(false);
        return;
      }
      if (dancingCatOpen) {
        e.preventDefault();
        setDancingCatOpen(false);
        return;
      }
      if (document.querySelector('[data-nested-modal="true"]')) return;
      e.preventDefault();
      if (dictOpen) setDictOpen(false);
      else if (codexOpen) setCodexOpen(false);
      else if (dailyOpen) setDailyOpen(false);
      else if (practiceTourOpen) {
        handleClosePracticeTour();
      } else if (tutorialTourOpen) {
        setTutorialTourOpen(false);
      } else if (onboardingMode !== 'closed') {
        writeStorageFlag(STORAGE_KEYS.onboardingDone, true);
        setOnboardingMode('closed');
      } else if (catEditorOpen) {
        setCatEditorOpen(false);
        engineRef.current?.setPreviewMode(false);
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [dictOpen, codexOpen, dailyOpen, leaderboardOpen, reportOpen, catEditorOpen, dancingCatOpen, practiceTourOpen, tutorialTourOpen, onboardingMode, handleClosePracticeTour]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hud || hud.phase !== 'playing' || dojoScrollOpen || practiceTourOpen || tutorialTourOpen) return;
    if ((e.target as HTMLElement).closest('button')) return;
    if (hud.mode === 'practice') {
      if (hud.practiceStage === 'quiz' || hud.practiceStage === 'result') {
        engineRef.current?.pickShojiAt(e.clientX, e.clientY);
      }
      return;
    }
    if (stickOrigin.current) return;
    stickOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
    };
    if (stickRef.current) {
      stickRef.current.style.display = 'block';
      stickRef.current.style.left = `${e.clientX}px`;
      stickRef.current.style.top = `${e.clientY}px`;
    }
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const origin = stickOrigin.current;
      if (!origin || e.pointerId !== origin.id) return;
      const now = performance.now();
      const dt = Math.max(1, now - origin.lastT);
      const speed = Math.hypot(e.clientX - origin.lastX, e.clientY - origin.lastY) / dt;
      origin.lastX = e.clientX;
      origin.lastY = e.clientY;
      origin.lastT = now;

      let x = (e.clientX - origin.x) / 52;
      let y = (e.clientY - origin.y) / 52;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      if (knobRef.current) {
        knobRef.current.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
      }
      engineRef.current?.setJoystick(x, y, speed > 0.85);
    };

    const onUp = (e: PointerEvent) => {
      const origin = stickOrigin.current;
      if (!origin || e.pointerId !== origin.id) return;
      stickOrigin.current = null;
      if (stickRef.current) stickRef.current.style.display = 'none';
      if (knobRef.current) knobRef.current.style.transform = '';
      engineRef.current?.setJoystick(0, 0, false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const isPlaying = hud?.phase === 'playing';
  const isPractice = hud?.mode === 'practice';
  const inPracticeQuiz = Boolean(isPlaying && isPractice);
  const urgentTime = Boolean(isPlaying && !isPractice && hud && hud.timeLeft <= 15);
  const finalCountdownNum =
    isPlaying && !isPractice && hud && hud.timeLeft > 0 && hud.timeLeft <= 5
      ? Math.ceil(hud.timeLeft)
      : null;
  const resultCelebrateKey =
    hud?.phase === 'finished' &&
    hud.summary &&
    (hud.summary.isNewRecord ||
      hud.summary.rank === 'S+' ||
      hud.summary.rank === 'S' ||
      (hud.summary.missCount === 0 && hud.summary.okCount >= 5))
      ? `${hud.summary.mode}-${hud.summary.score}-${hud.summary.okCount}-${hud.summary.maxCombo}`
      : null;

  const shakePx = isPlaying && hud ? hud.shakeAmount * hud.shakeAmount * 12 : 0;
  const shakeX = shakePx > 0.2 ? Math.sin(performance.now() * 0.09) * shakePx : 0;
  const shakeY = shakePx > 0.2 ? Math.cos(performance.now() * 0.13) * shakePx * 0.78 : 0;
  const hudShakeStyle =
    shakePx > 0.2
      ? { transform: `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0)` }
      : undefined;

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#08111a] touch-none"
      onPointerDown={handleStagePointerDown}
    >
      {/* Isolated WebGL canvas mount (full-bleed; shakes natively via 3D camera!) */}
      <div ref={mountRef} className="fixed inset-0" />

      {/* Vivid screen-space particle & shockwave eruption canvas */}
      <ScreenFxLayer
        comboEvent={hud?.comboEvent ?? null}
        fever={Boolean(isPlaying && hud?.fever)}
        feverIntensity={hud?.feverIntensity ?? 0}
        active={Boolean(isPlaying)}
        celebrateKey={resultCelebrateKey}
      />

      {/* Brief impact flash burst */}
      {isPlaying && hud && hud.screenFlash.opacity > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none z-[14] mix-blend-screen"
          style={{
            background: `radial-gradient(circle at 50% 38%, ${hud.screenFlash.color} 0%, transparent 72%)`,
            opacity: hud.screenFlash.opacity,
          }}
        />
      )}

      {/* Speed lines overlay during dash */}
      {isPlaying && hud?.dashing && (
        <div className="speed-lines fixed inset-0 pointer-events-none z-10 opacity-90" />
      )}

      {/* Vivid prismatic rainbow rays & pulsing frame during FEVER */}
      {isPlaying && hud?.fever && (
        <>
          <div
            className="fever-rays fixed inset-[-18%] pointer-events-none z-10"
            style={{ opacity: Math.min(0.85, 0.38 + hud.feverIntensity * 0.28) }}
          />
          <div className="fever-frame fixed inset-0 pointer-events-none z-10" />
        </>
      )}

      {/* Pulsing crimson edge vignette in the final 15 seconds */}
      {urgentTime && (
        <div className="urgent-vignette fixed inset-0 pointer-events-none z-[11]" />
      )}

      {/* Dramatic center countdown pulse in the final 5 seconds */}
      {finalCountdownNum !== null && (
        <div
          key={`cd-${finalCountdownNum}`}
          className="countdown-pulse fixed left-1/2 top-[44%] z-[16] pointer-events-none font-num text-[96px] sm:text-[136px] font-black text-rose-400 leading-none select-none"
          style={{
            textShadow: '0 6px 0 rgba(0,0,0,0.65), 0 0 36px rgba(244,63,94,0.8)',
          }}
        >
          {finalCountdownNum}
        </div>
      )}

      {/* Golden mid-game NEW BEST! hype banner */}
      {isPlaying && newBestToast !== null && (
        <div
          key={`new-best-${newBestToast}`}
          className="new-best-toast fixed left-1/2 z-[24] pointer-events-none whitespace-nowrap px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 border-2 border-white text-slate-950 font-num text-xs sm:text-sm font-black tracking-wider shadow-[0_8px_28px_rgba(251,191,36,0.75)]"
          style={{ top: 'calc(54px + env(safe-area-inset-top, 0px))' }}
        >
          NEW BEST! 自己ベスト突破
        </div>
      )}

      {/* Trash scan reticle & floating classification card */}
      {isPlaying && hud?.nearTrash && hud.nearTrash.screen.visible && (
        <>
          <div
            className={`fixed pointer-events-none z-10 w-[86px] h-[86px] rounded-full ${
              hud.nearTrash.locked
                ? 'reticle-lock border-[3px] border-amber-300 shadow-[0_0_20px_rgba(253,224,71,0.7)]'
                : 'reticle-spin border-2 border-dashed border-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.5)]'
            }`}
            style={{
              left: hud.nearTrash.screen.x,
              top: hud.nearTrash.screen.y,
            }}
          />
          <div
            className={`fixed pointer-events-none z-20 -translate-x-1/2 -translate-y-full rounded-lg px-3 py-2 bg-[#07131f]/95 border text-left shadow-xl min-w-[196px] ${
              hud.nearTrash.locked
                ? hud.nearTrash.hint
                  ? 'border-amber-300'
                  : 'border-slate-500/80'
                : 'border-sky-400/80'
            }`}
            style={{
              left: clampX(hud.nearTrash.screen.x, 106),
              top: Math.max(76, hud.nearTrash.screen.y - 52),
            }}
          >
            <div className="flex items-center gap-1.5 text-sm font-black text-white whitespace-nowrap">
              {hud.nearTrash.gold && (
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              )}
              <span>{hud.nearTrash.gold ? '黄金 ' : ''}{hud.nearTrash.name}</span>
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-white/10">
              <RulerMeasureUI
                variant="arena"
                compact
                sizeCm={hud.nearTrash.sizeCm}
                maxCm={hud.nearTrash.rulerMaxCm}
                progress={hud.nearTrash.measureProgress}
              />
            </div>
            {hud.mode === 'practice' ? (
              <div className="mt-1.5 pt-1.5 border-t border-white/10 text-[11px] font-bold text-sky-300 whitespace-nowrap">
                拾って奥の4択ルームへ！
              </div>
            ) : hud.nearTrash.locked ? (
              <div className="mt-1.5 pt-1.5 border-t border-white/10 text-[11px] font-bold leading-snug max-w-[200px]">
                {hud.nearTrash.hint ? (
                  <span className="text-amber-200">ヒント: {hud.nearTrash.hint}</span>
                ) : (
                  <span className="text-slate-400">ヒント未登録</span>
                )}
              </div>
            ) : (
              <div className="mt-1.5 pt-1.5 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1">
                  <span className={hud.nearTrash.measureProgress < 1 ? 'text-slate-400' : 'text-sky-300'}>
                    {hud.nearTrash.measureProgress < 1 ? 'サイズ計測後にヒント解析' : 'ヒントを解析中…'}
                  </span>
                  {hud.nearTrash.measureProgress >= 1 && (
                    <span className="font-num text-[10px] text-amber-300 tabular-nums">
                      {Math.round(hud.nearTrash.progress * 100)}%
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.nearTrash.measureProgress < 1 ? 'bg-slate-600' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.round(hud.nearTrash.progress * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Hoop lock-on reticle (stadium modes only; practice uses shoji-frame UI below) */}
      {isPlaying && !isPractice && hud?.aimGoal && hud.aimGoal.screen.visible && (
        <div
          className="fixed pointer-events-none z-10 w-[124px] h-[124px] -translate-x-1/2 -translate-y-1/2"
          style={{
            left: hud.aimGoal.screen.x,
            top: hud.aimGoal.screen.y,
          }}
        >
          <div
            className={`absolute left-1/2 top-1/2 w-[124px] h-[124px] rounded-full reticle-spin-rev border-4 border-dashed ${
              hud.aimGoal.isPowerSlam
                ? 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.8)]'
                : 'border-rose-400 shadow-[0_0_20px_rgba(251,113,133,0.75)]'
            }`}
          />
          <div
            className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded bg-[#07131f]/95 border text-[11px] font-black shadow-lg flex items-center gap-1"
            style={{
              borderColor: CATEGORY_META[hud.aimGoal.category].cssColor,
              color: hud.aimGoal.isPowerSlam ? '#fde047' : '#ffffff',
            }}
          >
            <CategoryIcon category={hud.aimGoal.category} />
            {CATEGORY_META[hud.aimGoal.category].label}
            {hud.aimGoal.isPowerSlam ? ' SLAM!' : ' LOCK'}
          </div>
        </div>
      )}

      {/* Wrong shoji selection marker during Practice Dojo result */}
      {isPlaying && !dojoScrollOpen && isPractice && hud?.practiceWrongDoorRect && (() => {
        const wRect = hud.practiceWrongDoorRect;
        return (
          <div
            className="fixed pointer-events-none z-[14] rounded-[2px] border-2 border-dashed border-rose-400/90 bg-rose-950/20"
            style={{
              left: wRect.left - 4,
              top: wRect.top - 4,
              width: wRect.width + 8,
              height: wRect.height + 8,
            }}
          >
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-[2px] bg-rose-950/95 border border-rose-400 font-wa text-[11px] font-bold text-rose-200 shadow">
              あなたの回答 ×
            </div>
          </div>
        );
      })()}

      {/* Shoji-frame rectangular selection UI for Practice Dojo */}
      {isPlaying && !dojoScrollOpen && isPractice && hud?.practiceDoorRect && (() => {
        const rect = hud.practiceDoorRect;
        const accent = rect.isResultCorrect
          ? '#e5c46c'
          : WA_DOOR_COLORS[rect.category];
        const cornerColor = rect.isResultCorrect ? '#f3d98b' : '#e5c46c';
        const glow = rect.isResultCorrect
          ? 'rgba(229,196,108,0.72)'
          : `${accent}cc`;
        return (
          <div
            className="fixed pointer-events-none z-[15] transition-all duration-150 ease-out"
            style={{
              left: rect.left - 6,
              top: rect.top - 6,
              width: rect.width + 12,
              height: rect.height + 12,
            }}
          >
            {/* Subtle glowing lacquer-gold frame matching shoji rectangle */}
            <div
              className={`absolute inset-0 rounded-[2px] border-2 ${rect.isResultCorrect ? 'animate-pulse' : ''}`}
              style={{
                borderColor: rect.isResultCorrect ? '#f3d98b' : 'rgba(245,235,214,0.75)',
                boxShadow: `0 0 22px ${glow}, inset 0 0 18px ${glow}`,
                backgroundColor: rect.isResultCorrect
                  ? 'rgba(229,196,108,0.08)'
                  : 'rgba(250,242,222,0.05)',
              }}
            />
            {/* 4 crisp traditional gold-leaf L-shaped corner brackets */}
            <div
              className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4"
              style={{ borderColor: cornerColor }}
            />
            <div
              className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4"
              style={{ borderColor: cornerColor }}
            />
            <div
              className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4"
              style={{ borderColor: cornerColor }}
            />
            <div
              className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4"
              style={{ borderColor: cornerColor }}
            />
            {/* Compact Japanese wooden-tag key prompt anchored cleanly on bottom-inside or top edge */}
            <div
              className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-[2px] bg-[#1a110d]/95 border font-wa text-[11px] font-bold tracking-[0.14em] shadow-lg"
              style={{
                borderColor: cornerColor,
                color: rect.isResultCorrect ? '#f3d98b' : '#faf2de',
              }}
            >
              <span className="hidden sm:inline">
                {rect.isResultCorrect ? 'Enter / Space / タップで正解を破る' : 'Enter / Space で突破'}
              </span>
              <span className="sm:hidden">
                {rect.isResultCorrect ? 'タップで正解を破る' : 'タップで突破'}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Floating world-space score popups */}
      {hud?.popups.map((p) => (
        <div
          key={p.id}
          className="fixed pointer-events-none z-20 -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap"
          style={{
            left: p.x,
            top: p.y,
            opacity: p.opacity,
            transform: `translate(-50%, -50%) scale(${p.scale})`,
          }}
        >
          <div
            className="font-num text-2xl sm:text-3xl font-black"
            style={{
              color: p.color,
              textShadow: '0 3px 0 #000, 0 0 12px rgba(0,0,0,0.6)',
            }}
          >
            {p.text}
          </div>
          {p.sub && (
            <div
              className="text-xs font-black text-white"
              style={{ textShadow: '0 2px 4px #000' }}
            >
              {p.sub}
            </div>
          )}
        </div>
      ))}

      {/* Center arcade callout + burst ring */}
      {isPlaying && hud?.lastCallout && (
        <div
          className="fixed inset-0 pointer-events-none z-20"
          style={hudShakeStyle}
        >
          {hud.comboEvent && hud.combo >= 2 && (
            <div
              key={`ring-${hud.comboEvent.id}`}
              className="callout-ring fixed left-1/2 top-[23%] z-[19] pointer-events-none w-44 h-44 rounded-full border-solid"
              style={{
                borderColor: hud.fever ? '#ff4fa3' : hud.lastCallout.color,
                boxShadow: `0 0 28px ${hud.fever ? '#fde047' : hud.lastCallout.color}`,
              }}
            />
          )}
          <div
            key={hud.lastCallout.id}
            className={`${
              hud.fever || hud.combo >= 3 ? 'callout-anim-super' : 'callout-anim'
            } ${
              isPractice ? 'font-brush tracking-[0.12em] ' : 'font-num tracking-wide '
            }fixed left-1/2 ${isPractice ? 'top-[38%]' : 'top-[23%]'} z-20 pointer-events-none text-3xl sm:text-5xl font-black whitespace-nowrap`}
            style={{
              color: isPractice ? '#f3d98b' : hud.lastCallout.color,
              textShadow: isPractice
                ? '0 3px 0 #1b110d, 0 0 18px rgba(184,50,39,0.75), 0 8px 22px rgba(0,0,0,0.8)'
                : hud.fever
                  ? '0 4px 0 #000, 0 0 22px #ff2e97, 0 0 42px #fde047'
                  : '0 4px 0 #000, 0 0 18px rgba(253,224,71,0.55), 0 10px 24px rgba(0,0,0,0.75)',
            }}
          >
            {hud.lastCallout.text}
          </div>
        </div>
      )}

      {/* Top minimal sports HUD (only during play / pause / finish) */}
      {hud && hud.phase !== 'title' && (
        <header
          className="fixed left-3 right-3 sm:left-5 sm:right-5 z-20 flex items-start justify-between gap-2 sm:gap-4 pointer-events-none"
          style={{ top: 'calc(10px + env(safe-area-inset-top, 0px))', ...hudShakeStyle }}
        >
          {/* Score & Combo (clean unboxed typography; traditional gold/washi styling in Practice Dojo) */}
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1.5 sm:gap-2.5 whitespace-nowrap">
              <span
                className={`${isPractice ? 'font-wa text-[#f3d98b]' : 'font-num text-amber-400'} text-2xl sm:text-3xl font-black tabular-nums leading-none`}
                style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}
              >
                {hud.score}
              </span>
              <span
                className={`text-xs font-bold ${isPractice ? 'font-wa text-[#efe3c8]' : 'text-slate-200'}`}
                style={{ textShadow: '0 1px 4px #000' }}
              >
                点
              </span>
              {hud.scoreMult > 1 && (
                <span
                  className="text-xs font-black text-amber-300 tabular-nums"
                  style={{ textShadow: '0 1px 4px #000' }}
                >
                  ×{hud.scoreMult}
                </span>
              )}
              <span className={isPractice ? 'text-[#c89e4b]/60 text-xs' : 'text-slate-400 text-xs'}>·</span>
              <span
                key={`combo-${hud.combo}-${hud.fever ? 'f' : 'n'}`}
                className={`${isPractice ? 'font-wa tracking-wider ' : ''}text-xs sm:text-sm font-black tabular-nums whitespace-nowrap shrink-0 ${
                  hud.combo > 0 ? 'combo-punch ' : ''
                }${
                  hud.fever
                    ? isPractice
                      ? 'text-[#f3d98b] text-sm sm:text-base'
                      : 'fever-text text-sm sm:text-base'
                    : hud.combo >= 3
                      ? isPractice
                        ? 'text-[#f0b47a]'
                        : 'text-amber-300'
                      : isPractice
                        ? 'text-[#efe3c8]'
                        : 'text-sky-300'
                }`}
                style={
                  hud.fever && !isPractice
                    ? undefined
                    : {
                        textShadow:
                          hud.combo >= 3
                            ? isPractice
                              ? '0 1px 4px #000, 0 0 12px rgba(229,196,108,0.65)'
                              : '0 1px 4px #000, 0 0 12px rgba(251,191,36,0.75)'
                            : '0 1px 4px #000',
                      }
                }
              >
                {isPractice
                  ? hud.fever
                    ? `絶好調 ${hud.combo}連破`
                    : `${hud.combo}連破`
                  : hud.fever
                    ? `FEVER ×${hud.combo}`
                    : `COMBO ${hud.combo}`}
              </span>
            </div>

            {/* Sleek FEVER charge / rainbow gauge */}
            {(hud.combo > 0 || hud.fever) && (
              <div className="mt-1.5 flex items-center gap-1 w-36 sm:w-44">
                {hud.fever ? (
                  <div className="h-2 w-full rounded-full bg-black/55 border border-amber-200/70 overflow-hidden shadow-[0_0_14px_rgba(255,79,163,0.65)]">
                    <div className="fever-bar h-full w-full" />
                  </div>
                ) : (
                  (() => {
                    const feverMax = hud.tutorialSteps?.feverThreshold ?? 5;
                    return Array.from({ length: feverMax }).map((_, i) => {
                      const filled = i < hud.combo;
                      return (
                        <div
                          key={i}
                          className="h-1.5 flex-1 rounded-full overflow-hidden bg-black/55 border border-white/20"
                        >
                          {filled && (
                            <div
                              className="h-full w-full transition-all duration-150"
                              style={{
                                background:
                                  hud.combo >= feverMax - 1
                                    ? 'linear-gradient(90deg, #ff4fa3, #fde047)'
                                    : hud.combo >= Math.max(1, feverMax - 2)
                                      ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                                      : 'linear-gradient(90deg, #38bdf8, #34d399)',
                                boxShadow:
                                  hud.combo >= Math.max(1, feverMax - 2)
                                    ? '0 0 8px rgba(253,224,71,0.8)'
                                    : '0 0 6px rgba(56,189,248,0.65)',
                              }}
                            />
                          )}
                        </div>
                      );
                    });
                  })()
                )}
              </div>
            )}

            {/* Held item readout (hidden in Shoji Dojo where current item is framed in header card) */}
            {!isPractice && (
              <div data-tutorial-tour="held" className="mt-1.5 flex flex-col gap-1.5 w-fit">
                <div
                  className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-1.5"
                  style={{ textShadow: '0 1px 4px #000' }}
                >
                  <span className="text-slate-400">所持:</span>
                  {hud.held ? (
                    <>
                      {hud.held.gold && (
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                      )}
                      <span className={hud.held.gold ? 'text-amber-300' : 'text-white'}>
                        {hud.held.gold ? '黄金 ' : ''}
                        {hud.held.name}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-300">手ぶら</span>
                  )}
                </div>
                {hud.held && (
                  <div className="bg-[#07131f]/78 border border-sky-400/35 rounded-md px-2 py-1.5 shadow-lg w-fit">
                    <RulerMeasureUI
                      variant="arena"
                      compact
                      sizeCm={hud.held.sizeCm}
                      maxCm={hud.held.rulerMaxCm}
                      progress={hud.held.measureProgress}
                    />
                    {hud.held.scanned ? (
                      <div className="mt-1.5 pt-1 border-t border-white/10 text-[10px] font-bold leading-snug max-w-[200px]">
                        {hud.held.hint ? (
                          <span className="text-amber-200">ヒント: {hud.held.hint}</span>
                        ) : (
                          <span className="text-slate-400">ヒント未登録</span>
                        )}
                      </div>
                    ) : hud.held.measureProgress >= 1 ? (
                      <div className="mt-1.5 pt-1 border-t border-white/10">
                        <div className="flex items-center justify-between gap-2 text-[9px] font-bold mb-0.5">
                          <span className="text-sky-300">ヒント解析中…</span>
                          <span className="font-num text-amber-300 tabular-nums">
                            {Math.round(hud.held.scanProgress * 100)}%
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-amber-400 transition-[width] duration-75"
                            style={{ width: `${Math.round(hud.held.scanProgress * 100)}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
            {isPlaying && !inPracticeQuiz && hud.tutorialActive && hud.tutorialSteps && (
              <TutorialMatchHud
                steps={hud.tutorialSteps}
                autoPickup={hud.autoPickup}
                onSkipToDojo={() => engineRef.current?.finishTutorialEarly()}
              />
            )}
          </div>

          {/* Timer & Utility controls */}
          <div
            data-dojo-tour={isPractice ? 'header' : undefined}
            className="flex items-center gap-2 pointer-events-auto"
          >
            {isPractice ? (
              <div className="text-right mr-1 min-w-[96px]">
                <div
                  className="font-wa text-xl sm:text-2xl font-extrabold text-[#f3d98b] tracking-wider tabular-nums leading-none"
                  style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}
                >
                  第{hud.practiceRoom}の間
                </div>
                <div
                  className="font-wa text-[10px] font-bold text-[#efe3c8]/85 tracking-wider leading-tight mt-0.5 whitespace-nowrap"
                  style={{ textShadow: '0 1px 4px #000' }}
                >
                  {hud.revengeActive
                    ? `リベンジ道場 · 残り ${hud.revengeRemaining ?? 0}`
                    : `障子道場 · 正解 ${hud.practiceCorrect}/${hud.practiceAnswered}`}
                </div>
              </div>
            ) : (
              <div className="text-right mr-1 min-w-[96px]">
                <div
                  className={`font-num text-2xl sm:text-3xl font-black tabular-nums leading-none ${
                    urgentTime
                      ? 'text-rose-400'
                      : hud.timeScale < 0.99
                        ? 'text-sky-300'
                        : 'text-white'
                  }`}
                  style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}
                >
                  {hud.timeLeft.toFixed(2)}
                </div>
                <div
                  className={`text-[10px] font-bold leading-tight mt-0.5 tabular-nums ${
                    hud.timeScale < 0.99 ? 'text-sky-300' : 'text-slate-300'
                  }`}
                  style={{ textShadow: '0 1px 4px #000' }}
                >
                  {hud.timeScale < 0.99
                    ? `SLOW ×${hud.timeScale.toFixed(1)}`
                    : hud.movingHoops
                      ? 'ゴール移動中'
                      : '残り秒'}
                </div>
              </div>
            )}

            {isPractice && (
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.setPaused(false);
                  setPracticeTourOpen(true);
                }}
                aria-label="道場の遊び方"
                className="w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer bg-[#1a110d]/90 border-[#c89e4b]/50 text-[#f3d98b] hover:bg-[#2c1e16]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => engineRef.current?.toggleBgm()}
              aria-label={hud.bgmMuted ? 'BGMをオンにする' : 'BGMをオフにする'}
              title={hud.bgmMuted ? 'BGM OFF' : 'BGM ON'}
              className={`w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer ${
                isPractice
                  ? 'bg-[#1a110d]/90 border-[#c89e4b]/50 hover:bg-[#2c1e16]'
                  : 'bg-[#08131f]/88 border-white/15 hover:bg-slate-800'
              } ${hud.bgmMuted || hud.muted ? 'text-slate-400 opacity-65' : 'text-amber-300'}`}
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-sfx="none"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? '音声をオンにする' : '音声をミュートにする'}
              className={`w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer ${
                isPractice
                  ? 'bg-[#1a110d]/90 border-[#c89e4b]/50 text-[#faf2de] hover:bg-[#2c1e16]'
                  : 'bg-[#08131f]/88 border-white/15 text-white hover:bg-slate-800'
              }`}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(hud.phase === 'playing')}
              aria-label="一時停止"
              className={`w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer ${
                isPractice
                  ? 'bg-[#1a110d]/90 border-[#c89e4b]/50 text-[#faf2de] hover:bg-[#2c1e16]'
                  : 'bg-[#08131f]/88 border-white/15 text-white hover:bg-slate-800'
              }`}
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Subtle audio controls on title screen top-right */}
      {!ogpMode && hud?.phase === 'title' && !catEditorOpen && (
        <div
          className="fixed right-4 z-40 flex items-center gap-2"
          style={{ top: 'calc(12px + env(safe-area-inset-top, 0px))' }}
        >
          <button
            type="button"
            onClick={() => openLeaderboard(hud.mode === 'daily' ? 'daily' : 'daily')}
            aria-label="ランキング"
            title="ランキング Top 10"
            className="w-10 h-10 rounded-lg bg-[#08131f]/88 border border-amber-400/35 hover:bg-slate-800 text-amber-300 flex items-center justify-center cursor-pointer"
          >
            <Trophy className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.toggleBgm()}
            aria-label={hud.bgmMuted ? 'BGMをオンにする' : 'BGMをオフにする'}
            title={hud.bgmMuted ? 'BGM OFF' : 'BGM ON'}
            className={`w-10 h-10 rounded-lg bg-[#08131f]/88 border border-white/15 hover:bg-slate-800 flex items-center justify-center cursor-pointer ${
              hud.bgmMuted || hud.muted ? 'text-slate-400 opacity-65' : 'text-amber-300'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-sfx="none"
            onClick={() => engineRef.current?.toggleMute()}
            aria-label={hud.muted ? '音声をオンにする' : '音声をミュートにする'}
            className="w-10 h-10 rounded-lg bg-[#08131f]/88 border border-white/15 text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Bottom controls during gameplay (hidden while inside Practice 4-panel quiz room) */}
      {isPlaying && hud && !inPracticeQuiz && (
        <>
          {/* Compact unobtrusive keyboard hint strip */}
          <div
            className="hidden sm:block fixed left-5 z-10 pointer-events-none text-xs font-bold text-slate-200/80 transition-opacity duration-500"
            style={{
              bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
              opacity: hud.hasMoved ? 0.35 : 0.9,
              textShadow: '0 1px 4px #000',
            }}
          >
            WASD / 矢印 移動 · Shift ダッシュ · Space 拾う / ダンク · R リトライ · P 一時停止
          </div>

          {/* Stamina + Action buttons */}
          <div
            data-tutorial-tour="actions"
            className="fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none"
            style={{ bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))' }}
          >
            {!hud.canAct && hud.held && !hud.dunking && (
              <div
                className="px-2.5 py-0.5 rounded-md bg-[#07131f]/90 border border-amber-300/60 text-[11px] font-black text-amber-200 whitespace-nowrap shadow-md"
              >
                ↑ 奥のゴールへ近づくとダンク可能！
              </div>
            )}
            {hud.autoPickup && !hud.held && !hud.dunking && (
              <div
                className="px-2 py-0.5 rounded-md bg-[#07131f]/85 border border-emerald-400/50 text-[10px] font-bold text-emerald-200 whitespace-nowrap shadow-sm"
              >
                自動取得 ON
              </div>
            )}
            <div className="w-28 h-2 rounded-full bg-black/60 border border-white/40 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-amber-300"
                style={{ width: `${Math.round(hud.stamina * 100)}%` }}
              />
            </div>

            <button
              type="button"
              disabled={!hud.canAct}
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.triggerAction();
              }}
              className={`pointer-events-auto w-24 h-24 sm:w-[104px] sm:h-[104px] rounded-full border-4 border-white font-black text-xl sm:text-2xl shadow-[0_6px_0_rgba(0,0,0,0.55)] transition-transform active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                hud.canAct
                  ? hud.held
                    ? 'btn-ready bg-rose-500 text-white shadow-[0_0_24px_rgba(251,191,36,0.75)]'
                    : 'btn-ready bg-amber-400 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.65)]'
                  : 'bg-slate-800/80 text-slate-300'
              }`}
            >
              {hud.actLabel}
            </button>
          </div>

          {/* Touch-friendly Dash button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.setDashButton(true);
            }}
            onPointerUp={() => engineRef.current?.setDashButton(false)}
            onPointerCancel={() => engineRef.current?.setDashButton(false)}
            onPointerLeave={() => engineRef.current?.setDashButton(false)}
            className={`fixed right-5 z-20 w-[72px] h-[72px] rounded-full border-2 border-white/90 font-bold text-xs flex flex-col items-center justify-center gap-0.5 shadow-[0_4px_0_rgba(0,0,0,0.55)] active:scale-95 cursor-pointer ${
              hud.dashing ? 'bg-sky-400 text-slate-950' : 'bg-[#0c2740]/92 text-white'
            }`}
            style={{ bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))' }}
          >
            <Zap className="w-5 h-5" aria-hidden="true" />
            ダッシュ
          </button>
        </>
      )}

      {/* Shoji-breaking Practice Dojo top wooden plaque prompt (waits until Sen-neko scroll closes) */}
      {isPlaying && !dojoScrollOpen && hud?.mode === 'practice' && hud.practiceStage && hud.held && (
        <PracticeQuizOverlay
          stage={hud.practiceStage}
          itemName={hud.held.name}
          isGold={hud.held.gold}
          room={hud.practiceRoom}
          selected={hud.practiceSelected}
          result={hud.practiceResult}
          streak={hud.combo}
          answered={hud.practiceAnswered}
          correct={hud.practiceCorrect}
          animateReveal={
            dojoPromptAnim &&
            practiceTourDone &&
            !practiceTourOpen &&
            dojoRevealKey === `${hud.practiceRoom}:${hud.held.name}`
          }
          sizeCm={hud.held.sizeCm}
          rulerMaxCm={hud.held.rulerMaxCm}
          measureProgress={hud.practiceMeasureProgress}
          onChoose={(cat) => engineRef.current?.submitPracticeChoice(cat)}
          onNext={() => engineRef.current?.nextPracticeRound()}
        />
      )}

      {/* Virtual touch joystick */}
      <div
        ref={stickRef}
        className="fixed z-20 w-[104px] h-[104px] rounded-full border-2 border-white/55 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        style={{ display: 'none' }}
      >
        <div
          ref={knobRef}
          className="absolute left-[32px] top-[32px] w-[40px] h-[40px] rounded-full bg-white/70"
        />
      </div>

      {/* Clean OGP capture frame (?view=ogp): title + live 3D background only */}
      {ogpMode && hud?.phase === 'title' && (
        <div className="fixed inset-x-0 top-[57.5%] -translate-y-1/2 z-30 flex flex-col items-center px-4 pointer-events-none select-none">
          <div className="text-center max-w-full">
            <div
              className="text-[clamp(0.6rem,min(2.1vw,2.1vh),0.9rem)] font-bold tracking-[0.2em] text-amber-300 mb-0.5 whitespace-nowrap"
              style={{
                textShadow: '0 2px 10px rgba(0,0,0,0.88), 0 0 18px rgba(10,22,36,0.68)',
              }}
            >
              3D TRASH SORTING BASKETBALL
            </div>
            <h1
              className="text-[clamp(2rem,min(8.2vw,10.2vh),4.75rem)] font-black tracking-tight text-white leading-none whitespace-nowrap"
              style={{
                textShadow: '0 4px 0 #0a1624, 0 10px 28px rgba(0,0,0,0.72)',
              }}
            >
              分別ダンク <span className="font-num text-amber-400">DX</span>
            </h1>
          </div>
        </div>
      )}

      {/* Overlays */}
      {!ogpMode &&
        hud?.phase === 'title' &&
        !catEditorOpen &&
        onboardingMode !== 'notice' &&
        onboardingMode !== 'profile' && (
        <TitleOverlay
          view={titleView}
          onChangeView={setTitleView}
          mode={hud.mode}
          matchMode={lastMatchMode}
          bestScore={hud.bestScore}
          playerName={playerName}
          catName={getCatDisplayName(catConfig)}
          equippedTitle={codexSummary.equippedTitle}
          codexUnlocked={codexSummary.unlocked}
          codexTotal={codexSummary.total}
          dojoPromptAnim={dojoPromptAnim}
          showDojoScrollOnStart={showDojoScrollOnStart}
          onToggleDojoPromptAnim={toggleDojoPromptAnim}
          onToggleShowDojoScrollOnStart={toggleShowDojoScrollOnStart}
          onSelectMode={(m) => {
            if (m !== 'practice') setLastMatchMode(m);
            engineRef.current?.setMode(m);
          }}
          onFlipToDojo={() => {
            if (hud.mode !== 'practice') setLastMatchMode(hud.mode);
            engineRef.current?.setMode('practice');
          }}
          onFlipToMatch={() => {
            engineRef.current?.setMode(lastMatchMode);
          }}
          onStart={() => {
            engineRef.current?.setPreviewMode(false);
            setCatEditorOpen(false);
            engineRef.current?.startGame(hud.mode);
          }}
          revengeCount={revengeCount}
          autoPickup={hud.autoPickup}
          vibrate={hud.vibrate}
          onToggleAutoPickup={() => engineRef.current?.toggleAutoPickup()}
          onToggleVibrate={() => engineRef.current?.toggleVibrate()}
          onStartRevenge={() => {
            engineRef.current?.setPreviewMode(false);
            setCatEditorOpen(false);
            engineRef.current?.startRevengeDojo();
          }}
          onOpenDict={() => setDictOpen(true)}
          onOpenCodex={() => {
            refreshCodexSummary();
            setCodexOpen(true);
          }}
          onOpenCatEditor={() => {
            setProgress(loadPlayerProgress());
            setCatEditorTab('preset');
            setCatEditorOpen(true);
            engineRef.current?.setPreviewMode(true);
          }}
          onOpenOnboarding={() => {
            setTitleView('home');
            if (hud.mode === 'practice') {
              engineRef.current?.setMode(lastMatchMode);
            }
            setOnboardingMode('tour');
          }}
          onOpenNotice={() => setOnboardingMode('notice')}
          onOpenDancingCat={() => setDancingCatOpen(true)}
          onOpenDaily={() => {
            setDailyOverview(getDailyOverview());
            setDailyOpen(true);
          }}
          onOpenReport={() => openReport()}
          daily={dailyOverview}
        />
      )}

      {!ogpMode && hud?.phase === 'title' && (onboardingMode === 'notice' || onboardingMode === 'profile') && (
        <Suspense fallback={null}>
          <OnboardingModal
            step={onboardingMode}
            playerName={playerName}
            catConfig={catConfig}
            onChangeStep={(next) => setOnboardingMode(next)}
            onChangePlayerName={(name) => {
              setPlayerName(name);
              writeStorageString(STORAGE_KEYS.playerName, name);
            }}
            onSelectCatPreset={(cfg) => {
              setCatConfig(cfg);
              engineRef.current?.setCatConfig(cfg, false, true);
            }}
            onStartTour={() => setOnboardingMode('tour')}
            onSkip={() => {
              writeStorageFlag(STORAGE_KEYS.onboardingDone, true);
              setOnboardingMode('closed');
            }}
            onOpenReport={() => openReport()}
          />
        </Suspense>
      )}

      {!ogpMode && hud?.phase === 'title' && onboardingMode === 'tour' && (
        <SpotlightTour
          startLabel="45秒お試し試合へ"
          onOpenProfile={() => setOnboardingMode('profile')}
          onFinish={(startImmediately) => {
            writeStorageFlag(STORAGE_KEYS.onboardingDone, true);
            setOnboardingMode('closed');
            if (startImmediately) {
              engineRef.current?.startTutorialMatch();
            }
          }}
        />
      )}

      {!ogpMode && hud?.phase === 'title' && catEditorOpen && (
        <Suspense fallback={null}>
          <CatEditorModal
            config={catConfig}
            progress={progress}
            initialTab={catEditorTab}
            onChange={(next, persist = true) => {
              setCatConfig(next);
              engineRef.current?.setCatConfig(next, true, persist);
            }}
            onRotate={(delta) => engineRef.current?.rotatePreview(delta)}
            onCameraChange={handlePreviewCameraChange}
            onClose={(finalCfg) => {
              setCatConfig(finalCfg);
              engineRef.current?.setCatConfig(finalCfg, false, true);
              setCatEditorOpen(false);
              engineRef.current?.setPreviewMode(false);
            }}
          />
        </Suspense>
      )}

      {hud?.phase === 'paused' && (
        <PauseOverlay
          isPractice={hud.mode === 'practice'}
          isTutorial={Boolean(hud.tutorialActive)}
          dojoPromptAnim={dojoPromptAnim}
          onToggleDojoPromptAnim={toggleDojoPromptAnim}
          autoPickup={hud.autoPickup}
          vibrate={hud.vibrate}
          onToggleAutoPickup={() => engineRef.current?.toggleAutoPickup()}
          onToggleVibrate={() => engineRef.current?.toggleVibrate()}
          onOpenDojoGuide={() => {
            engineRef.current?.setPaused(false);
            setPracticeTourOpen(true);
          }}
          onOpenTutorialGuide={() => {
            engineRef.current?.setPaused(false);
            setTutorialTourOpen(true);
          }}
          onOpenScroll={() => {
            setDojoScrollMode('peek');
            engineRef.current?.setPaused(false);
            setDojoScrollOpen(true);
          }}
          onResume={() => engineRef.current?.setPaused(false)}
          onFinish={() => engineRef.current?.finishPractice()}
          onRestart={() => {
            engineRef.current?.restartCurrentMode();
          }}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {isPlaying && isPractice && !dojoScrollOpen && practiceTourOpen && (
        <SpotlightTour
          steps={DOJO_SPOTLIGHT_STEPS}
          theme="dojo"
          ariaLabel="障子道場の遊び方"
          finishLabel="修行スタート"
          showStartButton={false}
          onFinish={() => handleClosePracticeTour()}
        />
      )}

      {isPlaying && !isPractice && hud?.tutorialActive && tutorialTourOpen && (
        <SpotlightTour
          steps={TUTORIAL_MATCH_SPOTLIGHT_STEPS}
          theme="arena"
          ariaLabel="お試し試合ガイド"
          finishLabel="試合スタート"
          showStartButton={false}
          onFinish={() => setTutorialTourOpen(false)}
        />
      )}

      {dojoScrollOpen && hud?.mode === 'practice' && hud.phase === 'playing' && (
        <Suspense fallback={null}>
          <SenNekoScrollModal
            mode={dojoScrollMode}
            showOnStart={showDojoScrollOnStart}
            onToggleShowOnStart={toggleShowDojoScrollOnStart}
            onClose={handleCloseDojoScroll}
          />
        </Suspense>
      )}

      {hud?.phase === 'finished' && hud.summary && (
        <ResultOverlay
          summary={hud.summary}
          playerName={playerName}
          catName={getCatDisplayName(catConfig)}
          catPresetId={catConfig.presetId ?? undefined}
          equippedTitle={codexSummary.equippedTitle}
          onReplay={() => {
            engineRef.current?.restartCurrentMode();
          }}
          onTitle={() => engineRef.current?.returnToTitle()}
          onOpenDict={() => setDictOpen(true)}
          onOpenCodex={() => {
            refreshCodexSummary();
            setCodexOpen(true);
          }}
          onOpenCostumes={() => {
            setProgress(loadPlayerProgress());
            setCatEditorTab('costume');
            engineRef.current?.returnToTitle();
            setCatEditorOpen(true);
            engineRef.current?.setPreviewMode(true);
          }}
          onOpenDancingCat={() => setDancingCatOpen(true)}
          onOpenLeaderboard={openLeaderboard}
          onUpdatePlayerName={(name) => {
            const trimmed = name.slice(0, 16);
            setPlayerName(trimmed);
            writeStorageString(STORAGE_KEYS.playerName, trimmed);
          }}
          onStartRevenge={(itemIds) => {
            engineRef.current?.setPreviewMode(false);
            setCatEditorOpen(false);
            engineRef.current?.startRevengeDojo(itemIds);
          }}
          onOpenDojoGuide={() => {
            engineRef.current?.setPreviewMode(false);
            setCatEditorOpen(false);
            engineRef.current?.startGame('practice');
            setPracticeTourOpen(true);
          }}
        />
      )}

      {/* Fleeting Japanese hanko unlock toast */}
      {!ogpMode && unlockToast && (
        <div
          className="fixed right-3 sm:right-5 z-[45] pointer-events-none flex items-center gap-2.5 px-3.5 py-2.5 rounded-[4px] border-2 border-[#e5c46c] bg-[#1a110d]/95 shadow-[0_10px_28px_rgba(0,0,0,0.7)]"
          style={{ top: 'calc(64px + env(safe-area-inset-top, 0px))' }}
        >
          <span className="w-8 h-8 shrink-0 rounded-[3px] bg-[#b83227] text-[#faf2de] font-brush text-lg font-bold flex items-center justify-center rotate-[-4deg]">
            {unlockToast.seal}
          </span>
          <div className="min-w-0">
            <div className="font-wa text-[10px] font-bold tracking-[0.18em] text-[#f3d98b]">
              称号開放！
            </div>
            <div className="font-wa text-sm font-extrabold text-[#faf2de] truncate max-w-[180px]">
              {unlockToast.titles.join(' · ')}
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {dailyOpen && (
          <DailyMissionModal
            daily={dailyOverview}
            onClose={() => setDailyOpen(false)}
          />
        )}

        {leaderboardOpen && (
          <LeaderboardModal
            initialMode={leaderboardMode}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}

        {codexOpen && (
          <DojoCodexModal
            onClose={handleCloseCodex}
            onTitleChange={refreshCodexSummary}
          />
        )}

        {dictOpen && (
          <ShibuyaDictModal
            onClose={handleCloseDict}
            onOpenReport={(itemName) => openReport(itemName)}
            onOpenAssetReview={() => {
              setDictOpen(false);
              onOpenAssetReview();
            }}
          />
        )}

        {reportOpen && (
          <ReportModal
            initialItemName={reportPresetItem}
            currentMode={hud?.mode}
            externalFormUrl={COMMUNITY_LINKS.feedbackFormUrl || undefined}
            onClose={() => setReportOpen(false)}
          />
        )}

        {dancingCatOpen && (
          <DancingCatModal
            catConfig={catConfig}
            playerName={playerName}
            onEquipFugou={() => {
              const next: CatConfig = { ...catConfig, costume: 'fugou' };
              setCatConfig(next);
              setProgress(loadPlayerProgress());
              engineRef.current?.setCatConfig(next, false, true);
            }}
            onClose={() => {
              setProgress(loadPlayerProgress());
              setDancingCatOpen(false);
            }}
          />
        )}
      </Suspense>

      {/* WebGL fallback notice if unavailable */}
      {hud?.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08111a] p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-rose-500/40 bg-[#141f2d] p-6">
            <div className="text-lg font-black text-rose-400 mb-2">表示エラー</div>
            <p className="text-sm text-slate-200">{hud.webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function isAssetReviewUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('view') === 'assets';
}

function isBgmPreviewUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('view') === 'bgm';
}

function isOgpCaptureUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const search = new URLSearchParams(window.location.search);
  if (search.get('view') === 'ogp') return true;
  const hash = window.location.hash.toLowerCase();
  return hash === '#ogp' || hash.includes('view=ogp');
}

export default function App() {
  const [reviewOpen, setReviewOpen] = useState<boolean>(() => isAssetReviewUrl());
  const [bgmPreviewOpen, setBgmPreviewOpen] = useState<boolean>(() => isBgmPreviewUrl());
  const [ogpMode, setOgpMode] = useState<boolean>(() => isOgpCaptureUrl());

  useEffect(() => {
    const syncFromUrl = () => {
      setReviewOpen(isAssetReviewUrl());
      setBgmPreviewOpen(isBgmPreviewUrl());
      setOgpMode(isOgpCaptureUrl());
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      if (e.shiftKey && (e.code === 'KeyO' || e.key === 'O') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setOgpMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openReview = useCallback(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'assets');
      window.history.replaceState({}, '', url.toString());
    }
    setOgpMode(false);
    setReviewOpen(true);
  }, []);

  const closeReview = useCallback(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      window.history.replaceState({}, '', url.toString());
    }
    setReviewOpen(false);
  }, []);

  const closeBgmPreview = useCallback(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      window.history.replaceState({}, '', url.toString());
    }
    setBgmPreviewOpen(false);
  }, []);

  if (bgmPreviewOpen) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 flex items-center justify-center bg-[#08111a] text-slate-300 text-sm font-bold">
            BGMキー聴き比べを読み込み中...
          </div>
        }
      >
        <BgmKeyPreviewPage onExit={closeBgmPreview} />
      </Suspense>
    );
  }
  if (reviewOpen) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 flex items-center justify-center bg-[#08111a] text-slate-300 text-sm font-bold">
            3Dアセットレビューを読み込み中...
          </div>
        }
      >
        <AssetReviewPage onExit={closeReview} />
      </Suspense>
    );
  }
  return <GameApp onOpenAssetReview={openReview} ogpMode={ogpMode} />;
}
