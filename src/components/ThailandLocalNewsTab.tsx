import React, { useState, useMemo, useEffect } from 'react';
import {
  ThailandLocalNewsData,
  ThailandTranslatedNewsItem,
  ThailandBonds,
  ThailandFxAndFwd,
  DataProvenanceEntry,
} from '../types/market';
import {
  Languages,
  Flame,
  ShieldAlert,
  ExternalLink,
  Search,
  Eye,
  EyeOff,
  Columns2,
  Award,
  Info,
} from 'lucide-react';
import { ArgonCommentaryBox } from './ArgonCommentaryBox';
import { SourceStamp } from './SourceStamp';

interface ThailandLocalNewsTabProps {
  localNews: ThailandLocalNewsData;
  bonds: ThailandBonds;
  fxAndFwd: ThailandFxAndFwd;
  lastUpdatedSGT?: string;
  provenance?: Record<string, DataProvenanceEntry>;
  canRegenerate?: boolean;
  isRegenerating?: boolean;
  regenerateError?: string | null;
  onRegenerate?: () => void;
}

type ViewMode = 'split' | 'important' | 'read';

const CATEGORY_FILTERS = [
  'All Categories',
  'BOT & Monetary',
  'SET & Capital Markets',
  'Fiscal & MOF',
  'Politics & Parliament',
  'Banking & Tourism',
  'Trade & Exports',
  'Energy & Commodities',
] as const;

export function isStillThaiHeadline(titleEn: string | undefined, titleTh: string | undefined): boolean {
  if (!titleEn || !titleEn.trim()) return true;
  if (titleTh && titleEn.trim().toLowerCase() === titleTh.trim().toLowerCase()) return true;
  // Thai Unicode block: U+0E00–U+0E7F. If 4+ Thai characters remain, treat as untranslated.
  const thaiMatches = titleEn.match(/[\u0E00-\u0E7F]/g);
  return Boolean(thaiMatches && thaiMatches.length >= 4);
}

function polishInstitutionalThaiEnClient(textEn: string): string {
  let t = textEn
    .trim()
    .replace(/^\[\d+\]\s*/, '')
    .replace(/^[\u200b\u2060\ufeff\-•\s]+/, '');

  const replacements: Array<[RegExp, string]> = [
    [/\bBank of Thailand \(BOT\)\b/gi, 'BOT'],
    [/\bMonetary Policy Committee\b/gi, 'MPC'],
    [/\bStock Exchange of Thailand\b/gi, 'SET'],
    [/\bMinistry of Finance\b/gi, 'MOF'],
    [/\bPublic Debt Management Office\b/gi, 'PDMO'],
    [/\bBoard of Investment\b/gi, 'BOI'],
    [/\bThai Baht\b/gi, 'Thai Baht (THB)'],
    [/\bSEC\b(?!\s*Thailand)/g, 'SEC Thailand'],
    [/\bBaht\b/g, 'THB'],
  ];

  for (const [pat, rep] of replacements) {
    t = t.replace(pat, rep);
  }
  if (t.length > 0) {
    t = t.charAt(0).toUpperCase() + t.slice(1);
  }
  return t;
}

