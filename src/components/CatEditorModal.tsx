import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Lock,
  RotateCw,
  Shuffle,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CAT_ACCESSORIES,
  CAT_CHONKS,
  CAT_COATS,
  CAT_COLLARS,
  CAT_COSTUMES,
  CAT_EARS,
  CAT_FACES,
  CAT_PATTERNS,
  CAT_PRESETS,
  CAT_TAILS,
  CatConfig,
  CatCostumeId,
  getCatDisplayName,
  getCostumeProgress,
  isCostumeUnlocked,
  PlayerProgress,
  randomCatConfig,
} from '../game/catConfig';

export type CatEditorTab = 'preset' | 'costume' | 'body' | 'shape' | 'item';

interface CatEditorModalProps {
  config: CatConfig;
  progress: PlayerProgress;
  initialTab?: CatEditorTab;
  onChange: (next: CatConfig, persist?: boolean) => void;
  onRotate: (deltaYaw: number) => void;
  onCameraChange: (wide: boolean, panelHidden: boolean) => void;
  onClose: (finalConfig: CatConfig) => void;
}

const TABS: Array<{ key: CatEditorTab; label: string }> = [
  { key: 'preset', label: 'セレクト' },
  { key: 'costume', label: 'いしょう' },
  { key: 'body', label: '色・柄' },
  { key: 'shape', label: 'かたち' },
  { key: 'item', label: 'こもの' },
];

