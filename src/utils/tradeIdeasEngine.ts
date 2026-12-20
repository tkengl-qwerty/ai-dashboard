import {
  DailyMacroSnapshot,
  DailyTradeIdea,
  TradeDirection,
  TradeIdeasData,
  TradeInputAuditRow,
  TradeQuoteUnit,
  TradeSourceTabRef,
} from '../types/market';
import { assessLiveMacroRegime } from './macroRegimeEngine';

function roundTo(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function formatTradeQuote(
  val: number,
  quoteUnit: TradeQuoteUnit,
  currencyPrefix: string,
  decimals: number
): string {
  const formatted = val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (quoteUnit === 'yield_pct') {
    return `${formatted}%`;
  }
  return currencyPrefix ? `${currencyPrefix}${formatted}` : formatted;
}

/**
 * Computes exact Entry, Exit (+2R), and Stop-Loss (-1R) levels with zero rounding drift:
 * riskStep is rounded to display precision first, then exit = entry +/- 2*riskStep
 * and stop = entry -/+ riskStep so |exit - entry| / |entry - stop| === 2.00 exactly.
 */
export function buildExactTwoToOneLevels(params: {
  entryPrice: number;
  direction: TradeDirection;
  quoteUnit: TradeQuoteUnit;
  decimals: number;
  riskDistanceRaw: number;
}): {
  entryPrice: number;
  exitPrice: number;
  stopLossPrice: number;
  riskDistance: number;
  rewardDistance: number;
  rewardRiskRatio: number;
  riskPctOrBps: number;
  rewardPctOrBps: number;
  riskMoveLabel: string;
  rewardMoveLabel: string;
} {
  const { direction, quoteUnit, decimals } = params;
  const minTick = Math.pow(10, -decimals);
  const entry = roundTo(params.entryPrice, decimals);
  const riskStep = Math.max(minTick, roundTo(Math.abs(params.riskDistanceRaw), decimals));
  const rewardStep = roundTo(riskStep * 2, decimals);

  let exitPrice: number;
  let stopLossPrice: number;

  if (quoteUnit === 'yield_pct') {
    // Bond LONG profits when yield FALLS; Bond SHORT profits when yield RISES.
    if (direction === 'LONG') {
      exitPrice = roundTo(entry - rewardStep, decimals);
      stopLossPrice = roundTo(entry + riskStep, decimals);
    } else {
      exitPrice = roundTo(entry + rewardStep, decimals);
      stopLossPrice = roundTo(entry - riskStep, decimals);
    }
    const riskBps = roundTo(riskStep * 100, 1);
    const rewardBps = roundTo(rewardStep * 100, 1);
    const favSign = direction === 'LONG' ? '-' : '+';
    const advSign = direction === 'LONG' ? '+' : '-';
    return {
      entryPrice: entry,
      exitPrice,
      stopLossPrice,
      riskDistance: riskStep,
      rewardDistance: rewardStep,
      rewardRiskRatio: 2.0,
      riskPctOrBps: riskBps,
      rewardPctOrBps: rewardBps,
      rewardMoveLabel: `${favSign}${rewardBps.toFixed(0)} bps (+2R)`,
      riskMoveLabel: `${advSign}${riskBps.toFixed(0)} bps (-1R)`,
    };
  }

  // Standard price-quoted asset: LONG profits when price rises, SHORT when price falls.
  if (direction === 'LONG') {
    exitPrice = roundTo(entry + rewardStep, decimals);
    stopLossPrice = roundTo(entry - riskStep, decimals);
  } else {
    exitPrice = roundTo(entry - rewardStep, decimals);
    stopLossPrice = roundTo(entry + riskStep, decimals);
  }

  const riskPct = entry > 0 ? roundTo((riskStep / entry) * 100, 2) : 0;
  const rewardPct = roundTo(riskPct * 2, 2);

  return {
    entryPrice: entry,
    exitPrice,
    stopLossPrice,
    riskDistance: riskStep,
    rewardDistance: rewardStep,
    rewardRiskRatio: 2.0,
    riskPctOrBps: riskPct,
    rewardPctOrBps: rewardPct,
    rewardMoveLabel: `+${rewardPct.toFixed(2)}% (+2R)`,
    riskMoveLabel: `-${riskPct.toFixed(2)}% (-1R)`,
  };
}

/**
 * Enforces an exact 2:1 PnL:Stop-Loss ratio on any AI-generated trade idea while
 * preserving its direction, entry level, and stop-loss discipline.
 */
export function enforceExactTwoToOneOnIdea(idea: DailyTradeIdea): DailyTradeIdea {
  const rawRisk = Math.abs(idea.entryPrice - idea.stopLossPrice);
  const fallbackRisk =
    idea.quoteUnit === 'yield_pct'
      ? 0.12
      : Math.max(Math.pow(10, -idea.decimals), idea.entryPrice * 0.015);
  const safeRisk = rawRisk > 0 ? rawRisk : fallbackRisk;

  const exact = buildExactTwoToOneLevels({
    entryPrice: idea.entryPrice,
    direction: idea.direction,
    quoteUnit: idea.quoteUnit,
    decimals: idea.decimals,
    riskDistanceRaw: safeRisk,
  });

  return {
    ...idea,
    entryPrice: exact.entryPrice,
    exitPrice: exact.exitPrice,
    stopLossPrice: exact.stopLossPrice,
    rewardRiskRatio: 2.0,
    riskPctOrBps: exact.riskPctOrBps,
    rewardPctOrBps: exact.rewardPctOrBps,
    rewardMoveLabel: exact.rewardMoveLabel,
    riskMoveLabel: exact.riskMoveLabel,
  };
}

interface ScoredCandidate {
  sleeve: 'macro_fx_comm' | 'asia_rates_fx' | 'equities_factor';
  score: number;
  idea: Omit<DailyTradeIdea, 'rank'>;
}

export function buildTenTabAudit(snapshot: DailyMacroSnapshot): TradeInputAuditRow[] {
  const prov = snapshot.dataProvenance || {};
  const fallbackAsOf = snapshot.metadata.lastUpdatedSGT;

  const ust10 = snapshot.globalMacro.yieldCurve.tenors.find((t) => t.label === '10Y');
  const dxy = snapshot.globalMacro.futures.find((f) => f.symbol === 'DX=F');
  const gold = snapshot.globalMacro.commodities.find((c) => c.symbol === 'GC=F');
  const wti = snapshot.globalMacro.commodities.find((c) => c.symbol === 'CL=F');
  const indo10 = snapshot.indonesia.bonds.indoGB.find((b) => b.tenor.startsWith('10Y'));
  const idSpot = snapshot.indonesia.fxAndNdf.spotRate;
  const idTop = snapshot.indonesiaLocalNews?.topImportant?.[0];
  const cn10 = snapshot.china?.bonds.ccdcCgb.find((b) => b.tenor.startsWith('10Y'));
  const kr10 = snapshot.korea?.bonds.kofiaKtb.find((b) => b.tenor.startsWith('10Y'));
  const in10 = snapshot.india?.bonds.gsecCurve.find((b) => b.tenor.startsWith('10Y'));
  const spx = snapshot.equities?.indexSummary;
  const topFcf = snapshot.equities?.topFcfToEv?.[0];
  const th10 = snapshot.thailand?.bonds.thaiGB.find((b) => b.tenor.startsWith('10Y'));
  const thTop = snapshot.thailandLocalNews?.topImportant?.[0];
  const regime = assessLiveMacroRegime(snapshot);

  return [
    {
      tabId: 'global',
      tabLabel: '1. Global Macro',
      keyMetric: `UST 10Y ${(ust10?.yield ?? 4.86).toFixed(2)}% · DXY ${(dxy?.price ?? 103).toFixed(2)} · Gold $${(gold?.price ?? 3700).toFixed(0)} · WTI $${(wti?.price ?? 75).toFixed(2)}`,
      signalBias:
        (ust10?.changeBps ?? 0) >= 3
          ? 'Higher-for-longer yields & USD pressure'
          : (gold?.changePct ?? 0) > 0.4
          ? 'Hard-asset hedge bid active'
          : 'Balanced global risk tone',
      source: prov.usYieldCurve?.source || 'US Treasury + CNBC + Yahoo Finance v8',
      asOf: prov.usYieldCurve?.asOf || fallbackAsOf,
    },
    {
      tabId: 'indonesia',
      tabLabel: '2. Indonesia',
      keyMetric: `IndoGB 10Y ${(indo10?.yield ?? 7.99).toFixed(2)}% (+${snapshot.indonesia.bonds.sovereignSpread10Y} bps vs UST) · USD/IDR ${idSpot.toLocaleString()}`,
      signalBias:
        snapshot.indonesia.fxAndNdf.ndfSpread1M >= 80
          ? 'Offshore NDF stress & high real carry'
          : 'High real yield carry anchored by BI-Rate',
      source: prov.indoGB?.source || 'PHEI / Bank Indonesia (bi.go.id)',
      asOf: prov.indoGB?.asOf || snapshot.indonesia.bonds.valuationDate || fallbackAsOf,
    },
    {
      tabId: 'indonesiaNews',
      tabLabel: '3. ID Local News',
      keyMetric: idTop ? `${idTop.source}: ${idTop.titleEn.slice(0, 68)}${idTop.titleEn.length > 68 ? '…' : ''}` : '10 Bahasa portals monitored',
      signalBias: idTop ? `${idTop.category} · ${idTop.impactDirection}` : 'Domestic policy watch',
      source: prov.indoLocalNews?.source || '10 Live Bahasa Portals (ID→EN)',
      asOf: prov.indoLocalNews?.asOf || fallbackAsOf,
    },
    {
      tabId: 'china',
      tabLabel: '4. China (CCDC)',
      keyMetric: `CCDC 10Y CGB ${(cn10?.yield ?? 1.52).toFixed(4)}% · USD/CNY ${(snapshot.china?.fxAndEquities.cnySpot ?? 6.68).toFixed(4)}`,
      signalBias:
        (cn10?.changeBps ?? 0) <= 0
          ? 'CGB duration bid under PBoC easing'
          : 'Mild CGB steepening on stimulus watch',
      source: prov.chinaCcdc?.source || 'CCDC ChinaBond Official',
      asOf: prov.chinaCcdc?.asOf || snapshot.china?.bonds.curveDate || fallbackAsOf,
    },
    {
      tabId: 'korea',
      tabLabel: '5. Korea (KOFIA)',
      keyMetric: `KOFIA 10Y KTB ${(kr10?.yield ?? 3.65).toFixed(3)}% · USD/KRW ₩${(snapshot.korea?.fxAndEquities.krwSpot ?? 1325).toFixed(2)}`,
      signalBias:
        (kr10?.changeBps ?? 0) <= 0
          ? 'WGBI inflow bid supporting KTB duration'
          : 'Yields repricing BOK hold & global duration',
      source: prov.koreaKofia?.source || 'KOFIA / SOFIA Bond Mall',
      asOf: prov.koreaKofia?.asOf || snapshot.korea?.bonds.quotationDate || fallbackAsOf,
    },
    {
      tabId: 'india',
      tabLabel: '6. India (RBI/CCIL)',
      keyMetric: `RBI 10Y G-Sec ${(in10?.yield ?? 7.25).toFixed(3)}% · USD/INR ₹${(snapshot.india?.fxAndEquities.inrSpot ?? 92.7).toFixed(2)}`,
      signalBias:
        (snapshot.india?.bonds.sovereignSpread10Y ?? 230) >= 220
          ? 'Attractive FAR carry backed by RBI reserves'
          : 'Neutral RBI LAF liquidity corridor',
      source: prov.indiaRbi?.source || 'RBI / CCIL / FBIL Official',
      asOf: prov.indiaRbi?.asOf || snapshot.india?.bonds.quotationDate || fallbackAsOf,
    },
    {
      tabId: 'equities',
      tabLabel: '7. US Equities (S&P 500)',
      keyMetric: `S&P 500 ${(spx?.spxLevel ?? 7066).toLocaleString('en-US', { maximumFractionDigits: 2 })} · ERP ${(spx?.equityRiskPremiumBps ?? -30)} bps · Top FCF/EV ${topFcf ? `${topFcf.ticker} (${topFcf.fcfToEvPct.toFixed(1)}%)` : 'N/A'}`,
      signalBias:
        (spx?.equityRiskPremiumBps ?? 0) < 0
          ? 'Negative ERP favors high-FCF/EV value over mega-cap duration'
          : 'Constructive equity risk premium',
      source: prov.usEquities?.source || 'Yahoo Finance v8 + S&P 500 Factor Screen',
      asOf: prov.usEquities?.asOf || fallbackAsOf,
    },
    {
      tabId: 'thailand',
      tabLabel: '8. Thailand (BOT)',
      keyMetric: `BOT Rate ${(snapshot.thailand?.bonds.botPolicyRate ?? 1.0).toFixed(2)}% · ThaiGB 10Y ${(th10?.yield ?? 1.87).toFixed(2)}% · USD/THB ฿${(snapshot.thailand?.fxAndFwd.spotRate ?? 34.07).toFixed(2)}`,
      signalBias:
        (snapshot.thailand?.bonds.sovereignSpread10Y ?? -290) < -250
          ? 'Deep negative USD-THB rate differential favors USD/THB upside on DXY bid'
          : 'Dovish BOT anchor stabilizing front-end ThaiGBs',
      source: prov.thaiBotRate?.source || 'Official Bank of Thailand + CNBC + Yahoo',
      asOf: prov.thaiBotRate?.asOf || fallbackAsOf,
    },
    {
      tabId: 'thailandNews',
      tabLabel: '9. TH Local News',
      keyMetric: thTop ? `${thTop.source}: ${thTop.titleEn.slice(0, 68)}${thTop.titleEn.length > 68 ? '…' : ''}` : 'Live Thai press feeds monitored',
      signalBias: thTop ? `${thTop.category} · ${thTop.impactDirection}` : 'BOT & fiscal watch',
      source: prov.thaiLocalNews?.source || 'Live Thai Press Feeds (TH→EN)',
      asOf: prov.thaiLocalNews?.asOf || fallbackAsOf,
    },
    {
      tabId: 'regimes',
      tabLabel: '10. Macro Regimes',
      keyMetric: `${regime.primary.regime.name} (${regime.primary.matchPct}% fit · ${regime.primary.alignedCount}/5 pillars)`,
      signalBias: `Runner-up: ${regime.secondary.regime.shortName} (${regime.secondary.matchPct}%)`,
      source: prov.macroRegime?.source || 'Live 5-Asset Regime Engine',
      asOf: prov.macroRegime?.asOf || fallbackAsOf,
    },
  ];
}

/**
 * Deterministic cross-asset trade engine that synthesizes live prices, spreads,
 * news catalysts, and regime fit across all 10 tabs into the Top 3 daily trades,
 * strictly enforcing a 2.00:1 PnL-to-Stop-Loss ratio on every idea.
 */
export function buildDailyTradeIdeas(snapshot: DailyMacroSnapshot): TradeIdeasData {
  const prov = snapshot.dataProvenance || {};
  const asOfSGT = snapshot.metadata.lastUpdatedSGT;
  const regime = assessLiveMacroRegime(snapshot);
  const primaryRegime = regime.primary.regime;
  const regimeId = primaryRegime.id;

  const ust10 = snapshot.globalMacro.yieldCurve.tenors.find((t) => t.label === '10Y');
  const ust2 = snapshot.globalMacro.yieldCurve.tenors.find((t) => t.label === '2Y');
  const ust10Yield = ust10?.yield ?? 4.89;
  const ust10Chg = ust10?.changeBps ?? 0;
  const ust2Yield = ust2?.yield ?? 4.7;

  const esFut = snapshot.globalMacro.futures.find((f) => f.symbol === 'ES=F');
  const nqFut = snapshot.globalMacro.futures.find((f) => f.symbol === 'NQ=F');
  const rtyFut = snapshot.globalMacro.futures.find((f) => f.symbol === 'RTY=F');
  const dxyFut = snapshot.globalMacro.futures.find((f) => f.symbol === 'DX=F');
  const gold = snapshot.globalMacro.commodities.find((c) => c.symbol === 'GC=F');
  const silver = snapshot.globalMacro.commodities.find((c) => c.symbol === 'SI=F');
  const wti = snapshot.globalMacro.commodities.find((c) => c.symbol === 'CL=F');
  const brent = snapshot.globalMacro.commodities.find((c) => c.symbol === 'BZ=F');
  const copper = snapshot.globalMacro.commodities.find((c) => c.symbol === 'HG=F');
  const eurUsd = snapshot.globalMacro.fxRates.find((fx) => fx.pair === 'EUR/USD');
  const usdJpy = snapshot.globalMacro.fxRates.find((fx) => fx.pair === 'USD/JPY');
  const gbpUsd = snapshot.globalMacro.fxRates.find((fx) => fx.pair === 'GBP/USD');
  const audUsd = snapshot.globalMacro.fxRates.find((fx) => fx.pair === 'AUD/USD');

  const indo10 = snapshot.indonesia.bonds.indoGB.find((b) => b.tenor.startsWith('10Y'));
  const indoSpread = snapshot.indonesia.bonds.sovereignSpread10Y;
  const idSpot = snapshot.indonesia.fxAndNdf.spotRate;
  const idSpotChgPct = snapshot.indonesia.fxAndNdf.spotChangePct;
  const idNews = snapshot.indonesiaLocalNews?.topImportant ?? [];

  const thSpot = snapshot.thailand?.fxAndFwd.spotRate ?? 0;
  const thSpotChgPct = snapshot.thailand?.fxAndFwd.spotChangePct ?? 0;
  const th10 = snapshot.thailand?.bonds.thaiGB.find((b) => b.tenor.startsWith('10Y'));
  const botRate = snapshot.thailand?.bonds.botPolicyRate ?? 1.0;
  const thSpread = snapshot.thailand?.bonds.sovereignSpread10Y ?? -295;
  const thNews = snapshot.thailandLocalNews?.topImportant ?? [];

  const cn10 = snapshot.china?.bonds.ccdcCgb.find((b) => b.tenor.startsWith('10Y'));
  const cnSpot = snapshot.china?.fxAndEquities.cnySpot ?? 0;
  const cnSpotChg = snapshot.china?.fxAndEquities.cnyChangePct ?? 0;
  const cnNews = snapshot.china?.commentary.noteworthyHeadlines ?? [];

  const kr10 = snapshot.korea?.bonds.kofiaKtb.find((b) => b.tenor.startsWith('10Y'));
  const krKospi = snapshot.korea?.fxAndEquities.kospiIndex;
  const krSpot = snapshot.korea?.fxAndEquities.krwSpot ?? 0;
  const krSpotChg = snapshot.korea?.fxAndEquities.krwChangePct ?? 0;
  const krNews = snapshot.korea?.commentary.noteworthyHeadlines ?? [];

  const in10 = snapshot.india?.bonds.gsecCurve.find((b) => b.tenor.startsWith('10Y'));
  const inSpread = snapshot.india?.bonds.sovereignSpread10Y ?? 235;
  const inSpot = snapshot.india?.fxAndEquities.inrSpot ?? 0;
  const inSpotChg = snapshot.india?.fxAndEquities.inrChangePct ?? 0;
  const inNews = snapshot.india?.commentary.noteworthyHeadlines ?? [];

  const spxSummary = snapshot.equities?.indexSummary;
  const fcfList = snapshot.equities?.topFcfToEv ?? [];
  const peList = snapshot.equities?.topForwardPe ?? [];
  const eqNews = snapshot.equities?.noteworthyHeadlines ?? [];
  const globalNews = snapshot.globalMacro.topNews ?? [];

  const dxyPx = dxyFut?.price ?? 105;
  const dxyChg = dxyFut?.changePct ?? 0;

  const globalNewsText = globalNews.slice(0, 8).map((n) => n.headline).join(' ').toLowerCase();
  const idNewsText = idNews.slice(0, 6).map((n) => n.titleEn).join(' ').toLowerCase();
  const thNewsText = thNews.slice(0, 6).map((n) => n.titleEn).join(' ').toLowerCase();
  const cnNewsText = cnNews.slice(0, 6).map((n) => n.headline).join(' ').toLowerCase();
  const krNewsText = krNews.slice(0, 6).map((n) => n.headline).join(' ').toLowerCase();
  const inNewsText = inNews.slice(0, 6).map((n) => n.headline).join(' ').toLowerCase();

  const countHits = (text: string, kws: string[]) => kws.filter((kw) => text.includes(kw)).length;
  const findHeadline = (
    items: Array<{ headline?: string; titleEn?: string; source?: string }>,
    kws: string[]
  ): string | null => {
    for (const item of items.slice(0, 8)) {
      const txt = item.headline || item.titleEn || '';
      if (txt && kws.some((kw) => txt.toLowerCase().includes(kw))) {
        return `${item.source || 'Wire'} — "${txt}"`;
      }
    }
    const first = items[0];
    const firstTxt = first?.headline || first?.titleEn || '';
    return firstTxt ? `${first?.source || 'Wire'} — "${firstTxt}"` : null;
  };

  const candidates: ScoredCandidate[] = [];

  // ── SLEEVE 1: GLOBAL MACRO / FX / COMMODITIES ───────────────────────────
  if (gold && gold.price > 0) {
    const moveNorm = Math.abs(gold.changePct) / 1.1;
    const sharpWashout = gold.changePct <= -1.2 && dxyChg >= 0.35;
    const dir: TradeDirection = sharpWashout
      ? 'SHORT'
      : ['stagflation', 'fiscal_dominance', 'growth_scare', 'reflation'].includes(regimeId) || gold.changePct >= 0.4
        ? 'LONG'
        : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: gold.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 1,
      riskDistanceRaw: gold.price * 0.015,
    });
    const hl = findHeadline(globalNews, ['gold', 'bullion', 'fed', 'inflation', 'tariff', 'war']);
    const score =
      54 +
      Math.min(26, moveNorm * 13) +
      (regimeId === 'stagflation' || regimeId === 'fiscal_dominance' ? 6 : 2) +
      Math.min(8, countHits(globalNewsText, ['gold', 'bullion', 'inflation', 'fed']) * 4);
    candidates.push({
      sleeve: 'macro_fx_comm',
      score,
      idea: {
        id: 'trade-gold-macro',
        title:
          dir === 'SHORT'
            ? `Tactical Short Gold Futures on ${gold.changePct >= 0 ? '+' : ''}${gold.changePct.toFixed(2)}% Real-Yield Washout & DXY Firming`
            : `Long Gold Futures on ${primaryRegime.shortName} Hedge Bid (${gold.changePct >= 0 ? '+' : ''}${gold.changePct.toFixed(2)}% 1D)`,
        instrument: 'COMEX Gold Futures',
        ticker: 'GC=F',
        assetClass: 'Commodities',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG (BUY)' : 'SHORT (SELL)',
        quoteUnit: 'price',
        currencyPrefix: '$',
        decimals: 1,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '3–8 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'LONG'
            ? `With 10Y US Treasuries at ${ust10Yield.toFixed(2)}% and active regime led by ${primaryRegime.name} (${regime.primary.matchPct}% fit), Gold ($${gold.price.toFixed(1)}/oz, ${gold.changePct >= 0 ? '+' : ''}${gold.changePct.toFixed(2)}% 1D) provides convex 2:1 macro hedge protection.`
            : `Gold ($${gold.price.toFixed(1)}/oz) slid ${gold.changePct.toFixed(2)}% as DXY firmed to ${dxyPx.toFixed(2)} (${dxyChg >= 0 ? '+' : ''}${dxyChg.toFixed(2)}%) and 10Y UST held at ${ust10Yield.toFixed(2)}%, framing a disciplined 2:1 tactical short.`,
        catalysts: [
          `24H Price Action (Tab 1): GC=F $${gold.price.toFixed(1)}/oz (${gold.changePct >= 0 ? '+' : ''}${gold.changePct.toFixed(2)}% 1D) vs DXY ${dxyPx.toFixed(2)} (${dxyChg >= 0 ? '+' : ''}${dxyChg.toFixed(2)}%).`,
          `Rates & Energy (Tab 1 & 10): UST 10Y ${ust10Yield.toFixed(2)}% (${ust10Chg >= 0 ? '+' : ''}${ust10Chg.toFixed(1)} bps), WTI $${(wti?.price ?? 77).toFixed(2)}/bbl.`,
          hl ? `Headline Catalyst (Tab 1): ${hl}` : `Active Macro Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger: `Daily close ${dir === 'LONG' ? 'below' : 'above'} $${levels.stopLossPrice.toFixed(1)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.commodities?.source || 'Yahoo Finance v8 (COMEX GC=F)',
        priceAsOf: prov.commodities?.asOf || asOfSGT,
      },
    });
  }

  if (silver && silver.price > 0) {
    const moveNorm = Math.abs(silver.changePct) / 1.5;
    const dir: TradeDirection =
      silver.changePct <= -1.2
        ? 'SHORT'
        : silver.changePct >= 1.0 || ['stagflation', 'reflation'].includes(regimeId)
          ? 'LONG'
          : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: silver.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: silver.price * 0.022,
    });
    const hl = findHeadline(globalNews, ['silver', 'gold', 'metals', 'dollar', 'fed', 'tariff']);
    const score =
      52 +
      Math.min(30, moveNorm * 14.5) +
      (Math.abs(silver.changePct) >= 2.0 ? 4 : 0) +
      Math.min(8, countHits(globalNewsText, ['silver', 'metals', 'dollar', 'fed']) * 4);
    candidates.push({
      sleeve: 'macro_fx_comm',
      score,
      idea: {
        id: 'trade-silver-beta',
        title:
          dir === 'SHORT'
            ? `Short COMEX Silver Futures Following ${silver.changePct.toFixed(2)}% High-Beta Metals Breakdown`
            : `Long COMEX Silver Futures on ${silver.changePct >= 0 ? '+' : ''}${silver.changePct.toFixed(2)}% Metals Breakout`,
        instrument: 'COMEX Silver Futures',
        ticker: 'SI=F',
        assetClass: 'Commodities',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG (BUY)' : 'SHORT (SELL)',
        quoteUnit: 'price',
        currencyPrefix: '$',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '2–6 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'SHORT'
            ? `Silver ($${silver.price.toFixed(2)}/oz) led global commodity volatility with a ${silver.changePct.toFixed(2)}% drop alongside Copper (${(copper?.changePct ?? 0).toFixed(2)}%) and firmer DXY (${dxyPx.toFixed(2)}), structuring a crisp 2:1 momentum short.`
            : `Silver ($${silver.price.toFixed(2)}/oz, ${silver.changePct >= 0 ? '+' : ''}${silver.changePct.toFixed(2)}% 1D) outperforms bullion on industrial reflation demand, setting up a clean 2:1 breakout.`,
        catalysts: [
          `Lead Metals Dislocation (Tab 1): SI=F $${silver.price.toFixed(2)}/oz (${silver.changePct >= 0 ? '+' : ''}${silver.changePct.toFixed(2)}% 1D) vs GC=F (${(gold?.changePct ?? 0).toFixed(2)}%) & HG=F (${(copper?.changePct ?? 0).toFixed(2)}%).`,
          `USD & Yields (Tab 1): DXY ${dxyPx.toFixed(2)} (${dxyChg >= 0 ? '+' : ''}${dxyChg.toFixed(2)}%), UST 10Y ${ust10Yield.toFixed(2)}%.`,
          hl ? `Macro Wire (Tab 1): ${hl}` : `Active Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger: `Close ${dir === 'SHORT' ? 'above' : 'below'} $${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.commodities?.source || 'Yahoo Finance v8 (COMEX SI=F)',
        priceAsOf: prov.commodities?.asOf || asOfSGT,
      },
    });
  }

  if (wti && wti.price > 0) {
    const moveNorm = Math.abs(wti.changePct) / 1.4;
    const dir: TradeDirection =
      wti.changePct >= 0.4 || (regimeId === 'stagflation' && wti.changePct > -1.0) ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: wti.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: wti.price * 0.025,
    });
    const hl = findHeadline(globalNews, ['oil', 'crude', 'opec', 'energy', 'iran', 'brent', 'gas']);
    const score =
      54 +
      Math.min(28, moveNorm * 14) +
      (regimeId === 'stagflation' || regimeId === 'reflation' ? 5 : 0) +
      Math.min(12, countHits(globalNewsText, ['oil', 'crude', 'opec', 'energy', 'iran', 'brent']) * 4);
    candidates.push({
      sleeve: 'macro_fx_comm',
      score,
      idea: {
        id: 'trade-wti-crude',
        title:
          dir === 'LONG'
            ? `Long WTI Crude Futures on Supply-Risk Premium (${wti.changePct >= 0 ? '+' : ''}${wti.changePct.toFixed(2)}% 1D)`
            : `Short WTI Crude Futures on Demand Headwinds & Strong USD (${wti.changePct.toFixed(2)}% 1D)`,
        instrument: 'NYMEX WTI Crude Oil Futures',
        ticker: 'CL=F',
        assetClass: 'Commodities',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG (BUY)' : 'SHORT (SELL)',
        quoteUnit: 'price',
        currencyPrefix: '$',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '3–7 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'LONG'
            ? `WTI Crude ($${wti.price.toFixed(2)}/bbl, ${wti.changePct >= 0 ? '+' : ''}${wti.changePct.toFixed(2)}% 1D; Brent $${(brent?.price ?? 84).toFixed(2)}) anchors the ${primaryRegime.name} inflation impulse with clean 2:1 upside skew.`
            : `Firm US Dollar (DXY ${dxyPx.toFixed(2)}) and subdued China onshore yields (10Y CGB ${(cn10?.yield ?? 1.52).toFixed(2)}%) weigh on marginal Asian energy demand, favoring a tactical 2:1 short in WTI.`,
        catalysts: [
          `Global Energy (Tab 1): WTI $${wti.price.toFixed(2)}/bbl (${wti.changePct >= 0 ? '+' : ''}${wti.changePct.toFixed(2)}% 1D), Brent $${(brent?.price ?? 84).toFixed(2)}.`,
          `Asia Demand Signal (Tab 4 & 6): China 10Y CGB ${(cn10?.yield ?? 1.52).toFixed(2)}% & India USD/INR ₹${inSpot.toFixed(2)}.`,
          hl ? `Macro News (Tab 1): ${hl}` : `Active Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger: `Break ${dir === 'LONG' ? 'below' : 'above'} $${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'china', label: 'Tab 4: China (CCDC)' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.commodities?.source || 'Yahoo Finance v8 (NYMEX CL=F)',
        priceAsOf: prov.commodities?.asOf || asOfSGT,
      },
    });
  }

  if (copper && copper.price > 0) {
    const moveNorm = Math.abs(copper.changePct) / 1.2;
    const shChg = snapshot.china?.fxAndEquities.shanghaiComposite.changePct ?? 0;
    const dir: TradeDirection = copper.changePct <= -0.8 || shChg <= -0.5 ? 'SHORT' : 'LONG';
    const levels = buildExactTwoToOneLevels({
      entryPrice: copper.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 3,
      riskDistanceRaw: copper.price * 0.02,
    });
    const hl = findHeadline([...globalNews, ...cnNews], ['copper', 'china', 'tariff', 'stimulus', 'pmi', 'industrial']);
    const score =
      52 +
      Math.min(28, moveNorm * 14) +
      Math.min(10, countHits(`${globalNewsText} ${cnNewsText}`, ['copper', 'china', 'tariff', 'stimulus']) * 3.5);
    candidates.push({
      sleeve: 'macro_fx_comm',
      score,
      idea: {
        id: 'trade-copper-china',
        title:
          dir === 'SHORT'
            ? `Short Copper Futures on ${copper.changePct.toFixed(2)}% Industrial Sell-Off & Soft China Risk Proxy`
            : `Long Copper Futures on ${copper.changePct >= 0 ? '+' : ''}${copper.changePct.toFixed(2)}% China Industrial Rebound`,
        instrument: 'COMEX Copper Futures',
        ticker: 'HG=F',
        assetClass: 'Commodities',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG (BUY)' : 'SHORT (SELL)',
        quoteUnit: 'price',
        currencyPrefix: '$',
        decimals: 3,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '3–8 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `Copper ($${copper.price.toFixed(3)}/lb, ${copper.changePct >= 0 ? '+' : ''}${copper.changePct.toFixed(2)}% 1D) tracks China domestic growth expectations (10Y CGB ${(cn10?.yield ?? 1.51).toFixed(2)}%, SHCOMP ${shChg >= 0 ? '+' : ''}${shChg.toFixed(2)}%) and USD strength (DXY ${dxyPx.toFixed(2)}).`,
        catalysts: [
          `Industrial Metals Move (Tab 1): HG=F $${copper.price.toFixed(3)}/lb (${copper.changePct >= 0 ? '+' : ''}${copper.changePct.toFixed(2)}% 1D) alongside AUD/USD (${(audUsd?.changePct ?? 0).toFixed(2)}%).`,
          `China Growth Anchor (Tab 4): 10Y CGB ${(cn10?.yield ?? 1.51).toFixed(2)}%, USD/CNY ${cnSpot.toFixed(4)}, SHCOMP ${shChg >= 0 ? '+' : ''}${shChg.toFixed(2)}%.`,
          hl ? `Macro/China News (Tabs 1 & 4): ${hl}` : `Active Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger: `Close ${dir === 'SHORT' ? 'above' : 'below'} $${levels.stopLossPrice.toFixed(3)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'china', label: 'Tab 4: China (CCDC)' },
        ],
        priceSource: prov.commodities?.source || 'Yahoo Finance v8 (COMEX HG=F)',
        priceAsOf: prov.commodities?.asOf || asOfSGT,
      },
    });
  }

  if (dxyFut && dxyFut.price > 0) {
    const moveNorm = Math.abs(dxyChg) / 0.35;
    const dir: TradeDirection = dxyChg >= 0.15 || (ust10Yield >= 4.6 && dxyChg > -0.3) ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: dxyFut.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: dxyFut.price * 0.008,
    });
    const hl = findHeadline(globalNews, ['dollar', 'fed', 'tariff', 'treasury', 'yield', 'ecb', 'boj']);
    const score =
      52 +
      Math.min(26, moveNorm * 13) +
      (['overheating', 'stagflation'].includes(regimeId) ? 5 : 0) +
      Math.min(8, countHits(globalNewsText, ['dollar', 'fed', 'tariff', 'treasury']) * 3);
    candidates.push({
      sleeve: 'macro_fx_comm',
      score,
      idea: {
        id: 'trade-dxy-futures',
        title:
          dir === 'LONG'
            ? `Long US Dollar Index (DXY) on ${dxyChg >= 0 ? '+' : ''}${dxyChg.toFixed(2)}% Rate-Differential Breakout`
            : `Short US Dollar Index (DXY) on ${dxyChg.toFixed(2)}% Real-Yield Pullback`,
        instrument: 'ICE US Dollar Index Futures',
        ticker: 'DX=F',
        assetClass: 'FX',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG USD INDEX' : 'SHORT USD INDEX',
        quoteUnit: 'price',
        currencyPrefix: '',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '3–8 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `DXY (${dxyFut.price.toFixed(2)}, ${dxyChg >= 0 ? '+' : ''}${dxyChg.toFixed(2)}% 1D) reflects elevated US yields (2Y ${ust2Yield.toFixed(2)}% / 10Y ${ust10Yield.toFixed(2)}%) versus G10 peers (EUR/USD ${(eurUsd?.rate ?? 1.07).toFixed(4)}, USD/JPY ¥${(usdJpy?.rate ?? 161).toFixed(2)}).`,
        catalysts: [
          `USD Momentum (Tab 1): DX=F ${dxyFut.price.toFixed(2)} (${dxyChg >= 0 ? '+' : ''}${dxyChg.toFixed(2)}% 1D), AUD/USD (${(audUsd?.changePct ?? 0).toFixed(2)}%), GBP/USD (${(gbpUsd?.changePct ?? 0).toFixed(2)}%).`,
          `US Curve Anchor (Tab 1): 2Y UST ${ust2Yield.toFixed(2)}% · 10Y UST ${ust10Yield.toFixed(2)}% (${ust10Chg >= 0 ? '+' : ''}${ust10Chg.toFixed(1)} bps).`,
          hl ? `Global Wire (Tab 1): ${hl}` : `Active Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger: `Daily close ${dir === 'LONG' ? 'below' : 'above'} ${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.usFutures?.source || 'Yahoo Finance v8 (ICE DX=F)',
        priceAsOf: prov.usFutures?.asOf || asOfSGT,
      },
    });
  }

  // Sharpest G10 FX mover
  const g10Pool = [
    { fx: audUsd, pair: 'AUD/USD', pref: '', dec: 4, risk: 0.011, kws: ['australia', 'rba', 'china', 'copper', 'dollar'] },
    { fx: gbpUsd, pair: 'GBP/USD', pref: '', dec: 4, risk: 0.009, kws: ['uk', 'boe', 'pound', 'inflation', 'dollar'] },
    { fx: usdJpy, pair: 'USD/JPY', pref: '¥', dec: 2, risk: 0.01, kws: ['japan', 'boj', 'yen', 'treasury', 'dollar'] },
    { fx: eurUsd, pair: 'EUR/USD', pref: '', dec: 4, risk: 0.009, kws: ['euro', 'ecb', 'europe', 'tariff', 'dollar'] },
  ].filter((x) => x.fx && x.fx.rate > 0);
  const topG10 = g10Pool.sort((a, b) => Math.abs(b.fx!.changePct) - Math.abs(a.fx!.changePct))[0];
  if (topG10 && topG10.fx) {
    const moveNorm = Math.abs(topG10.fx.changePct) / 0.45;
    const dir: TradeDirection = topG10.fx.changePct >= 0 ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: topG10.fx.rate,
      direction: dir,
      quoteUnit: 'price',
      decimals: topG10.dec,
      riskDistanceRaw: topG10.fx.rate * topG10.risk,
    });
    const hl = findHeadline(globalNews, topG10.kws);
    const score = 51 + Math.min(27, moveNorm * 13.5) + Math.min(8, countHits(globalNewsText, topG10.kws) * 3);
    candidates.push({
      sleeve: 'macro_fx_comm',
      score,
      idea: {
        id: `trade-fx-${topG10.pair.toLowerCase().replace('/', '')}`,
        title: `${dir === 'LONG' ? 'Long' : 'Short'} ${topG10.pair} on ${topG10.fx.changePct >= 0 ? '+' : ''}${topG10.fx.changePct.toFixed(2)}% G10 FX Session Break`,
        instrument: `${topG10.pair} Spot FX`,
        ticker: topG10.pair,
        assetClass: 'FX',
        direction: dir,
        directionLabel: `${dir} ${topG10.pair}`,
        quoteUnit: 'price',
        currencyPrefix: topG10.pref,
        decimals: topG10.dec,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '2–7 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `${topG10.pair} (${topG10.pref}${topG10.fx.rate.toFixed(topG10.dec)}, ${topG10.fx.changePct >= 0 ? '+' : ''}${topG10.fx.changePct.toFixed(2)}% 1D) leads G10 FX volatility alongside DXY (${dxyPx.toFixed(2)}) and UST 10Y (${ust10Yield.toFixed(2)}%).`,
        catalysts: [
          `Lead G10 FX Mover (Tab 1): ${topG10.pair} ${topG10.pref}${topG10.fx.rate.toFixed(topG10.dec)} (${topG10.fx.changePct >= 0 ? '+' : ''}${topG10.fx.changePct.toFixed(2)}% 1D).`,
          `US Rates & USD Anchor (Tab 1): DXY ${dxyPx.toFixed(2)}, UST 10Y ${ust10Yield.toFixed(2)}%.`,
          hl ? `Global Wire (Tab 1): ${hl}` : `Active Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger: `Spot close ${dir === 'LONG' ? 'below' : 'above'} ${topG10.pref}${levels.stopLossPrice.toFixed(topG10.dec)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.globalFx?.source || `Yahoo Finance v8 (${topG10.pair})`,
        priceAsOf: prov.globalFx?.asOf || asOfSGT,
      },
    });
  }

  // ── SLEEVE 2: ASIA SOVEREIGN RATES, EM ASIA FX & ASIAN INDICES ──────────
  if (indo10 && indo10.yield > 0) {
    const moveNorm = Math.abs(indo10.changeBps) / 3.0;
    const dir: TradeDirection = indo10.yield >= 7.8 && indoSpread >= 290 && idSpotChgPct < 0.8 ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: indo10.yield,
      direction: dir,
      quoteUnit: 'yield_pct',
      decimals: 2,
      riskDistanceRaw: 0.14,
    });
    const hl = findHeadline(idNews, ['bi ', 'bank indonesia', 'rupiah', 'sbn', 'indogb', 'srbi', 'bond', 'fiscal', 'ihsg']);
    const score =
      54 +
      Math.min(26, moveNorm * 13) +
      (indoSpread >= 305 ? 7 : 3) +
      Math.min(9, countHits(idNewsText, ['rupiah', 'bank indonesia', 'srbi', 'sbn', 'bond', 'ihsg', 'fiscal']) * 3);
    const indoMoveWord = indo10.changeBps >= 0 ? 'Sell-Off' : 'Rally';
    candidates.push({
      sleeve: 'asia_rates_fx',
      score,
      idea: {
        id: 'trade-indogb-10y',
        title:
          dir === 'LONG'
            ? `Long 10Y IndoGB (${indo10.code}) After ${indo10.changeBps >= 0 ? '+' : ''}${indo10.changeBps.toFixed(1)} bps ${indoMoveWord} to ${indo10.yield.toFixed(2)}% (+${indoSpread} bps vs UST)`
            : `Short 10Y IndoGB (${indo10.code}) on Rupiah Pressure & Sovereign Supply`,
        instrument: `10Y Indonesia Government Bond (${indo10.code})`,
        ticker: `${indo10.code} (10Y)`,
        assetClass: 'EM Asia Rates',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG BOND (YIELD DOWN)' : 'SHORT BOND (YIELD UP)',
        quoteUnit: 'yield_pct',
        currencyPrefix: '',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '1–3 Weeks (Carry + Roll)',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `10Y IndoGB (${indo10.code}) moved ${indo10.changeBps >= 0 ? '+' : ''}${indo10.changeBps.toFixed(1)} bps to ${indo10.yield.toFixed(2)}%, delivering +${indoSpread} bps over 10Y US Treasuries and ~${(indo10.yield - snapshot.indonesia.bonds.cpiInflationYoY).toFixed(2)}% real yield anchored by BI-Rate (${snapshot.indonesia.bonds.biRate.toFixed(2)}%).`,
        catalysts: [
          `PHEI / BI Sovereign Curve (Tab 2): ${indo10.code} ${indo10.yield.toFixed(2)}% (${indo10.changeBps >= 0 ? '+' : ''}${indo10.changeBps.toFixed(1)} bps 1D), BI-Rate ${snapshot.indonesia.bonds.biRate.toFixed(2)}%.`,
          `Rupiah & IHSG (Tab 2): USD/IDR Rp ${idSpot.toLocaleString()} (${idSpotChgPct >= 0 ? '+' : ''}${idSpotChgPct.toFixed(2)}%), IHSG ${snapshot.indonesia.fxAndNdf.ihsgIndex.level.toLocaleString()} (${snapshot.indonesia.fxAndNdf.ihsgIndex.changePct.toFixed(2)}%).`,
          hl ? `Indonesia Local Press (Tab 3): ${hl}` : `US Rates Benchmark (Tab 1): UST 10Y ${ust10Yield.toFixed(2)}%.`,
        ],
        invalidationTrigger: `10Y IndoGB yield closing ${dir === 'LONG' ? 'above' : 'below'} ${levels.stopLossPrice.toFixed(2)}% (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'indonesia', label: 'Tab 2: Indonesia' },
          { tabId: 'indonesiaNews', label: 'Tab 3: ID Local News' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.indoGB?.source || snapshot.indonesia.bonds.yieldSource || 'PHEI Official Evaluated Yield',
        priceAsOf: prov.indoGB?.asOf || snapshot.indonesia.bonds.valuationDate || asOfSGT,
      },
    });
  }

  if (krKospi && krKospi.level > 0 && Math.abs(krKospi.changePct) >= 1.2) {
    const moveNorm = Math.abs(krKospi.changePct) / 1.5;
    const dir: TradeDirection = krKospi.changePct <= -3.5 || krKospi.changePct >= 1.5 ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: krKospi.level,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: krKospi.level * 0.022,
    });
    const hl = findHeadline(krNews, ['kospi', 'bok', 'korea', 'chip', 'samsung', 'hynix', 'won', 'tariff']);
    const score =
      54 +
      Math.min(30, moveNorm * 13) +
      Math.min(8, countHits(krNewsText, ['kospi', 'samsung', 'hynix', 'bok', 'won', 'tariff']) * 3);
    candidates.push({
      sleeve: 'asia_rates_fx',
      score,
      idea: {
        id: 'trade-korea-kospi',
        title:
          dir === 'LONG' && krKospi.changePct < 0
            ? `Tactical Long KOSPI Mean-Reversion After ${krKospi.changePct.toFixed(2)}% Capitulation Drop`
            : `${dir === 'LONG' ? 'Long' : 'Short'} KOSPI Index on ${krKospi.changePct >= 0 ? '+' : ''}${krKospi.changePct.toFixed(2)}% Session Momentum`,
        instrument: 'Korea Composite Stock Price Index (KOSPI)',
        ticker: '^KS11',
        assetClass: 'Equities',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG INDEX' : 'SHORT INDEX',
        quoteUnit: 'price',
        currencyPrefix: '',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '3–8 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `KOSPI moved ${krKospi.changePct >= 0 ? '+' : ''}${krKospi.changePct.toFixed(2)}% to ${krKospi.level.toLocaleString('en-US', { minimumFractionDigits: 2 })} while USD/KRW held at ₩${krSpot.toLocaleString()} (${krSpotChg >= 0 ? '+' : ''}${krSpotChg.toFixed(2)}%) and 10Y KTB printed ${(kr10?.yield ?? 3.65).toFixed(3)}%, creating an asymmetric 2:1 North Asia setup.`,
        catalysts: [
          `Korea Equity Dislocation (Tab 5): KOSPI ${krKospi.level.toLocaleString()} (${krKospi.changePct >= 0 ? '+' : ''}${krKospi.changePct.toFixed(2)}% 1D).`,
          `KRW & KTB Cross-Check (Tab 5): USD/KRW ₩${krSpot.toLocaleString()} (${krSpotChg >= 0 ? '+' : ''}${krSpotChg.toFixed(2)}%), 10Y KTB ${(kr10?.yield ?? 3.65).toFixed(3)}%.`,
          hl ? `Korea Wire (Tab 5): ${hl}` : `BOK Base Rate at ${(snapshot.korea?.bonds.bokBaseRate ?? 2.5).toFixed(2)}%.`,
        ],
        invalidationTrigger: `Close ${dir === 'LONG' ? 'below' : 'above'} ${levels.stopLossPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'korea', label: 'Tab 5: Korea (KOFIA)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.koreaFxEq?.source || 'Yahoo Finance v8 (^KS11) & KOFIA',
        priceAsOf: prov.koreaFxEq?.asOf || asOfSGT,
      },
    });
  }

  if (inSpot > 0 && Math.abs(inSpotChg) >= 0.35) {
    const moveNorm = Math.abs(inSpotChg) / 0.35;
    const dir: TradeDirection = inSpotChg < 0 ? 'SHORT' : 'LONG';
    const levels = buildExactTwoToOneLevels({
      entryPrice: inSpot,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: inSpot * 0.008,
    });
    const hl = findHeadline(inNews, ['rbi', 'rupee', 'india', 'g-sec', 'nifty', 'oil', 'reserve']);
    const score =
      53 +
      Math.min(27, moveNorm * 13) +
      Math.min(8, countHits(inNewsText, ['rupee', 'rbi', 'g-sec', 'nifty', 'inflow']) * 3);
    candidates.push({
      sleeve: 'asia_rates_fx',
      score,
      idea: {
        id: 'trade-usdinr-india',
        title:
          dir === 'SHORT'
            ? `Short USD/INR (Long Rupee) on ${inSpotChg.toFixed(2)}% Rally & G-Sec Inflows`
            : `Long USD/INR on ${inSpotChg >= 0 ? '+' : ''}${inSpotChg.toFixed(2)}% Oil-Import & USD Pressure`,
        instrument: 'USD/INR Interbank Spot (FBIL/RBI Ref)',
        ticker: 'USD/INR',
        assetClass: 'FX',
        direction: dir,
        directionLabel: dir === 'SHORT' ? 'SHORT USD / LONG INR' : 'LONG USD / SHORT INR',
        quoteUnit: 'price',
        currencyPrefix: '₹',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '5–12 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `USD/INR moved ${inSpotChg >= 0 ? '+' : ''}${inSpotChg.toFixed(2)}% to ₹${inSpot.toFixed(2)} alongside 10Y G-Sec at ${(in10?.yield ?? 7.22).toFixed(3)}% (${(in10?.changeBps ?? 0) >= 0 ? '+' : ''}${(in10?.changeBps ?? 0).toFixed(1)} bps) and US$${(snapshot.india?.fxAndEquities.forexReservesUsdBn ?? 717).toFixed(1)}B RBI reserves.`,
        catalysts: [
          `India FX & Reserves (Tab 6): USD/INR ₹${inSpot.toFixed(2)} (${inSpotChg >= 0 ? '+' : ''}${inSpotChg.toFixed(2)}% 1D), FX Reserves US$${(snapshot.india?.fxAndEquities.forexReservesUsdBn ?? 717).toFixed(1)}B.`,
          `G-Sec & Nifty (Tab 6): 10Y G-Sec ${(in10?.yield ?? 7.22).toFixed(3)}%, Nifty 50 ${(snapshot.india?.fxAndEquities.nifty50Index.changePct ?? 0).toFixed(2)}%.`,
          hl ? `India Wire (Tab 6): ${hl}` : `RBI Repo anchored at ${(snapshot.india?.bonds.rbiRepoRate ?? 6.0).toFixed(2)}%.`,
        ],
        invalidationTrigger: `Close ${dir === 'SHORT' ? 'above' : 'below'} ₹${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'india', label: 'Tab 6: India (RBI / CCIL)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.indiaFxEq?.source || 'FBIL Official Ref & Yahoo Finance v8 (INR=X)',
        priceAsOf: prov.indiaFxEq?.asOf || asOfSGT,
      },
    });
  } else if (in10 && in10.yield > 0) {
    const moveNorm = Math.abs(in10.changeBps) / 2.5;
    const dir: TradeDirection = inSpread >= 220 ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: in10.yield,
      direction: dir,
      quoteUnit: 'yield_pct',
      decimals: 3,
      riskDistanceRaw: 0.1,
    });
    candidates.push({
      sleeve: 'asia_rates_fx',
      score: 52 + Math.min(26, moveNorm * 13) + (inSpread >= 230 ? 4 : 0),
      idea: {
        id: 'trade-india-gsec-10y',
        title: `Long 10Y India G-Sec (${in10.yield.toFixed(3)}%) on FAR Index Inflows & +${inSpread} bps Carry`,
        instrument: `10Y India G-Sec (${in10.series})`,
        ticker: in10.code,
        assetClass: 'EM Asia Rates',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG BOND (YIELD DOWN)' : 'SHORT BOND (YIELD UP)',
        quoteUnit: 'yield_pct',
        currencyPrefix: '',
        decimals: 3,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '1–3 Weeks',
        conviction: 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `India's 10Y G-Sec (${in10.yield.toFixed(3)}%, +${inSpread} bps vs UST) pairs high nominal carry with RBI's US$${(snapshot.india?.fxAndEquities.forexReservesUsdBn ?? 717).toFixed(1)}B FX reserve cushion and steady FAR index inflows.`,
        catalysts: [
          `RBI / CCIL Curve (Tab 6): 10Y G-Sec ${in10.yield.toFixed(3)}% (${in10.changeBps >= 0 ? '+' : ''}${in10.changeBps.toFixed(1)} bps 1D).`,
          `Relative Value (Tabs 5–6): Out-yields 10Y KTB (${(kr10?.yield ?? 3.65).toFixed(2)}%) by +${Math.round((in10.yield - (kr10?.yield ?? 3.65)) * 100)} bps.`,
        ],
        invalidationTrigger: `10Y G-Sec yield breaking ${dir === 'LONG' ? 'above' : 'below'} ${levels.stopLossPrice.toFixed(3)}%.`,
        sourceTabs: [
          { tabId: 'india', label: 'Tab 6: India (RBI / CCIL)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.indiaRbi?.source || 'RBI / CCIL / FBIL Official',
        priceAsOf: prov.indiaRbi?.asOf || snapshot.india?.bonds.quotationDate || asOfSGT,
      },
    });
  }

  if (cnSpot > 0) {
    const moveNorm = Math.abs(cnSpotChg) / 0.2;
    const dir: TradeDirection = cnSpotChg >= 0.1 || dxyChg >= 0.3 ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: cnSpot,
      direction: dir,
      quoteUnit: 'price',
      decimals: 4,
      riskDistanceRaw: cnSpot * 0.006,
    });
    const hl = findHeadline(cnNews, ['pboc', 'yuan', 'cny', 'cgb', 'china', 'stimulus', 'lpr', 'tariff']);
    const score = 50 + Math.min(24, moveNorm * 12) + Math.min(8, countHits(cnNewsText, ['pboc', 'yuan', 'lpr', 'stimulus', 'tariff']) * 3);
    candidates.push({
      sleeve: 'asia_rates_fx',
      score,
      idea: {
        id: 'trade-usdcny-china',
        title: `${dir === 'LONG' ? 'Long' : 'Short'} USD/CNY (${cnSpotChg >= 0 ? '+' : ''}${cnSpotChg.toFixed(2)}% 1D) vs 10Y CGB ${(cn10?.yield ?? 1.51).toFixed(2)}%`,
        instrument: 'USD/CNY Onshore Spot (CFETS/PBoC Fix)',
        ticker: 'USD/CNY',
        assetClass: 'FX',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG USD / SHORT CNY' : 'SHORT USD / LONG CNY',
        quoteUnit: 'price',
        currencyPrefix: '¥',
        decimals: 4,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '5–12 Trading Days',
        conviction: 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `USD/CNY moved ${cnSpotChg >= 0 ? '+' : ''}${cnSpotChg.toFixed(2)}% to ¥${cnSpot.toFixed(4)} alongside 10Y CGB at ${(cn10?.yield ?? 1.51).toFixed(2)}%, keeping a deep ${Math.round(((cn10?.yield ?? 1.51) - ust10Yield) * 100)} bps discount vs 10Y US Treasuries.`,
        catalysts: [
          `CCDC & PBoC Anchor (Tab 4): 10Y CGB ${(cn10?.yield ?? 1.51).toFixed(2)}%, PBoC Fix ¥${(snapshot.china?.fxAndEquities.pbocFixing ?? cnSpot).toFixed(4)}.`,
          hl ? `China Wire (Tab 4): ${hl}` : `Bond Connect: ${snapshot.china?.fxAndEquities.northboundBondConnectFlow || 'Active'}.`,
        ],
        invalidationTrigger: `Daily close ${dir === 'LONG' ? 'below' : 'above'} ¥${levels.stopLossPrice.toFixed(4)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'china', label: 'Tab 4: China (CCDC)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.chinaFxEq?.source || 'Yahoo Finance v8 (CNY=X) & PBoC CFETS',
        priceAsOf: prov.chinaFxEq?.asOf || asOfSGT,
      },
    });
  }

  if (thSpot > 0) {
    const moveNorm = Math.abs(thSpotChgPct) / 0.4;
    const dir: TradeDirection = thSpread <= -250 && dxyPx >= 102 && thSpotChgPct >= -0.45 ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: thSpot,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: thSpot * 0.01,
    });
    const hl = findHeadline(thNews, ['bot', 'baht', 'mpc', 'rate', 'set', 'fiscal', 'gdp', 'inflation']);
    const score =
      53 +
      Math.min(26, moveNorm * 13) +
      (thSpread <= -280 ? 6 : 2) +
      Math.min(8, countHits(thNewsText, ['bot', 'baht', 'mpc', 'rate', 'fiscal', 'set']) * 3);
    candidates.push({
      sleeve: 'asia_rates_fx',
      score,
      idea: {
        id: 'trade-usdthb-carry',
        title:
          dir === 'LONG'
            ? `Long USD/THB on Deep ${thSpread} bps BOT-UST Discount (${thSpotChgPct >= 0 ? '+' : ''}${thSpotChgPct.toFixed(2)}% 1D)`
            : `Short USD/THB on Baht Carry & SET Bounce (${thSpotChgPct.toFixed(2)}% 1D)`,
        instrument: 'USD/THB Interbank Spot (1M Fwd Proxy)',
        ticker: 'USD/THB',
        assetClass: 'FX',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG USD / SHORT THB' : 'SHORT USD / LONG THB',
        quoteUnit: 'price',
        currencyPrefix: '฿',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '5–15 Trading Days',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `BOT Policy Rate (${botRate.toFixed(2)}%) and 10Y ThaiGB (${(th10?.yield ?? 1.89).toFixed(2)}%) keep Thailand at a ${thSpread} bps discount to 10Y US Treasuries (${ust10Yield.toFixed(2)}%), framing a 2:1 USD/THB trade.`,
        catalysts: [
          `BOT Monetary Anchor (Tab 8): Official BOT Rate ${botRate.toFixed(2)}%, 10Y ThaiGB ${(th10?.yield ?? 1.89).toFixed(2)}% (${thSpread} bps vs UST 10Y).`,
          `FX & Equities (Tab 8): USD/THB ฿${thSpot.toFixed(2)} (${thSpotChgPct >= 0 ? '+' : ''}${thSpotChgPct.toFixed(2)}%), SET ${(snapshot.thailand?.fxAndFwd.setIndex.level ?? 1450).toLocaleString()}.`,
          hl ? `Thailand Local Press (Tab 9): ${hl}` : `Global Dollar Driver (Tab 1): DXY ${dxyPx.toFixed(2)}.`,
        ],
        invalidationTrigger: `Daily close ${dir === 'LONG' ? 'below' : 'above'} ฿${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'thailand', label: 'Tab 8: Thailand' },
          { tabId: 'thailandNews', label: 'Tab 9: TH Local News' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.thaiFxSet?.source || 'Yahoo Finance v8 (THB=X) & Official BOT Ref',
        priceAsOf: prov.thaiFxSet?.asOf || asOfSGT,
      },
    });
  }

  // ── SLEEVE 3: EQUITIES — TOP-8 FCF/EV & TOP-5 FWD P/E DISLOCATIONS + INDEX FUTURES ──
  const erpBps = spxSummary?.equityRiskPremiumBps ?? 0;
  fcfList.slice(0, 8).forEach((stock, idx) => {
    if (!stock || stock.price <= 0) return;
    const rankNum = idx + 1;
    const moveNorm = Math.abs(stock.changePct) / 1.8;
    const isPullback = stock.changePct <= -1.5;
    const levels = buildExactTwoToOneLevels({
      entryPrice: stock.price,
      direction: 'LONG',
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: stock.price * (Math.abs(stock.changePct) >= 4.0 ? 0.045 : 0.038),
    });
    const energyBonus = stock.sector === 'Energy' && (wti?.price ?? 75) >= 75 ? 4 : 0;
    const pullbackBonus = isPullback
      ? Math.min(12, Math.abs(stock.changePct) * 1.8)
      : stock.changePct >= 1.5
        ? Math.min(8, stock.changePct * 2.0)
        : 0;
    const score =
      Math.max(48, 58 - idx * 1.2) +
      Math.min(22, moveNorm * 10.5) +
      pullbackBonus +
      energyBonus +
      (erpBps <= 15 ? 3 : 0);
    const fcfSpreadVsUst = stock.fcfToEvPct - ust10Yield;
    const hl = findHeadline(eqNews, [stock.ticker.toLowerCase(), stock.company.split(' ')[0].toLowerCase(), stock.sector.toLowerCase()]);
    candidates.push({
      sleeve: 'equities_factor',
      score,
      idea: {
        id: `trade-spx-fcf-${stock.ticker.toLowerCase()}`,
        title: isPullback
          ? `Long ${stock.ticker} (${stock.company}) — Buy ${stock.changePct.toFixed(2)}% Pullback in #${rankNum} S&P 500 FCF/EV Leader (${stock.fcfToEvPct.toFixed(2)}%)`
          : `Long ${stock.ticker} (${stock.company}) — #${rankNum} S&P 500 FCF/EV Cash-Yield Leader (${stock.fcfToEvPct.toFixed(2)}%)`,
        instrument: `${stock.company} (${stock.sector})`,
        ticker: stock.ticker,
        assetClass: 'Equities',
        direction: 'LONG',
        directionLabel: 'LONG EQUITY',
        quoteUnit: 'price',
        currencyPrefix: '$',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '1–3 Weeks (Factor Swing)',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: isPullback
          ? `Following a ${stock.changePct.toFixed(2)}% daily pullback to $${stock.price.toFixed(2)}, ${stock.ticker} (#${rankNum} S&P 500 FCF/EV at ${stock.fcfToEvPct.toFixed(2)}%, +${fcfSpreadVsUst.toFixed(2)}% over UST 10Y) offers an asymmetric 2:1 cash-flow mean-reversion entry.`
          : `With headline S&P 500 ERP compressed at ${erpBps} bps vs 10Y UST (${ust10Yield.toFixed(2)}%), ${stock.ticker} delivers ${stock.fcfToEvPct.toFixed(2)}% FCF/EV (+${fcfSpreadVsUst.toFixed(2)}% spread over Treasuries) on a clean 2:1 swing frame.`,
        catalysts: [
          `S&P 500 Factor Screen (Tab 7): #${rankNum} FCF/EV ${stock.fcfToEvPct.toFixed(2)}% · 1D Move ${stock.changePct >= 0 ? '+' : ''}${stock.changePct.toFixed(2)}% · TTM FCF $${stock.fcfTtmBn.toFixed(2)}B.`,
          `Index Valuation (Tab 7): S&P 500 ${(spxSummary?.spxLevel ?? 7000).toLocaleString()} · Fwd P/E ${(spxSummary?.spxForwardPe ?? 21).toFixed(1)}x · ERP ${erpBps} bps.`,
          hl ? `US Equities Wire (Tab 7): ${hl}` : `Macro Tailwind (Tab 10): ${primaryRegime.name} favors short-duration cash-flow compounders.`,
        ],
        invalidationTrigger: `Close below $${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}) breaking near-term support.`,
        sourceTabs: [
          { tabId: 'equities', label: 'Tab 7: US Equities (S&P 500)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.usEquities?.source || 'Yahoo Finance v8 + S&P 500 Factor Screen',
        priceAsOf: prov.usEquities?.asOf || snapshot.equities?.asOfDate || asOfSGT,
      },
    });
  });

  const fcfTickers = new Set(fcfList.slice(0, 8).map((s) => s.ticker.toUpperCase()));
  peList.slice(0, 5).forEach((stock, idx) => {
    if (!stock || stock.price <= 0 || fcfTickers.has(stock.ticker.toUpperCase())) return;
    const rankNum = idx + 1;
    const moveNorm = Math.abs(stock.changePct) / 1.8;
    const levels = buildExactTwoToOneLevels({
      entryPrice: stock.price,
      direction: 'LONG',
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: stock.price * 0.038,
    });
    const score =
      Math.max(47, 56 - idx * 1.2) +
      Math.min(22, moveNorm * 10.5) +
      (stock.changePct <= -1.2 ? Math.min(10, Math.abs(stock.changePct) * 1.6) : 0);
    candidates.push({
      sleeve: 'equities_factor',
      score,
      idea: {
        id: `trade-spx-pe-${stock.ticker.toLowerCase()}`,
        title: `Long ${stock.ticker} (${stock.company}) — #${rankNum} S&P 500 Deep-Value (${stock.forwardPe.toFixed(2)}x Fwd P/E · ${stock.changePct >= 0 ? '+' : ''}${stock.changePct.toFixed(2)}% 1D)`,
        instrument: `${stock.company} (${stock.sector})`,
        ticker: stock.ticker,
        assetClass: 'Equities',
        direction: 'LONG',
        directionLabel: 'LONG EQUITY',
        quoteUnit: 'price',
        currencyPrefix: '$',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '2–4 Weeks (Value Re-Rating)',
        conviction: score >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `${stock.ticker} trades at ${stock.forwardPe.toFixed(2)}x Forward P/E (${(100 / stock.forwardPe).toFixed(1)}% forward earnings yield) after a ${stock.changePct >= 0 ? '+' : ''}${stock.changePct.toFixed(2)}% session move to $${stock.price.toFixed(2)}.`,
        catalysts: [
          `S&P 500 Value Screen (Tab 7): #${rankNum} lowest Fwd P/E at ${stock.forwardPe.toFixed(2)}x (${stock.changePct >= 0 ? '+' : ''}${stock.changePct.toFixed(2)}% 1D).`,
          `Rate Buffer (Tabs 1 & 7): Forward earnings yield ${(100 / stock.forwardPe).toFixed(1)}% vs UST 10Y ${ust10Yield.toFixed(2)}%.`,
        ],
        invalidationTrigger: `Close below $${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'equities', label: 'Tab 7: US Equities (S&P 500)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.usEquities?.source || 'Yahoo Finance v8 + S&P 500 Factor Screen',
        priceAsOf: prov.usEquities?.asOf || asOfSGT,
      },
    });
  });

  const idxPool = [
    { fut: esFut, sym: 'ES=F', inst: 'CME E-Mini S&P 500 Futures', risk: 0.015 },
    { fut: nqFut, sym: 'NQ=F', inst: 'CME E-Mini Nasdaq-100 Futures', risk: 0.018 },
    { fut: rtyFut, sym: 'RTY=F', inst: 'CME E-Mini Russell 2000 Futures', risk: 0.02 },
  ].filter((x) => x.fut && x.fut.price > 0);
  const topIdx = idxPool.sort((a, b) => Math.abs(b.fut!.changePct) - Math.abs(a.fut!.changePct))[0];
  if (topIdx && topIdx.fut) {
    const moveNorm = Math.abs(topIdx.fut.changePct) / 0.9;
    const dir: TradeDirection =
      topIdx.fut.changePct >= 1.0
        ? 'LONG'
        : topIdx.fut.changePct <= -0.8 || (['stagflation', 'overheating'].includes(regimeId) && erpBps < -10)
          ? 'SHORT'
          : 'LONG';
    const levels = buildExactTwoToOneLevels({
      entryPrice: topIdx.fut.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: topIdx.fut.price * topIdx.risk,
    });
    const eqNewsText = eqNews.slice(0, 6).map((n) => n.headline).join(' ').toLowerCase();
    const ixHl = findHeadline([...globalNews, ...eqNews], ['nasdaq', 's&p', 'stocks', 'equit', 'ai', 'tech', 'rally']);
    const ixScore =
      54 +
      Math.min(32, moveNorm * 14) +
      Math.min(12, countHits(`${globalNewsText} ${eqNewsText}`, ['nasdaq', 's&p', 'ai', 'tech', 'rally', 'stocks']) * 4);
    candidates.push({
      sleeve: 'equities_factor',
      score: ixScore,
      idea: {
        id: `trade-idx-${topIdx.sym.toLowerCase().replace('=f', '')}`,
        title:
          dir === 'LONG' && topIdx.fut.changePct >= 1.0
            ? `Long ${topIdx.inst} (${topIdx.sym}) on ${topIdx.fut.changePct >= 0 ? '+' : ''}${topIdx.fut.changePct.toFixed(2)}% Breakout Momentum & Breadth Surge`
            : `Tactical ${dir === 'SHORT' ? 'Short' : 'Long'} ${topIdx.inst} (${topIdx.fut.changePct >= 0 ? '+' : ''}${topIdx.fut.changePct.toFixed(2)}% 1D)`,
        instrument: topIdx.inst,
        ticker: topIdx.sym,
        assetClass: 'Equities',
        direction: dir,
        directionLabel: dir === 'SHORT' ? 'SHORT INDEX FUTURES' : 'LONG INDEX FUTURES',
        quoteUnit: 'price',
        currencyPrefix: '',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '2–5 Trading Days',
        conviction: ixScore >= 76 ? 'High' : 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'LONG' && topIdx.fut.changePct >= 1.0
            ? `${topIdx.sym} surged ${topIdx.fut.changePct >= 0 ? '+' : ''}${topIdx.fut.changePct.toFixed(2)}% to ${topIdx.fut.price.toLocaleString('en-US', { minimumFractionDigits: 2 })} alongside firmer breadth and softer DXY (${dxyChg >= 0 ? '+' : ''}${dxyChg.toFixed(2)}%), framing a crisp 2:1 momentum continuation trade.`
            : `${topIdx.sym} (${topIdx.fut.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}, ${topIdx.fut.changePct >= 0 ? '+' : ''}${topIdx.fut.changePct.toFixed(2)}% 1D) reflects live US equity-rate repricing against UST 10Y (${ust10Yield.toFixed(2)}%) and S&P 500 ERP (${erpBps} bps).`,
        catalysts: [
          `Lead US Index Mover (Tab 1): ${topIdx.sym} ${topIdx.fut.price.toFixed(2)} (${topIdx.fut.changePct >= 0 ? '+' : ''}${topIdx.fut.changePct.toFixed(2)}% 1D).`,
          `Valuation Anchor (Tab 7): S&P 500 Fwd P/E ${(spxSummary?.spxForwardPe ?? 21.0).toFixed(1)}x vs UST 10Y ${ust10Yield.toFixed(2)}%.`,
          ixHl ? `Breaking Wire (Tabs 1 & 7): ${ixHl}` : `Active Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger: `Break ${dir === 'SHORT' ? 'above' : 'below'} ${levels.stopLossPrice.toFixed(2)} (${levels.riskMoveLabel}).`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'equities', label: 'Tab 7: US Equities (S&P 500)' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.usFutures?.source || `Yahoo Finance v8 (${topIdx.sym})`,
        priceAsOf: prov.usFutures?.asOf || asOfSGT,
      },
    });
  }

  // Pick top 1 from each distinct sleeve so the Top 3 are diversified across Global Macro/FX/Commodities, Asia Rates/EM FX/Indices, and US Equities
  const pickBest = (sleeve: ScoredCandidate['sleeve']) =>
    candidates
      .filter((c) => c.sleeve === sleeve)
      .sort((a, b) => b.score - a.score)[0];

  const selected: ScoredCandidate[] = [];
  const s1 = pickBest('macro_fx_comm');
  const s2 = pickBest('asia_rates_fx');
  const s3 = pickBest('equities_factor');
  if (s1) selected.push(s1);
  if (s2) selected.push(s2);
  if (s3) selected.push(s3);

  for (const cand of [...candidates].sort((a, b) => b.score - a.score)) {
    if (selected.length >= 3) break;
    if (!selected.some((x) => x.idea.id === cand.idea.id)) {
      selected.push(cand);
    }
  }

  selected.sort((a, b) => b.score - a.score);

  const trades: DailyTradeIdea[] = selected.slice(0, 3).map((item, idx) => ({
    ...item.idea,
    rank: (idx + 1) as 1 | 2 | 3,
  }));

  const tickerList = trades.map((t) => `${t.direction} ${t.ticker}`).join(' · ');

  return {
    asOfSGT,
    activeRegimeName: primaryRegime.name,
    activeRegimeFitPct: regime.primary.matchPct,
    aiGenerated: false,
    modelLabel: 'DYNAMIC 10-TAB QUANT ENGINE',
    deskSummary: `Dynamically scanned across ${candidates.length} live instruments from Tabs 1–10 under the active ${primaryRegime.name} regime (${regime.primary.matchPct}% fit, ${regime.primary.alignedCount}/5 macro pillars aligned), ranking 24-hour price/yield dislocations, breaking headlines, and valuation/carry spreads. Today's Top 3 setups (${tickerList}) each lock an exact 2.00:1 PnL-to-Stop-Loss payoff ratio.`,
    trades,
    tenTabAudit: buildTenTabAudit(snapshot),
  };
}
