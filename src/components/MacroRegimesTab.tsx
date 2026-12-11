import React, { useState } from 'react';
import { ArrowLeft, Compass, ArrowUpRight, ArrowDownRight, Minus, AlertTriangle, TrendingUp, ShieldAlert } from 'lucide-react';
import { DailyMacroSnapshot } from '../types/market';
import {
  assessLiveMacroRegime,
  MacroRegimeDefinition,
  MacroRegimeId,
  RegimeAssetKey,
  ExpectedSignal,
} from '../utils/macroRegimeEngine';

interface MacroRegimesTabProps {
  data: DailyMacroSnapshot;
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

const ASSET_COLUMNS: Array<{ key: RegimeAssetKey; label: string }> = [
  { key: 'ust10y', label: '10Y UST' },
  { key: 'gold', label: 'Gold' },
  { key: 'oil', label: 'Oil (WTI)' },
  { key: 'dxy', label: 'DXY' },
  { key: 'sp500', label: 'S&P 500' },
];

export const MacroRegimesTab: React.FC<MacroRegimesTabProps> = ({
  data,
  onBackToGlobal,
}) => {
  const assessment = assessLiveMacroRegime(data);
  const { primary, secondary, ranked, signals, signalMap, convictionLabel, transitionWatch, twoTenSpreadBps } =
    assessment;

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

  // Display cards in canonical 01-08 order when viewing 'all', or ranked order when viewing 'top'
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
      {/* 1. Header & Live 5-Asset Diagnostic Banner */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-700/80 bg-[#152030] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold">
                <Compass className="w-4 h-4 shrink-0" />
                Institutional Cross-Asset Macro Regimes Playbook
              </span>
              <span aria-hidden="true">·</span>
              <span>8 Regimes Mapped Across 10Y UST, Gold, Oil, DXY & S&P 500</span>
            </div>
            <h1 className="mt-1 text-lg sm:text-xl font-bold text-slate-100 tracking-tight">
              Current Live Regime:{' '}
              <span className={TONE_TEXT[primary.regime.tone]}>
                {primary.regime.number}. {primary.regime.name}
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 font-mono">
              {primary.regime.quadrant} · {primary.matchPct}% Fit ({primary.alignedCount}/5 Signals Aligned · {convictionLabel}) · Runner-Up: {secondary.regime.shortName} ({secondary.matchPct}%) · 2s10s Slope: {twoTenSpreadBps >= 0 ? `+${twoTenSpreadBps.toFixed(0)}` : twoTenSpreadBps.toFixed(0)} bps
            </p>
          </div>

          <button
            type="button"
            onClick={onBackToGlobal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold font-mono text-slate-200 bg-[#1c293d] hover:bg-[#24344d] border border-slate-600/80 rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-center"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to Global Macro</span>
          </button>
        </div>

        {/* Live 5-Asset Reference Strip */}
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
                  className={`text-xs font-semibold tabular-nums ${
                    sig.direction === 'UP'
                      ? 'text-emerald-400'
                      : sig.direction === 'DOWN'
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }`}
                >
                  {sig.displayDelta}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] font-mono text-slate-400">{sig.levelTag}</div>
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 bg-[#111824]/80 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="font-mono font-semibold text-amber-300 mr-2">Live Transition Watch:</span>
            <span>{transitionWatch}</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
            Updated {data.metadata.lastUpdatedSGT}
          </span>
        </div>
      </section>

      {/* 2. Side-by-Side 8-Regime Cross-Asset Signature Matrix */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-100 tracking-wide">
              8-Regime Cross-Asset Fingerprint Matrix
            </h2>
            <p className="text-xs text-slate-400">
              Ranked by live alignment with today&apos;s 5-asset tape. Click any regime row to inspect its playbook and warning triggers below.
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
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Live Fit</th>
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
                            · Current Primary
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
                      <div className="text-[10px] text-slate-400 tabular-nums">{row.alignedCount}/5 aligned</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Filter Toolbar + Detailed 8-Regime Playbooks & What to Look Out For */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h2 className="text-base font-bold text-slate-100">
            Detailed Regime Guides & Early-Warning Signals
          </h2>
          <p className="text-xs text-slate-400">
            Textbook cross-asset mechanics, inflection triggers to monitor, and Asia / EM spillover for each regime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111824] border border-slate-800 rounded-xs">
          {(
            [
              { id: 'all', label: 'All 8 Regimes' },
              { id: 'top', label: 'Top 3 Live Matches' },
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
                        ? 'Active Live Regime (#1 Match)'
                        : isSecondary
                          ? 'Runner-Up Transition Risk (#2 Match)'
                          : `Rank #${ranked.findIndex((r) => r.regime.id === regime.id) + 1} Today`}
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

              {/* 5-Asset Fingerprint vs Live Tape */}
              <div className="px-4 py-3 border-b border-slate-800/80">
                <div className="text-[11px] font-mono font-semibold text-slate-300 mb-2">
                  Cross-Asset Signature vs Today&apos;s Tape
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
                  <span>What to Look Out For (Inflection Triggers & Red Flags)</span>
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
                    <span className="font-mono font-semibold text-sky-300">Rates & FX: </span>
                    {regime.assetPlaybook.ratesAndFx}
                  </div>
                  <div>
                    <span className="font-mono font-semibold text-sky-300">Asia & EM Impact: </span>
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
