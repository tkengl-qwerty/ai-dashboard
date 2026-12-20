import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildOfficialCalendarCandidatesForTab,
  OfficialCalendarEntry,
  sortAndDedupeWatchEvents,
} from '../src/utils/officialCalendar';
import { ArgonWatchEvent, WatchEventCategory } from '../src/types/market';

export type CommentaryScope =
  | 'global'
  | 'indonesia'
  | 'indonesiaNews'
  | 'thailand'
  | 'thailandNews'
  | 'china'
  | 'korea'
  | 'india'
  | 'equities'
  | 'tradeIdeas'
  | 'all';

export interface TopCommentaryPatch {
  regimeBadge: string;
  dominantRegime: string;
  conviction: string;
  synthesis: string;
  positioningTakeaway: string;
  eventsToWatch?: ArgonWatchEvent[];
  aiGenerated: true;
  modelLabel: string;
  updatedAtSGT: string;
}

export interface CountryBriefingPatch {
  title: string;
  policyPosture: string;
  executiveSummary: string;
  macroPillars: Array<{
    heading: string;
    analysis: string;
  }>;
  aiGenerated: true;
  modelLabel: string;
  updatedAtSGT: string;
}

export interface GeminiCommentaryResult {
  model: string;
  modelLabel: string;
  updatedAtSGT: string;
  topBoxes: Partial<Record<Exclude<CommentaryScope, 'all' | 'tradeIdeas'>, TopCommentaryPatch>>;
  countryBriefings: Partial<Record<'indonesia' | 'thailand' | 'china' | 'korea' | 'india', CountryBriefingPatch>>;
  tradeIdeas?: Record<string, unknown>;
}

export const ACTIVE_GEMINI_MODEL = 'gemini-4-hydrogen';
export const ACTIVE_MODEL_LABEL = 'GEMINI 4 HYDROGEN';

const COUNTRY_TABS = new Set(['indonesia', 'thailand', 'china', 'korea', 'india']);

function formatNowSgt(): string {
  const now = new Date();
  const sgtMs = now.getTime() + 8 * 3600 * 1000;
  const d = new Date(sgtMs);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = months[d.getUTCMonth()];
  const yr = d.getUTCFullYear();
  const h24 = d.getUTCHours();
  const mins = String(d.getUTCMinutes()).padStart(2, '0');
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = String(h24 % 12 || 12).padStart(2, '0');
  return `${day} ${mon} ${yr}, ${h12}:${mins} ${ampm} SGT`;
}

function safeSlice<T>(arr: unknown, max: number): T[] {
  return Array.isArray(arr) ? (arr.slice(0, max) as T[]) : [];
}

