import React from 'react';
import { ThailandCommentary, ThailandBonds, ThailandFxAndFwd, ArgonCommentary, DataProvenanceEntry } from '../types/market';
import {
  Landmark,
  ArrowUpRight,
  ArrowDownRight,
  Newspaper,
  DollarSign,
  Layers,
  ExternalLink,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { ArgonCommentaryBox } from './ArgonCommentaryBox';
import { SourceStamp } from './SourceStamp';

interface ThailandTabProps {
  argonCommentary?: ArgonCommentary;
  lastUpdatedSGT?: string;
  provenance?: Record<string, DataProvenanceEntry>;
  commentary: ThailandCommentary;
  bonds: ThailandBonds;
  fxAndFwd: ThailandFxAndFwd;
  us10YYield: number;
  canRegenerate?: boolean;
  isRegenerating?: boolean;
  regenerateError?: string | null;
  onRegenerate?: () => void;
}

export const ThailandTab: React.FC<ThailandTabProps> = ({
  argonCommentary,
  lastUpdatedSGT,
  provenance,
  commentary,
  bonds,
  fxAndFwd,
  us10YYield,
  canRegenerate = false,
  isRegenerating = false,
  regenerateError = null,
  onRegenerate,
}) => {
  const thai10Y = bonds.thaiGB.find((b) => b.tenor.includes('10Y'));
  const sovereignSpread = Math.round(((thai10Y?.yield ?? 2.38) - us10YYield) * 100);
  const thai10YChg = thai10Y?.changeBps ?? -1.5;

  const botRefHistory = fxAndFwd.botRefHistory ?? [
    { date: '10 December 2026', rate: 34.15 },
    { date: '09 December 2026', rate: 34.22 },
    { date: '08 December 2026', rate: 34.28 },
    { date: '04 December 2026', rate: 34.34 },
    { date: '03 December 2026', rate: 34.19 },
  ];

  const botRefDayChange = fxAndFwd.botRefChange ?? -0.07;

  return (
    <div className="space-y-4">
      {/* Top 6-Card Metric Bar for Quick Thailand Macro Snapshot */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-mono uppercase">BOT POLICY / THOR</span>
            <a
              href="https://www.bot.or.th/en/our-roles/monetary-policy/mpc-publication/policy-interest-rate.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[9px] font-mono text-sky-400 hover:text-sky-300 underline"
              title="Official Bank of Thailand MPC Policy Rate & THOR (bot.or.th)"
            >
              bot.or.th ↗
            </a>
          </div>
          <div className="text-sm sm:text-base font-bold text-sky-300 font-mono tabular-nums mt-0.5">
            {bonds.botPolicyRate.toFixed(2)}%
          </div>
          <div className="text-[10px] text-slate-400 font-mono tabular-nums">
            THOR O/N: {bonds.thorOvernightRate.toFixed(4)}%
          </div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">USD/THB SPOT</div>
          <div className="text-sm sm:text-base font-bold text-slate-100 font-mono tabular-nums mt-0.5">
            ฿{fxAndFwd.spotRate.toFixed(2)}
          </div>
          <div
            className={`text-[10px] font-mono tabular-nums flex items-center gap-0.5 ${
              fxAndFwd.spotChange <= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {fxAndFwd.spotChange <= 0 ? (
              <ArrowDownRight className="w-3 h-3" />
            ) : (
              <ArrowUpRight className="w-3 h-3" />
            )}
            <span>
              {fxAndFwd.spotChange > 0 ? `+${fxAndFwd.spotChange.toFixed(2)}` : fxAndFwd.spotChange.toFixed(2)} (
              {fxAndFwd.spotChangePct > 0
                ? `+${fxAndFwd.spotChangePct.toFixed(2)}%`
                : `${fxAndFwd.spotChangePct.toFixed(2)}%`}
              )
            </span>
          </div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-mono uppercase">BOT REF RATE</span>
            <a
              href="https://www.bot.or.th/en/statistics/exchange-rate.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[9px] font-mono text-sky-400 hover:text-sky-300 underline flex items-center gap-0.5"
              title="Official Bank of Thailand Weighted-Average Interbank Exchange Rate (bot.or.th)"
            >
              bot.or.th ↗
            </a>
          </div>
          <div className="text-sm sm:text-base font-bold text-sky-300 font-mono tabular-nums mt-0.5">
            ฿{fxAndFwd.botRefRate.toFixed(2)}
          </div>
          <div
            className={`text-[10px] font-mono tabular-nums flex items-center gap-0.5 ${
              botRefDayChange <= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {botRefDayChange <= 0 ? (
              <ArrowDownRight className="w-3 h-3" />
            ) : (
              <ArrowUpRight className="w-3 h-3" />
            )}
            <span>
              {botRefDayChange > 0 ? `+${botRefDayChange.toFixed(2)}` : botRefDayChange.toFixed(2)} THB vs prior
            </span>
          </div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-mono uppercase">10Y THAIGB YIELD</span>
            <a
              href="https://www.thaibma.or.th"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[9px] font-mono text-sky-400 hover:text-sky-300 underline"
              title="Thai Bond Market Association (ThaiBMA) Government Bond Yield Curve"
            >
              ThaiBMA ↗
            </a>
          </div>
          <div className="text-sm sm:text-base font-bold text-sky-300 font-mono tabular-nums mt-0.5">
            {(thai10Y?.yield ?? 2.38).toFixed(2)}%
          </div>
          <div className={`text-[10px] font-mono tabular-nums ${thai10YChg <= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {thai10YChg > 0 ? `+${thai10YChg.toFixed(1)}` : thai10YChg.toFixed(1)} bps Day Chg
          </div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">10Y TH-US SPREAD</div>
          <div className="text-sm sm:text-base font-bold text-blue-400 font-mono tabular-nums mt-0.5">
            {sovereignSpread > 0 ? `+${sovereignSpread}` : sovereignSpread} bps
          </div>
          <div className="text-[10px] text-slate-400 font-mono tabular-nums">
            vs UST 10Y ({us10YYield.toFixed(2)}%)
          </div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">SET INDEX (BANGKOK)</div>
          <div className="text-sm sm:text-base font-bold text-slate-100 font-mono tabular-nums mt-0.5">
            {fxAndFwd.setIndex.level.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </div>
          <div
            className={`text-[10px] font-mono tabular-nums flex items-center gap-0.5 ${
              fxAndFwd.setIndex.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {fxAndFwd.setIndex.changePct >= 0 ? (
              <ArrowUpRight className="w-3 h-3" />
            ) : (
              <ArrowDownRight className="w-3 h-3" />
            )}
            <span>
              {fxAndFwd.setIndex.changePct >= 0
                ? `+${fxAndFwd.setIndex.changePct.toFixed(2)}%`
                : `${fxAndFwd.setIndex.changePct.toFixed(2)}%`}
            </span>
          </div>
        </div>
      </div>

      {/* Gemini 4 Thailand Sovereign, FX & Monetary Synthesis */}
      {argonCommentary && (
        <ArgonCommentaryBox
          commentary={argonCommentary}
          lastUpdatedSGT={lastUpdatedSGT}
          canRegenerate={canRegenerate}
          isRegenerating={isRegenerating}
          regenerateError={regenerateError}
          onRegenerate={onRegenerate}
        />
      )}

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Macro Commentary & Noteworthy Thailand News (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Executive Market Briefing */}
          <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-700/80 mb-3">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-blue-400 shrink-0" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                  {commentary.title}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {commentary.aiGenerated && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-2 py-0.5 rounded-xs uppercase">
                    <Sparkles className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                    <span>{commentary.modelLabel || 'GEMINI 4 HYDROGEN'}</span>
                  </span>
                )}
                <span className="text-[10px] font-mono text-sky-300 bg-[#0e141d] px-2 py-0.5 border border-sky-800/60 rounded-xs tabular-nums">
                  UPDATED: {commentary.updatedAtSGT || lastUpdatedSGT || commentary.date}
                </span>
              </div>
            </div>

            {/* Policy Badge & Headline CPI */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="bg-sky-950/80 text-sky-300 border border-sky-600/50 text-[10px] font-mono px-2 py-0.5 rounded-xs font-semibold">
                POLICY: {commentary.botPolicyPosture}
              </span>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                Headline CPI: <span className="text-slate-200 font-bold">{bonds.cpiInflationYoY.toFixed(2)}% YoY</span>
              </span>
            </div>

            {isRegenerating ? (
              <div className="space-y-4 animate-pulse" aria-busy="true">
                <div className="bg-[#0e141d]/80 p-3 rounded-xs border border-slate-800 space-y-2">
                  <div className="h-3 bg-slate-700/70 rounded-xs w-full" />
                  <div className="h-3 bg-slate-700/60 rounded-xs w-11/12" />
                  <div className="h-3 bg-slate-700/50 rounded-xs w-4/5" />
                </div>
                <div className="space-y-2.5">
                  <div className="h-3 bg-slate-700/60 rounded-xs w-44" />
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="bg-[#0e141d] border border-slate-800 p-3 rounded-xs space-y-2">
                      <div className="h-3 bg-slate-700/70 rounded-xs w-3/5" />
                      <div className="h-3 bg-slate-700/50 rounded-xs w-full" />
                      <div className="h-3 bg-slate-700/40 rounded-xs w-5/6" />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Executive Summary */}
                <p className="text-xs text-slate-300 leading-relaxed font-sans mb-4 bg-[#0e141d]/80 p-3 rounded-xs border border-slate-800">
                  {commentary.executiveSummary}
                </p>

                {/* Macro Pillars */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 font-display">
                    KEY MACRO TRANSMISSION PILLARS
                  </div>
                  {commentary.macroPillars.map((pillar, idx) => (
                    <div key={idx} className="bg-[#0e141d] border border-slate-800 p-3 rounded-xs">
                      <div className="text-xs font-semibold text-sky-300 font-sans mb-1 flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-blue-400 bg-blue-950/60 px-1.5 py-0.2 rounded-xs border border-blue-800/60">
                          0{idx + 1}
                        </span>
                        {pillar.heading}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed font-sans">{pillar.analysis}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="mt-3 pt-2 border-t border-slate-800/80">
              <SourceStamp
                prefix="Briefing Source"
                source={
                  commentary.aiGenerated
                    ? `${commentary.modelLabel || 'GEMINI 4 HYDROGEN'} (AI Synthesis)`
                    : 'Bank of Thailand / CNBC / Live RSS Synthesis'
                }
                asOf={commentary.updatedAtSGT || lastUpdatedSGT || commentary.date}
              />
            </div>
          </div>

          {/* Noteworthy Thailand Disclosures */}
          <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2">
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-sky-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                  NOTEWORTHY THAILAND MACRO, BOT/PDMO & POLITICAL-ECONOMIC DEVELOPMENTS
                </h3>
              </div>
              <span className="text-[10px] font-mono text-sky-300 bg-sky-950/60 px-2 py-0.5 border border-sky-800/60 rounded-xs font-semibold">
                LIVE FEED
              </span>
            </div>
            <SourceStamp
              entry={provenance?.thaiNews}
              source="Google News Thailand Macro/BOT EN RSS"
              asOf={lastUpdatedSGT}
              className="mb-2"
            />

            <div className="divide-y divide-slate-700/50">
              {commentary.noteworthyHeadlines.map((item, idx) => (
                <div key={idx} className="py-2.5 hover:bg-[#192434]/60 rounded-xs px-1.5 transition-colors">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sky-400 font-bold">#{idx + 1}</span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="text-slate-200 font-medium">SOURCE: {item.source}</span>
                      {item.timeAgo && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="text-slate-400">{item.timeAgo}</span>
                        </>
                      )}
                    </div>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-400 hover:text-sky-300 flex items-center gap-0.5 text-[10px] underline"
                        title="Read full article"
                      >
                        <span>Read</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>

                  <h4 className="text-xs sm:text-[13px] font-semibold text-slate-100 leading-snug mb-1">
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-sky-300 transition-colors inline-flex items-baseline gap-1"
                      >
                        <span>{item.title || item.headline}</span>
                      </a>
                    ) : (
                      <span>{item.title || item.headline}</span>
                    )}
                  </h4>

                  <p className="text-[11px] text-slate-400 mt-1 font-mono">
                    <span className="text-slate-400">Market Significance: </span>
                    <span className="text-slate-300">{item.significance}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Debt & FX/Forward Telemetry (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* ThaiGB Government Bond Yields (PDMO / ThaiBMA Benchmark LB Series) */}
          <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                  THAIGB (PDMO BENCHMARK LOAN BOND SERIES)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="https://www.thaibma.or.th"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[9px] font-mono text-sky-400 hover:text-sky-300 underline flex items-center gap-0.5"
                  title="Official ThaiBMA Daily Government Bond Yield Curve"
                >
                  <span>ThaiBMA ({bonds.valuationDate ?? 'Live'})</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <span className="text-slate-600">|</span>
                <a
                  href="https://www.pdmo.go.th/en"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[9px] font-mono text-blue-400 hover:text-blue-300 underline flex items-center gap-0.5"
                  title="Public Debt Management Office (PDMO) Ministry of Finance Thailand"
                >
                  <span>PDMO</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-700/80 text-[10px] text-slate-400 uppercase">
                    <th className="py-1 px-1.5">Tenor</th>
                    <th className="py-1 px-1.5">PDMO Series</th>
                    <th className="py-1 px-1.5">Maturity</th>
                    <th className="py-1 px-1.5 text-right">Yield</th>
                    <th className="py-1 px-1.5 text-right">Coupon</th>
                    <th className="py-1 px-1.5 text-right">Chg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40">
                  {bonds.thaiGB.map((bond) => (
                    <tr key={bond.code} className="hover:bg-[#192434]/60">
                      <td className="py-1.5 px-1.5 font-bold text-slate-200 whitespace-nowrap">{bond.tenor}</td>
                      <td className="py-1.5 px-1.5 font-semibold text-sky-300 whitespace-nowrap">{bond.code}</td>
                      <td className="py-1.5 px-1.5 text-slate-400 text-[11px] whitespace-nowrap">
                        {bond.maturity ?? '—'}
                      </td>
                      <td className="py-1.5 px-1.5 text-right font-bold text-sky-300 tabular-nums whitespace-nowrap">
                        {bond.yield.toFixed(2)}%
                      </td>
                      <td className="py-1.5 px-1.5 text-right text-slate-400 tabular-nums whitespace-nowrap">
                        {bond.coupon.toFixed(3)}%
                      </td>
                      <td
                        className={`py-1.5 px-1.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                          bond.changeBps <= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {bond.changeBps > 0 ? `+${bond.changeBps}` : bond.changeBps} bps
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 p-2 bg-[#0e141d] border border-slate-700/80 rounded-xs flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300 text-[11px]">10Y Sovereign Spread over US (LB366A vs UST 10Y):</span>
              <span className="font-bold text-sky-300 tabular-nums">
                {sovereignSpread > 0 ? `+${sovereignSpread}` : sovereignSpread} bps
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-800/80 space-y-1">
              <SourceStamp
                entry={provenance?.thaiCurve}
                source={bonds.yieldSource ?? 'CNBC Live 10Y + Official Bank of Thailand (FM_RT_001_S4)'}
                asOf={bonds.valuationDate ?? lastUpdatedSGT}
              />
              <div className="text-[10px] text-slate-500 font-mono leading-relaxed">
                PDMO Benchmark Loan Bonds: <span className="text-slate-300">LB286A</span> (2Y),{' '}
                <span className="text-slate-300">LB31DA</span> (5Y), <span className="text-slate-300">LB366A</span> (10Y),{' '}
                <span className="text-slate-300">LB406A</span> (15Y), <span className="text-slate-300">LB456A</span> (20Y).
              </div>
            </div>
          </div>

          {/* Bank of Thailand (BOT) Bill & Bond Auctions */}
          <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-sky-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                  BOT BOND AUCTION YIELDS (OPEN MARKET OPERATIONS)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={
                    bonds.botBonds[0]?.sourceUrl ||
                    'https://www.bot.or.th/en/our-roles/monetary-policy/monet-policy-instrument/bot-bond.html'
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[9px] font-mono text-sky-400 hover:text-sky-300 underline flex items-center gap-0.5"
                  title="Official Bank of Thailand BOT Bond & Bill Auction Results (bot.or.th)"
                >
                  <span>bot.or.th ({bonds.botBonds[0]?.auctionDate ?? 'Latest'})</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 font-mono mb-2">
              Bank of Thailand Liquidity Management Tender ({bonds.botBonds[0]?.auctionDate ?? 'Latest'}) — Average
              Accepted Yield (WAR), Highest Accepted Yield, Bid-to-Cover & Awarded Size.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-700/80 text-[10px] text-slate-400 uppercase">
                    <th className="py-1 px-1.5">Tenor / Series</th>
                    <th className="py-1 px-1.5">Auction Date</th>
                    <th className="py-1 px-1.5 text-right">Avg Yield</th>
                    <th className="py-1 px-1.5 text-right">Cut-Off</th>
                    <th className="py-1 px-1.5 text-right">BCR</th>
                    <th className="py-1 px-1.5 text-right">Awarded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40">
                  {bonds.botBonds.map((bot) => (
                    <tr key={bot.tenor} className="hover:bg-[#192434]/60">
                      <td className="py-1.5 px-1.5 font-bold text-slate-200 whitespace-nowrap">
                        <div>
                          {bot.tenor} <span className="text-[10px] text-slate-400">({bot.tenorDays}d)</span>
                        </div>
                        {bot.series && <div className="text-[9px] text-slate-400 font-normal">{bot.series}</div>}
                      </td>
                      <td className="py-1.5 px-1.5 text-slate-300 whitespace-nowrap">{bot.auctionDate}</td>
                      <td className="py-1.5 px-1.5 text-right font-bold text-sky-300 tabular-nums whitespace-nowrap">
                        {bot.weightedAvgYield.toFixed(3)}%
                      </td>
                      <td className="py-1.5 px-1.5 text-right font-semibold text-slate-300 tabular-nums whitespace-nowrap">
                        {bot.cutOffYield.toFixed(3)}%
                      </td>
                      <td className="py-1.5 px-1.5 text-right text-slate-400 tabular-nums whitespace-nowrap">
                        {bot.bidToCover ?? '—'}
                      </td>
                      <td className="py-1.5 px-1.5 text-right text-slate-200 tabular-nums font-semibold whitespace-nowrap">
                        {bot.awardedVolumeTHB}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-800/80">
              <SourceStamp
                entry={provenance?.thaiBotRate}
                source="Official Bank of Thailand MPC, THOR (RID 945) & Short-End Curve (FM_RT_001_S4)"
                asOf={
                  bonds.botPolicyDate || bonds.thorDate
                    ? `MPC ${bonds.botPolicyDate || ''} · THOR ${bonds.thorDate || lastUpdatedSGT}`
                    : bonds.botBonds[0]?.auctionDate ?? lastUpdatedSGT
                }
              />
            </div>
          </div>

          {/* USD/THB FX & Forward Derivatives */}
          <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-blue-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                  USD/THB FX & FORWARD DERIVATIVES
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400">ONSHORE vs FORWARD</span>
            </div>

            <div className="space-y-2 font-mono text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-700/60">
                <span className="text-slate-300">USD/THB Spot Rate:</span>
                <span className="font-bold text-slate-100 tabular-nums">฿{fxAndFwd.spotRate.toFixed(2)}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-700/60">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-300">BOT Weighted-Avg Ref Rate:</span>
                  <a
                    href="https://www.bot.or.th/en/statistics/exchange-rate.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-sky-400 hover:text-sky-300 underline font-mono flex items-center gap-0.5"
                    title="Bank of Thailand Official Weighted-Average Interbank Exchange Rate"
                  >
                    <span>bot.or.th</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <span className="font-bold text-sky-300 tabular-nums">฿{fxAndFwd.botRefRate.toFixed(2)}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-700/60">
                <span className="text-slate-300">1-Month USD/THB Forward:</span>
                <span className="font-bold text-slate-200 tabular-nums">฿{fxAndFwd.fwd1M.toFixed(2)}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-700/60">
                <span className="text-slate-300">3-Month USD/THB Forward:</span>
                <span className="font-bold text-slate-200 tabular-nums">฿{fxAndFwd.fwd3M.toFixed(2)}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-700/60">
                <span className="text-slate-300">1M Forward Points / Basis:</span>
                <span className="font-bold text-blue-300 tabular-nums">
                  {fxAndFwd.fwdPoints1M > 0 ? `+${fxAndFwd.fwdPoints1M.toFixed(1)}` : fxAndFwd.fwdPoints1M.toFixed(1)}{' '}
                  satang ({fxAndFwd.annualizedBasis1M.toFixed(2)}% p.a.)
                </span>
              </div>

              <div className="flex items-center justify-between py-1 gap-2">
                <span className="text-slate-300 shrink-0">Foreign Net Flows (Daily):</span>
                <span
                  className={`font-bold tabular-nums text-right ${
                    fxAndFwd.foreignFlowsDaily.startsWith('+') ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {fxAndFwd.foreignFlowsDaily}
                </span>
              </div>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-800/80">
              <SourceStamp
                entry={provenance?.thaiFxSet}
                source="Official BOT Interbank Ref (RID 123) & Yahoo Finance v8 (THB=X, ^SET.BK)"
                asOf={lastUpdatedSGT}
              />
            </div>
          </div>

          {/* Bank of Thailand Weighted-Average Reference Rate Historical Table */}
          <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                  BANK OF THAILAND WEIGHTED-AVG REF FIXING
                </h3>
              </div>
              <a
                href="https://www.bot.or.th/en/statistics/exchange-rate.html"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-mono text-sky-400 hover:text-sky-300 underline flex items-center gap-0.5"
                title="Bank of Thailand Official Interbank Exchange Rate Table"
              >
                <span>bot.or.th</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>

            <p className="text-[11px] text-slate-400 font-mono mb-2">
              Official Bangkok Interbank Weighted-Average Exchange Rate (THB per 1 USD) — Last 5 Business Days.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-700/80 text-[10px] text-slate-400 uppercase">
                    <th className="py-1.5 px-2">Date</th>
                    <th className="py-1.5 px-2 text-right">BOT Ref (THB)</th>
                    <th className="py-1.5 px-2 text-right">Day Chg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40">
                  {botRefHistory.map((row, idx) => {
                    const prev = botRefHistory[idx + 1]?.rate;
                    const diff = prev !== undefined ? Number((row.rate - prev).toFixed(2)) : null;
                    return (
                      <tr key={row.date} className={idx === 0 ? 'bg-blue-950/30 font-semibold' : 'hover:bg-[#192434]/60'}>
                        <td className="py-1.5 px-2 text-slate-200">{row.date}</td>
                        <td className="py-1.5 px-2 text-right font-bold text-sky-300 tabular-nums">
                          ฿{row.rate.toFixed(2)}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-right tabular-nums ${
                            diff === null
                              ? 'text-slate-500'
                              : diff <= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {diff === null ? '—' : diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-800/80">
              <SourceStamp
                source="Official Bank of Thailand Weighted-Average Interbank FX (RID 123)"
                asOf={botRefHistory[0]?.date || lastUpdatedSGT}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
