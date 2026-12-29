import { Ruler } from 'lucide-react';

interface RulerMeasureUIProps {
  /** Final measured size in centimeters */
  sizeCm: number;
  /** Maximum scale mark on the ruler (e.g., 50 or 90) */
  maxCm: number;
  /** Measurement progress from 0 (just appeared) to 1 (locked on real size) */
  progress: number;
  /** Visual variant: traditional bamboo/brass in Practice Dojo, sleek tech in Stadium */
  variant: 'dojo' | 'arena';
  /** Compact inline mode for held item / near-trash card */
  compact?: boolean;
  /** Optional: highlight whether the item actually changes category at 30cm after result */
  revealRuleNote?: string | null;
}

export function RulerMeasureUI({
  sizeCm,
  maxCm,
  progress,
  variant,
  compact = false,
  revealRuleNote = null,
}: RulerMeasureUIProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  // Smooth ease-out with slight settle for crisp caliper/ruler feel
  const eased = 1 - Math.pow(1 - clamped, 3);
  const locked = clamped >= 0.99;
  const displayCm = locked ? sizeCm : Math.max(1, Math.round(sizeCm * eased));
  const fillPct = Math.max(0, Math.min(100, (sizeCm * eased / Math.max(10, maxCm)) * 100));
  const thresholdPct = Math.min(100, (30 / Math.max(10, maxCm)) * 100);
  const showThreshold = maxCm >= 35;
  const over30 = displayCm >= 30;

  const isDojo = variant === 'dojo';
  const tickStep = maxCm <= 50 ? 5 : 10;
  const tickCount = Math.floor(maxCm / tickStep);
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * tickStep);

  return (
    <div
      className={`select-none ${
        compact ? 'w-[162px] sm:w-[172px]' : 'w-full max-w-[212px] sm:max-w-[340px]'
      }`}
    >
      {/* Header readout */}
      <div className={`flex items-center justify-between gap-2 ${compact ? 'mb-0.5 sm:mb-1' : 'mb-0 sm:mb-1'}`}>
        <div
          className={`inline-flex items-center gap-1 font-bold tracking-wider ${
            compact ? 'text-[9px] sm:text-[10px]' : 'text-[9px] sm:text-[11px]'
          } ${
            isDojo ? 'font-wa text-[#f3d98b]' : 'text-sky-300'
          }`}
          style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}
        >
          <Ruler className={compact ? 'w-2.5 h-2.5 sm:w-3 sm:h-3' : 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5'} aria-hidden="true" />
          <span>{locked ? '計測完了' : '計測中…'}</span>
        </div>
        <div
          className={`tabular-nums font-black leading-none ${
            compact ? 'text-[11px] sm:text-xs' : 'text-[11px] sm:text-base'
          } ${
            locked && over30
              ? isDojo
                ? 'font-wa text-[#f08b7e]'
                : 'font-num text-amber-300'
              : isDojo
                ? 'font-wa text-[#faf2de]'
                : 'font-num text-white'
          }`}
          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
        >
          {locked ? `約 ${sizeCm}cm` : `${displayCm}cm`}
        </div>
      </div>

      {/* Ruler body */}
      <div
        className={`relative overflow-hidden rounded-[3px] border ${
          compact ? 'h-4 sm:h-5' : 'h-3 sm:h-7'
        } ${
          isDojo
            ? 'bg-gradient-to-b from-[#d9be83] via-[#c7a662] to-[#ad8a44] border-[#4e3418] shadow-[inset_0_1px_0_rgba(255,248,220,0.5),0_4px_12px_rgba(0,0,0,0.55)]'
            : 'bg-gradient-to-b from-[#16283c] via-[#0e1d2e] to-[#08131f] border-sky-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_rgba(0,0,0,0.6)]'
        }`}
      >
        {/* Sliding measurement bar */}
        <div
          className="absolute inset-y-0 left-0 transition-[width] duration-75"
          style={{
            width: `${fillPct}%`,
            background: isDojo
              ? locked && over30
                ? 'linear-gradient(90deg, rgba(184,50,39,0.52), rgba(209,75,58,0.82))'
                : 'linear-gradient(90deg, rgba(47,110,73,0.38), rgba(184,50,39,0.55))'
              : locked && over30
                ? 'linear-gradient(90deg, rgba(245,158,11,0.35), rgba(251,191,36,0.72))'
                : 'linear-gradient(90deg, rgba(56,189,248,0.28), rgba(16,185,129,0.62))',
          }}
        />

        {/* 30cm boundary hairline marker */}
        {showThreshold && (
          <div
            className="absolute inset-y-0 w-[2px] z-[2]"
            style={{
              left: `${thresholdPct}%`,
              backgroundColor: isDojo ? '#8f1d1d' : '#fb7185',
              boxShadow: isDojo ? 'none' : '0 0 6px rgba(251,113,133,0.9)',
            }}
          />
        )}

        {/* Ruler graduation ticks */}
        {ticks.map((cm) => {
          const left = (cm / maxCm) * 100;
          const isMajor = cm % 10 === 0;
          const is30 = cm === 30;
          return (
            <div
              key={cm}
              className="absolute top-0 z-[1] pointer-events-none"
              style={{ left: `${left}%` }}
            >
              <div
                className={`${
                  isMajor ? (compact ? 'h-2 sm:h-2.5' : 'h-2 sm:h-3.5') : compact ? 'h-1 sm:h-1.5' : 'h-1 sm:h-2'
                } ${is30 ? 'w-[2px]' : 'w-px'} -translate-x-1/2`}
                style={{
                  backgroundColor: is30
                    ? isDojo
                      ? '#7f1d1d'
                      : '#fda4af'
                    : isDojo
                      ? 'rgba(58,36,18,0.78)'
                      : 'rgba(226,232,240,0.55)',
                }}
              />
              {!compact && isMajor && cm > 0 && cm < maxCm && (
                <span
                  className={`hidden sm:block -translate-x-1/2 mt-0.5 text-[9px] font-bold leading-none tabular-nums ${
                    is30
                      ? isDojo
                        ? 'text-[#7f1d1d] font-extrabold'
                        : 'text-rose-300 font-extrabold'
                      : isDojo
                        ? 'text-[#3b2412]/85'
                        : 'text-slate-300/80'
                  }`}
                >
                  {cm}
                </span>
              )}
            </div>
          );
        })}

        {/* Crisp caliper indicator needle */}
        <div
          className={`absolute inset-y-0 w-[3px] -translate-x-1/2 z-[3] ${
            isDojo ? 'bg-[#1a110d]' : 'bg-white'
          }`}
          style={{
            left: `${fillPct}%`,
            boxShadow: isDojo
              ? '0 0 4px rgba(255,248,220,0.7)'
              : '0 0 8px rgba(56,189,248,0.95)',
          }}
        />
      </div>

      {/* Subtle footer note when revealed */}
      {!compact && showThreshold && (
        <div className="mt-0.5 flex items-center justify-between text-[8px] sm:text-[10px] font-bold tracking-wider leading-none">
          <span className={isDojo ? 'font-wa text-[#efe3c8]/75' : 'text-slate-300/80'}>
            0cm
          </span>
          <span className={isDojo ? 'font-wa text-[#f09b7e]' : 'text-rose-300'}>
            <span className="sm:hidden">{revealRuleNote ?? '赤線=30cm'}</span>
            <span className="hidden sm:inline">{revealRuleNote ?? '赤線 = 30cm基準'}</span>
          </span>
          <span className={isDojo ? 'font-wa text-[#efe3c8]/75' : 'text-slate-300/80'}>
            {maxCm}cm
          </span>
        </div>
      )}
    </div>
  );
}
