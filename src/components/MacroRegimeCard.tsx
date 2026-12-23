import React, { useState } from 'react';
import {
  Compass,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  ChevronRight,
} from 'lucide-react';
import { DailyMacroSnapshot, RegimeHorizon } from '../types/market';
import {
  assessMultiHorizonMacroRegime,
  REGIME_HORIZONS,
  MacroRegimeDefinition,
  AssetDirection,
  RegimeShiftSummary,
} from '../utils/macroRegimeEngine';
import { SourceStamp } from './SourceStamp';

interface MacroRegimeCardProps {
  data: DailyMacroSnapshot;
  selectedHorizon?: RegimeHorizon;
  onHorizonChange?: (horizon: RegimeHorizon) => void;
  onOpenRegimeGuide?: () => void;
}

const TONE_ACCENT: Record<MacroRegimeDefinition['tone'], string> = {
  emerald: 'text-emerald-400',
  sky: 'text-sky-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  violet: 'text-violet-400',
  cyan: 'text-cyan-400',
};

const SHIFT_TONE_TEXT: Record<RegimeShiftSummary['tone'], string> = {
  emerald: 'text-emerald-400',
  amber: 'text-amber-300',
  sky: 'text-sky-300',
  rose: 'text-rose-400',
  slate: 'text-slate-400',
};

function DirectionArrow({ dir }: { dir: AssetDirection }) {
  if (dir === 'UP') return <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  if (dir === 'DOWN') return <ArrowDownRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  return <Minus className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
}

