import { Check, FastForward, Settings2, Sparkles } from 'lucide-react';

interface TutorialMatchHudProps {
  steps: {
    moved: boolean;
    dashed: boolean;
    picked: boolean;
    dunked: boolean;
    fevered: boolean;
    feverThreshold: number;
  };
  autoPickup: boolean;
  onSkipToDojo: () => void;
}

export function TutorialMatchHud({ steps, autoPickup, onSkipToDojo }: TutorialMatchHudProps) {
  const items = [
    { done: steps.moved && steps.dashed, label: '移動＆ダッシュ', hint: 'Shift / ダッシュ' },
    {
      done: steps.picked,
      label: 'ゴミを拾う',
      hint: autoPickup ? '近づくだけで自動取得' : 'Space / 拾う',
    },
    { done: steps.dunked, label: 'ダンク！', hint: '赤=可燃 / 緑=資源' },
    {
      done: steps.fevered,
      label: `${steps.feverThreshold}連FEVER`,
      hint: '連続正解でフィーバー体験',
    },
  ];
  const allDone = items.every((it) => it.done);

  return (
    <div
      className="fixed left-3 sm:left-5 z-20 w-[205px] sm:w-[235px] pointer-events-none"
      style={{ top: 'calc(76px + env(safe-area-inset-top, 0px))' }}
    >
      <div className="rounded-xl border border-amber-300/55 bg-[#07131f]/88 backdrop-blur-sm p-2.5 shadow-xl space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-300 tracking-wide">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            チュートリアル（45秒）
          </span>
          {allDone && (
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-300/50 text-emerald-200">
              達成!
            </span>
          )}
        </div>

        <ul className="space-y-1">
          {items.map((it) => (
            <li
              key={it.label}
              className={`flex items-start gap-1.5 text-[11px] leading-tight transition-opacity ${
                it.done ? 'text-emerald-200 opacity-85' : 'text-white'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full shrink-0 flex items-center justify-center mt-0.5 border ${
                  it.done
                    ? 'bg-emerald-500/80 border-emerald-300 text-slate-950'
                    : 'bg-slate-800/90 border-white/25 text-transparent'
                }`}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className={`font-bold ${it.done ? 'line-through' : ''}`}>{it.label}</div>
                {!it.done && (
                  <div className="text-[10px] text-slate-300/85 leading-tight">{it.hint}</div>
                )}
              </div>
            </li>
          ))}
        </ul>

        <div className="pt-1 border-t border-white/10 text-[10px] font-bold text-sky-200/90 flex items-start gap-1 leading-snug">
          <Settings2 className="w-3 h-3 shrink-0 mt-0.5 text-sky-300" aria-hidden="true" />
          <span>一時停止で自動取得・バイブ・BGMを変更できます</span>
        </div>

        <button
          type="button"
          onClick={onSkipToDojo}
          className="pointer-events-auto w-full mt-1 py-1.5 px-2.5 rounded-lg bg-[#2a1b14]/95 hover:bg-[#3e281d] border border-[#e5c46c]/65 text-[#f3d98b] font-wa font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
        >
          <span>スキップして道場案内へ</span>
          <FastForward className="w-3 h-3 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
