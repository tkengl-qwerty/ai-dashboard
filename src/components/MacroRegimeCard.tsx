import React from 'react';
import { Compass, ArrowRight, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { DailyMacroSnapshot } from '../types/market';
import {
  assessLiveMacroRegime,
  MacroRegimeDefinition,
  AssetDirection,
} from '../utils/macroRegimeEngine';
import { SourceStamp } from './SourceStamp';

interface MacroRegimeCardProps {
  data: DailyMacroSnapshot;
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

function DirectionArrow({ dir }: { dir: AssetDirection }) {
  if (dir === 'UP') return <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  if (dir === 'DOWN') return <ArrowDownRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  return <Minus className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
}

export const MacroRegimeCard: React.FC<MacroRegimeCardProps> = ({
  data,
  onOpenRegimeGuide,
}) => {
  const assessment = assessLiveMacroRegime(data);
  const { primary, secondary, signals, convictionLabel, transitionWatch, twoTenSpreadBps } = assessment;
  const accentText = TONE_ACCENT[primary.regime.tone];

  return (
    <section className="bg-[#131b27] border border-slate-700/80 rounded-xs shadow-sm overflow-hidden">
      {/* Header Row: Active Regime Identification + Quick Link to Full 8-Regime Playbook */}
      <div className="px-4 py-3 border-b border-slate-700/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#152030]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-semibold">
              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              Cross-Asset Macro Regime Classifier
            </span>
            <span aria-hidden="true">·</span>
            <span>5-Factor Model (10Y UST, Gold, Oil, DXY, S&P 500)</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-slate-300">
              2s10s Slope {twoTenSpreadBps >= 0 ? `+${twoTenSpreadBps.toFixed(0)}` : twoTenSpreadBps.toFixed(0)} bps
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
              <span className="tabular-nums text-slate-300">{primary.alignedCount}/5 Signals Aligned</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">{convictionLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden xl:block text-right font-mono">
            <div className="text-[10px] text-slate-400">Runner-Up Transition Risk</div>
            <div className="text-xs text-slate-200 font-semibold tabular-nums">
              {secondary.regime.shortName} ({secondary.matchPct}% Fit)
            </div>
          </div>

          {onOpenRegimeGuide && (
            <button
              type="button"
              onClick={onOpenRegimeGuide}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold font-mono text-sky-200 bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/50 rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>8 Regimes Playbook & Watchlist</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* 5-Asset Live Telemetry & Regime Alignment Strip */}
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
                <span className="truncate">{sig.levelTag}</span>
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
            <span className="text-slate-200 font-semibold">Regime Read & Favored Positioning</span>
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
            <span className="text-amber-300 font-semibold">What to Watch (Inflection & Runner-Up Risk)</span>
            <span className="text-[10px] text-slate-400 tabular-nums xl:hidden">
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
          source="Live 5-Asset Vector (US10Y, Gold, WTI, DXY, S&P 500)"
          asOf={data.metadata.lastUpdatedSGT}
        />
      </div>
    </section>
  );
};