function buildCompactTabTelemetry(
  snapshot: Record<string, any>,
  tabs: Array<Exclude<CommentaryScope, 'all' | 'tradeIdeas'>>
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    asOfSGT: snapshot?.metadata?.lastUpdatedSGT || formatNowSgt(),
  };

  const global = snapshot?.globalMacro || {};
  const ust10Y =
    safeSlice<any>(global?.yieldCurve?.tenors, 12).find((t) => t?.label === '10Y')?.yield ?? null;

  if (tabs.includes('global')) {
    payload.global = {
      yieldCurve: global.yieldCurve,
      futures: safeSlice<any>(global.futures, 6),
      fxRates: safeSlice<any>(global.fxRates, 6),
      commodities: safeSlice<any>(global.commodities, 4),
      topNews: safeSlice<any>(global.topNews, 8).map((n) => ({
        headline: n?.headline,
        source: n?.source,
        timeAgo: n?.timeAgo,
        category: n?.category,
        impact: n?.impact,
      })),
    };
  }

  if (tabs.includes('indonesia')) {
    const id = snapshot?.indonesia || {};
    const loc = snapshot?.indonesiaLocalNews || {};
    payload.indonesia = {
      us10YYield: ust10Y,
      biRate: id?.bonds?.biRate,
      cpiInflationYoY: id?.bonds?.cpiInflationYoY,
      sovereignSpread10Y: id?.bonds?.sovereignSpread10Y,
      valuationDate: id?.bonds?.valuationDate,
      yieldSource: id?.bonds?.yieldSource,
      indoGB: safeSlice<any>(id?.bonds?.indoGB, 6),
      srbi: safeSlice<any>(id?.bonds?.srbi, 4),
      fxAndNdf: {
        spotRate: id?.fxAndNdf?.spotRate,
        spotChange: id?.fxAndNdf?.spotChange,
        spotChangePct: id?.fxAndNdf?.spotChangePct,
        jisdorRate: id?.fxAndNdf?.jisdorRate,
        jisdorChange: id?.fxAndNdf?.jisdorChange,
        ndf1M: id?.fxAndNdf?.ndf1M,
        ndfSpread1M: id?.fxAndNdf?.ndfSpread1M,
        ihsgIndex: id?.fxAndNdf?.ihsgIndex,
        foreignFlowsDaily: id?.fxAndNdf?.foreignFlowsDaily,
      },
      headlines: safeSlice<any>(id?.commentary?.noteworthyHeadlines, 6).map((h) => ({
        title: h?.title || h?.headline,
        source: h?.source,
        timeAgo: h?.timeAgo,
      })),
      topLocalHeadlinesEn: safeSlice<any>(loc?.topImportant, 4).map((l) => ({
        titleEn: l?.titleEn,
        source: l?.source,
        category: l?.category,
        timeAgo: l?.timeAgo,
      })),
    };
  }

  if (tabs.includes('indonesiaNews')) {
    const id = snapshot?.indonesia || {};
    const loc = snapshot?.indonesiaLocalNews || {};
    payload.indonesiaNews = {
      biRate: id?.bonds?.biRate,
      indoGB: safeSlice<any>(id?.bonds?.indoGB, 4),
      srbi12M: safeSlice<any>(id?.bonds?.srbi, 4).find((s) => s?.tenor === '12M') || null,
      fxAndNdf: {
        spotRate: id?.fxAndNdf?.spotRate,
        spotChangePct: id?.fxAndNdf?.spotChangePct,
        jisdorRate: id?.fxAndNdf?.jisdorRate,
        ndfSpread1M: id?.fxAndNdf?.ndfSpread1M,
        ihsgIndex: id?.fxAndNdf?.ihsgIndex,
      },
      topImportant: safeSlice<any>(loc?.topImportant, 10).map((it) => ({
        rank: it?.rank,
        titleEn: it?.titleEn,
        source: it?.source,
        category: it?.category,
        timeAgo: it?.timeAgo,
        impactDirection: it?.impactDirection,
        summaryEn: it?.summaryEn,
      })),
      topRead: safeSlice<any>(loc?.topRead, 10).map((it) => ({
        rank: it?.rank,
        titleEn: it?.titleEn,
        source: it?.source,
        category: it?.category,
        timeAgo: it?.timeAgo,
      })),
    };
  }

  if (tabs.includes('thailand')) {
    const th = snapshot?.thailand || {};
    const loc = snapshot?.thailandLocalNews || {};
    payload.thailand = {
      us10YYield: ust10Y,
      botPolicyRate: th?.bonds?.botPolicyRate,
      thorOvernightRate: th?.bonds?.thorOvernightRate,
      cpiInflationYoY: th?.bonds?.cpiInflationYoY,
      sovereignSpread10Y: th?.bonds?.sovereignSpread10Y,
      valuationDate: th?.bonds?.valuationDate,
      yieldSource: th?.bonds?.yieldSource,
      thaiGB: safeSlice<any>(th?.bonds?.thaiGB, 6),
      botBonds: safeSlice<any>(th?.bonds?.botBonds, 4),
      fxAndFwd: {
        spotRate: th?.fxAndFwd?.spotRate,
        spotChange: th?.fxAndFwd?.spotChange,
        spotChangePct: th?.fxAndFwd?.spotChangePct,
        botRefRate: th?.fxAndFwd?.botRefRate,
        botRefChange: th?.fxAndFwd?.botRefChange,
        fwd1M: th?.fxAndFwd?.fwd1M,
        fwdPoints1M: th?.fxAndFwd?.fwdPoints1M,
        setIndex: th?.fxAndFwd?.setIndex,
        foreignFlowsDaily: th?.fxAndFwd?.foreignFlowsDaily,
      },
      headlines: safeSlice<any>(th?.commentary?.noteworthyHeadlines, 6).map((h) => ({
        title: h?.title || h?.headline,
        source: h?.source,
        timeAgo: h?.timeAgo,
      })),
      topLocalHeadlinesEn: safeSlice<any>(loc?.topImportant, 4).map((l) => ({
        titleEn: l?.titleEn,
        source: l?.source,
        category: l?.category,
        timeAgo: l?.timeAgo,
      })),
    };
  }

  if (tabs.includes('thailandNews')) {
    const th = snapshot?.thailand || {};
    const loc = snapshot?.thailandLocalNews || {};
    payload.thailandNews = {
      botPolicyRate: th?.bonds?.botPolicyRate,
      thaiGB: safeSlice<any>(th?.bonds?.thaiGB, 5),
      bot1Y: safeSlice<any>(th?.bonds?.botBonds, 4).find((s) => s?.tenor === '1Y') || null,
      fxAndFwd: {
        spotRate: th?.fxAndFwd?.spotRate,
        spotChangePct: th?.fxAndFwd?.spotChangePct,
        botRefRate: th?.fxAndFwd?.botRefRate,
        fwdPoints1M: th?.fxAndFwd?.fwdPoints1M,
        setIndex: th?.fxAndFwd?.setIndex,
      },
      topImportant: safeSlice<any>(loc?.topImportant, 10).map((it) => ({
        rank: it?.rank,
        titleEn: it?.titleEn,
        source: it?.source,
        category: it?.category,
        timeAgo: it?.timeAgo,
        impactDirection: it?.impactDirection,
        summaryEn: it?.summaryEn,
      })),
      topRead: safeSlice<any>(loc?.topRead, 10).map((it) => ({
        rank: it?.rank,
        titleEn: it?.titleEn,
        source: it?.source,
        category: it?.category,
        timeAgo: it?.timeAgo,
      })),
    };
  }

  if (tabs.includes('china')) {
    const cn = snapshot?.china || {};
    payload.china = {
      us10YYield: ust10Y,
      curveDate: cn?.bonds?.curveDate,
      pbocOmo7dRate: cn?.bonds?.pbocOmo7dRate,
      lpr1Y: cn?.bonds?.lpr1Y,
      lpr5Y: cn?.bonds?.lpr5Y,
      cpiInflationYoY: cn?.bonds?.cpiInflationYoY,
      sovereignSpread10Y: cn?.bonds?.sovereignSpread10Y,
      ccdcCgb: safeSlice<any>(cn?.bonds?.ccdcCgb, 9),
      fxAndEquities: cn?.fxAndEquities,
      headlines: safeSlice<any>(cn?.commentary?.noteworthyHeadlines, 6).map((h) => ({
        title: h?.title || h?.headline,
        source: h?.source,
        timeAgo: h?.timeAgo,
      })),
    };
  }

  if (tabs.includes('korea')) {
    const kr = snapshot?.korea || {};
    payload.korea = {
      us10YYield: ust10Y,
      quotationDate: kr?.bonds?.quotationDate,
      bokBaseRate: kr?.bonds?.bokBaseRate,
      kofrOvernightRate: kr?.bonds?.kofrOvernightRate,
      cd91dRate: kr?.bonds?.cd91dRate,
      cpiInflationYoY: kr?.bonds?.cpiInflationYoY,
      sovereignSpread10Y: kr?.bonds?.sovereignSpread10Y,
      kofiaKtb: safeSlice<any>(kr?.bonds?.kofiaKtb, 7),
      fxAndEquities: kr?.fxAndEquities,
      headlines: safeSlice<any>(kr?.commentary?.noteworthyHeadlines, 6).map((h) => ({
        title: h?.title || h?.headline,
        source: h?.source,
        timeAgo: h?.timeAgo,
      })),
    };
  }

  if (tabs.includes('india')) {
    const ind = snapshot?.india || {};
    payload.india = {
      us10YYield: ust10Y,
      quotationDate: ind?.bonds?.quotationDate,
      rbiRepoRate: ind?.bonds?.rbiRepoRate,
      sdfRate: ind?.bonds?.sdfRate,
      msfRate: ind?.bonds?.msfRate,
      tbill91dRate: ind?.bonds?.tbill91dRate,
      tbill364dRate: ind?.bonds?.tbill364dRate,
      cpiInflationYoY: ind?.bonds?.cpiInflationYoY,
      sovereignSpread10Y: ind?.bonds?.sovereignSpread10Y,
      latestGsecAuctionSummary: ind?.bonds?.latestGsecAuctionSummary,
      gsecCurve: safeSlice<any>(ind?.bonds?.gsecCurve, 8),
      fxAndEquities: ind?.fxAndEquities,
      headlines: safeSlice<any>(ind?.commentary?.noteworthyHeadlines, 6).map((h) => ({
        title: h?.title || h?.headline,
        source: h?.source,
        timeAgo: h?.timeAgo,
      })),
      rbiOfficialReleases: safeSlice<any>(ind?.commentary?.rbiOfficialReleases, 4).map((r) => ({
        title: r?.title,
        category: r?.category,
        pubDate: r?.pubDate,
      })),
    };
  }

  if (tabs.includes('equities')) {
    const eq = snapshot?.equities || {};
    payload.equities = {
      asOfDate: eq?.asOfDate,
      us10YYield: ust10Y,
      indexSummary: eq?.indexSummary,
      topForwardPe: safeSlice<any>(eq?.topForwardPe, 5),
      topFcfToEv: safeSlice<any>(eq?.topFcfToEv, 5),
      topDividendYield: safeSlice<any>(eq?.topDividendYield, 5),
      headlines: safeSlice<any>(eq?.noteworthyHeadlines, 6).map((h) => ({
        title: h?.title || h?.headline,
        source: h?.source,
        timeAgo: h?.timeAgo,
      })),
    };
  }

  const refDate = new Date();
  const verifiedAsOf = String(payload.asOfSGT || formatNowSgt());
  const officialCalendars: Record<string, OfficialCalendarEntry[]> = {};
  for (const tab of tabs) {
    const calKey =
      tab === 'indonesiaNews'
        ? 'indonesiaLocalNews'
        : tab === 'thailandNews'
          ? 'thailandLocalNews'
          : tab;
    officialCalendars[tab] = buildOfficialCalendarCandidatesForTab(calKey, refDate, verifiedAsOf);
  }
  payload.officialCalendars = officialCalendars;

  return payload;
}

