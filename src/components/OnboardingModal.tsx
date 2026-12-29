import { useState } from 'react';
import { ArrowLeft, ArrowRight, Cat, ExternalLink, Info, MessageSquareWarning, X } from 'lucide-react';
import { CAT_PRESETS, type CatConfig, getCoatPalette } from '../game/catConfig';

import { COMMUNITY_LINKS } from '../game/communityLinks';
import { useEscapeClose } from './useEscapeClose';
export { COMMUNITY_LINKS };

interface OnboardingModalProps {
  step: 'notice' | 'profile';
  playerName: string;
  catConfig: CatConfig;
  onChangeStep: (step: 'notice' | 'profile') => void;
  onChangePlayerName: (name: string) => void;
  onSelectCatPreset: (cfg: CatConfig) => void;
  onStartTour: () => void;
  onSkip: () => void;
  onOpenReport?: () => void;
}

function hexCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function OnboardingModal({
  step,
  playerName,
  catConfig,
  onChangeStep,
  onChangePlayerName,
  onSelectCatPreset,
  onStartTour,
  onSkip,
  onOpenReport,
}: OnboardingModalProps) {
  useEscapeClose(onSkip);
  const [draftName, setDraftName] = useState(playerName);
  const hasLinks = Boolean(COMMUNITY_LINKS.twitterUrl || COMMUNITY_LINKS.feedbackFormUrl);

  const commitName = (val: string) => {
    const trimmed = val.slice(0, 16);
    setDraftName(trimmed);
    onChangePlayerName(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060f19]/75 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label={step === 'notice' ? '非公式ゲームのご案内' : '選手登録'}
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0a1724]/95 p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 mb-3">
          {step === 'notice' ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300">
              <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>はじめにお読みください</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onChangeStep('notice')}
              className="inline-flex items-center gap-1 px-2 py-1 -ml-2 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ご案内</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <span>スキップ</span>
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {step === 'notice' ? (
          <div className="space-y-4">
            <div className="text-center">
              <h2 className="text-2xl font-black text-white leading-tight">
                分別ダンク <span className="font-num text-amber-400">DX</span>
              </h2>
              <p className="text-xs font-bold tracking-wider text-slate-300 mt-1">
                非公式ファンメイドゲーム
              </p>
            </div>

            <div className="rounded-xl border border-amber-400/35 bg-amber-400/10 p-4 space-y-2.5 text-sm text-slate-100 leading-relaxed">
              <p className="font-bold">
                ※これは渋谷区を愛する一般人が作成した、非公式のゲームです。
              </p>
              <p className="text-slate-200">
                分別ルールや表記にミスがあれば、Twitter（X）にリプを飛ばすか、報告フォームで教えてもらえるととても助かります！
              </p>
              <p className="text-xs text-slate-300 pt-1.5 border-t border-white/10 leading-relaxed">
                最新の正確な分別方法は渋谷区の公式情報をご確認ください。ゲーム記録はお使いの端末内に保存され、送信した報告は個人情報を収集せずにFirebaseへ保存されます（作者・共同開発者のみ閲覧可能）。
              </p>
            </div>

            {hasLinks && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COMMUNITY_LINKS.twitterUrl && (
                  <a
                    href={COMMUNITY_LINKS.twitterUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white transition"
                  >
                    <span>Twitter（X）で報告</span>
                    <ExternalLink className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                  </a>
                )}
                {COMMUNITY_LINKS.feedbackFormUrl && (
                  <a
                    href={COMMUNITY_LINKS.feedbackFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white transition"
                  >
                    <MessageSquareWarning className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>フォームで報告</span>
                  </a>
                )}
              </div>
            )}

            {onOpenReport && (
              <button
                type="button"
                onClick={onOpenReport}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-amber-200 cursor-pointer transition"
              >
                <MessageSquareWarning className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>報告フォームを開く（分別ミス・不具合）</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeStep('profile')}
              className="w-full py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-[0_4px_0_#92400e] cursor-pointer"
            >
              <span>OK・次へ進む</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <h2 className="text-2xl font-black text-white leading-tight">
                選手登録しよう
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                名前と相棒の猫を選んでね（あとで変更OK）
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="player-name-input" className="block text-xs font-bold text-slate-200">
                ニックネーム（空欄のままでもOK）
              </label>
              <input
                id="player-name-input"
                type="text"
                maxLength={16}
                value={draftName}
                onChange={(e) => commitName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onStartTour();
                  }
                }}
                placeholder="例: たま / キャプテン猫"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/20 text-base font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Cat className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>相棒の猫を選ぶ</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CAT_PRESETS.slice(0, 6).map((preset) => {
                  const active = catConfig.presetId === preset.id;
                  const palette = getCoatPalette(preset.config.coatId);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectCatPreset({ ...preset.config })}
                      className={`px-2 py-2.5 rounded-xl border text-center transition cursor-pointer ${
                        active
                          ? 'bg-amber-400/20 border-amber-400 text-white'
                          : 'bg-slate-900/90 border-white/10 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="mx-auto mb-1 block w-6 h-6 rounded-full border-2 border-white/40 shadow-inner"
                        style={{ backgroundColor: hexCss(palette.baseHex) }}
                        aria-hidden="true"
                      />
                      <span className="block text-xs font-bold leading-tight truncate">
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={onStartTour}
              className="w-full py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-[0_4px_0_#92400e] cursor-pointer"
            >
              <span>ホーム画面の案内へ</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