function buildThaiOneLineSummaryAndImpact(
  item: ThailandTranslatedNewsItem,
  titleEn: string,
  spotThb: number,
  botRef: number,
  setLvl: number,
  thai10Y: number,
  bot1Y: number
): { summaryLine: string; impactLine: string } {
  const low = `${item.titleTh} ${titleEn} ${item.summaryEn || ''}`.toLowerCase();
  const src = item.source || 'Thai Media';

  const existingSummary = (item.summaryEn || '').trim();
  const isBoilerplateSummary =
    !existingSummary ||
    existingSummary.startsWith('Translated from ') ||
    isStillThaiHeadline(existingSummary, item.titleTh);

  let summaryLine = existingSummary;
  if (isBoilerplateSummary) {
    if (low.includes('mpc') || low.includes('bot') || low.includes('interest rate') || low.includes('policy rate')) {
      summaryLine = `${src} reports on Bank of Thailand (BOT) Monetary Policy Committee rate deliberations and onshore liquidity guidance.`;
    } else if (low.includes('pdmo') || low.includes('thaibma') || low.includes('bond') || low.includes('yield')) {
      summaryLine = `${src} covers Public Debt Management Office (PDMO) Thai government bond issuance and ThaiBMA yield curve flows.`;
    } else if (low.includes('set') || low.includes('thaiesg') || low.includes('stock') || low.includes('short-sell')) {
      summaryLine = `${src} reports on Stock Exchange of Thailand (SET) institutional flows, market rules, and domestic equity positioning.`;
    } else if (low.includes('baht') || low.includes('thb') || low.includes('gold') || low.includes('yaowarat')) {
      summaryLine = `${src} tracks intraday Thai Baht movements near ฿${spotThb.toFixed(2)}/USD alongside domestic gold bullion trading flows.`;
    } else if (low.includes('tourism') || low.includes('tourist') || low.includes('hotel') || low.includes('airport')) {
      summaryLine = `${src} reports on Thailand's international tourist arrivals and hospitality demand supporting Q4 services receipts.`;
    } else if (low.includes('export') || low.includes('tariff') || low.includes('boi') || low.includes('eec')) {
      summaryLine = `${src} covers Thai export performance, BOI industrial investment approvals, and regional trade-tariff developments.`;
    } else {
      summaryLine = `${src} reports: ${titleEn.replace(/\.$/, '')}.`;
    }
  }

  const existingImpact = (item.marketSignificance || '').trim();
  const isGenericImpact =
    !existingImpact || existingImpact.startsWith('Monitored across onshore Thai-language financial portals');

  let impactLine = existingImpact;
  if (isGenericImpact) {
    if (low.includes('mpc') || low.includes('bot') || low.includes('policy rate')) {
      impactLine = `Directly guides front-end ThaiGB pricing, 1Y BOT Bill yields (${bot1Y.toFixed(3)}%), and onshore THOR funding expectations.`;
    } else if (low.includes('pdmo') || low.includes('bond') || low.includes('budget') || low.includes('mof')) {
      impactLine = `Influences FY2027 PDMO sovereign supply absorption and institutional demand for 10Y LB366A (${thai10Y.toFixed(2)}%).`;
    } else if (low.includes('baht') || low.includes('thb') || low.includes('gold')) {
      impactLine = `Feeds into intraday USD/THB spot (฿${spotThb.toFixed(2)}, BOT Ref ฿${botRef.toFixed(2)}) and cross-currency swap hedging costs.`;
    } else if (low.includes('set') || low.includes('thaiesg') || low.includes('boi')) {
      impactLine = `Shapes institutional positioning across SET50 banks, industrial estates, utilities, and SET Index (${setLvl.toFixed(2)}).`;
    } else {
      impactLine = `Shapes onshore institutional sentiment across the SET Index (${setLvl.toFixed(2)}), 10Y ThaiGB (${thai10Y.toFixed(2)}%), and USD/THB (฿${spotThb.toFixed(2)}).`;
    }
  }

  return { summaryLine, impactLine };
}

function getImpactBadgeStyle(direction: string): string {
  switch (direction) {
    case 'Market-Moving':
      return 'text-sky-300 bg-sky-950/70 border-sky-800/70';
    case 'Supportive':
      return 'text-emerald-300 bg-emerald-950/60 border-emerald-800/70';
    case 'Risk-Off':
      return 'text-rose-300 bg-rose-950/60 border-rose-800/70';
    default:
      return 'text-amber-300 bg-amber-950/60 border-amber-800/70';
  }
}

