import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Play, X } from 'lucide-react';

export interface SpotlightStep {
  selector: string;
  title: string;
  body: string;
  footnote?: string;
}

export const HOME_SPOTLIGHT_STEPS: SpotlightStep[] = [
  {
    selector: '[data-tour="start"]',
    title: 'ここからスタート！',
    body: '押すとモード選択画面に進み、「試合（スタンダード / ハード / スピード）」と「練習（障子道場）」から選べます。',
    footnote: 'PC: WASD/矢印・Space・Shift・Rリトライ　／　スマホ: 画面ドラッグ・右ボタン',
  },
  {
    selector: '[data-tour="daily"]',
    title: 'デイリー目標と連続記録',
    body: '毎日0時に更新される3つの目標と連続プレイ日数を確認できます。スキマ時間の挑戦にどうぞ！',
  },
  {
    selector: '[data-tour="cat"]',
    title: '相棒の猫をカスタマイズ',
    body: '毛色・耳・しっぽ・衣装を着せ替えできます。実績を解放すると新しい衣装が増えていきます！',
  },
  {
    selector: '[data-tour="dict"]',
    title: '分別図鑑（全221品目）',
    body: '渋谷区の分別ルールや3Dモデルをいつでも検索・確認できます。迷った時の復習に便利です。',
  },
  {
    selector: '[data-tour="codex"]',
    title: '皆伝帳（実績・称号）',
    body: '累計ダンクや道場突破の記録でスタンプと称号が解放されます。お気に入りの称号を装備しましょう！',
  },
];

export const DOJO_SPOTLIGHT_STEPS: SpotlightStep[] = [
  {
    selector: '[data-dojo-tour="plaque"]',
    title: 'お題の木札',
    body: 'いま出題されている品目名と部屋番号が表示されます。時間制限はないので、じっくり分別を考えてみましょう。',
  },
  {
    selector: '[data-dojo-tour="ruler"]',
    title: '竹尺で大きさを確認',
    body: '品目のおおよその長さを表示します。30cmが粗大ごみの境目になる品目を見極めるヒントになります。',
  },
  {
    selector: '[data-dojo-tour="hint"]',
    title: '4枚の障子から正解を突破！',
    body: '可燃・資源・不燃・粗大/他の障子を選んで突破しましょう。間違えても解説が出て、正解の障子を破って進めます。',
    footnote: '障子をタップ ／ ← → ＋ Enter ／ 1〜4キー',
  },
  {
    selector: '[data-dojo-tour="header"]',
    title: '進捗と「道場の案内」',
    body: '正解数や部屋数はここで確認できます。「？」ボタンを押すと、この道場ガイドをいつでも見直せます。',
  },
];

