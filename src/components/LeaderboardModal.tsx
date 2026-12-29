import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2, Medal, RefreshCw, Trash2, Trophy, X } from 'lucide-react';
import { CAT_PRESETS, getCoatPalette } from '../game/catConfig';
import { formatDailyDateShort, getDailyStagePair } from '../game/daily';
import {
  deleteLeaderboardScore,
  fetchLeaderboard,
  getJstTodayDateKey,
  type LeaderboardEntry,
  SCORE_MODES,
  type ScoreMode,
} from '../game/leaderboardDb';
import { CATEGORY_META, MODE_CONFIGS } from '../game/types';
import { auth, isAdminUser } from '../lib/firebase';
import { useEscapeClose } from './useEscapeClose';

interface LeaderboardModalProps {
  initialMode?: ScoreMode;
  onClose: () => void;
}

function getPresetHex(presetId: string): string {
  const preset = CAT_PRESETS.find((p) => p.id === presetId) ?? CAT_PRESETS[0];
  const palette = getCoatPalette(preset.config.coatId);
  return `#${palette.baseHex.toString(16).padStart(6, '0')}`;
}

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return '本日の無料アクセス上限に達しました。時間をおいてお試しください。';
  }
  if (raw.includes('offline') || raw.includes('Failed to fetch')) {
    return '通信エラーが発生しました。接続をご確認のうえ再読み込みしてください。';
  }
  return 'ランキングを取得できませんでした。時間をおいてもう一度お試しください。';
}

const ORDERED_MODES: ScoreMode[] = ['daily', 'standard', 'hard', 'blitz'];

export function LeaderboardModal({ initialMode = 'daily', onClose }: LeaderboardModalProps) {
  useEscapeClose(onClose);
  const safeInit: ScoreMode = SCORE_MODES.includes(initialMode) ? initialMode : 'daily';
  const [activeMode, setActiveMode] = useState<ScoreMode>(safeInit);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayKey = getJstTodayDateKey();
  const dailyPair = getDailyStagePair(todayKey);
  const isAdmin = isAdminUser(user);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setUser(u));
  }, []);

  const load = useCallback(async (mode: ScoreMode, force = false) => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchLeaderboard(mode, {
        dateKey: mode === 'daily' ? todayKey : undefined,
        topN: 10,
        force,
      });
      setEntries(list);
    } catch (err) {
      setError(formatFriendlyError(err));
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [todayKey]);

  useEffect(() => {
    void load(activeMode, false);
  }, [activeMode, load]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteLeaderboardScore(id, activeMode);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      setError(formatFriendlyError(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      data-nested-modal="true"
      className="fixed inset-0 z-[55] flex items-center justify-center bg-[#060f19]/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="全国ランキング"
    >
      <div
        className="w-full max-w-md max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-[#0a1724] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-black text-white leading-tight">ランキング Top 10</h2>
              <p className="text-[11px] font-bold text-slate-400">
                {activeMode === 'daily'
                  ? `${formatDailyDateShort(todayKey)} 限定デイリーステージ`
                  : `${MODE_CONFIGS[activeMode].label} モード`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load(activeMode, true)}
              disabled={loading}
              aria-label="更新"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode tabs */}
        <div
          className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 mb-3"
          role="tablist"
          aria-label="ランキングモード"
        >
          {ORDERED_MODES.map((m) => {
            const active = m === activeMode;
            const shortLabel = m === 'hard' ? 'ハード' : MODE_CONFIGS[m].label;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveMode(m)}
                className={`py-2 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : m === 'daily'
                      ? 'text-amber-200 hover:text-white hover:bg-amber-400/10'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>

        {/* Daily stage pair banner */}
        {activeMode === 'daily' && (
          <div className="mb-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-bold text-amber-100">本日のゴール</span>
            <span className="font-black">
              <span className={CATEGORY_META[dailyPair[0]].textClass}>
                {CATEGORY_META[dailyPair[0]].label}
              </span>
              <span className="text-slate-400 mx-1">×</span>
              <span className={CATEGORY_META[dailyPair[1]].textClass}>
                {CATEGORY_META[dailyPair[1]].label}
              </span>
            </span>
          </div>
        )}

        {/* List area */}
        <div className="flex-1 overflow-y-auto pr-0.5 min-h-[220px]">
          {loading ? (
            <div className="h-44 flex items-center justify-center gap-2 text-xs font-bold text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
              読み込み中...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-4 text-xs font-bold text-rose-200 text-center leading-relaxed">
              {error}
            </div>
          ) : entries.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-center rounded-xl border border-white/10 bg-slate-900/50 px-4">
              <Trophy className="w-8 h-8 text-amber-300/45 mb-2" aria-hidden="true" />
              <div className="text-sm font-bold text-slate-200">まだ記録がありません</div>
              <div className="text-xs text-slate-400 mt-1">
                {activeMode === 'daily'
                  ? '今日の最初の1位を目指そう！'
                  : '試合を終えてスコアを登録してみよう！'}
              </div>
            </div>
          ) : (
            <ol className="space-y-1.5">
              {entries.map((entry, idx) => {
                const pos = idx + 1;
                const medalColor =
                  pos === 1
                    ? 'text-amber-300'
                    : pos === 2
                      ? 'text-slate-200'
                      : pos === 3
                        ? 'text-orange-300'
                        : 'text-slate-400';
                return (
                  <li
                    key={entry.id}
                    className={`rounded-xl border px-3 py-2 flex items-center gap-2.5 ${
                      pos === 1
                        ? 'border-amber-300/50 bg-amber-400/12'
                        : pos <= 3
                          ? 'border-white/15 bg-slate-900/90'
                          : 'border-white/10 bg-slate-900/60'
                    }`}
                  >
                    <div className={`w-6 text-center shrink-0 font-num font-black tabular-nums ${medalColor}`}>
                      {pos <= 3 ? (
                        <Medal className="w-4 h-4 mx-auto" aria-label={`${pos}位`} />
                      ) : (
                        <span className="text-xs">{pos}</span>
                      )}
                    </div>
                    <span
                      className="w-5 h-5 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: getPresetHex(entry.catPresetId) }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-black text-white truncate">
                        {entry.playerName}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400 tabular-nums">
                        RANK {entry.rank} · 最大{entry.maxCombo}コンボ · 正答率{entry.accuracy}%
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-num text-base font-black text-amber-300 tabular-nums leading-none">
                        {entry.score}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400 mt-0.5">点</div>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={deletingId === entry.id}
                        onClick={() => void handleDelete(entry.id)}
                        aria-label="記録を削除"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/75 text-slate-300 hover:text-rose-200 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <p className="mt-3 text-[10px] text-slate-400 text-center">
          ※スコア登録は試合終了後の結果画面から行えます
        </p>
      </div>
    </div>
  );
}