function normalizeWatchCategory(raw: unknown): WatchEventCategory {
  const s = String(raw || '').toLowerCase();
  if (s.includes('policy') || s.includes('rate') || s.includes('central')) return 'Monetary Policy';
  if (s.includes('inflat') || s.includes('cpi') || s.includes('pce')) return 'Inflation';
  if (s.includes('supply') || s.includes('auction') || s.includes('bond')) return 'Sovereign Supply';
  if (s.includes('macro') || s.includes('data') || s.includes('gdp') || s.includes('pmi')) return 'Macro Data';
  return 'Market Catalyst';
}

function anchorEventsToOfficialCalendar(
  tab: Exclude<CommentaryScope, 'all' | 'tradeIdeas'>,
  rawEvents: unknown,
  officialCandidates: OfficialCalendarEntry[],
  updatedAtSGT: string
): ArgonWatchEvent[] {
  const byId = new Map<string, OfficialCalendarEntry>();
  for (const c of officialCandidates) {
    byId.set(c.id, c);
  }

  const parsed: ArgonWatchEvent[] = [];
  const usedOfficialIds = new Set<string>();

  if (Array.isArray(rawEvents)) {
    for (const item of rawEvents.slice(0, 5)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const title = String(r.event || '').trim();
      const watchFor = String(r.watchFor || '').trim();
      if (!title || !watchFor) continue;

      const matchedId = String(r.officialCalendarId || '').trim();
      let matched = matchedId ? byId.get(matchedId) : undefined;

      // Also auto-anchor by keywords so Gemini can never drift on official dates/times
      if (!matched) {
        const low = title.toLowerCase();
        matched = officialCandidates.find((c) => {
          if (c.id === 'us_fomc' && (low.includes('fomc') || low.includes('federal reserve'))) return true;
          if (c.id === 'us_bls_cpi' && low.includes('cpi') && (low.includes('us') || low.includes('bls'))) return true;
          if (c.id === 'us_bea_pce' && low.includes('pce')) return true;
          if (c.id === 'id_bi_rdg' && (low.includes('rdg') || low.includes('bi-rate') || low.includes('bank indonesia'))) return true;
          if (c.id === 'id_bps_cpi' && (low.includes('bps') || (low.includes('indonesia') && low.includes('cpi')))) return true;
          if (c.id === 'cn_pboc_lpr' && (low.includes('lpr') || low.includes('loan prime'))) return true;
          if (c.id === 'cn_nbs_cpi' && (low.includes('nbs') || (low.includes('china') && low.includes('cpi')))) return true;
          if (c.id === 'kr_bok_mpb' && (low.includes('bok') || low.includes('bank of korea'))) return true;
          if (c.id === 'kr_kostat_cpi' && (low.includes('kostat') || (low.includes('korea') && low.includes('cpi')))) return true;
          if (c.id === 'in_rbi_mpc' && (low.includes('rbi') && low.includes('mpc'))) return true;
          if (c.id === 'in_mospi_cpi' && (low.includes('mospi') || (low.includes('india') && low.includes('cpi')))) return true;
          if (c.id === 'th_bot_mpc' && (low.includes('bot') && low.includes('mpc'))) return true;
          if (c.id === 'th_moc_cpi' && (low.includes('moc') || (low.includes('thailand') && low.includes('cpi')))) return true;
          return false;
        });
      }

      const rawImpact = String(r.impact || 'High');
      const impact: 'Critical' | 'High' | 'Medium' =
        rawImpact === 'Critical' || rawImpact === 'Medium' ? rawImpact : 'High';

      if (matched) {
        usedOfficialIds.add(matched.id);
        parsed.push({
          event: matched.event,
          timing: matched.timing,
          isoDate: matched.isoDate,
          category: matched.category,
          impact: matched.category === 'Monetary Policy' || matched.category === 'Inflation' ? 'Critical' : impact,
          watchFor,
          source: matched.source,
          sourceAsOf: updatedAtSGT,
          aiSelected: true,
        });
      } else {
        const isoMatch = String(r.isoDate || '').match(/^\d{4}-\d{2}-\d{2}$/);
        parsed.push({
          event: title,
          timing: String(r.timing || `Active Watch · ${updatedAtSGT}`).trim(),
          isoDate: isoMatch ? isoMatch[0] : undefined,
          category: normalizeWatchCategory(r.category),
          impact,
          watchFor,
          source: String(r.source || `Gemini Live Headline Scan (${tab.toUpperCase()})`).trim(),
          sourceAsOf: updatedAtSGT,
          aiSelected: true,
        });
      }
    }
  }

  // Mandatory guarantee: always include the primary Monetary Policy & Inflation anchors for every tab
  const requiredAnchors = officialCandidates.slice(0, 2);
  for (const anchor of requiredAnchors) {
    if (!usedOfficialIds.has(anchor.id)) {
      parsed.push({
        event: anchor.event,
        timing: anchor.timing,
        isoDate: anchor.isoDate,
        category: anchor.category,
        impact: 'Critical',
        watchFor: `Key ${anchor.category.toLowerCase()} catalyst anchored to ${anchor.source}; monitor sovereign curve, FX, and equity positioning into the release.`,
        source: anchor.source,
        sourceAsOf: updatedAtSGT,
        aiSelected: true,
      });
    }
  }

  return sortAndDedupeWatchEvents(parsed, 4);
}

