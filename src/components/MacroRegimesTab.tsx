import React, { useState } from 'react';
import {
  ArrowLeft,
  Compass,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  AlertTriangle,
  TrendingUp,
  ShieldAlert,
  Scale,
  ChevronRight,
  History,
} from 'lucide-react';
import { DailyMacroSnapshot, RegimeHorizon } from '../types/market';
import {
  assessMultiHorizonMacroRegime,
  REGIME_ASSET_WEIGHTS,
  REGIME_HORIZONS,
  REGIME_HORIZON_CONFIG,
  MacroRegimeDefinition,
  MacroRegimeId,
  RegimeAssetKey,
  ExpectedSignal,
  AssetDirection,
  RegimeShiftSummary,
} from '../utils/macroRegimeEngine';
import { SourceStamp } from './SourceStamp';

interface MacroRegimesTabProps {
  data: DailyMacroSnapshot;
  selectedHorizon?: RegimeHorizon;
  onHorizonChange?: (horizon: RegimeHorizon) => void;
  onBackToGlobal: () => void;
}

type RegimeFilter = 'all' | 'top' | 'expansion' | 'inflation' | 'stress';

const TONE_TEXT: Record<MacroRegimeDefinition['tone'], string> = {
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

function ExpectedSignalCell({ signal }: { signal: ExpectedSignal }) {
  if (signal === 'UP') {
    return (
      <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-emerald-400">
        <ArrowUpRight className="w-3.5 h-3.5" />
        UP
      </span>
    );
  }
  if (signal === 'DOWN') {
    return (
      <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-rose-400">
        <ArrowDownRight className="w-3.5 h-3.5" />
        DOWN
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-amber-300">
      <Minus className="w-3.5 h-3.5" />
      {signal === 'MIXED' ? 'MIXED' : 'FLAT'}
    </span>
  );
}

function DirectionArrow({ dir }: { dir: AssetDirection }) {
  if (dir === 'UP') return <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  if (dir === 'DOWN') return <ArrowDownRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  return <Minus className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
}

const ASSET_COLUMNS: Array<{ key: RegimeAssetKey; label: string }> = [
  { key: 'ust10y', label: '10Y UST' },
  { key: 'gold', label: 'Gold' },
  { key: 'oil', label: 'Oil (WTI)' },
  { key: 'dxy', label: 'DXY' },
  { key: 'sp500', label: 'S&P 500' },
];

export const MacroRegimesTab: React.FC<MacroRegimesTabProps> = ({
  data,
  selectedHorizon,
  onHorizonChange,
  onBackToGlobal,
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
    ranked,
    signals,
    signalMap,
    convictionLabel,
    transitionWatch,
    twoTenSpreadBps,
    hasHistoricalData,
    anchorDateSummary,
  } = assessment;

  const [filter, setFilter] = useState<RegimeFilter>('all');
  const [focusedRegimeId, setFocusedRegimeId] = useState<MacroRegimeId | null>(null);

  const scrollToRegime = (id: MacroRegimeId) => {
    setFilter('all');
    setFocusedRegimeId(id);
    window.setTimeout(() => {
      const el = document.getElementById(`regime-card-${id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 40);
  };

  const orderedForGrid =
    filter === 'top'
      ? ranked.slice(0, 3)
      : [...ranked]
          .sort((a, b) => Number(a.regime.number) - Number(b.regime.number))
          .filter((item) => {
            if (filter === 'all') return true;
            return item.regime.category === filter;
          });

  return (
    <div className="space-y-4">
      {/* 1. Header & Live 5-Asset Diagnostic Banner with 1D/5D/1M/3M Horizon Switcher */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-700/80 bg-[#152030] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold">
                <Compass className="w-4 h-4 shrink-0" />
                Institutional Cross-Asset Macro Regimes Playbook
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-semibold">{activeHorizon} Lookback ({assessment.horizonLabel})</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{anchorDateSummary}</span>
            </div>
            <h1 className="mt-1 text-lg sm:text-xl font-bold text-slate-100 tracking-tight">
              {activeHorizon} Active Regime:{' '}
              <span className={TONE_TEXT[primary.regime.tone]}>
                {primary.regime.number}. {primary.regime.name}
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 font-mono tabular-nums">
              {primary.regime.quadrant} · {primary.matchPct}% Fit ({primary.alignedCount}/5 Signals · {convictionLabel}) · Runner-Up: {secondary.regime.shortName} ({secondary.matchPct}%) · 2s10s Slope: {twoTenSpreadBps >= 0 ? `+${twoTenSpreadBps.toFixed(0)}` : twoTenSpreadBps.toFixed(0)} bps
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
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
                    className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-xs transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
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

            <button
              type="button"
              onClick={onBackToGlobal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold font-mono text-slate-200 bg-[#1c293d] hover:bg-[#24344d] border border-slate-600/80 rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back to Global Macro</span>
            </button>
          </div>
        </div>

        {/* Missing history alert if older snapshot */}
        {!hasHistoricalData && (
          <div className="px-4 py-2 bg-amber-950/25 border-b border-slate-800 text-xs font-mono text-amber-200">
            Historical {activeHorizon} closes are pending next live market refresh. Switch to 1D for today&apos;s verified session scoring.
          </div>
        )}

        {/* Active-Horizon 5-Asset Reference Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border-b border-slate-800">
          {signals.map((sig) => (
            <div key={sig.key} className="px-4 py-2.5">
              <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>{sig.label}</span>
                <span className="text-slate-500">{sig.ticker}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between font-mono">
                <span className="text-sm font-bold text-slate-100 tabular-nums">{sig.displayValue}</span>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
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
              <div className="mt-0.5 text-[10px] font-mono text-slate-400 flex items-center justify-between gap-2">
                <span className="truncate">{sig.levelTag}</span>
                {sig.priorDisplayValue && (
                  <span className="text-slate-500 tabular-nums shrink-0">
                    {activeHorizon}: {sig.priorDisplayValue}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 bg-[#111824]/80 text-xs text-slate-300 flex flex-col gap-1.5">
          <div>
            <span className="font-mono font-semibold text-amber-300 mr-2">
              {activeHorizon} Transition Watch:
            </span>
            <span>{transitionWatch}</span>
          </div>
          <SourceStamp
            entry={data.dataProvenance?.macroRegime}
            source={multi.historySources}
            asOf={multi.historyAsOfSGT}
          />
        </div>
      </section>

      {/* 2. Multi-Horizon Regime Evolution (3M → 1M → 5D → 1D) & 5-Asset Delta Matrix */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/80 bg-[#152030] flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <History className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Multi-Horizon Regime Evolution (3M → 1M → 5D → 1D)</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Compare how the active macro regime and each of the 5 cross-asset inputs have shifted across 3-month, 1-month, 5-day, and 1-day trading windows.
            </p>
          </div>
          <div className="text-[11px] font-mono text-slate-300 whitespace-nowrap shrink-0">
            <span className={`font-semibold ${SHIFT_TONE_TEXT[multi.shiftSummary.tone]}`}>
              {multi.shiftSummary.status}
            </span>
          </div>
        </div>

        {/* 4-Step Interactive Regime Trajectory Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border-b border-slate-800 bg-[#101722]">
          {multi.trajectory.map((step, idx) => {
            const isSelected = activeHorizon === step.horizon;
            return (
              <button
                key={step.horizon}
                type="button"
                onClick={() => setHorizon(step.horizon)}
                className={`relative text-left px-4 py-3 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                  isSelected ? 'bg-blue-950/40' : 'hover:bg-[#172131]/80'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[2px] ${
                    isSelected ? 'bg-sky-400' : 'bg-transparent'
                  }`}
                />
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className={isSelected ? 'text-sky-300 font-bold' : 'text-slate-200 font-semibold'}>
                      {step.horizon}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400">{step.horizonLabel}</span>
                  </div>
                  {idx > 0 && step.hasData && (
                    <span
                      className={`text-[10px] font-semibold ${
                        step.changedFromPrior ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {step.changedFromPrior ? 'Shifted' : 'Held'}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex items-baseline justify-between gap-2 font-mono">
                  <span className={`text-sm font-bold ${step.hasData ? TONE_TEXT[step.regime.tone] : 'text-slate-500'}`}>
                    {step.hasData ? `${step.regime.number}. ${step.regime.shortName}` : 'Pending Refresh'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs font-bold text-slate-100 tabular-nums">
                      {step.hasData ? `${step.matchPct}% Fit` : '—'}
                    </span>
                    {idx < multi.trajectory.length - 1 && (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-600 hidden lg:inline-block" aria-hidden="true" />
                    )}
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>Anchor: {step.anchorDate}</span>
                  {step.hasData && (
                    <span className="truncate">2nd: {step.runnerUpShortName} ({step.runnerUpMatchPct}%)</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Plain-English Regime Rotation Diagnosis */}
        <div className="px-4 py-2.5 border-b border-slate-800 bg-[#111824]/70 text-xs">
          <div className="font-mono text-slate-200 font-semibold">
            {multi.shiftSummary.headline}
          </div>
          <p className="mt-0.5 text-slate-400 leading-relaxed">
            {multi.shiftSummary.detail}
          </p>
        </div>

        {/* 5-Asset Multi-Horizon Delta Table (1D, 5D, 1M, 3M) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700/80 bg-[#101722] text-[11px] font-mono text-slate-400">
                <th className="py-2.5 px-4 font-semibold">Macro Input</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Live Spot</th>
                {REGIME_HORIZONS.map((h) => {
                  const isSelected = activeHorizon === h;
                  return (
                    <th key={h} className="py-2 px-3 font-semibold text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setHorizon(h)}
                        className={`inline-flex items-center justify-end gap-1 px-1.5 py-0.5 rounded-xs cursor-pointer transition-colors ${
                          isSelected
                            ? 'text-sky-300 bg-blue-950/60 underline underline-offset-4'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        <span>{h} Change</span>
                      </button>
                    </th>
                  );
                })}
                <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Verified Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {multi.assetMatrixRows.map((row) => (
                <tr key={row.key} className="hover:bg-[#192436]/55">
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-200">{row.label}</div>
                    <div className="text-[10px] font-mono text-slate-500">{row.ticker}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-100 tabular-nums whitespace-nowrap">
                    {row.spotDisplay}
                  </td>
                  {REGIME_HORIZONS.map((h) => {
                    const cell = row.byHorizon[h];
                    const isSelected = activeHorizon === h;
                    const colorCls = !cell.hasData
                      ? 'text-slate-500'
                      : cell.direction === 'UP'
                        ? 'text-emerald-400'
                        : cell.direction === 'DOWN'
                          ? 'text-rose-400'
                          : 'text-slate-300';

                    return (
                      <td
                        key={h}
                        className={`py-2.5 px-3 text-right font-mono whitespace-nowrap ${
                          isSelected ? 'bg-blue-950/25' : ''
                        }`}
                      >
                        <div className={`inline-flex items-center justify-end gap-0.5 font-semibold tabular-nums ${colorCls}`}>
                          {cell.hasData && <DirectionArrow dir={cell.direction} />}
                          <span>{cell.hasData ? cell.displayDelta : '—'}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {cell.hasData ? `${cell.priorDisplay} · ${cell.anchorDate}` : 'Pending'}
                        </div>
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                    {row.source}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Side-by-Side 8-Regime Cross-Asset Signature Matrix */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-100 tracking-wide">
              8-Regime Cross-Asset Fingerprint Matrix ({activeHorizon} Ranking)
            </h2>
            <p className="text-xs text-slate-400">
              Ranked by alignment with the {activeHorizon} ({assessment.horizonLabel}) 5-asset move. Click any regime row to inspect its playbook below.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
            Click Row to Inspect Playbook
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700/80 bg-[#101722] text-[11px] font-mono text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Regime</th>
                <th className="py-2.5 px-3 font-semibold">Macro Axis</th>
                {ASSET_COLUMNS.map((col) => (
                  <th key={col.key} className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap">
                    {col.label}
                  </th>
                ))}
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">{activeHorizon} Fit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {ranked.map((row, idx) => {
                const isPrimary = idx === 0;
                const isSecondary = idx === 1;
                return (
                  <tr
                    key={row.regime.id}
                    onClick={() => scrollToRegime(row.regime.id)}
                    className={`cursor-pointer transition-colors ${
                      isPrimary
                        ? 'bg-blue-950/35 hover:bg-blue-950/50'
                        : 'hover:bg-[#192436]/80'
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {row.regime.number}
                        </span>
                        <span className={`font-semibold ${isPrimary ? TONE_TEXT[row.regime.tone] : 'text-slate-200'}`}>
                          {row.regime.shortName}
                        </span>
                        {isPrimary && (
                          <span className="text-[10px] font-mono font-bold text-sky-300 uppercase">
                            · {activeHorizon} Primary
                          </span>
                        )}
                        {isSecondary && (
                          <span className="text-[10px] font-mono text-amber-300">
                            · Runner-Up
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {row.regime.quadrant}
                    </td>
                    {ASSET_COLUMNS.map((col) => {
                      const align = row.assetAlignment[col.key];
                      return (
                        <td key={col.key} className="py-2.5 px-2.5 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center">
                            <ExpectedSignalCell signal={row.regime.signature[col.key].direction} />
                            <span
                              className={`text-[9px] font-mono ${
                                align === 'aligned'
                                  ? 'text-emerald-400/90'
                                  : align === 'partial'
                                    ? 'text-slate-500'
                                    : 'text-rose-400/80'
                              }`}
                            >
                              {align === 'aligned' ? 'Match' : align === 'partial' ? 'Partial' : 'Off'}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                      <div className="font-bold text-slate-100 tabular-nums">{row.matchPct}%</div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {row.alignedCount}/5 · {row.rawScore.toFixed(2)} pts
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. How Regime Weighting & Fit % Are Derived */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/80 bg-[#152030] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Scale className="w-4 h-4 text-sky-400 shrink-0" />
              <span>How Multi-Horizon Regime Weighting &amp; Fit % Are Derived</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Deterministic 3-layer scoring model applying volatility-scaled directional deadbands across 1D, 5D, 1M, and 3M horizons, structural macro levels, and cross-asset synergies.
            </p>
          </div>
          <span className="text-[11px] font-mono text-sky-300 tabular-nums whitespace-nowrap shrink-0">
            Formula: Fit % = clamp(Raw Pts ÷ {primary.scoreBreakdown.maxDenominator.toFixed(2)} × 100, 12%, 96%)
          </span>
        </div>

        {/* Layer 1–3 Methodology Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 border-b border-slate-800">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-sky-300">01. {activeHorizon} Momentum Layer</span>
              <span className="text-slate-400 tabular-nums">Up to +1.00 × weight</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Each of the 5 assets is classified as <span className="text-emerald-400 font-mono">UP</span>,{' '}
              <span className="text-slate-200 font-mono">FLAT</span>, or{' '}
              <span className="text-rose-400 font-mono">DOWN</span> using horizon-calibrated deadbands (scaling by ~√T across 1D, 5D, 1M, and 3M) so normal noise does not flip regimes.
            </p>
            <ul className="space-y-1 text-[11px] font-mono text-slate-400 pt-1">
              <li className="flex justify-between gap-2">
                <span>Exact directional match</span>
                <span className="text-emerald-400 tabular-nums">+1.00 × w</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Flat move + level confirms</span>
                <span className="text-emerald-300 tabular-nums">+0.78 × w</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Mixed regime expectation</span>
                <span className="text-amber-300 tabular-nums">+0.55 × w</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Opposite move, level confirms</span>
                <span className="text-amber-300 tabular-nums">+0.35 × w</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Opposite move &amp; level off</span>
                <span className="text-rose-400 tabular-nums">-0.25 × w</span>
              </li>
            </ul>
          </div>

          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-sky-300">02. Structural Level Layer</span>
              <span className="text-slate-400 tabular-nums">-0.10 to +0.35 × weight</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Anchors the regime to absolute macro conditions so one quiet session or counter-trend bounce does not misclassify high-yield or high-oil backdrops.
            </p>
            <ul className="space-y-1 text-[11px] font-mono text-slate-400 pt-1">
              <li className="flex justify-between gap-2">
                <span>Level matches regime backdrop</span>
                <span className="text-emerald-400 tabular-nums">+0.35 × w</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Neutral band / non-binding</span>
                <span className="text-slate-300 tabular-nums">+0.12 × w</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Level contradicts backdrop</span>
                <span className="text-rose-400 tabular-nums">-0.10 × w</span>
              </li>
            </ul>
            <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
              Example: WTI Oil above $80 on a 1D dip still carries an inflationary level score (+1), preserving Stagflation risk until crude structurally breaks lower.
            </p>
          </div>

          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-sky-300">03. Cross-Asset Synergy &amp; Conviction</span>
              <span className="text-slate-400 tabular-nums">+0.65 to +1.05 pts</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Bonus points trigger only when a regime&apos;s defining multi-asset triad moves in lockstep over the active horizon (e.g., <span className="font-mono text-slate-200">UST ↓ + S&amp;P ↓ + Oil ↓</span> adds <span className="font-mono text-emerald-400">+0.95</span> for Growth Scare).
            </p>
            <div className="pt-1 space-y-1 text-[11px] font-mono text-slate-400">
              <div className="flex justify-between gap-2">
                <span>High Alignment</span>
                <span className="text-emerald-400">≥ 4/5 aligned &amp; ≥ 8% lead</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Moderate Alignment</span>
                <span className="text-sky-300">≥ 3/5 aligned or ≥ 4% lead</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Transitional / Mixed</span>
                <span className="text-amber-300">Tighter spread / conflicting tape</span>
              </div>
            </div>
          </div>
        </div>

        {/* Asset Weights + Horizon-Scaled Deadbands Table + Active Horizon Live Score Audit */}
        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-800">
          <div className="xl:col-span-7 overflow-x-auto">
            <div className="px-4 py-2.5 border-b border-slate-800/80 text-[11px] font-mono font-semibold text-slate-300 flex items-center justify-between">
              <span>5-Factor Weights &amp; Horizon Deadbands ({activeHorizon} Highlighted)</span>
              <span className="text-slate-400 tabular-nums">Total Base Weight: 5.65x</span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#101722] text-[10px] font-mono text-slate-400">
                  <th className="py-2 px-3 font-semibold">Asset Input</th>
                  <th className="py-2 px-2 font-semibold text-right">Weight</th>
                  {REGIME_HORIZONS.map((h) => (
                    <th
                      key={h}
                      className={`py-2 px-2 font-semibold text-right whitespace-nowrap ${
                        activeHorizon === h ? 'text-sky-300 bg-blue-950/35' : ''
                      }`}
                    >
                      {h} Band
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {REGIME_ASSET_WEIGHTS.map((row) => (
                  <tr key={row.key} className="hover:bg-[#192436]/50">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-200">{row.label}</div>
                      <div className="text-[10px] text-slate-400">{row.structuralBands}</div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono whitespace-nowrap">
                      <div className="font-bold text-sky-300 tabular-nums">{row.weight.toFixed(2)}x</div>
                      <div className="text-[10px] text-slate-500 tabular-nums">{row.sharePct.toFixed(1)}%</div>
                    </td>
                    {REGIME_HORIZONS.map((h) => (
                      <td
                        key={h}
                        className={`py-2 px-2 text-right font-mono text-[11px] whitespace-nowrap tabular-nums ${
                          activeHorizon === h
                            ? 'text-sky-200 font-semibold bg-blue-950/25'
                            : 'text-slate-400'
                        }`}
                      >
                        {REGIME_HORIZON_CONFIG[h].deadbandLabels[row.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="xl:col-span-5 flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-800/80 text-[11px] font-mono font-semibold text-slate-300 flex items-center justify-between">
              <span>Live Score Audit ({activeHorizon} Top 4 Regimes)</span>
              <span className="text-slate-400 tabular-nums">Mom + Level + Synergy = Total</span>
            </div>
            <div className="divide-y divide-slate-800/70 flex-1">
              {ranked.slice(0, 4).map((r, i) => (
                <div key={r.regime.id} className="px-4 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className={`font-semibold ${i === 0 ? TONE_TEXT[r.regime.tone] : 'text-slate-200'}`}>
                      #{i + 1} {r.regime.shortName}
                    </span>
                    <span className="font-bold text-slate-100 tabular-nums">
                      {r.rawScore.toFixed(2)} / {r.scoreBreakdown.maxDenominator.toFixed(2)} → {r.matchPct}%
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
                    <span>Mom: <strong className="text-slate-200">{r.scoreBreakdown.momentumPoints.toFixed(2)}</strong></span>
                    <span>Level: <strong className="text-slate-200">{r.scoreBreakdown.structuralPoints.toFixed(2)}</strong></span>
                    <span>
                      Synergy:{' '}
                      <strong className={r.scoreBreakdown.synergyBonus > 0 ? 'text-emerald-400' : 'text-slate-500'}>
                        +{r.scoreBreakdown.synergyBonus.toFixed(2)}
                      </strong>
                    </span>
                  </div>
                  {r.scoreBreakdown.synergyRule && (
                    <div className="mt-1 text-[11px] text-emerald-400/90 font-mono">
                      Triggered: {r.scoreBreakdown.synergyRule}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="px-4 py-2 border-t border-slate-800/80 bg-[#0e141d]/70">
              <SourceStamp
                entry={data.dataProvenance?.macroRegime}
                source={multi.historySources}
                asOf={multi.historyAsOfSGT}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Filter Toolbar + Detailed 8-Regime Playbooks & What to Look Out For */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h2 className="text-base font-bold text-slate-100">
            Detailed Regime Guides &amp; Early-Warning Signals ({activeHorizon} Alignment)
          </h2>
          <p className="text-xs text-slate-400">
            Textbook cross-asset mechanics, inflection triggers to monitor, and Asia / EM spillover for each regime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111824] border border-slate-800 rounded-xs">
          {(
            [
              { id: 'all', label: 'All 8 Regimes' },
              { id: 'top', label: `Top 3 (${activeHorizon})` },
              { id: 'expansion', label: 'Expansion & Pivot' },
              { id: 'inflation', label: 'Inflation & Fiscal' },
              { id: 'stress', label: 'Stress & Risk-Off' },
            ] as Array<{ id: RegimeFilter; label: string }>
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === btn.id
                  ? 'bg-blue-600/30 text-sky-200 border border-blue-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* 8-Regime Playbook Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {orderedForGrid.map((item) => {
          const { regime, matchPct, alignedCount, assetAlignment } = item;
          const isPrimary = regime.id === primary.regime.id;
          const isSecondary = regime.id === secondary.regime.id;
          const isFocused = focusedRegimeId === regime.id;

          return (
            <article
              key={regime.id}
              id={`regime-card-${regime.id}`}
              className={`bg-[#131b27] rounded-xs border transition-colors ${
                isPrimary
                  ? 'border-sky-500/70'
                  : isFocused
                    ? 'border-blue-400/70'
                    : 'border-slate-700/80'
              }`}
            >
              {/* Card Header */}
              <div className="px-4 py-3 border-b border-slate-800 flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-400">
                    <span className="text-slate-300 font-semibold">{regime.quadrant}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isPrimary
                        ? `${activeHorizon} Active Regime (#1 Match)`
                        : isSecondary
                          ? `${activeHorizon} Runner-Up (#2 Match)`
                          : `Rank #${ranked.findIndex((r) => r.regime.id === regime.id) + 1} (${activeHorizon})`}
                    </span>
                  </div>
                  <h3 className={`mt-0.5 text-base font-bold ${TONE_TEXT[regime.tone]}`}>
                    {regime.number}. {regime.name}
                  </h3>
                </div>

                <div className="text-right font-mono shrink-0">
                  <div className="text-sm font-bold text-slate-100 tabular-nums">{matchPct}% Fit</div>
                  <div className="text-[10px] text-slate-400 tabular-nums">{alignedCount}/5 Signals</div>
                </div>
              </div>

              {/* Overview Prose */}
              <div className="px-4 py-3 border-b border-slate-800/80">
                <p className="text-xs text-slate-300 leading-relaxed">{regime.overview}</p>
              </div>

              {/* 5-Asset Fingerprint vs Selected Horizon Tape */}
              <div className="px-4 py-3 border-b border-slate-800/80">
                <div className="text-[11px] font-mono font-semibold text-slate-300 mb-2">
                  Cross-Asset Signature vs {activeHorizon} Move ({anchorDateSummary})
                </div>
                <div className="divide-y divide-slate-800/70">
                  {ASSET_COLUMNS.map((col) => {
                    const exp = regime.signature[col.key];
                    const live = signalMap[col.key];
                    const align = assetAlignment[col.key];
                    return (
                      <div
                        key={col.key}
                        className="py-1.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 font-mono">
                            <span className="font-semibold text-slate-200 w-16 shrink-0">{col.label}</span>
                            <ExpectedSignalCell signal={exp.direction} />
                            <span className="text-[11px] text-slate-400 truncate">({exp.label})</span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {exp.rationale}
                          </div>
                        </div>

                        <div className="text-right font-mono shrink-0">
                          <div className="text-[11px] text-slate-200 tabular-nums">
                            {live.displayValue} ({live.displayDelta})
                          </div>
                          <div
                            className={`text-[10px] font-semibold ${
                              align === 'aligned'
                                ? 'text-emerald-400'
                                : align === 'partial'
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                            }`}
                          >
                            {align === 'aligned' ? 'Aligned' : align === 'partial' ? 'Partial' : 'Diverging'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* What to Look Out For */}
              <div className="px-4 py-3 border-b border-slate-800/80 bg-[#101722]/60">
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-amber-300 mb-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>What to Look Out For (Inflection Triggers &amp; Red Flags)</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {regime.whatToLookOutFor.map((watch, i) => (
                    <li key={i} className="flex items-start gap-2 leading-relaxed">
                      <span className="font-mono text-[10px] text-slate-500 mt-0.5 tabular-nums">
                        0{i + 1}.
                      </span>
                      <span>{watch}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Cross-Asset Playbook & Asia/EM Spillover */}
              <div className="px-4 py-3 space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center gap-1 text-[11px] font-mono font-semibold text-emerald-400 mb-1">
                      <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                      <span>Typical Outperformers</span>
                    </div>
                    <div className="text-slate-300 leading-relaxed">
                      {regime.assetPlaybook.winners.join(' · ')}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-[11px] font-mono font-semibold text-rose-400 mb-1">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>Vulnerable Assets</span>
                    </div>
                    <div className="text-slate-300 leading-relaxed">
                      {regime.assetPlaybook.losers.join(' · ')}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 space-y-1 text-[11px] text-slate-300 leading-relaxed">
                  <div>
                    <span className="font-mono font-semibold text-sky-300">Rates &amp; FX: </span>
                    {regime.assetPlaybook.ratesAndFx}
                  </div>
                  <div>
                    <span className="font-mono font-semibold text-sky-300">Asia &amp; EM Impact: </span>
                    {regime.assetPlaybook.asiaEmImpact}
                  </div>
                  <div className="text-slate-400 font-mono pt-0.5">
                    Historical Precedents: {regime.historicalParallels}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
