import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RefreshCw, ScrollText } from 'lucide-react';
import { SenNeko3DPortrait } from './SenNeko3DPortrait';
import { recordScrollRead } from '../game/achievements';
import { WA_DOOR_COLORS } from '../game/practiceCorridor';
import { CATEGORY_META, type TrashCategory } from '../game/types';

export interface DojoTipScroll {
  id: string;
  title: string;
  categories: TrashCategory[];
  summary: string;
  body: string;
  quote: string;
}

const DOJO_TIP_SCROLLS: DojoTipScroll[] = [
  {
    id: 'oil_dirty',
    title: '可燃と資源の違い',
    categories: ['burn', 'res'],
    summary: '汚れが落ちるかで運命が分かれる',
    body: 'プラスチック製容器や発泡スチロールトレイ、びん・カン・ペットボトルも、汚れが落ちなければ「資源」ではなく「可燃ごみ」へ。油の容器なども可燃じゃ！',
    quote: '「洗うて清く、汚れたら潔く可燃へじゃ。」',
  },
  {
    id: 'paper_trap',
    title: '紙でも資源にならぬ品',
    categories: ['burn', 'res'],
    summary: '見た目だけで油断するでない',
    body: 'カーボン紙・感熱紙・金銀の紙・写真・のり付けやビニールコートされた紙箱・紙コップは「可燃ごみ」。資源の紙と混同せぬよう目を光らせよ。',
    quote: '「ひと手間ある紙ほど、可燃に潜んでおるぞ。」',
  },
  {
    id: 'size_30cm',
    title: '三十センチ角の境界',
    categories: ['other', 'burn'],
    summary: '大きさ次第で粗大ごみへ',
    body: 'クッション・革製品・プラスチック製植木鉢・ウレタンなどは、一辺が30cm角以上になると「粗大ごみ」扱いとなるぞ。寸法を胸に刻め。',
    quote: '「大は小を兼ねぬ。30cmを超えれば粗大の道じゃ。」',
  },
  {
    id: 'mobile_battery',
    title: '電池と充電池の心得',
    categories: ['other'],
    summary: '集積所へは出さず拠点回収へ',
    body: 'モバイルバッテリー・小型充電式電池・電動自転車のバッテリーは「拠点回収」。メーカー・販売店または区の回収拠点へ届けるのじゃ（膨張・破損品も回収）。',
    quote: '「火を吹かぬよう、必ず正しき拠点へ納めよ。」',
  },
  {
    id: 'small_appliances',
    title: '小型家電のゆくえ',
    categories: ['nonburn'],
    summary: '拠点回収あり、集積所なら不燃',
    body: '携帯電話・ACアダプター・携帯ゲーム機器・携帯音楽プレーヤーは小型家電の拠点回収あり。道場（集積所扱い）では「不燃ごみ」の障子を目指せ！',
    quote: '「小さなからくり品は、三の障子『不燃』じゃぞ。」',
  },
  {
    id: 'dual_material',
    title: '紙とプラの見極め',
    categories: ['res', 'burn'],
    summary: '同じ品名でも素材で別ルート',
    body: 'カップめん容器・カード・薬のシートは素材をよく見よ。プラスチック製は「資源」、紙製や汚れて落ちぬものは「可燃ごみ」と覚えよ。',
    quote: '「札の名よりも、その身の素材を凝視するべし。」',
  },
  {
    id: 'appliance_recycle',
    title: '区では集めぬ大物',
    categories: ['other'],
    summary: '家電リサイクル対象を見抜け',
    body: '衣類乾燥機などの家電リサイクル対象品は「区では収集しません」。道場の4択では迷わず「四（粗大・他）」の障子を突き破るがよい！',
    quote: '「集めぬ品こそ、知って備えるが達人の技よ。」',
  },
  {
    id: 'flowerpot_soil',
    title: '植木鉢の作法',
    categories: ['res', 'other'],
    summary: '土と植物を払ってから資源へ',
    body: 'プラスチック製の植木鉢は、植物・土・砂利を取り除けば「資源」。ただし30cm角以上になれば「粗大ごみ」となるゆえ要注意じゃ。',
    quote: '「土を払い、大きさを測ってから送り出すのじゃ。」',
  },
  {
    id: 'diaper_rule',
    title: 'おむつのひと手間',
    categories: ['burn'],
    summary: '汚物を除いて可燃ごみへ',
    body: 'おむつ・紙おむつは「可燃ごみ」じゃが、汚物を取り除いてから出すのが渋谷の作法。ひと手間の気配りが街を清めるのじゃ。',
    quote: '「気配りひとつ、これすなわち分別の極意。」',
  },
  {
    id: 'bicycle_reuse',
    title: 'まだ乗れる自転車',
    categories: ['other'],
    summary: '自転車集積所で拠点回収',
    body: 'まだ乗れる自転車は捨てずに「拠点回収（自転車集積所）」へ。道場の区分では「四（粗大・他）」の障子に潜んでおるぞ。',
    quote: '「次なる乗り手へ繋ぐのも、また循環じゃな。」',
  },
];