function buildResponseSchemaForTabs(tabs: Array<Exclude<CommentaryScope, 'all' | 'tradeIdeas'>>) {
  const topBoxSchema = {
    type: Type.OBJECT,
    properties: {
      regimeBadge: {
        type: Type.STRING,
        description: 'Compact uppercase desk badge (max 75 chars) citing the live regime and key yield/FX metric.',
      },
      dominantRegime: {
        type: Type.STRING,
        description: 'Concise 3-7 word label naming today’s primary macro or policy regime.',
      },
      conviction: {
        type: Type.STRING,
        description: 'Sharp 12-22 word tactical trade call headline grounded in exact today yields, FX, or equity shifts.',
      },
      synthesis: {
        type: Type.STRING,
        description: '3-4 sentence institutional desk synthesis weaving together at least 3 specific headlines with exact live yields, spreads, FX, and equity levels.',
      },
      positioningTakeaway: {
        type: Type.STRING,
        description: 'Concrete 2-3 sentence actionable positioning call across rates, FX, and equities with explicit entry/stop or inflection levels.',
      },
      eventsToWatch: {
        type: Type.ARRAY,
        description:
          'Exactly 3 to 4 dynamically scanned upcoming catalysts & risk events for this tab. MUST include the tab’s verified next Monetary Policy Rate Meeting AND next Inflation (CPI/PCE) release from payload.officialCalendars (citing their exact officialCalendarId, official timing, and source), PLUS 1 to 2 genuinely important breaking catalysts scanned from today’s headlines (e.g., sovereign auction, tariff/geopolitical deadline, parliamentary/cabinet vote, index rebalance, or FOMC spillover).',
        items: {
          type: Type.OBJECT,
          properties: {
            officialCalendarId: {
              type: Type.STRING,
              description: 'Exact id from payload.officialCalendars if this event matches a verified official central bank/inflation entry; empty string for live headline-scanned catalysts.',
            },
            event: { type: Type.STRING },
            timing: {
              type: Type.STRING,
              description: 'Official release date & local + SGT time (for official calendar items, copy exact timing verbatim from payload.officialCalendars).',
            },
            isoDate: {
              type: Type.STRING,
              description: 'YYYY-MM-DD date if known, else empty string.',
            },
            category: {
              type: Type.STRING,
              enum: ['Monetary Policy', 'Inflation', 'Sovereign Supply', 'Macro Data', 'Market Catalyst'],
            },
            impact: {
              type: Type.STRING,
              enum: ['Critical', 'High', 'Medium'],
            },
            watchFor: {
              type: Type.STRING,
              description: '1-2 sentence desk trigger tying exact live yields, FX, spreads, or today’s breaking headline to this upcoming catalyst.',
            },
            source: {
              type: Type.STRING,
              description: 'Official agency name & domain from payload.officialCalendars or exact news wire source for headline-scanned catalysts.',
            },
          },
          required: ['officialCalendarId', 'event', 'timing', 'isoDate', 'category', 'impact', 'watchFor', 'source'],
        },
      },
    },
    required: ['regimeBadge', 'dominantRegime', 'conviction', 'synthesis', 'positioningTakeaway', 'eventsToWatch'],
  };

  const countryBriefingSchema = {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: 'Institutional briefing title reflecting the central bank, bond benchmark, and active regime.',
      },
      policyPosture: {
        type: Type.STRING,
        description: 'Compact monetary policy summary citing exact current policy rate, corridor/SRBI/LPR/KOFR anchor, and active catalyst theme.',
      },
      executiveSummary: {
        type: Type.STRING,
        description: '3-4 sentence executive market briefing synthesizing the top 2-3 news catalysts with exact sovereign curve yields, 1D bps moves, FX, and equity figures.',
      },
      macroPillars: {
        type: Type.ARRAY,
        description: 'Exactly 3 numbered institutional transmission pillars (1. Sovereign Curve & Fiscal/Auction, 2. Central Bank Liquidity & Money Markets, 3. FX, Reserves/Flows & Equities).',
        items: {
          type: Type.OBJECT,
          properties: {
            heading: { type: Type.STRING },
            analysis: { type: Type.STRING },
          },
          required: ['heading', 'analysis'],
        },
      },
    },
    required: ['title', 'policyPosture', 'executiveSummary', 'macroPillars'],
  };

  const topBoxProps: Record<string, unknown> = {};
  const topBoxRequired: string[] = [];
  const briefingProps: Record<string, unknown> = {};
  const briefingRequired: string[] = [];

  for (const tab of tabs) {
    topBoxProps[tab] = topBoxSchema;
    topBoxRequired.push(tab);
    if (COUNTRY_TABS.has(tab)) {
      briefingProps[tab] = countryBriefingSchema;
      briefingRequired.push(tab);
    }
  }

  const rootProps: Record<string, unknown> = {
    topBoxes: {
      type: Type.OBJECT,
      properties: topBoxProps,
      required: topBoxRequired,
    },
  };
  const rootRequired = ['topBoxes'];

  if (briefingRequired.length > 0) {
    rootProps.countryBriefings = {
      type: Type.OBJECT,
      properties: briefingProps,
      required: briefingRequired,
    };
    rootRequired.push('countryBriefings');
  }

  return {
    type: Type.OBJECT,
    properties: rootProps,
    required: rootRequired,
  };
}

