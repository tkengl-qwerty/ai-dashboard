import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Crosshair,
  RefreshCw,
  AlertTriangle,
  ExternalLink,
  Scale,
  Compass,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { DailyMacroSnapshot, DailyTradeIdea, MacroTabId } from '../types/market';
import {
  buildDailyTradeIdeas,
  buildTenTabAudit,
  enforceExactTwoToOneOnIdea,
  formatTradeQuote,
} from '../utils/tradeIdeasEngine';
import { SourceStamp } from './SourceStamp';

interface TradeIdeasTabProps {
  data: DailyMacroSnapshot;
  onNavigateTab: (tab: MacroTabId) => void;
  canRegenerate?: boolean;
  isRegenerating?: boolean;
  regenerateError?: string | null;
  onRegenerate?: () => void;
}

const RISK_PRESETS = [1000, 2500, 5000, 10000];

export const TradeIdeasTab: React.FC<TradeIdeasTabProps> = ({
  data,
  onNavigateTab,
  canRegenerate = false,
  isRegenerating = false,
  regenerateError = null,
  onRegenerate,
}) => {
  const [riskBudgetUsd, setRiskBudgetUsd] = useState<number>(2500);
  const [customRiskInput, setCustomRiskInput] = useState<string>('2500');

  // Use persisted/Gemini tradeIdeas when present; fall back to live deterministic 10-tab engine
  const tradeSheet = useMemo(() => {
    const fallback = buildDailyTradeIdeas(data);
    if (data.tradeIdeas && Array.isArray(data.tradeIdeas.trades) && data.tradeIdeas.trades.length === 3) {
      return {
        ...data.tradeIdeas,
        trades: data.tradeIdeas.trades.map((t, i) => ({
          ...enforceExactTwoToOneOnIdea(t),
          rank: (i + 1) as 1 | 2 | 3,
        })),
        tenTabAudit:
          data.tradeIdeas.tenTabAudit && data.tradeIdeas.tenTabAudit.length === 10
            ? data.tradeIdeas.tenTabAudit
            : buildTenTabAudit(data),
      };
    }
    return fallback;
  }, [data]);

  const targetPnlUsd = riskBudgetUsd * 2;

  const handleRiskPreset = (val: number) => {
    setRiskBudgetUsd(val);
    setCustomRiskInput(String(val));
  };

  const handleCustomRiskChange = (raw: string) => {
    setCustomRiskInput(raw);
    const parsed = Number(raw.replace(/[^0-9.]/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      setRiskBudgetUsd(parsed);
    }
  };

  const computeImpliedPositionNote = (trade: DailyTradeIdea): string => {
    if (trade.quoteUnit === 'yield_pct') {
      const dv01Usd = trade.riskPctOrBps > 0 ? riskBudgetUsd / trade.riskPctOrBps : 0;
      return `DV01 ≈ $${dv01Usd.toLocaleString('en-US', { maximumFractionDigits: 0 })}/bp`;
    }
    const riskPerUnit = Math.abs(trade.entryPrice - trade.stopLossPrice);
    if (riskPerUnit <= 0 || trade.entryPrice <= 0) return '—';
    const notionalUsd = riskBudgetUsd / (riskPerUnit / trade.entryPrice);
    if (trade.assetClass === 'Equities' && trade.currencyPrefix === '$') {
      const shares = Math.max(1, Math.round(riskBudgetUsd / riskPerUnit));
      return `${shares.toLocaleString('en-US')} shs · Notional ~$${notionalUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
    }
    return `Notional ≈ $${notionalUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  };

  return (
    <div className="space-y-4">
      {/* 1. Executive Trade Desk Header & Risk Sizing Bar */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
              <span className="text-sky-400 font-semibold">DAILY CROSS-ASSET TRADE SHEET</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>SYNTHESIZED FROM TABS 1–10</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-emerald-400 font-semibold tabular-nums">FIXED 2.00 : 1 PNL / STOP-LOSS</span>
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-slate-100 tracking-tight font-display">
              Top 3 Daily Macro &amp; Cross-Asset Trade Ideas
            </h2>

            <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed font-sans">
              {tradeSheet.deskSummary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('regimes')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono font-semibold text-sky-300 bg-[#0e141d] hover:bg-[#192436] border border-slate-700/80 rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>Regime: {tradeSheet.activeRegimeName} ({tradeSheet.activeRegimeFitPct}%)</span>
            </button>

            {canRegenerate && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                disabled={isRegenerating}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isRegenerating ? 'animate-spin' : ''}`} />
                <span>{isRegenerating ? 'Synthesizing Trades…' : 'Regenerate with Gemini'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Risk Budget & 2:1 Sizing Controls */}
        <div className="pt-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
              <Scale className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Risk per Trade (-1R Stop):</span>
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 bg-[#0e141d] border border-slate-800 rounded-xs">
              {RISK_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleRiskPreset(preset)}
                  className={`px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    riskBudgetUsd === preset
                      ? 'bg-blue-600/90 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ${preset.toLocaleString('en-US')}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 bg-[#0e141d] border border-slate-700/80 rounded-xs px-2 py-1 text-[11px] font-mono text-slate-300">
              <span className="text-slate-500">$</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Custom USD risk budget per trade"
                value={customRiskInput}
                onChange={(e) => handleCustomRiskChange(e.target.value)}
                className="w-20 bg-transparent text-slate-100 font-mono tabular-nums focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
            <span className="text-slate-400">
              Target Profit (+2R):{' '}
              <strong className="text-emerald-400">+${targetPnlUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-700">|</span>
            <span className="text-slate-400">
              Max Stop Loss (-1R):{' '}
              <strong className="text-rose-400">-${riskBudgetUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-700">|</span>
            <span className="text-slate-400">
              Payoff Ratio: <strong className="text-sky-300">2.00 : 1</strong>
            </span>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <SourceStamp
            prefix="Trade Sheet Source"
            source={
              tradeSheet.aiGenerated
                ? `${tradeSheet.modelLabel} (Live 10-Tab Cross-Asset AI Synthesis)`
                : `${tradeSheet.modelLabel} (Live 10-Tab Quantitative Synthesis)`
            }
            asOf={tradeSheet.asOfSGT || data.metadata.lastUpdatedSGT}
          />
          {tradeSheet.aiGenerated && (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>AI-Synthesized · Math-Verified 2.00:1</span>
            </span>
          )}
        </div>

        {regenerateError && (
          <div className="mt-3 p-2.5 bg-rose-950/30 border border-rose-700/50 rounded-xs text-xs font-mono text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>{regenerateError}</span>
          </div>
        )}
      </section>

      {/* 2. Top 3 Daily Trade Idea Cards */}
      {isRegenerating ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-[#131b27] border border-slate-700/80 rounded-xs p-5 space-y-4 animate-pulse">
              <div className="h-4 bg-slate-700/70 rounded-xs w-2/5" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="h-16 bg-slate-800/80 rounded-xs" />
                <div className="h-16 bg-slate-800/80 rounded-xs" />
                <div className="h-16 bg-slate-800/80 rounded-xs" />
              </div>
              <div className="h-3 bg-slate-800 rounded-xs w-full" />
              <div className="h-3 bg-slate-800 rounded-xs w-5/6" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {tradeSheet.trades.map((trade) => {
            const isLong = trade.direction === 'LONG';
            const entryFmt = formatTradeQuote(trade.entryPrice, trade.quoteUnit, trade.currencyPrefix, trade.decimals);
            const exitFmt = formatTradeQuote(trade.exitPrice, trade.quoteUnit, trade.currencyPrefix, trade.decimals);
            const stopFmt = formatTradeQuote(trade.stopLossPrice, trade.quoteUnit, trade.currencyPrefix, trade.decimals);
            const verifiedRatio =
              Math.abs(trade.entryPrice - trade.stopLossPrice) > 0
                ? Math.abs(trade.exitPrice - trade.entryPrice) / Math.abs(trade.entryPrice - trade.stopLossPrice)
                : 2.0;

            return (
              <article
                key={trade.id}
                className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 sm:p-5"
              >
                {/* Trade Card Header */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 pb-3.5 border-b border-slate-800">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono">
                      <span className="text-sky-400 font-bold tabular-nums">TRADE 0{trade.rank}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          isLong ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isLong ? (
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{trade.directionLabel}</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-300">{trade.assetClass}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">Horizon: {trade.horizon}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">Conviction: {trade.conviction}</span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-slate-100 leading-snug font-display">
                      {trade.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-400">
                      <span>
                        Instrument: <strong className="text-slate-200">{trade.instrument}</strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        Ticker: <strong className="text-sky-300">{trade.ticker}</strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        Regime Fit: <strong className="text-slate-200">{trade.regimeAlignment}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Source Tab Jump Links */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {trade.sourceTabs.map((ref) => (
                      <button
                        key={ref.tabId}
                        type="button"
                        onClick={() => onNavigateTab(ref.tabId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono text-sky-300 bg-[#0e141d] hover:bg-[#192436] border border-slate-700/80 rounded-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        title={`Inspect live data on ${ref.label}`}
                      >
                        <span>{ref.label}</span>
                        <ExternalLink className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Execution Grid: Entry / Exit (+2R) / Stop-Loss (-1R) */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 py-4 border-b border-slate-800">
                  <div className="bg-[#0e141d] border border-slate-800 rounded-xs p-3">
                    <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1">
                      Entry Reference
                    </div>
                    <div className="text-xl font-bold font-mono text-slate-100 tabular-nums">
                      {entryFmt}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      Live Spot / Market Level
                    </div>
                  </div>

                  <div className="bg-[#0e141d] border border-emerald-800/50 rounded-xs p-3">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider mb-1">
                      <span className="text-emerald-400 font-semibold">Exit Target (+2R)</span>
                      <span className="text-emerald-400 font-bold tabular-nums">{trade.rewardMoveLabel}</span>
                    </div>
                    <div className="text-xl font-bold font-mono text-emerald-400 tabular-nums">
                      {exitFmt}
                    </div>
                    <div className="text-[11px] font-mono text-emerald-300/90 mt-1 tabular-nums">
                      Est. PnL: +${targetPnlUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </div>
                  </div>

                  <div className="bg-[#0e141d] border border-rose-800/50 rounded-xs p-3">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider mb-1">
                      <span className="text-rose-400 font-semibold">Stop-Loss (-1R)</span>
                      <span className="text-rose-400 font-bold tabular-nums">{trade.riskMoveLabel}</span>
                    </div>
                    <div className="text-xl font-bold font-mono text-rose-400 tabular-nums">
                      {stopFmt}
                    </div>
                    <div className="text-[11px] font-mono text-rose-300/90 mt-1 tabular-nums">
                      Max Loss: -${riskBudgetUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </div>
                  </div>

                  <div className="bg-[#0e141d] border border-slate-800 rounded-xs p-3">
                    <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-1">
                      PnL : Stop Ratio
                    </div>
                    <div className="text-xl font-bold font-mono text-sky-300 tabular-nums">
                      {verifiedRatio.toFixed(2)} : 1
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                      {computeImpliedPositionNote(trade)}
                    </div>
                  </div>
                </div>

                {/* Proportional 2:1 Payoff Ladder Bar (Stop 0% -> Entry 33.3% -> Target 100%) */}
                <div className="py-3.5 border-b border-slate-800">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5 tabular-nums">
                    <span className="text-rose-400 font-semibold">
                      STOP-LOSS: {stopFmt} (-1R)
                    </span>
                    <span className="text-slate-200 font-semibold">
                      ENTRY: {entryFmt}
                    </span>
                    <span className="text-emerald-400 font-semibold">
                      TARGET EXIT: {exitFmt} (+2R)
                    </span>
                  </div>
                  <div
                    className="relative h-2.5 w-full rounded-xs overflow-hidden flex bg-[#0e141d] border border-slate-800"
                    role="img"
                    aria-label={`Risk to reward payoff bar: 1 unit risk to ${stopFmt} versus 2 units reward to ${exitFmt}`}
                  >
                    {/* Left 33.33% = 1R Risk Zone */}
                    <div className="w-1/3 h-full bg-rose-500/45 border-r-2 border-slate-100" />
                    {/* Right 66.67% = 2R Reward Zone */}
                    <div className="w-2/3 h-full bg-emerald-500/45" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mt-1">
                    <span>1R Downside Risk ({trade.riskMoveLabel})</span>
                    <span>2R Upside Target ({trade.rewardMoveLabel})</span>
                  </div>
                </div>

                {/* Thesis, Live Catalysts & Invalidation */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4">
                  <div className="lg:col-span-7 space-y-2.5">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 font-display mb-1">
                        Cross-Tab Trade Thesis
                      </div>
                      <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed font-sans">
                        {trade.thesis}
                      </p>
                    </div>

                    <div className="pt-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300 font-display mb-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>Risk &amp; Invalidation Trigger</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed font-sans">
                        {trade.invalidationTrigger}
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 font-display mb-1.5">
                      Supporting Evidence From Tabs 1–10
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-300 font-sans">
                      {trade.catalysts.map((cat, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 bg-[#0e141d] border border-slate-800/80 rounded-xs px-2.5 py-2 leading-relaxed"
                        >
                          <span className="font-mono text-[10px] text-sky-400 font-bold pt-0.5 tabular-nums shrink-0">
                            0{idx + 1}
                          </span>
                          <span>{cat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Per-Trade Live Price Source & As-Of Footer */}
                <div className="mt-4 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  <SourceStamp
                    prefix="Entry Quote Source"
                    source={trade.priceSource}
                    asOf={trade.priceAsOf}
                  />
                  <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                    {trade.quoteUnit === 'yield_pct'
                      ? 'Yield-basis trade · Bond price moves inversely to yield'
                      : 'Spot / Futures price-basis execution'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 3. Full 10-Tab Cross-Market Input Audit Table */}
      <section className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800 mb-3">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-100 font-display">
              10-Tab Cross-Market Signal Ledger Feeding Today’s Top 3 Trades
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Click any tab to verify underlying live quotes &amp; news
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-slate-700/80 text-[10px] text-slate-400 uppercase">
                <th className="py-2 pr-3">Source Tab</th>
                <th className="py-2 px-3">Live Telemetry Snapshot</th>
                <th className="py-2 px-3">Desk Signal Bias</th>
                <th className="py-2 pl-3 text-right">Source &amp; As-Of</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {tradeSheet.tenTabAudit.map((row) => (
                <tr key={row.tabId} className="hover:bg-[#192434]/50 transition-colors">
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onNavigateTab(row.tabId)}
                      className="text-sky-300 hover:text-sky-200 underline font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>{row.tabLabel}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-slate-200 tabular-nums">
                    {row.keyMetric}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 font-sans">
                    {row.signalBias}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-[10px] text-slate-400 tabular-nums">
                    <div className="text-slate-300">{row.source}</div>
                    <div>{row.asOf}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-500 font-sans leading-relaxed">
          Desk Research Notice: Entry, exit (+2R), and stop-loss (-1R) levels are computed strictly from the live market quotes captured across Tabs 1–10 for institutional research and scenario analysis. Always confirm executable liquidity, bid-ask spreads, carry/roll costs, and margin limits before trading.
        </p>
      </section>
    </div>
  );
};