const LOADING_DURATION_MS = 3500;

const LOADING_MESSAGES = [
  { upTo: 0.28, text: '道場の畳を整えておる…' },
  { upTo: 0.56, text: '四つの障子を張り替えておる…' },
  { upTo: 0.84, text: '墨をすり、お題を清書しておる…' },
  { upTo: 1.01, text: 'いざ、開門の準備完了じゃ！' },
];

function pickRandomScroll(excludeId?: string): DojoTipScroll {
  const pool =
    excludeId && DOJO_TIP_SCROLLS.length > 1
      ? DOJO_TIP_SCROLLS.filter((s) => s.id !== excludeId)
      : DOJO_TIP_SCROLLS;
  return pool[Math.floor(Math.random() * pool.length)];
}

interface SenNekoScrollModalProps {
  mode: 'loading' | 'peek';
  showOnStart: boolean;
  onToggleShowOnStart: () => void;
  onClose: () => void;
}

export function SenNekoScrollModal({
  mode,
  showOnStart,
  onToggleShowOnStart,
  onClose,
}: SenNekoScrollModalProps) {
  const [scroll, setScroll] = useState<DojoTipScroll>(() => pickRandomScroll());
  const [animSeq, setAnimSeq] = useState(0);
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const startedAtRef = useRef<number>(performance.now());
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const finish = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onCloseRef.current();
    }, 260);
  }, []);

  // Smooth ~6.5s decorative dojo loading bar (only when entering from Title)
  useEffect(() => {
    if (mode !== 'loading') return;
    startedAtRef.current = performance.now();
    setProgress(0);
    let rafId = 0;
    const tick = () => {
      if (closingRef.current) return;
      const elapsed = Math.max(0, performance.now() - startedAtRef.current);
      const ratio = Math.min(1, elapsed / LOADING_DURATION_MS);
      setProgress(ratio);
      if (ratio >= 1) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, animSeq, finish]);

  // Capture-phase Enter/Space/Escape handler so pressing Enter to start never triggers the first shoji door
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) {
          finish();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [finish]);

  // Record scroll reading for 仙ネコの弟子 achievement
  useEffect(() => {
    recordScrollRead();
  }, [scroll.id]);

  const handleReroll = () => {
    setScroll((prev) => pickRandomScroll(prev.id));
    setAnimSeq((s) => s + 1);
  };

  const statusText =
    LOADING_MESSAGES.find((m) => progress < m.upTo)?.text ?? LOADING_MESSAGES[3].text;
  const remainSec = Math.max(0, Math.ceil(((1 - progress) * LOADING_DURATION_MS) / 1000));

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center p-4 overflow-y-auto transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 34%, rgba(74, 42, 24, 0.96) 0%, rgba(22, 13, 10, 0.98) 58%, rgba(10, 6, 5, 0.99) 100%)',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Subtle decorative corner framing */}
      <div
        className="pointer-events-none fixed inset-3 sm:inset-5 border border-[#c89e4b]/25 rounded-sm"
        aria-hidden="true"
      />

      <div className="relative my-auto w-full max-w-xl flex flex-col items-center gap-3.5 sm:gap-4">
        {/* Live 3D Yukimochi baguette cat wearing dojo-exclusive Sennin costume (cleanly separated above scroll!) */}
        <div className="relative z-10 flex flex-col items-center">
          <div
            className="relative w-48 h-28 sm:w-56 sm:h-32 rounded-2xl border-[3px] border-[#e5c46c] overflow-hidden transition-shadow duration-150"
            style={{
              background:
                mode === 'loading' && progress > 0.72
                  ? 'radial-gradient(circle at 50% 60%, #fff7db 0%, #f7dfa0 58%, #e5b858 100%)'
                  : 'radial-gradient(circle at 50% 62%, #faf2de 0%, #efe0bb 68%, #dfc996 100%)',
              boxShadow:
                mode === 'loading' && progress > 0.5
                  ? `0 10px 28px rgba(0,0,0,0.68), 0 0 ${Math.round(20 + progress * 34)}px rgba(243,217,139,${(0.35 + progress * 0.45).toFixed(2)})`
                  : '0 10px 28px rgba(0,0,0,0.68), 0 0 22px rgba(229,196,108,0.36)',
            }}
          >
            <SenNeko3DPortrait progress={progress} spinning={mode === 'loading'} />
          </div>
          <div className="relative z-10 mt-1.5 px-4 py-0.5 rounded-[2px] bg-[#1a110d] border border-[#e5c46c]/85 font-wa text-[11px] sm:text-xs font-bold tracking-[0.2em] text-[#f3d98b] shadow-md whitespace-nowrap">
            {mode === 'loading' && progress >= 0.85
              ? '仙ネコ師範 · 超高速回転中!!'
              : mode === 'loading' && progress >= 0.55
                ? '仙ネコ師範 · 気合注入中…!'
                : `仙ネコ師範 · ${mode === 'loading' ? '道場入りの心得' : '修行の巻物'}`}
          </div>
        </div>

        {/* Unfurling Japanese Washi Scroll */}
        <div
          key={`${scroll.id}-${animSeq}`}
          className="scroll-unfurl relative w-full flex items-stretch shadow-[0_18px_48px_rgba(0,0,0,0.72)]"
        >
          {/* Left wooden scroll rod */}
          <div
            className="w-3.5 sm:w-4 shrink-0 rounded-full bg-gradient-to-r from-[#3a2214] via-[#7c4d2d] to-[#2e1a10] border-y-4 border-[#e5c46c] shadow-inner"
            aria-hidden="true"
          />

          {/* Aged cream washi paper body */}
          <div className="flex-1 bg-gradient-to-b from-[#faf2de] via-[#f4e7c8] to-[#ecdbaf] border-y-[6px] border-[#3d2518] px-5 py-5 sm:px-7 sm:py-6 text-[#231813] relative overflow-hidden">
            <div
              className="pointer-events-none absolute inset-2 border border-[#b83227]/35"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-3 border border-[#c89e4b]/45"
              aria-hidden="true"
            />

            {/* Header */}
            <div className="relative flex flex-col items-center text-center">
              <div className="flex items-center gap-2 mb-1.5 flex-wrap justify-center">
                <span className="inline-flex items-center gap-1 font-wa text-[11px] font-bold tracking-[0.16em] text-[#8c251c]">
                  <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
                  本日の心得
                </span>
                {scroll.categories.map((cat) => (
                  <span
                    key={cat}
                    className="px-1.5 py-0.5 rounded-[2px] text-[10px] font-wa font-bold text-[#faf2de] leading-none"
                    style={{ backgroundColor: WA_DOOR_COLORS[cat] }}
                  >
                    {CATEGORY_META[cat].label}
                  </span>
                ))}
              </div>

              <h2 className="font-brush text-2xl sm:text-3xl font-bold text-[#1c1310] tracking-wider leading-tight">
                {scroll.title}
              </h2>
              <div className="font-wa text-xs sm:text-sm font-bold text-[#7c3f1d] mt-1 tracking-wide">
                ― {scroll.summary} ―
              </div>
            </div>

            {/* Body text */}
            <p className="relative font-wa text-sm sm:text-[15px] font-semibold leading-relaxed text-[#2d1f18] mt-3.5 px-1">
              {scroll.body}
            </p>

            {/* Sen-neko quote + hanko stamp */}
            <div className="relative mt-3.5 pt-2.5 border-t border-[#8c6b3a]/30 flex items-center justify-between gap-3">
              <span className="font-brush text-sm sm:text-base text-[#6d2219] leading-snug">
                {scroll.quote}
              </span>
              <span
                className="shrink-0 w-7 h-7 flex items-center justify-center bg-[#b83227] text-[#faf2de] font-wa text-xs font-extrabold rounded-[2px] shadow-sm select-none"
                aria-hidden="true"
              >
                仙
              </span>
            </div>

            {/* Actions */}
            <div className="relative mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finish();
                }}
                className="flex-1 py-2.5 px-5 rounded-[3px] bg-[#b83227] hover:bg-[#cb3b2f] active:translate-y-0.5 border border-[#e5c46c] text-[#faf2de] font-wa font-extrabold text-sm sm:text-base tracking-[0.12em] flex items-center justify-center gap-2 shadow-[0_4px_0_#591712] cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                {mode === 'loading' ? '今すぐ道場へ' : '修行へ戻る'}
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-[2px] bg-black/25 border border-[#e5c46c]/55 text-[10px] font-wa font-bold leading-none text-[#f3d98b]">
                  Enter
                </kbd>
              </button>
              <button
                type="button"
                onClick={handleReroll}
                className="py-2.5 px-3.5 rounded-[3px] bg-[#2c1e16] hover:bg-[#3e2a1f] border border-[#c89e4b]/65 text-[#f3d98b] font-wa font-bold text-xs tracking-wider flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                別の巻物
              </button>
            </div>
          </div>

          {/* Right wooden scroll rod */}
          <div
            className="w-3.5 sm:w-4 shrink-0 rounded-full bg-gradient-to-r from-[#2e1a10] via-[#7c4d2d] to-[#3a2214] border-y-4 border-[#e5c46c] shadow-inner"
            aria-hidden="true"
          />
        </div>

        {/* Decorative Dojo Loading bar (when entering from Title) */}
        <div className="w-full max-w-md px-2">
          {mode === 'loading' && (
            <>
              <div className="flex items-center justify-between text-xs font-wa font-bold text-[#efe3c8] mb-1.5 tracking-wider">
                <span>{statusText}</span>
                <span className="tabular-nums text-[#f3d98b]">
                  {Math.round(progress * 100)}%
                  <span className="ml-1.5 text-[11px] text-[#efe3c8]/65">
                    ({remainSec}秒)
                  </span>
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#1a110d] border border-[#c89e4b]/55 overflow-hidden shadow-inner">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${Math.round(progress * 100)}%`,
                    background:
                      'linear-gradient(90deg, #b83227 0%, #d48834 50%, #f3d98b 100%)',
                    boxShadow: '0 0 12px rgba(243, 217, 139, 0.55)',
                  }}
                />
              </div>
            </>
          )}

          {/* Quiet preference toggle */}
          <label className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-wa font-semibold text-[#efe3c8]/75 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showOnStart}
              onChange={onToggleShowOnStart}
              className="accent-[#b83227] w-3.5 h-3.5 cursor-pointer"
            />
            訓練開始前に読み込み＆仙ネコの巻物を表示
          </label>
        </div>
      </div>
    </div>
  );
}
