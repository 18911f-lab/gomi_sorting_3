import { CalendarCheck2, Flame, X } from 'lucide-react';
import { type DailyOverview, formatDailyDateShort } from '../game/daily';
import { CATEGORY_META } from '../game/types';
import { useEscapeClose } from './useEscapeClose';

interface DailyMissionModalProps {
  daily: DailyOverview;
  onClose: () => void;
}

export function DailyMissionModal({ daily, onClose }: DailyMissionModalProps) {
  useEscapeClose(onClose);
  const allDone = daily.completedCount === daily.totalCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060f19]/75 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="デイリー目標"
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0a1724] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-5 h-5 text-emerald-300" aria-hidden="true" />
            <h2 className="text-base font-black text-white leading-tight">デイリー目標</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-4">
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2.5 text-center">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-200">
              <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              連続プレイ
            </div>
            <div className="font-num text-2xl font-black text-amber-300 tabular-nums mt-0.5">
              {daily.streakDays}
              <span className="text-xs font-bold text-amber-200/80 ml-1">日</span>
            </div>
            <div className="text-[10px] font-bold text-slate-400 tabular-nums">
              最高 {daily.bestStreakDays}日
            </div>
          </div>

          <div
            className={`rounded-xl border px-3 py-2.5 text-center ${
              allDone
                ? 'border-emerald-400/40 bg-emerald-500/15'
                : 'border-sky-400/25 bg-sky-500/10'
            }`}
          >
            <div className={`text-[11px] font-bold ${allDone ? 'text-emerald-200' : 'text-sky-200'}`}>
              今日の達成
            </div>
            <div
              className={`font-num text-2xl font-black tabular-nums mt-0.5 ${
                allDone ? 'text-emerald-300' : 'text-sky-300'
              }`}
            >
              {daily.completedCount}/{daily.totalCount}
            </div>
            <div className="text-[10px] font-bold text-slate-400">
              {allDone ? 'コンプリート！' : '毎日0時更新'}
            </div>
          </div>
        </div>

        <div className="mb-3.5 rounded-xl border border-amber-400/30 bg-slate-900/80 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-300 whitespace-nowrap">
            {formatDailyDateShort(daily.dateKey)} のデイリー2択
          </span>
          <span className="font-black whitespace-nowrap">
            <span className={CATEGORY_META[daily.stagePair[0]].textClass}>
              {CATEGORY_META[daily.stagePair[0]].label}
            </span>
            <span className="text-slate-400 mx-1">×</span>
            <span className={CATEGORY_META[daily.stagePair[1]].textClass}>
              {CATEGORY_META[daily.stagePair[1]].label}
            </span>
          </span>
        </div>

        <ul className="space-y-3 mb-4">
          {daily.missions.map((m) => {
            const pct = Math.round((m.current / Math.max(1, m.target)) * 100);
            return (
              <li
                key={m.id}
                className={`rounded-xl border px-3.5 py-2.5 ${
                  m.done
                    ? 'border-emerald-400/35 bg-emerald-500/10'
                    : 'border-white/10 bg-slate-900/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className={m.done ? 'text-emerald-200 line-through opacity-90' : 'text-white'}>
                    {m.label}
                  </span>
                  <span
                    className={`shrink-0 font-num text-[11px] tabular-nums ${
                      m.done ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {m.done ? 'DONE' : `${m.current}/${m.target}`}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      m.done ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer transition-colors"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}