export function CatEditorModal({
  config,
  progress,
  initialTab = 'preset',
  onChange,
  onRotate,
  onCameraChange,
  onClose,
}: CatEditorModalProps) {
  const [tab, setTab] = useState<CatEditorTab>(initialTab);
  const [wide, setWide] = useState(true);
  const [panelHidden, setPanelHidden] = useState(false);
  const [lastUnlockedCostume, setLastUnlockedCostume] = useState<CatCostumeId>(() =>
    isCostumeUnlocked(config.costume, progress) ? config.costume : 'none',
  );
  const dragX = useRef<number | null>(null);

  useEffect(() => {
    onCameraChange(wide, panelHidden);
  }, [wide, panelHidden, onCameraChange]);

  const isCurrentLocked = !isCostumeUnlocked(config.costume, progress);

  const patch = (partial: Partial<CatConfig>) => {
    const next: CatConfig = { ...config, ...partial, presetId: null };
    const persist = isCostumeUnlocked(next.costume, progress);
    onChange(next, persist);
  };

  const handlePickCostume = (id: CatCostumeId) => {
    const unlocked = isCostumeUnlocked(id, progress);
    if (unlocked) setLastUnlockedCostume(id);
    onChange({ ...config, costume: id }, unlocked);
  };

  const handleClose = () => {
    const finalCfg: CatConfig = isCurrentLocked
      ? { ...config, costume: lastUnlockedCostume }
      : config;
    onClose(finalCfg);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragX.current === null) return;
    const dx = e.clientX - dragX.current;
    dragX.current = e.clientX;
    onRotate(dx * 0.012);
  };

  const handlePointerUp = () => {
    dragX.current = null;
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-none">
      {/* Upper interactive drag area so user can spin the live 3D cat 360° */}
      <div
        className="flex-1 relative pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={(e) => {
          if (e.deltaY > 12) setWide(true);
          else if (e.deltaY < -12) setWide(false);
        }}
      >
        <div
          className="absolute left-3 right-3 sm:left-4 sm:right-4 flex items-center justify-between gap-2 pointer-events-none"
          style={{ top: 'calc(10px + env(safe-area-inset-top, 0px))' }}
        >
          <div style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }} className="min-w-0">
            <div className="text-[10px] sm:text-[11px] font-bold tracking-widest text-amber-300 leading-tight">
              CAT SELECT &amp; MAKE
            </div>
            <div className="text-[15px] sm:text-2xl font-black text-white leading-tight break-words">
              {getCatDisplayName(config)}
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto shrink-0">
            <button
              type="button"
              onClick={() => setWide((w) => !w)}
              aria-label={wide ? '近くで見る' : '引きで見る'}
              className="px-2 h-8 sm:px-2.5 sm:h-9 rounded-lg bg-[#08131f]/88 border border-white/15 hover:bg-slate-800 text-sky-300 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {wide ? (
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {wide ? 'よる' : 'ひき'}
            </button>
            <button
              type="button"
              onClick={() => setPanelHidden((h) => !h)}
              aria-label={panelHidden ? 'パネルを表示' : 'パネルを隠す'}
              className="px-2 h-8 sm:px-2.5 sm:h-9 rounded-lg bg-[#08131f]/88 border border-white/15 hover:bg-slate-800 text-slate-100 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {panelHidden ? (
                <Eye className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
              )}
              {panelHidden ? '表示' : 'かくす'}
            </button>
            {!panelHidden && (
              <button
                type="button"
                onClick={() => {
                  const next = randomCatConfig(progress);
                  setLastUnlockedCostume(next.costume);
                  onChange(next, true);
                }}
                className="hidden sm:inline-flex px-2.5 h-9 rounded-lg bg-[#08131f]/88 border border-white/15 hover:bg-slate-800 text-amber-300 text-xs font-bold items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                おまかせ
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="閉じる"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#08131f]/88 border border-white/15 hover:bg-slate-800 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Subtle rotation hint just above the sheet */}
        <div
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 pointer-events-none flex items-center gap-1.5 text-xs font-bold text-slate-100/90 whitespace-nowrap"
          style={{ textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}
        >
          <RotateCw className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          ドラッグで回転{panelHidden ? ' · ホイールでズーム' : ''}
        </div>
      </div>

      {/* Collapsed floating bar when user hides the options panel */}
      {panelHidden ? (
        <div
          className="pointer-events-auto flex items-center justify-center gap-2 px-4 pb-5"
          style={{ paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))' }}
        >
          <button
            type="button"
            onClick={() => onRotate(Math.PI)}
            className="py-2.5 px-3.5 rounded-xl bg-[#08131f]/90 border border-white/15 hover:bg-slate-800 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xl"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            後ろを見る
          </button>
          <button
            type="button"
            onClick={() => setPanelHidden(false)}
            className="py-2.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center gap-1.5 shadow-[0_4px_0_#92400e] cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            メイクを開く
          </button>
        </div>
      ) : (
      /* Bottom customization sheet leaving the upper-center live 3D cat clear */
      <div
        className="pointer-events-auto w-full max-w-xl mx-auto rounded-t-2xl sm:rounded-2xl sm:mb-4 border border-white/15 bg-[#08131f]/94 shadow-2xl px-3 pt-2 pb-2.5 sm:px-4 sm:pt-3 sm:pb-4"
        style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* Tab bar */}
        <div
          className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 mb-2 sm:mb-3"
          role="tablist"
          aria-label="キャラメイク項目"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={`py-1.5 px-1 sm:px-1.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        <div className="min-h-[118px] max-h-[26vh] sm:min-h-[156px] sm:max-h-[30vh] overflow-y-auto space-y-2.5 sm:space-y-3 pr-0.5">
          {tab === 'preset' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CAT_PRESETS.map((p) => {
                const active = config.presetId === p.id;
                const coat = CAT_COATS.find((c) => c.id === p.config.coatId)!;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setLastUnlockedCostume(p.config.costume);
                      onChange({ ...p.config }, true);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                      active
                        ? 'bg-amber-400/20 border-amber-300 text-white'
                        : 'bg-slate-900/80 border-white/10 text-slate-200 hover:bg-slate-800/90'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full shrink-0 border-2 border-white/60 shadow-inner"
                      style={{ backgroundColor: coat.swatch }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{p.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'costume' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CAT_COSTUMES.map((cos) => {
                const unlocked = isCostumeUnlocked(cos.id, progress);
                const prog = getCostumeProgress(cos.id, progress);
                const active = config.costume === cos.id;
                const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));
                return (
                  <button
                    key={cos.id}
                    type="button"
                    onClick={() => handlePickCostume(cos.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                      active
                        ? unlocked
                          ? 'bg-amber-400/20 border-amber-300 text-white'
                          : 'bg-sky-500/15 border-sky-300 text-white'
                        : 'bg-slate-900/80 border-white/10 text-slate-200 hover:bg-slate-800/90'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg shrink-0 border border-white/40 flex items-center justify-center mt-0.5"
                      style={{
                        backgroundColor: unlocked ? cos.swatch : '#1e293b',
                      }}
                    >
                      {!unlocked && <Lock className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-black truncate">{cos.label}</span>
                        <span
                          className={`text-[10px] font-bold shrink-0 ${
                            cos.dojoOnly
                              ? 'text-[#f3d98b]'
                              : unlocked
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {cos.dojoOnly ? '道場専用' : unlocked ? '開放済み' : '試着中'}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{cos.sub}</div>
                      <div className="text-[10px] font-wa text-amber-200/80 leading-snug mt-0.5">
                        {cos.flavor}
                      </div>
                      {!unlocked && (
                        <div className="mt-1.5 space-y-0.5">
                          <div className="text-[10px] font-bold text-rose-400 leading-snug">
                            条件: {cos.conditionLabel}
                          </div>
                          <div className="text-[10px] text-slate-300 tabular-nums leading-tight">
                            {prog.label}
                          </div>
                          <div className="pt-0.5">
                            <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-amber-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'body' && (
            <>
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">毛色</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CAT_COATS.map((c) => {
                    const active = config.coatId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => patch({ coatId: c.id })}
                        className={`py-1.5 px-1 sm:px-2 rounded-lg border text-[11px] sm:text-xs font-bold flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-1.5 cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 text-white'
                            : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-white/50"
                          style={{ backgroundColor: c.swatch }}
                        />
                        <span className="whitespace-nowrap">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">模様（背中）</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAT_PATTERNS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => patch({ pattern: p.id })}
                        className={`py-1.5 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                          config.pattern === p.id
                            ? 'border-amber-300 bg-amber-400/20 text-white'
                            : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">体型</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {CAT_CHONKS.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => patch({ chonk: ch.id })}
                        className={`py-1 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                          config.chonk === ch.id
                            ? 'border-amber-300 bg-amber-400/20 text-white'
                            : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'shape' && (
            <>
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">耳</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CAT_EARS.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => patch({ ear: e.id })}
                      className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        config.ear === e.id
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {e.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">しっぽ</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CAT_TAILS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => patch({ tail: t.id })}
                      className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        config.tail === t.id
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">かお</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CAT_FACES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => patch({ face: f.id })}
                      className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        config.face === f.id
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'item' && (
            <>
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">首輪・カラー</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {CAT_COLLARS.map((col) => {
                    const active = config.collarId === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => patch({ collarId: col.id })}
                        className={`py-2 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 text-white'
                            : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/50"
                          style={{
                            backgroundColor: col.hex === null ? 'transparent' : col.swatch,
                          }}
                        />
                        {col.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-bold text-slate-400">あたま</span>
                  {config.costume !== 'none' && (
                    <span className="text-[10px] text-amber-300">
                      ※ いしょう着用中は帽子・装飾が優先されます
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {CAT_ACCESSORIES.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => patch({ accessory: a.id, costume: 'none' })}
                      className={`py-2 px-1 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                        config.accessory === a.id && config.costume === 'none'
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Locked preview notice */}
        {isCurrentLocked && (
          <div className="mt-2 text-[11px] text-sky-300 font-bold text-center">
            未開放のいしょうを試着中（戻ると開放済みの服装に戻ります）
          </div>
        )}

        {/* Bottom action bar */}
        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onRotate(Math.PI)}
            className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            後ろを見る
          </button>
          <button
            type="button"
            onClick={() => {
              const next = randomCatConfig(progress);
              setLastUnlockedCostume(next.costume);
              onChange(next, true);
            }}
            className="sm:hidden py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            おまかせ
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-1.5 shadow-[0_4px_0_#92400e] cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
            {isCurrentLocked ? '前の服装で戻る' : 'このネコで遊ぶ'}
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
