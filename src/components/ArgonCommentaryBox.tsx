import React from 'react';
import { ArgonCommentary } from '../types/market';
import {
  Cpu,
  Crosshair,
  CalendarClock,
  TrendingUp,
  ShieldAlert,
  Clock,
  Sparkles,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { SourceStamp } from './SourceStamp';
import { daysUntilIsoDate } from '../utils/officialCalendar';

interface ArgonCommentaryBoxProps {
  commentary: ArgonCommentary;
  lastUpdatedSGT?: string;
  canRegenerate?: boolean;
  isRegenerating?: boolean;
  regenerateError?: string | null;
  onRegenerate?: () => void;
}

export const ArgonCommentaryBox: React.FC<ArgonCommentaryBoxProps> = ({
  commentary,
  lastUpdatedSGT,
  canRegenerate = false,
  isRegenerating = false,
  regenerateError = null,
  onRegenerate,
}) => {
  const effectiveTimestamp = commentary.updatedAtSGT || lastUpdatedSGT;
  const isAi = Boolean(commentary.aiGenerated);

  return (
    <section className="bg-gradient-to-b from-[#152030] to-[#111926] border border-blue-500/40 rounded-xs p-4 shadow-md">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-700/80">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold px-2 py-0.5 rounded-xs uppercase tracking-wider border ${
              isAi
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                : 'bg-blue-600/20 border-blue-400/50 text-sky-300'
            }`}
          >
            {isAi ? (
              <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
            ) : (
              <Cpu className="w-3 h-3 text-sky-400 shrink-0" />
            )}
            <span>{commentary.modelLabel}</span>
          </span>
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-100 font-display">
            {commentary.title}
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-mono font-semibold text-sky-300 bg-[#0e141d] border border-sky-700/60 px-2 py-0.5 rounded-xs tabular-nums">
            {commentary.regimeBadge}
          </span>
          {effectiveTimestamp && (
            <span className="text-[10px] font-mono text-slate-400 bg-[#0e141d] border border-slate-800 px-2 py-0.5 rounded-xs tabular-nums">
              SYNC: {effectiveTimestamp}
            </span>
          )}
          {canRegenerate && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isRegenerating}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider rounded-xs border border-blue-500/70 bg-blue-950/70 hover:bg-blue-900/80 text-sky-200 hover:text-white disabled:opacity-60 disabled:cursor-wait cursor-pointer transition-colors whitespace-nowrap shrink-0"
              title="Re-synthesize this tab's commentary on demand with Gemini 4 Hydrogen (XHIGH reasoning)"
            >
              {isRegenerating ? (
                <RefreshCw className="w-3 h-3 animate-spin text-sky-300 shrink-0" />
              ) : (
                <Sparkles className="w-3 h-3 text-sky-300 shrink-0" />
              )}
              <span>{isRegenerating ? 'Synthesizing…' : 'Regenerate with Gemini'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline On-Demand Error Banner (never masks upstream errors with fake output) */}
      {regenerateError && (
        <div className="mt-3 p-2.5 bg-rose-950/40 border border-rose-700/60 rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>{regenerateError}</span>
          </div>
          {canRegenerate && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isRegenerating}
              className="text-rose-200 hover:text-white underline cursor-pointer whitespace-nowrap shrink-0 self-end sm:self-auto"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Executive Synthesis & Positioning Callout */}
      <div className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-8 bg-[#0e141d]/90 border border-slate-800 p-3 rounded-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2 pb-1.5 border-b border-slate-800/80">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-400">
              EXECUTIVE DESK SYNTHESIS ({commentary.modelLabel})
            </span>
            {effectiveTimestamp ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300 bg-emerald-950/40 border border-emerald-800/60 px-2 py-0.5 rounded-xs tabular-nums">
                <Clock className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                <span>UPDATED: {effectiveTimestamp}</span>
              </span>
            ) : (
              <span className="text-[10px] font-mono text-slate-400">
                LIVE TELEMETRY DERIVED
              </span>
            )}
          </div>
          {isRegenerating ? (
            <div className="space-y-2 py-1 animate-pulse" aria-label="Synthesizing desk commentary">
              <div className="h-3 bg-slate-800 rounded-xs w-full" />
              <div className="h-3 bg-slate-800 rounded-xs w-11/12" />
              <div className="h-3 bg-slate-800 rounded-xs w-10/12" />
              <div className="h-3 bg-slate-800 rounded-xs w-8/12" />
            </div>
          ) : (
            <p className="text-xs text-slate-200 leading-relaxed font-sans">
              {commentary.synthesis}
            </p>
          )}
        </div>

        <div className="lg:col-span-4 bg-blue-950/30 border border-blue-800/50 p-3 rounded-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2 pb-1.5 border-b border-blue-800/40">
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-blue-300">
                <TrendingUp className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>TACTICAL STANCE & POSITIONING</span>
              </div>
              {effectiveTimestamp && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-sky-300 bg-sky-950/60 border border-sky-700/60 px-2 py-0.5 rounded-xs tabular-nums">
                  <Clock className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                  <span>UPDATED: {effectiveTimestamp}</span>
                </span>
              )}
            </div>
            {isRegenerating ? (
              <div className="space-y-2 py-1 animate-pulse" aria-label="Synthesizing tactical stance">
                <div className="h-3.5 bg-blue-900/50 rounded-xs w-10/12" />
                <div className="h-3 bg-slate-800/90 rounded-xs w-full" />
                <div className="h-3 bg-slate-800/90 rounded-xs w-9/12" />
              </div>
            ) : (
              <>
                <div className="text-xs font-semibold text-sky-200 font-mono mb-1.5">
                  {commentary.conviction}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
                  {commentary.positioningTakeaway}
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Two-Column Grid: Critical Levels & Events to Watch */}
      <div className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Critical Technical & Macro Inflection Levels (7 cols) */}
        <div className="lg:col-span-7 bg-[#0e141d] border border-slate-800 rounded-xs p-3">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
            <div className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-200 font-display">
                CRITICAL LEVELS & INFLECTION ZONES TO WATCH
              </h3>
            </div>
            <span className="text-[10px] font-mono text-slate-400">SUPPORT / RESISTANCE TRIGGERS</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase">
                  <th className="py-1 pr-2">Instrument</th>
                  <th className="py-1 px-2 text-right">Current</th>
                  <th className="py-1 px-2 text-right text-emerald-400">Support</th>
                  <th className="py-1 px-2 text-right text-amber-400">Resistance</th>
                  <th className="py-1 pl-2">Desk Trigger Implication</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {commentary.criticalLevels.map((lvl) => (
                  <tr key={lvl.asset} className="hover:bg-[#162030]/60 align-top">
                    <td className="py-1.5 pr-2 font-bold text-slate-200 whitespace-nowrap">
                      {lvl.asset}
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold text-sky-300 tabular-nums whitespace-nowrap">
                      {lvl.current}
                    </td>
                    <td className="py-1.5 px-2 text-right text-emerald-400 tabular-nums whitespace-nowrap">
                      {lvl.support}
                    </td>
                    <td className="py-1.5 px-2 text-right text-amber-300 tabular-nums whitespace-nowrap">
                      {lvl.resistance}
                    </td>
                    <td className="py-1.5 pl-2 text-[11px] text-slate-300 font-sans leading-snug min-w-[200px]">
                      {lvl.implication}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Upcoming Risk Events & Catalysts to Watch (5 cols) */}
        <div className="lg:col-span-5 bg-[#0e141d] border border-slate-800 rounded-xs p-3">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800">
            <div className="flex items-center gap-1.5 min-w-0">
              <CalendarClock className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-200 font-display truncate">
                KEY CATALYSTS & RISK EVENTS TO WATCH
              </h3>
            </div>
            <span className="text-[10px] font-mono text-sky-400 whitespace-nowrap shrink-0">
              {commentary.eventsToWatch.some((e) => e.aiSelected)
                ? 'GEMINI SCAN · OFFICIAL DATES'
                : 'DYNAMIC SCAN · OFFICIAL DATES'}
            </span>
          </div>

          <div className="divide-y divide-slate-800/80">
            {commentary.eventsToWatch.map((ev, idx) => {
              const daysAway = ev.isoDate ? daysUntilIsoDate(ev.isoDate, new Date()) : null;
              const countdownLabel =
                daysAway === null
                  ? null
                  : daysAway === 0
                    ? 'TODAY'
                    : daysAway === 1
                      ? 'TOMORROW'
                      : daysAway > 1
                        ? `IN ${daysAway}D`
                        : null;

              const impactColor =
                ev.impact === 'Critical'
                  ? 'text-rose-400'
                  : ev.impact === 'High'
                    ? 'text-amber-300'
                    : 'text-slate-400';

              const categoryColor =
                ev.category === 'Monetary Policy'
                  ? 'text-sky-300'
                  : ev.category === 'Inflation'
                    ? 'text-amber-300'
                    : 'text-slate-300';

              return (
                <div key={`${ev.event}-${idx}`} className="py-2.5 first:pt-0.5 last:pb-0.5">
                  {/* Unboxed institutional metadata header line */}
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono mb-1">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className={`font-bold uppercase tracking-wider ${categoryColor}`}>
                        {ev.category || 'Macro Catalyst'}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className={`font-bold uppercase tracking-wider inline-flex items-center gap-1 ${impactColor}`}>
                        <ShieldAlert className="w-2.5 h-2.5 shrink-0" />
                        <span>{ev.impact}</span>
                      </span>
                    </div>
                    {countdownLabel && (
                      <span
                        className={`font-bold tabular-nums whitespace-nowrap shrink-0 ${
                          daysAway !== null && daysAway <= 3 ? 'text-rose-300' : 'text-sky-300'
                        }`}
                      >
                        {countdownLabel}
                      </span>
                    )}
                  </div>

                  {/* Event Title */}
                  <div className="text-xs font-semibold text-slate-100 leading-snug mb-1">
                    {ev.event}
                  </div>

                  {/* Official Release Date & Local/SGT Time */}
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-sky-300 tabular-nums mb-1">
                    <CalendarClock className="w-3 h-3 text-sky-400 shrink-0" />
                    <span className="text-slate-400 uppercase">Release:</span>
                    <span className="font-semibold text-sky-200">{ev.timing}</span>
                  </div>

                  {/* Desk Trigger */}
                  <p className="text-[11px] text-slate-300 leading-snug font-sans mb-1.5">
                    <span className="text-slate-400 font-mono">Watch for: </span>
                    {ev.watchFor}
                  </p>

                  {/* Per-Event Official Agency / Wire Source Stamp */}
                  <div className="text-[10px] font-mono text-slate-400 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="text-slate-500 uppercase">Source:</span>
                    <span className="text-slate-300">
                      {ev.source || 'Official Agency & Live Market Feed'}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-500">
                      Verified {ev.sourceAsOf || effectiveTimestamp || 'Live Session'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {/* Explicit Synthesis Engine & Timestamp Provenance */}
      <div className="mt-3 pt-2 border-t border-slate-800/80">
        <SourceStamp
          prefix="Synthesis Source"
          source={
            isAi
              ? `${commentary.modelLabel} (AI Synthesis over Live Market & RSS Telemetry)`
              : `${commentary.modelLabel} (Deterministic Live Market & RSS Synthesis)`
          }
          asOf={effectiveTimestamp || 'Live Session'}
        />
      </div>
    </section>
  );
};