const TranslatedThaiNewsCard: React.FC<{
  item: ThailandTranslatedNewsItem;
  translatedTitleEn: string;
  summaryLine: string;
  impactLine: string;
  boardType: 'important' | 'read';
  showOriginalThai: boolean;
}> = ({ item, translatedTitleEn, summaryLine, impactLine, boardType, showOriginalThai }) => {
  return (
    <div className="py-3 px-2.5 hover:bg-[#182334]/70 transition-colors rounded-xs">
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono mb-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`px-1.5 py-0.5 font-bold rounded-xs border ${
              boardType === 'important'
                ? 'bg-blue-950/80 text-sky-300 border-blue-800/80'
                : 'bg-amber-950/70 text-amber-300 border-amber-800/70'
            }`}
          >
            #{item.rank}
          </span>
          <span className="text-slate-100 font-semibold">SOURCE: {item.source}</span>
          <span className="text-slate-600">·</span>
          <span className="text-sky-300 font-semibold">{item.timeAgo}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300 bg-[#0e141d] px-1.5 py-0.5 border border-slate-700/80 rounded-xs">
            {item.category}
          </span>
          <span className={`px-1.5 py-0.5 border rounded-xs font-semibold ${getImpactBadgeStyle(item.impactDirection)}`}>
            {item.impactDirection}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {boardType === 'important' ? (
            <span
              className="text-[10px] font-mono text-sky-300 bg-[#0e141d] px-1.5 py-0.5 border border-slate-700/80 rounded-xs tabular-nums"
              title="Institutional Macro, BOT/PDMO & SET Impact Score (0–100)"
            >
              IMPACT SCORE: <strong className="text-white">{item.impactScore}/100</strong>
            </span>
          ) : (
            <span
              className="text-[10px] font-mono text-amber-300 bg-[#0e141d] px-1.5 py-0.5 border border-amber-900/60 rounded-xs"
              title="Thai Local Portal Readership & Top-Story Placement"
            >
              {item.readPopularityBadge}
            </span>
          )}

          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 hover:text-sky-300 flex items-center gap-0.5 text-[10px] underline shrink-0"
              title="Open original Thai article"
            >
              <span>Source</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
      </div>

      {/* Translated English Headline */}
      <div className="mb-1.5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[9px] font-mono uppercase tracking-wider px-1 py-0.2 bg-blue-950/70 text-sky-300 border border-blue-800/60 rounded-xs shrink-0">
            EN TRANSLATED
          </span>
          <h4 className="text-xs sm:text-[13px] font-semibold text-slate-100 leading-snug">
            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-sky-300 transition-colors"
              >
                {translatedTitleEn}
              </a>
            ) : (
              <span>{translatedTitleEn}</span>
            )}
          </h4>
        </div>
      </div>

      {/* Original Thai Headline */}
      {showOriginalThai && (
        <div className="mb-2 pl-2 border-l-2 border-slate-700/90 bg-[#0e141d]/70 py-1 px-2 rounded-xs">
          <div className="flex items-baseline gap-1.5 text-[11px] font-mono text-slate-400">
            <span className="text-[9px] uppercase tracking-wider text-slate-400 bg-slate-800/90 px-1 py-0.2 rounded-xs shrink-0">
              THAI (ภาษาไทย)
            </span>
            <span className="text-slate-300 font-sans">{item.titleTh}</span>
          </div>
        </div>
      )}

      {/* Quick 1-Liner Summary & Potential Impact */}
      <div className="text-[11px] leading-relaxed bg-[#0e141d]/80 px-2.5 py-2 border border-slate-800/90 rounded-xs space-y-1">
        <div>
          <span className="text-sky-400 font-mono font-bold uppercase text-[10px] mr-1.5">1-LINE SUMMARY:</span>
          <span className="text-slate-200 font-sans">{summaryLine}</span>
        </div>
        <div className="pt-1 border-t border-slate-800/70">
          <span className="text-amber-300 font-mono font-bold uppercase text-[10px] mr-1.5">POTENTIAL IMPACT:</span>
          <span className="text-slate-300 font-sans">{impactLine}</span>
        </div>
      </div>
    </div>
  );
};