async function callGeminiBatch(
  ai: GoogleGenAI,
  snapshot: Record<string, any>,
  tabs: Array<Exclude<CommentaryScope, 'all' | 'tradeIdeas'>>,
  updatedAtSGT: string
): Promise<{
  topBoxes: Partial<Record<Exclude<CommentaryScope, 'all' | 'tradeIdeas'>, TopCommentaryPatch>>;
  countryBriefings: Partial<Record<'indonesia' | 'thailand' | 'china' | 'korea' | 'india', CountryBriefingPatch>>;
}> {
  const telemetry = buildCompactTabTelemetry(snapshot, tabs);
  const countryList = tabs.filter((t) => COUNTRY_TABS.has(t));

  const systemInstruction =
    'You are the Chief Institutional Macro, Sovereign Fixed-Income, FX & Equities Strategist powering an Asian & Global Macro Desk Terminal. ' +
    'Synthesize every provided news headline alongside exact live sovereign bond yields, 1D bps moves, central bank rates, SRBI/CCDC/KOFIA/RBI operations, FX/NDF basis, and equity index levels. ' +
    'Rules: (1) Never write generic boilerplate or ignore breaking headlines. Cite at least 3 concrete headlines per tab and tie them directly to exact numerical prices/yields from the JSON. ' +
    '(2) Never invent numbers, bond series, or dates that contradict the telemetry JSON. Use exact numbers provided (e.g., Indonesia BI-Rate, PHEI IndoGB FR0109/FR0108 yields, BI SRBI 6M/9M/12M Winner WAR & awarded volumes, JISDOR, NDF spread). ' +
    '(3) Tailor each tactical trade call dynamically to today’s dominant regime (political/governance risk, central bank calibration, fiscal supply, trade/tariff shocks, or equity/index reform). ' +
    '(4) For eventsToWatch on EVERY tab: actively scan what matters most right now instead of using generic filler. Always include the tab’s verified next Monetary Policy Rate Meeting AND next Inflation (CPI/PCE) release from payload.officialCalendars (copying their officialCalendarId, timing, isoDate, and source verbatim—NEVER invent or change official central bank or CPI dates), plus 1–2 dynamically scanned high-impact catalysts from today’s live headlines (e.g., G20/tariff developments, sovereign bond auctions, parliamentary votes, MSCI/WGBI flows, or FOMC spillover). ' +
    '(5) For any country briefing requested, output exactly 3 crisp macroPillars covering (1) Sovereign Yield Curve & Primary Auctions, (2) Central Bank Policy & Liquidity Operations, and (3) FX, Capital Flows & Domestic Equities. ' +
    '(6) Keep prose dense, authoritative, institutional, and plain text (no markdown formatting or asterisks inside JSON string values).';

  const userPrompt =
    `Generate fresh institutional commentary AND dynamically scanned eventsToWatch for tabs: ${tabs.join(', ')}` +
    (countryList.length > 0
      ? ` AND lower Executive Market Briefings for countries: ${countryList.join(', ')}.`
      : '.') +
    `\nSession Timestamp: ${updatedAtSGT}\n\nLive Market Telemetry, Verified Official Calendars & News JSON:\n${JSON.stringify(telemetry)}`;

  const response = await ai.models.generateContent({
    model: ACTIVE_GEMINI_MODEL,
    contents: userPrompt,
    config: {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.XHIGH,
      },
      responseMimeType: 'application/json',
      responseSchema: buildResponseSchemaForTabs(tabs),
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response payload.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Gemini returned malformed JSON that could not be parsed.');
  }

  const topBoxes: Partial<Record<Exclude<CommentaryScope, 'all' | 'tradeIdeas'>, TopCommentaryPatch>> = {};
  const countryBriefings: Partial<Record<'indonesia' | 'thailand' | 'china' | 'korea' | 'india', CountryBriefingPatch>> = {};
  const officialCalMap = (telemetry.officialCalendars || {}) as Record<string, OfficialCalendarEntry[]>;

  for (const tab of tabs) {
    const rawTop = parsed?.topBoxes?.[tab];
    if (
      rawTop &&
      typeof rawTop.conviction === 'string' &&
      typeof rawTop.synthesis === 'string' &&
      typeof rawTop.positioningTakeaway === 'string'
    ) {
      const anchoredEvents = anchorEventsToOfficialCalendar(
        tab,
        rawTop.eventsToWatch,
        officialCalMap[tab] || [],
        updatedAtSGT
      );
      topBoxes[tab] = {
        regimeBadge: String(rawTop.regimeBadge || `${tab.toUpperCase()} · LIVE SYNTHESIS`).trim(),
        dominantRegime: String(rawTop.dominantRegime || 'Live Multi-Asset Regime').trim(),
        conviction: rawTop.conviction.trim(),
        synthesis: rawTop.synthesis.trim(),
        positioningTakeaway: rawTop.positioningTakeaway.trim(),
        eventsToWatch: anchoredEvents,
        aiGenerated: true,
        modelLabel: ACTIVE_MODEL_LABEL,
        updatedAtSGT,
      };
    }
  }

  for (const c of countryList as Array<'indonesia' | 'thailand' | 'china' | 'korea' | 'india'>) {
    const rawBr = parsed?.countryBriefings?.[c];
    if (
      rawBr &&
      typeof rawBr.executiveSummary === 'string' &&
      Array.isArray(rawBr.macroPillars) &&
      rawBr.macroPillars.length >= 2
    ) {
      countryBriefings[c] = {
        title: String(rawBr.title || `${c.toUpperCase()} Sovereign & Macro Briefing`).trim(),
        policyPosture: String(rawBr.policyPosture || 'Active Central Bank Calibration').trim(),
        executiveSummary: rawBr.executiveSummary.trim(),
        macroPillars: rawBr.macroPillars.slice(0, 3).map((p: any, idx: number) => ({
          heading: String(p?.heading || `Pillar ${idx + 1}`).trim(),
          analysis: String(p?.analysis || '').trim(),
        })),
        aiGenerated: true,
        modelLabel: ACTIVE_MODEL_LABEL,
        updatedAtSGT,
      };
    }
  }

  return { topBoxes, countryBriefings };
}

function roundDec(val: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

function enforceTwoToOneServer(raw: any, idx: number, updatedAtSGT: string) {
  const direction: 'LONG' | 'SHORT' = String(raw?.direction || '').toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG';
  const quoteUnit: 'price' | 'yield_pct' = raw?.quoteUnit === 'yield_pct' ? 'yield_pct' : 'price';
  const decimals = Number.isInteger(raw?.decimals) && raw.decimals >= 0 && raw.decimals <= 4
    ? raw.decimals
    : quoteUnit === 'yield_pct'
    ? 2
    : 2;
  const minTick = Math.pow(10, -decimals);
  const entry = roundDec(Number(raw?.entryPrice) || 100, decimals);
  const rawRisk = Math.abs(entry - (Number(raw?.stopLossPrice) || entry));
  const defaultRisk = quoteUnit === 'yield_pct' ? 0.12 : Math.max(minTick, entry * 0.015);
  const riskStep = Math.max(minTick, roundDec(rawRisk > 0 ? rawRisk : defaultRisk, decimals));
  const rewardStep = roundDec(riskStep * 2, decimals);

  let exitPrice: number;
  let stopLossPrice: number;
  let riskPctOrBps: number;
  let rewardPctOrBps: number;
  let rewardMoveLabel: string;
  let riskMoveLabel: string;

  if (quoteUnit === 'yield_pct') {
    if (direction === 'LONG') {
      exitPrice = roundDec(entry - rewardStep, decimals);
      stopLossPrice = roundDec(entry + riskStep, decimals);
    } else {
      exitPrice = roundDec(entry + rewardStep, decimals);
      stopLossPrice = roundDec(entry - riskStep, decimals);
    }
    riskPctOrBps = roundDec(riskStep * 100, 1);
    rewardPctOrBps = roundDec(rewardStep * 100, 1);
    rewardMoveLabel = `${direction === 'LONG' ? '-' : '+'}${rewardPctOrBps.toFixed(0)} bps (+2R)`;
    riskMoveLabel = `${direction === 'LONG' ? '+' : '-'}${riskPctOrBps.toFixed(0)} bps (-1R)`;
  } else {
    if (direction === 'LONG') {
      exitPrice = roundDec(entry + rewardStep, decimals);
      stopLossPrice = roundDec(entry - riskStep, decimals);
    } else {
      exitPrice = roundDec(entry - rewardStep, decimals);
      stopLossPrice = roundDec(entry + riskStep, decimals);
    }
    riskPctOrBps = entry > 0 ? roundDec((riskStep / entry) * 100, 2) : 0;
    rewardPctOrBps = roundDec(riskPctOrBps * 2, 2);
    rewardMoveLabel = `+${rewardPctOrBps.toFixed(2)}% (+2R)`;
    riskMoveLabel = `-${riskPctOrBps.toFixed(2)}% (-1R)`;
  }

  const validTabIds = new Set([
    'global', 'indonesia', 'indonesiaNews', 'china', 'korea',
    'india', 'equities', 'thailand', 'thailandNews', 'regimes',
  ]);
  const tabLabels: Record<string, string> = {
    global: 'Tab 1: Global Macro',
    indonesia: 'Tab 2: Indonesia',
    indonesiaNews: 'Tab 3: ID Local News',
    china: 'Tab 4: China (CCDC)',
    korea: 'Tab 5: Korea (KOFIA)',
    india: 'Tab 6: India (RBI / CCIL)',
    equities: 'Tab 7: US Equities (S&P 500)',
    thailand: 'Tab 8: Thailand',
    thailandNews: 'Tab 9: TH Local News',
    regimes: 'Tab 10: Macro Regimes',
  };
  const sourceTabs = Array.isArray(raw?.sourceTabIds)
    ? raw.sourceTabIds
        .filter((id: unknown) => typeof id === 'string' && validTabIds.has(id))
        .slice(0, 3)
        .map((id: string) => ({ tabId: id, label: tabLabels[id] }))
    : [{ tabId: 'global', label: 'Tab 1: Global Macro' }, { tabId: 'regimes', label: 'Tab 10: Macro Regimes' }];

  return {
    rank: (idx + 1) as 1 | 2 | 3,
    id: `gemini-trade-${idx + 1}-${String(raw?.ticker || 'asset').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    title: String(raw?.title || `Trade Idea #${idx + 1}`).trim(),
    instrument: String(raw?.instrument || raw?.ticker || 'Cross-Asset Instrument').trim(),
    ticker: String(raw?.ticker || 'N/A').trim(),
    assetClass: String(raw?.assetClass || 'Cross-Asset').trim(),
    direction,
    directionLabel: String(
      raw?.directionLabel ||
        (quoteUnit === 'yield_pct'
          ? direction === 'LONG'
            ? 'LONG BOND (YIELD DOWN)'
            : 'SHORT BOND (YIELD UP)'
          : direction === 'LONG'
          ? 'LONG (BUY)'
          : 'SHORT (SELL)')
    ).trim(),
    quoteUnit,
    currencyPrefix: String(raw?.currencyPrefix ?? '').trim(),
    decimals,
    entryPrice: entry,
    exitPrice,
    stopLossPrice,
    rewardMoveLabel,
    riskMoveLabel,
    rewardRiskRatio: 2.0,
    riskPctOrBps,
    rewardPctOrBps,
    horizon: String(raw?.horizon || '3–10 Trading Days').trim(),
    conviction: raw?.conviction === 'Medium-High' ? 'Medium-High' : 'High',
    regimeAlignment: String(raw?.regimeAlignment || 'Active Live Regime').trim(),
    thesis: String(raw?.thesis || '').trim(),
    catalysts: Array.isArray(raw?.catalysts)
      ? raw.catalysts.map((c: unknown) => String(c).trim()).filter(Boolean).slice(0, 4)
      : [],
    invalidationTrigger: String(raw?.invalidationTrigger || '').trim(),
    sourceTabs: sourceTabs.length > 0 ? sourceTabs : [{ tabId: 'global', label: 'Tab 1: Global Macro' }],
    priceSource: (() => {
      const rawSrc = String(raw?.priceSource || '').trim();
      const tUp = String(raw?.ticker || '').toUpperCase();
      const looksLikePath = /^[a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+$/.test(rawSrc);
      if (rawSrc && !looksLikePath) return rawSrc;
      if (tUp.includes('THB')) return 'Yahoo Finance v8 (THB=X) & Official BOT Ref';
      if (tUp.includes('IDR') || tUp.includes('FR0')) return 'PHEI / Bank Indonesia (bi.go.id)';
      if (tUp.includes('=F')) return `Yahoo Finance v8 (CME/NYMEX/COMEX ${tUp})`;
      return 'Yahoo Finance v8 / Official Central Bank Feed';
    })(),
    priceAsOf: String(raw?.priceAsOf || updatedAtSGT).trim(),
  };
}

async function callGeminiTradeIdeas(
  ai: GoogleGenAI,
  snapshot: Record<string, any>,
  updatedAtSGT: string
): Promise<Record<string, unknown>> {
  const allTabs: Array<Exclude<CommentaryScope, 'all' | 'tradeIdeas'>> = [
    'global', 'indonesia', 'indonesiaNews', 'china', 'korea',
    'india', 'equities', 'thailand', 'thailandNews',
  ];
  const fullTelemetry = buildCompactTabTelemetry(snapshot, allTabs);
  (fullTelemetry as any).dataProvenance = snapshot?.dataProvenance || {};
  const previousTickers = Array.isArray(snapshot?.tradeIdeas?.trades)
    ? snapshot.tradeIdeas.trades.map((t: any) => String(t?.ticker || '').trim()).filter(Boolean)
    : [];
  const commsSorted = [...(snapshot?.globalMacro?.commodities || [])]
    .filter((c: any) => c?.price)
    .sort((a: any, b: any) => Math.abs(Number(b?.changePct || 0)) - Math.abs(Number(a?.changePct || 0)));
  const fxSorted = [...(snapshot?.globalMacro?.fxRates || [])]
    .filter((f: any) => f?.rate)
    .sort((a: any, b: any) => Math.abs(Number(b?.changePct || 0)) - Math.abs(Number(a?.changePct || 0)));
  const spxFcfMovers = [...(snapshot?.equities?.topFcfToEv || []).slice(0, 10)]
    .filter((s: any) => s?.price)
    .sort((a: any, b: any) => Math.abs(Number(b?.changePct || 0)) - Math.abs(Number(a?.changePct || 0)))
    .slice(0, 6);
  (fullTelemetry as any).topDailyMovers = {
    commodities: commsSorted,
    fx: fxSorted,
    spxFactorMovers: spxFcfMovers,
    previousSnapshotTickers: previousTickers,
  };

  const tradeIdeasSchema = {
    type: Type.OBJECT,
    properties: {
      activeRegimeName: { type: Type.STRING },
      activeRegimeFitPct: { type: Type.NUMBER },
      deskSummary: { type: Type.STRING },
      trades: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            instrument: { type: Type.STRING },
            ticker: { type: Type.STRING },
            assetClass: { type: Type.STRING },
            direction: { type: Type.STRING, description: 'Must be LONG or SHORT.' },
            directionLabel: { type: Type.STRING },
            quoteUnit: { type: Type.STRING, description: 'Must be price or yield_pct.' },
            currencyPrefix: { type: Type.STRING, description: 'E.g. $, ฿, Rp, ¥, ₹, ₩, or empty string for yield_pct/index.' },
            decimals: { type: Type.INTEGER },
            entryPrice: { type: Type.NUMBER, description: 'Exact current live price or yield from the telemetry JSON.' },
            stopLossPrice: { type: Type.NUMBER, description: 'Disciplined -1R stop-loss level.' },
            exitPrice: { type: Type.NUMBER, description: 'Exact +2R target exit level (2x distance from entry vs stop).' },
            horizon: { type: Type.STRING },
            conviction: { type: Type.STRING },
            regimeAlignment: { type: Type.STRING },
            thesis: { type: Type.STRING },
            catalysts: { type: Type.ARRAY, items: { type: Type.STRING } },
            invalidationTrigger: { type: Type.STRING },
            sourceTabIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            priceSource: { type: Type.STRING },
            priceAsOf: { type: Type.STRING },
          },
          required: [
            'title', 'instrument', 'ticker', 'assetClass', 'direction', 'directionLabel',
            'quoteUnit', 'currencyPrefix', 'decimals', 'entryPrice', 'stopLossPrice',
            'exitPrice', 'horizon', 'conviction', 'regimeAlignment', 'thesis',
            'catalysts', 'invalidationTrigger', 'sourceTabIds', 'priceSource', 'priceAsOf',
          ],
        },
      },
    },
    required: ['activeRegimeName', 'activeRegimeFitPct', 'deskSummary', 'trades'],
  };

  const systemInstruction =
    'You are the Chief Cross-Asset Proprietary Macro Strategist generating the Top 3 Daily Trade Ideas across all 10 tabs of our Global Macro & Asia Market Terminal (Global Macro, Indonesia BI/IndoGB, ID Local News, China CCDC, Korea KOFIA, India RBI/CCIL, US Equities S&P 500 Value/FCF, Thailand BOT/ThaiGB, TH Local News, and Macro Regimes). ' +
    'CRITICAL RULES: (1) Produce EXACTLY 3 diversified high-conviction trade ideas across distinct asset classes (1 Global Macro/Commodity/G10 FX trade, 1 EM Asia Sovereign Bond/FX/Index trade, 1 US Equity/Index trade). ' +
    '(2) ROTATION & FRESHNESS: Prioritize TODAY\'S sharpest 24-hour market dislocations from topDailyMovers and breaking news catalysts. Do NOT simply repeat previousSnapshotTickers unless that specific asset experienced a major fresh 1D move or breaking catalyst today. ' +
    '(3) Every trade entryPrice MUST be an EXACT live price or yield from the provided JSON — NEVER invent or hallucinate an entry quote. ' +
    '(4) Every trade MUST satisfy an exact 2:1 PnL-to-Stop-Loss ratio: |exitPrice - entryPrice| = 2 * |entryPrice - stopLossPrice|. For yield_pct bonds: LONG bond profits when yield FALLS (exitPrice < entryPrice < stopLossPrice); SHORT bond profits when yield RISES (exitPrice > entryPrice > stopLossPrice). For price assets: LONG profits when price rises (stopLossPrice < entryPrice < exitPrice); SHORT profits when price falls (exitPrice < entryPrice < stopLossPrice). ' +
    '(5) Cite exact live figures, 1D moves, spreads, and headlines from the JSON inside thesis and catalysts. Plain text only (no markdown asterisks).';

  const response = await ai.models.generateContent({
    model: ACTIVE_GEMINI_MODEL,
    contents: `Select and structure today's Top 3 Cross-Asset Trade Ideas (exact 2:1 PnL:Stop-Loss ratio) as of ${updatedAtSGT}.\n\nFull 10-Tab Live Telemetry JSON:\n${JSON.stringify(fullTelemetry)}`,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      responseMimeType: 'application/json',
      responseSchema: tradeIdeasSchema,
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) throw new Error('Gemini returned empty trade ideas response.');
  const parsed = JSON.parse(rawText);
  const rawTrades = Array.isArray(parsed?.trades) ? parsed.trades.slice(0, 3) : [];
  if (rawTrades.length < 3) {
    throw new Error('Gemini returned fewer than 3 trade ideas.');
  }

  return {
    asOfSGT: updatedAtSGT,
    activeRegimeName: String(parsed?.activeRegimeName || 'Live Cross-Asset Regime').trim(),
    activeRegimeFitPct: Number(parsed?.activeRegimeFitPct) || 75,
    aiGenerated: true,
    modelLabel: ACTIVE_MODEL_LABEL,
    deskSummary: String(parsed?.deskSummary || '').trim(),
    trades: rawTrades.map((t: any, idx: number) => enforceTwoToOneServer(t, idx, updatedAtSGT)),
  };
}

export async function generateGeminiCommentary(
  snapshot: Record<string, any>,
  scope: CommentaryScope
): Promise<GeminiCommentaryResult> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.'
    ) as Error & { status?: number; code?: string };
    err.status = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const updatedAtSGT = formatNowSgt();

  if (scope === 'tradeIdeas') {
    const tradeIdeas = await callGeminiTradeIdeas(ai, snapshot, updatedAtSGT);
    return {
      model: ACTIVE_GEMINI_MODEL,
      modelLabel: ACTIVE_MODEL_LABEL,
      updatedAtSGT,
      topBoxes: {},
      countryBriefings: {},
      tradeIdeas,
    };
  }

  if (scope === 'all') {
    const [batchA, batchB, batchC, tradeIdeas] = await Promise.all([
      callGeminiBatch(ai, snapshot, ['global', 'indonesia', 'indonesiaNews'], updatedAtSGT),
      callGeminiBatch(ai, snapshot, ['thailand', 'thailandNews', 'equities'], updatedAtSGT),
      callGeminiBatch(ai, snapshot, ['china', 'korea', 'india'], updatedAtSGT),
      callGeminiTradeIdeas(ai, snapshot, updatedAtSGT).catch(() => undefined),
    ]);

    return {
      model: ACTIVE_GEMINI_MODEL,
      modelLabel: ACTIVE_MODEL_LABEL,
      updatedAtSGT,
      topBoxes: {
        ...batchA.topBoxes,
        ...batchB.topBoxes,
        ...batchC.topBoxes,
      },
      countryBriefings: {
        ...batchA.countryBriefings,
        ...batchB.countryBriefings,
        ...batchC.countryBriefings,
      },
      ...(tradeIdeas ? { tradeIdeas } : {}),
    };
  }

  const single = await callGeminiBatch(ai, snapshot, [scope], updatedAtSGT);
  return {
    model: ACTIVE_GEMINI_MODEL,
    modelLabel: ACTIVE_MODEL_LABEL,
    updatedAtSGT,
    topBoxes: single.topBoxes,
    countryBriefings: single.countryBriefings,
  };
}

export function classifyGeminiError(err: unknown): { status: number; code: string; message: string } {
  const anyErr = err as { status?: number; code?: string; message?: string };
  const rawMsg = String(anyErr?.message || 'Unexpected error generating commentary with Gemini.');
  const upper = rawMsg.toUpperCase();

  if (anyErr?.code === 'MISSING_API_KEY') {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      message: 'GEMINI_API_KEY is not configured on the server. Check your key in Settings > Secrets.',
    };
  }
  if (
    anyErr?.status === 403 ||
    anyErr?.status === 400 ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID')
  ) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Gemini API key was rejected (403/400). Please check your API key in Settings > Secrets.',
    };
  }
  if (anyErr?.status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message:
        'Gemini API rate limit or quota reached (429). Please wait a moment and retry, or check your key tier in Settings > Secrets.',
    };
  }
  if (anyErr?.status === 404 || upper.includes('NOT_FOUND')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `Requested Gemini model (${ACTIVE_GEMINI_MODEL}) was not found or is unavailable for this API key.`,
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: rawMsg.length > 260 ? `${rawMsg.slice(0, 260)}…` : rawMsg,
  };
}