export const MacroRegimeCard: React.FC<MacroRegimeCardProps> = ({
  data,
  selectedHorizon,
  onHorizonChange,
  onOpenRegimeGuide,
}) => {
  const [localHorizon, setLocalHorizon] = useState<RegimeHorizon>('1D');
  const activeHorizon = selectedHorizon ?? localHorizon;
  const setHorizon = (h: RegimeHorizon) => {
    setLocalHorizon(h);
    onHorizonChange?.(h);
  };

  const multi = assessMultiHorizonMacroRegime(data);
  const assessment = multi.byHorizon[activeHorizon];
  const {
    primary,
    secondary,
    signals,
    convictionLabel,
    transitionWatch,
    twoTenSpreadBps,
    hasHistoricalData,
    anchorDateSummary,
  } = assessment;
  const accentText = TONE_ACCENT[primary.regime.tone];

  return (
    <section className="bg-[#131b27] border border-slate-700/80 rounded-xs shadow-sm overflow-hidden">
      {/* Header Row: Active Regime Identification + Interactive 1D/5D/1M/3M Switcher + Link to Playbook */}
      <div className="px-4 py-3 border-b border-slate-700/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-[#152030]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-semibold">
              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              Cross-Asset Macro Regime Classifier
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-sky-300 font-semibold">{activeHorizon} Window</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-slate-300">{anchorDateSummary}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-slate-300">
              2s10s {twoTenSpreadBps >= 0 ? `+${twoTenSpreadBps.toFixed(0)}` : twoTenSpreadBps.toFixed(0)} bps
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className={`text-base sm:text-lg font-bold tracking-tight ${accentText}`}>
              {primary.regime.number}. {primary.regime.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-slate-300">
              <span className="text-slate-200 font-semibold">{primary.regime.quadrant}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="tabular-nums text-sky-300 font-semibold">{primary.matchPct}% Fit</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="tabular-nums text-slate-300">{primary.alignedCount}/5 Signals</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">{convictionLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Interactive 1D | 5D | 1M | 3M Segmented Horizon Switcher */}
          <div
            role="group"
            aria-label="Macro regime lookback horizon"
            className="inline-flex items-center gap-0.5 p-0.5 bg-[#0e141d] border border-slate-700/80 rounded-xs"
          >
            {REGIME_HORIZONS.map((h) => {
              const isSelected = activeHorizon === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  aria-pressed={isSelected}
                  className={`px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded-xs transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                    isSelected
                      ? 'bg-blue-600/35 text-sky-200 border border-blue-500/60'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {h}
                </button>
              );
            })}
          </div>

          <div className="hidden 2xl:block text-right font-mono">
            <div className="text-[10px] text-slate-400">Runner-Up ({activeHorizon})</div>
            <div className="text-xs text-slate-200 font-semibold tabular-nums">
              {secondary.regime.shortName} ({secondary.matchPct}%)
            </div>
          </div>

          {onOpenRegimeGuide && (
            <button
              type="button"
              onClick={onOpenRegimeGuide}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold font-mono text-sky-200 bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/50 rounded-xs transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400"
            >
              <span>8 Regimes Playbook</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Multi-Horizon Regime Trajectory Strip (3M → 1M → 5D → 1D) + 1-Line Shift Verdict */}
      <div className="border-b border-slate-800/90 bg-[#101722]">
        <div className="px-4 py-2 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] font-mono">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span className={`font-semibold whitespace-nowrap ${SHIFT_TONE_TEXT[multi.shiftSummary.tone]}`}>
              {multi.shiftSummary.status}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-200 truncate">{multi.shiftSummary.headline}</span>
          </div>
          <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
            Regime Trajectory (3M → 1M → 5D → 1D · Click any horizon)
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90">
          {multi.trajectory.map((step, idx) => {
            const isSelected = activeHorizon === step.horizon;
            return (
              <button
                key={step.horizon}
                type="button"
                onClick={() => setHorizon(step.horizon)}
                className={`relative text-left px-3.5 py-2.5 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                  isSelected
                    ? 'bg-blue-950/40'
                    : 'hover:bg-[#172131]/80'
                }`}
              >
                {/* Crisp top hairline indicator for active selected horizon */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[2px] transition-opacity duration-150 ${
                    isSelected ? 'bg-sky-400 opacity-100' : 'opacity-0'
                  }`}
                />

                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className={isSelected ? 'text-sky-300 font-bold' : 'text-slate-300 font-semibold'}>
                      {step.horizon}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400 tabular-nums truncate">{step.anchorDate}</span>
                  </div>
                  {idx > 0 && step.hasData && (
                    <span
                      className={`text-[10px] font-semibold whitespace-nowrap ${
                        step.changedFromPrior ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {step.changedFromPrior ? 'Shifted' : 'Held'}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex items-baseline justify-between gap-2 font-mono">
                  <span
                    className={`text-xs font-bold truncate ${
                      step.hasData ? TONE_ACCENT[step.regime.tone] : 'text-slate-500'
                    }`}
                  >
                    {step.hasData ? step.regime.shortName : 'Pending Refresh'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[11px] font-semibold text-slate-200 tabular-nums">
                      {step.hasData ? `${step.matchPct}%` : '—'}
                    </span>
                    {idx < multi.trajectory.length - 1 && (
                      <ChevronRight className="w-3 h-3 text-slate-600 hidden lg:inline-block" aria-hidden="true" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Missing historical lookback graceful banner (only if snapshot lacks 5D/1M/3M) */}
      {!hasHistoricalData && (
        <div className="px-4 py-2 bg-amber-950/25 border-b border-slate-800 text-[11px] font-mono text-amber-200">
          Historical {activeHorizon} closes are pending next live data refresh. Switch to 1D for today&apos;s verified session scoring or trigger a live refresh.
        </div>
      )}

      {/* 5-Asset Telemetry & Regime Alignment Strip (updates instantaneously for active horizon) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-800/90 border-b border-slate-800/90">
        {signals.map((sig) => {
          const alignment = primary.assetAlignment[sig.key];
          const expected = primary.regime.signature[sig.key];
          const alignmentColor =
            alignment === 'aligned'
              ? 'text-emerald-400'
              : alignment === 'partial'
                ? 'text-amber-300'
                : 'text-rose-400';
          const alignmentText =
            alignment === 'aligned'
              ? 'Confirms'
              : alignment === 'partial'
                ? 'Partial'
                : 'Diverges';

          return (
            <div key={sig.key} className="px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-slate-300 font-semibold truncate">{sig.label}</span>
                <span className={`text-[10px] font-semibold uppercase ${alignmentColor}`}>
                  {alignmentText}
                </span>
              </div>

              <div className="mt-1 flex items-baseline justify-between gap-2 font-mono">
                <span className="text-sm font-bold text-slate-100 tabular-nums">{sig.displayValue}</span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
                    sig.direction === 'UP'
                      ? 'text-emerald-400'
                      : sig.direction === 'DOWN'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }`}
                >
                  <DirectionArrow dir={sig.direction} />
                  {sig.displayDelta}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                <span className="truncate">
                  {sig.priorDisplayValue
                    ? `${activeHorizon} ago: ${sig.priorDisplayValue}`
                    : sig.levelTag}
                </span>
                <span className="text-slate-500 shrink-0">Exp: {expected.label}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Actionable Context: Positioning Bias + What to Watch */}
      <div className="px-4 py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs bg-[#111824]/70">
        <div className="lg:col-span-6 flex flex-col gap-0.5">
          <div className="text-[11px] font-mono text-slate-400">
            <span className="text-slate-200 font-semibold">
              {activeHorizon} Regime Read &amp; Favored Positioning
            </span>
            <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
            <span>{primary.regime.tagline}</span>
          </div>
          <div className="text-slate-300 font-mono text-[11px]">
            <span className="text-emerald-400 font-semibold">Favored: </span>
            {primary.regime.assetPlaybook.winners.join(' · ')}
          </div>
        </div>

        <div className="lg:col-span-6 lg:border-l lg:border-slate-800 lg:pl-4 flex flex-col gap-0.5">
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between gap-2">
            <span className="text-amber-300 font-semibold">
              What to Watch ({activeHorizon} Inflection &amp; Runner-Up)
            </span>
            <span className="text-[10px] text-slate-400 tabular-nums 2xl:hidden">
              2nd: {secondary.regime.shortName} ({secondary.matchPct}%)
            </span>
          </div>
          <div className="text-slate-300 text-[11px] leading-relaxed">
            {transitionWatch}
          </div>
        </div>
      </div>

      {/* Live Source & As-Of Provenance Footer */}
      <div className="px-4 py-1.5 border-t border-slate-800/90 bg-[#0e141d]/70">
        <SourceStamp
          entry={data.dataProvenance?.macroRegime}
          source={multi.historySources}
          asOf={multi.historyAsOfSGT}
        />
      </div>
    </section>
  );
};