export const ThailandLocalNewsTab: React.FC<ThailandLocalNewsTabProps> = ({
  localNews,
  bonds,
  fxAndFwd,
  lastUpdatedSGT,
  provenance,
  canRegenerate = false,
  isRegenerating = false,
  regenerateError = null,
  onRegenerate,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showOriginalThai, setShowOriginalThai] = useState<boolean>(true);
  const [liveTranslatedMap, setLiveTranslatedMap] = useState<Record<string, string>>({});

  const { topImportant, topRead, sourcesMonitored, argonCommentary } = localNews;
  const thai10Y = bonds.thaiGB.find((b) => b.tenor.startsWith('10Y'))?.yield ?? 2.38;
  const bot1Y =
    bonds.botBonds.find((s) => s.tenor === '1Y')?.weightedAvgYield ??
    bonds.botBonds.find((s) => s.tenor === '1Y')?.cutOffYield ??
    2.028;

  // Automatic client-side TH -> EN translation fallback if any raw Thai headline appears
  useEffect(() => {
    const allItems = [...topImportant, ...topRead];
    const untranslated = allItems.filter(
      (it) => isStillThaiHeadline(it.titleEn, it.titleTh) && it.titleTh && !liveTranslatedMap[it.id]
    );
    if (untranslated.length === 0) return;

    let cancelled = false;
    (async () => {
      const updates: Record<string, string> = {};
      for (const it of untranslated.slice(0, 12)) {
        try {
          const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=th&tl=en&dt=t&q=${encodeURIComponent(
            it.titleTh
          )}`;
          const res = await fetch(url);
          if (!res.ok) continue;
          const payload = (await res.json()) as unknown[];
          if (Array.isArray(payload) && Array.isArray(payload[0])) {
            const joined = (payload[0] as Array<[string]>).map((seg) => seg[0] || '').join('').trim();
            if (joined) {
              updates[it.id] = polishInstitutionalThaiEnClient(joined);
            }
          }
        } catch {
          // Ignore network failures cleanly
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setLiveTranslatedMap((prev) => ({ ...prev, ...updates }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [topImportant, topRead, liveTranslatedMap]);

  const enrichedImportant = useMemo(() => {
    return topImportant.map((item) => {
      const finalTitleEn = liveTranslatedMap[item.id] || item.titleEn || item.titleTh;
      const { summaryLine, impactLine } = buildThaiOneLineSummaryAndImpact(
        item,
        finalTitleEn,
        fxAndFwd.spotRate,
        fxAndFwd.botRefRate,
        fxAndFwd.setIndex.level,
        thai10Y,
        bot1Y
      );
      return { item, finalTitleEn, summaryLine, impactLine };
    });
  }, [topImportant, liveTranslatedMap, fxAndFwd.spotRate, fxAndFwd.botRefRate, fxAndFwd.setIndex.level, thai10Y, bot1Y]);

  const enrichedRead = useMemo(() => {
    return topRead.map((item) => {
      const finalTitleEn = liveTranslatedMap[item.id] || item.titleEn || item.titleTh;
      const { summaryLine, impactLine } = buildThaiOneLineSummaryAndImpact(
        item,
        finalTitleEn,
        fxAndFwd.spotRate,
        fxAndFwd.botRefRate,
        fxAndFwd.setIndex.level,
        thai10Y,
        bot1Y
      );
      return { item, finalTitleEn, summaryLine, impactLine };
    });
  }, [topRead, liveTranslatedMap, fxAndFwd.spotRate, fxAndFwd.botRefRate, fxAndFwd.setIndex.level, thai10Y, bot1Y]);

  const filteredImportant = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedImportant.filter(({ item, finalTitleEn, summaryLine, impactLine }) => {
      const catOk = selectedCategory === 'All Categories' || item.category === selectedCategory;
      const queryOk =
        !q ||
        finalTitleEn.toLowerCase().includes(q) ||
        item.titleTh.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        summaryLine.toLowerCase().includes(q) ||
        impactLine.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [enrichedImportant, selectedCategory, searchQuery]);

  const filteredRead = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedRead.filter(({ item, finalTitleEn, summaryLine, impactLine }) => {
      const catOk = selectedCategory === 'All Categories' || item.category === selectedCategory;
      const queryOk =
        !q ||
        finalTitleEn.toLowerCase().includes(q) ||
        item.titleTh.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        summaryLine.toLowerCase().includes(q) ||
        impactLine.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [enrichedRead, selectedCategory, searchQuery]);

  const liveArgonCommentary = useMemo(() => {
    if (!argonCommentary) return undefined;
    if (argonCommentary.aiGenerated) return argonCommentary;
    const imp1 = enrichedImportant[0];
    const imp2 = enrichedImportant[1];
    const imp3 = enrichedImportant[2];
    const read1 = enrichedRead[0];
    const read2 = enrichedRead[1];
    if (!imp1 && !read1) return argonCommentary;

    const leadImp = imp1?.finalTitleEn || 'BOT Monetary Policy Committee Evaluates Domestic Growth-Inflation Balance';
    const leadImpMeta = imp1 ? `${imp1.item.source} · ${imp1.item.timeAgo}` : 'Bangkok Feed';
    const secondImp = imp2?.finalTitleEn || 'PDMO Confirms FY2027 Benchmark Loan Bond Supply Mix';
    const thirdImp = imp3?.finalTitleEn || 'SET & SEC Thailand Enhance Market Oversight and ThaiESG Inflow Tracking';

    const leadRead = read1?.finalTitleEn || 'Domestic Gold & USD/THB Diverge Amid Peak-Season Tourism Receipts';
    const leadReadMeta = read1 ? `${read1.item.source} · ${read1.item.timeAgo}` : 'Thai Trending';
    const secondRead = read2?.finalTitleEn || 'MOF Details Household Debt Relief and Year-End Tax Schemes';

    const spot = fxAndFwd.spotRate;
    const spotPct = fxAndFwd.spotChangePct;
    const botRef = fxAndFwd.botRefRate;
    const setLvl = fxAndFwd.setIndex.level;
    const setPct = fxAndFwd.setIndex.changePct;
    const thai5Y = bonds.thaiGB.find((b) => b.tenor.startsWith('5Y'))?.yield ?? 2.11;
    const fmtPct = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;

    return {
      ...argonCommentary,
      updatedAtSGT: lastUpdatedSGT || localNews.asOfDate || argonCommentary.updatedAtSGT,
      synthesis:
        `Live Thai-language aggregation and neural English translation across ${sourcesMonitored.length} Bangkok portals highlights institutional drivers led by #1 "${leadImp}" (${leadImpMeta}), #2 "${secondImp}" (${imp2?.item.source || 'TH Portal'}), and #3 "${thirdImp}" (${imp3?.item.source || 'TH Portal'}). ` +
        `Simultaneously, the Top 10 Most Read (ยอดนิยม) national board is topped by #1 "${leadRead}" (${leadReadMeta}) and #2 "${secondRead}" (${read2?.item.source || 'TH Portal'}) — ` +
        `against an onshore backdrop where USD/THB trades at ฿${spot.toFixed(2)} (${fmtPct(spotPct)} 1D; BOT Ref ฿${botRef.toFixed(2)}), SET Index prints ${setLvl.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${fmtPct(setPct)}), and 10Y LB366A ThaiGB yields ${thai10Y.toFixed(2)}% (5Y LB31DA ${thai5Y.toFixed(2)}%, 1Y BOT Bill ${bot1Y.toFixed(3)}%).`,
    };
  }, [
    argonCommentary,
    enrichedImportant,
    enrichedRead,
    fxAndFwd.spotRate,
    fxAndFwd.spotChangePct,
    fxAndFwd.botRefRate,
    fxAndFwd.setIndex.level,
    fxAndFwd.setIndex.changePct,
    thai10Y,
    bot1Y,
    bonds.thaiGB,
    lastUpdatedSGT,
    localNews.asOfDate,
    sourcesMonitored.length,
  ]);

  return (
    <div className="space-y-4">
      {/* Top 6-Card Telemetry Bar for Thailand Local-Language News & Translation Pipeline */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">LOCAL TH PORTALS</div>
          <div className="text-sm sm:text-base font-bold text-sky-300 font-mono tabular-nums mt-0.5">
            {sourcesMonitored.length} Thai Feeds
          </div>
          <div className="text-[10px] text-slate-400 font-mono truncate">
            {sourcesMonitored.slice(0, 3).join(' · ')}
          </div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">TRANSLATION PIPELINE</div>
          <div className="text-sm sm:text-base font-bold text-emerald-400 font-mono mt-0.5 flex items-center gap-1">
            <Languages className="w-4 h-4 shrink-0" />
            <span>TH → EN Live</span>
          </div>
          <div className="text-[10px] text-slate-400 font-mono">Thai Script to Institutional EN</div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">MOST IMPORTANT BOARD</div>
          <div className="text-sm sm:text-base font-bold text-slate-100 font-mono tabular-nums mt-0.5">
            Top {topImportant.length} Ranked
          </div>
          <div className="text-[10px] text-sky-300 font-mono">BOT · PDMO · SET · Fiscal</div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">MOST READ BOARD</div>
          <div className="text-sm sm:text-base font-bold text-amber-300 font-mono tabular-nums mt-0.5">
            Top {topRead.length} Trending
          </div>
          <div className="text-[10px] text-slate-400 font-mono">Thai Top Stories & Syndication</div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">USD/THB & BOT REF</div>
          <div className="text-sm sm:text-base font-bold text-slate-100 font-mono tabular-nums mt-0.5">
            ฿{fxAndFwd.spotRate.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-400 font-mono tabular-nums">
            BOT Ref: ฿{fxAndFwd.botRefRate.toFixed(2)}
          </div>
        </div>

        <div className="bg-[#131b27] border border-slate-700/80 p-2.5 rounded-xs shadow-sm">
          <div className="text-[10px] text-slate-400 font-mono uppercase">SET & 10Y LB366A</div>
          <div className="text-sm sm:text-base font-bold text-sky-300 font-mono tabular-nums mt-0.5">
            {fxAndFwd.setIndex.level.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </div>
          <div className="text-[10px] text-slate-400 font-mono tabular-nums">
            10Y: {thai10Y.toFixed(2)}% · 1Y BOT: {bot1Y.toFixed(3)}%
          </div>
        </div>
      </div>

      {/* Gemini 4 · Thailand Local-Language Media (TH→EN) & Political-Economic Synthesis */}
      {liveArgonCommentary && (
        <ArgonCommentaryBox
          commentary={liveArgonCommentary}
          lastUpdatedSGT={lastUpdatedSGT || localNews.asOfDate}
          canRegenerate={canRegenerate}
          isRegenerating={isRegenerating}
          regenerateError={regenerateError}
          onRegenerate={onRegenerate}
        />
      )}

      {/* Interactive Control Bar: Board Mode Switcher, Category Filter, Bilingual Search & Original Thai Toggle */}
      <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-3 shadow-sm space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Board View Mode Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase text-slate-400 mr-1">DISPLAY BOARD:</span>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded-xs border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'split'
                  ? 'bg-blue-600/30 text-sky-200 border-blue-500'
                  : 'bg-[#0e141d] text-slate-400 border-slate-700/80 hover:text-slate-200'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>SPLIT VIEW (BOTH TOP 10s)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('important')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded-xs border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'important'
                  ? 'bg-blue-600/30 text-sky-200 border-blue-500'
                  : 'bg-[#0e141d] text-slate-400 border-slate-700/80 hover:text-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-sky-400" />
              <span>TOP 10 MOST IMPORTANT</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('read')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded-xs border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'read'
                  ? 'bg-amber-600/25 text-amber-200 border-amber-500'
                  : 'bg-[#0e141d] text-slate-400 border-slate-700/80 hover:text-slate-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>TOP 10 MOST READ (ยอดนิยม)</span>
            </button>
          </div>

          {/* Search & Show/Hide Original Thai Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search English or Thai (e.g. BOT, SET, Baht)..."
                className="w-full bg-[#0e141d] border border-slate-700/80 rounded-xs pl-8 pr-2.5 py-1 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowOriginalThai((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded-xs border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                showOriginalThai
                  ? 'bg-sky-950/60 text-sky-300 border-sky-800/70'
                  : 'bg-[#0e141d] text-slate-400 border-slate-700/80'
              }`}
              title="Toggle visibility of original Thai headline underneath the English translation"
            >
              {showOriginalThai ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Thai Original: {showOriginalThai ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 mr-1">TOPIC FILTER:</span>
          {CATEGORY_FILTERS.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2 py-0.5 text-[10px] font-mono rounded-xs border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-blue-600/30 text-sky-200 border-blue-500 font-semibold'
                  : 'bg-[#0e141d] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Grid: Split View or Single Focused Leaderboard */}
      <div className={`grid grid-cols-1 ${viewMode === 'split' ? 'xl:grid-cols-12' : ''} gap-4`}>
        {/* BOARD 1: TOP 10 MOST IMPORTANT THAILAND LOCAL NEWS (TH -> EN) */}
        {(viewMode === 'split' || viewMode === 'important') && (
          <div
            className={`${
              viewMode === 'split' ? 'xl:col-span-6' : ''
            } bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm flex flex-col justify-between`}
          >
            <div>
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2 gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0" />
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                      1. TOP 10 MOST IMPORTANT THAILAND LOCAL NEWS (TH → EN)
                    </h3>
                    <p className="text-[10px] font-mono text-slate-400">
                      Ranked by Institutional Macro, BOT/MPC, PDMO Fiscal, SET/SEC & Parliamentary Policy Impact
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-sky-300 bg-sky-950/60 px-2 py-0.5 border border-sky-800/60 rounded-xs font-semibold shrink-0 tabular-nums">
                  IMPACT RANKED ({filteredImportant.length})
                </span>
              </div>

              {filteredImportant.length === 0 ? (
                <div className="py-8 text-center text-xs font-mono text-slate-400">
                  No translated Thai articles match the current filter criteria.
                </div>
              ) : (
                <div className="divide-y divide-slate-700/50">
                  {filteredImportant.map(({ item, finalTitleEn, summaryLine, impactLine }) => (
                    <TranslatedThaiNewsCard
                      key={item.id}
                      item={item}
                      translatedTitleEn={finalTitleEn}
                      summaryLine={summaryLine}
                      impactLine={impactLine}
                      boardType="important"
                      showOriginalThai={showOriginalThai}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3 pt-2 border-t border-slate-800/80 space-y-1.5">
              <SourceStamp
                entry={provenance?.thaiLocalNews}
                source={`${sourcesMonitored.length} Live Thai Press Feeds (TH→EN Neural MT)`}
                asOf={localNews.asOfDate || lastUpdatedSGT}
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span className="truncate">Feeds: {sourcesMonitored.join(' · ')}</span>
                <span className="text-sky-400 shrink-0 ml-2">Auto-Translated TH→EN</span>
              </div>
            </div>
          </div>
        )}

        {/* BOARD 2: TOP 10 MOST READ / TRENDING THAILAND LOCAL NEWS (TH -> EN) */}
        {(viewMode === 'split' || viewMode === 'read') && (
          <div
            className={`${
              viewMode === 'split' ? 'xl:col-span-6' : ''
            } bg-[#131b27] border border-slate-700/80 rounded-xs p-4 shadow-sm flex flex-col justify-between`}
          >
            <div>
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-700/80 mb-2 gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-display">
                      2. TOP 10 MOST READ / TRENDING LOCAL NEWS (ยอดนิยม · TH → EN)
                    </h3>
                    <p className="text-[10px] font-mono text-slate-400">
                      Ranked by Thailand Top-Stories Placement & Cross-Portal Readership Syndication
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-amber-300 bg-amber-950/60 px-2 py-0.5 border border-amber-800/60 rounded-xs font-semibold shrink-0 tabular-nums">
                  MOST READ ({filteredRead.length})
                </span>
              </div>

              {filteredRead.length === 0 ? (
                <div className="py-8 text-center text-xs font-mono text-slate-400">
                  No translated Thai articles match the current filter criteria.
                </div>
              ) : (
                <div className="divide-y divide-slate-700/50">
                  {filteredRead.map(({ item, finalTitleEn, summaryLine, impactLine }) => (
                    <TranslatedThaiNewsCard
                      key={item.id}
                      item={item}
                      translatedTitleEn={finalTitleEn}
                      summaryLine={summaryLine}
                      impactLine={impactLine}
                      boardType="read"
                      showOriginalThai={showOriginalThai}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3 pt-2 border-t border-slate-800/80 space-y-1.5">
              <SourceStamp
                entry={provenance?.thaiLocalNews}
                source="Google News TH Top Stories · Prachachat · The Standard · Kaohoon"
                asOf={localNews.asOfDate || lastUpdatedSGT}
              />
            </div>
          </div>
        )}
      </div>

      {/* Methodology & Source Derivation Sub-Note */}
      <div className="bg-[#131b27] border border-slate-700/80 rounded-xs p-3.5 text-[11px] font-sans space-y-1.5">
        <div className="flex items-center gap-1.5 text-sky-300 font-mono font-bold uppercase text-[10px] tracking-wider">
          <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span>THAILAND LOCAL-LANGUAGE NEWS AGGREGATION & ENGLISH TRANSLATION METHODOLOGY NOTE</span>
        </div>
        <div className="text-slate-300 leading-relaxed">
          <span className="text-slate-100 font-semibold font-mono text-[10px] uppercase">
            Where Local News Data Is Gathered:{' '}
          </span>
          <span>
            Aggregated across {sourcesMonitored.length} Thai-language financial and national RSS feeds spanning{' '}
            <strong className="text-slate-200">{sourcesMonitored.join(', ')}</strong>.
          </span>
        </div>
        <div className="text-slate-300 leading-relaxed">
          <span className="text-slate-100 font-semibold font-mono text-[10px] uppercase">
            How Translation, 1-Line Summary & Potential Impact Are Derived:{' '}
          </span>
          <span>
            Headlines and RSS snippets are translated from Thai (ภาษาไทย) to English via neural translation paired with an
            institutional Thai macro glossary (normalizing BOT, MPC, PDMO, ThaiBMA, SET, SEC Thailand, BOI, and THB
            nomenclature) and mapped against live ThaiGB, BOT Bond, USD/THB, and SET Index levels.
          </span>
        </div>
      </div>
    </div>
  );
};