export const TUTORIAL_MATCH_SPOTLIGHT_STEPS: SpotlightStep[] = [
  {
    selector: '[data-tutorial-tour="checklist"]',
    title: 'お試し試合の流れ（45秒）',
    body: '移動・ダッシュでゴミを拾い、奥のゴールへダンクしましょう。お試し中は3連続正解でFEVERを体験できます（本番は5連続）。',
  },
  {
    selector: '[data-tutorial-tour="held"]',
    title: 'サイズ計測とヒント解析（2段階）',
    body: 'ゴミに近づくか持つと、まずサイズを計測し、続けてヒント解析が始まります。答えそのものは出ないので、見た目・サイズ・ヒントで判断しましょう。',
  },
  {
    selector: '[data-tutorial-tour="gold"]',
    title: '黄金ゴミは得点2倍＆+5秒！',
    body: '足元の金の輪と光沢が目印の黄金ゴミを正しくダンクすると、得点2倍に加えて制限時間が+5秒されます。見かけたら優先して狙いましょう。',
  },
  {
    selector: '[data-tutorial-tour="actions"]',
    title: 'ダンク＆一時停止の設定',
    body: 'ゴールへ近づくとロックオンされ、ダンクボタン（Space）でダンクシュートをかまします。一時停止から自動取得・バイブ・BGMの変更や、このガイドの見直しもできます。',
    footnote: 'WASD/矢印 移動 · Shift ダッシュ · Space 拾う/ダンク · P 一時停止',
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface SpotlightTourProps {
  steps?: SpotlightStep[];
  theme?: 'arena' | 'dojo';
  ariaLabel?: string;
  finishLabel?: string;
  startLabel?: string;
  showStartButton?: boolean;
  onOpenProfile?: () => void;
  onFinish: (startImmediately: boolean) => void;
}

const PAD = 6;
const MARGIN = 12;
const CARD_MAX_W = 340;

export function SpotlightTour({
  steps = HOME_SPOTLIGHT_STEPS,
  theme = 'arena',
  ariaLabel = '操作ガイド',
  finishLabel = '完了',
  startLabel = '試合スタート',
  showStartButton = true,
  onOpenProfile,
  onFinish,
}: SpotlightTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);
  const [vw, setVw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  const [vh, setVh] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 720));

  const step = steps[stepIdx] ?? steps[0];
  const isLast = stepIdx === steps.length - 1;
  const isDojo = theme === 'dojo';

  const measure = useCallback(() => {
    setVw(window.innerWidth);
    setVh(window.innerHeight);
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top - PAD,
      left: r.left - PAD,
      width: r.width + PAD * 2,
      height: r.height + PAD * 2,
    });
  }, [step.selector]);

  useLayoutEffect(() => {
    measure();
    const raf = requestAnimationFrame(measure);
    const timer = window.setTimeout(measure, 90);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onFinish(false);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (isLast) onFinish(false);
        else setStepIdx((i) => Math.min(steps.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLast, onFinish, steps.length]);

  const cardWidth = Math.min(CARD_MAX_W, Math.max(240, vw - MARGIN * 2));
  let cardLeft = (vw - cardWidth) / 2;
  let cardBottom: number | undefined;
  let cardTop: number | undefined;

  if (rect) {
    const centerX = rect.left + rect.width / 2;
    cardLeft = Math.max(MARGIN, Math.min(vw - cardWidth - MARGIN, centerX - cardWidth / 2));
    const spaceAbove = rect.top - MARGIN;
    const spaceBelow = vh - (rect.top + rect.height) - MARGIN;
    if (spaceAbove >= 190 || spaceAbove >= spaceBelow) {
      cardBottom = Math.max(MARGIN, vh - rect.top + 14);
    } else {
      cardTop = Math.max(MARGIN, Math.min(vh - 220, rect.top + rect.height + 14));
    }
  } else {
    cardTop = Math.max(MARGIN, vh * 0.25);
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`${ariaLabel} ${stepIdx + 1}/${steps.length}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Click-blocker over dimmed backdrop */}
      <div
        className="absolute inset-0"
        onClick={() => (isLast ? onFinish(false) : setStepIdx((i) => i + 1))}
      />

      {/* Spotlight cutout frame (outer darkness rendered via giant box-shadow) */}
      {rect ? (
        <div
          className={`pointer-events-none fixed transition-all duration-300 ease-out border-2 ${
            isDojo ? 'rounded-md border-[#e5c46c]' : 'rounded-xl border-amber-400'
          }`}
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            boxShadow: isDojo
              ? '0 0 0 9999px rgba(10, 6, 5, 0.78), 0 0 22px rgba(229, 196, 108, 0.5)'
              : '0 0 0 9999px rgba(4, 10, 18, 0.78), 0 0 22px rgba(251, 191, 36, 0.45)',
          }}
        />
      ) : (
        <div
          className={`pointer-events-none fixed inset-0 ${
            isDojo ? 'bg-[#0a0605]/78' : 'bg-[#040a12]/78'
          }`}
        />
      )}

      {/* Floating explanation card */}
      <div
        className={`fixed max-h-[calc(100vh-24px)] overflow-y-auto p-4 shadow-2xl transition-all duration-300 ease-out border ${
          isDojo
            ? 'rounded-lg border-[#e5c46c]/65 bg-[#1a110d]/98'
            : 'rounded-2xl border-amber-400/50 bg-[#0a1724]/98'
        }`}
        style={{
          width: `${cardWidth}px`,
          left: `${cardLeft}px`,
          ...(cardBottom !== undefined ? { bottom: `${cardBottom}px` } : {}),
          ...(cardTop !== undefined ? { top: `${cardTop}px` } : {}),
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIdx
                    ? isDojo
                      ? 'w-5 bg-[#e5c46c]'
                      : 'w-5 bg-amber-400'
                    : 'w-1.5 bg-white/25'
                }`}
              />
            ))}
            <span
              className={`ml-1 text-[11px] font-bold tabular-nums ${
                isDojo ? 'font-wa text-[#c89e4b]' : 'text-slate-400'
              }`}
            >
              {stepIdx + 1}/{steps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onFinish(false)}
            className={`inline-flex items-center gap-0.5 text-xs font-bold cursor-pointer ${
              isDojo ? 'font-wa text-[#efe3c8]/75 hover:text-[#faf2de]' : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>スキップ</span>
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <h3
          className={`text-base font-black leading-snug ${
            isDojo ? 'font-wa text-[#faf2de]' : 'text-white'
          }`}
        >
          {step.title}
        </h3>
        <p
          className={`text-sm leading-relaxed mt-1.5 ${
            isDojo ? 'font-wa text-[#efe3c8]/95' : 'text-slate-200'
          }`}
        >
          {step.body}
        </p>
        {step.footnote && (
          <div
            className={`mt-2.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold text-center ${
              isDojo
                ? 'font-wa bg-[#2a1c15] border-[#c89e4b]/35 text-[#f3d98b]'
                : 'bg-slate-900/90 border-white/10 text-slate-300'
            }`}
          >
            {step.footnote}
          </div>
        )}

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {stepIdx > 0 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                  isDojo
                    ? 'font-wa bg-[#2a1c15] hover:bg-[#3a271d] border-[#c89e4b]/35 text-[#efe3c8]'
                    : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-200'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>戻る</span>
              </button>
            ) : onOpenProfile ? (
              <button
                type="button"
                onClick={onOpenProfile}
                className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                名前・猫変更
              </button>
            ) : null}
          </div>

          {isLast ? (
            <div className="flex items-center gap-1.5">
              {showStartButton ? (
                <>
                  <button
                    type="button"
                    onClick={() => onFinish(false)}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    {finishLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => onFinish(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>{startLabel}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onFinish(false)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-black text-xs cursor-pointer whitespace-nowrap ${
                    isDojo
                      ? 'font-wa bg-[#b83227] hover:bg-[#cc3c30] border border-[#e5c46c]/80 text-[#faf2de]'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>{finishLabel}</span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className={`inline-flex items-center gap-1 px-4 py-2 rounded-lg font-black text-xs cursor-pointer whitespace-nowrap ${
                isDojo
                  ? 'font-wa bg-[#b83227] hover:bg-[#cc3c30] border border-[#e5c46c]/80 text-[#faf2de]'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              }`}
            >
              <span>次へ</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
