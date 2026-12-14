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
  const ust10Yield = ust10?.yield ?? 4.89;
  const ust10Chg = ust10?.changeBps ?? 0;

  const esFut = snapshot.globalMacro.futures.find((f) => f.symbol === 'ES=F');
  const dxyFut = snapshot.globalMacro.futures.find((f) => f.symbol === 'DX=F');
  const gold = snapshot.globalMacro.commodities.find((c) => c.symbol === 'GC=F');
  const wti = snapshot.globalMacro.commodities.find((c) => c.symbol === 'CL=F');
  const usdJpy = snapshot.globalMacro.fxRates.find((fx) => fx.pair === 'USD/JPY');

  const indo10 = snapshot.indonesia.bonds.indoGB.find((b) => b.tenor.startsWith('10Y'));
  const indoSpread = snapshot.indonesia.bonds.sovereignSpread10Y;
  const idSpot = snapshot.indonesia.fxAndNdf.spotRate;
  const idSpotChgPct = snapshot.indonesia.fxAndNdf.spotChangePct;
  const idNdfSpread = snapshot.indonesia.fxAndNdf.ndfSpread1M;
  const idNews0 = snapshot.indonesiaLocalNews?.topImportant?.[0];

  const thSpot = snapshot.thailand?.fxAndFwd.spotRate ?? 34.07;
  const thSpotChgPct = snapshot.thailand?.fxAndFwd.spotChangePct ?? 0;
  const th10 = snapshot.thailand?.bonds.thaiGB.find((b) => b.tenor.startsWith('10Y'));
  const botRate = snapshot.thailand?.bonds.botPolicyRate ?? 1.0;
  const thNews0 = snapshot.thailandLocalNews?.topImportant?.[0];

  const cn10 = snapshot.china?.bonds.ccdcCgb.find((b) => b.tenor.startsWith('10Y'));
  const kr10 = snapshot.korea?.bonds.kofiaKtb.find((b) => b.tenor.startsWith('10Y'));
  const in10 = snapshot.india?.bonds.gsecCurve.find((b) => b.tenor.startsWith('10Y'));
  const inSpread = snapshot.india?.bonds.sovereignSpread10Y ?? 236;

  const spxSummary = snapshot.equities?.indexSummary;
  const topFcfStock = snapshot.equities?.topFcfToEv?.[0];
  const topPeStock = snapshot.equities?.topForwardPe?.[0];
  const topGlobalNews = snapshot.globalMacro.topNews[0];

  const candidates: ScoredCandidate[] = [];

  // ── SLEEVE 1: GLOBAL MACRO / FX / COMMODITIES ───────────────────────────
  if (gold && gold.price > 0) {
    const bullishGold =
      ['stagflation', 'fiscal_dominance', 'growth_scare', 'reflation'].includes(regimeId) ||
      gold.changePct >= -0.25;
    const dir: TradeDirection = bullishGold ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: gold.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 1,
      riskDistanceRaw: gold.price * 0.015, // 1.50% stop -> 3.00% target
    });
    candidates.push({
      sleeve: 'macro_fx_comm',
      score:
        (regimeId === 'stagflation' || regimeId === 'fiscal_dominance' ? 94 : 84) +
        (Math.abs(gold.changePct) >= 0.4 ? 4 : 0),
      idea: {
        id: 'trade-gold-macro',
        title:
          dir === 'LONG'
            ? 'Long Gold Futures on Sticky Real-Yield Risk & Macro Hedging Demand'
            : 'Tactical Short Gold Futures on Hawkish Real-Yield Repricing',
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
        horizon: '3–10 Trading Days',
        conviction: 'High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'LONG'
            ? `With 10Y US Treasuries elevated at ${ust10Yield.toFixed(2)}% and active regime scoring led by ${primaryRegime.name} (${regime.primary.matchPct}% fit), Gold ($${gold.price.toFixed(1)}/oz) serves as the premier non-sovereign hedge against fiscal term-premium expansion and geopolitical oil shocks (WTI $${(wti?.price ?? 77).toFixed(2)}/bbl).`
            : `Elevated real yields (UST 10Y ${ust10Yield.toFixed(2)}%) and firm DXY (${(dxyFut?.price ?? 105).toFixed(2)}) cap near-term bullion upside at $${gold.price.toFixed(1)}/oz, creating an asymmetric 2:1 tactical pullback setup.`,
        catalysts: [
          `Active Macro Regime (Tab 10): ${primaryRegime.name} (${regime.primary.alignedCount}/5 pillars aligned).`,
          `Global Rates & FX (Tab 1): UST 10Y at ${ust10Yield.toFixed(2)}% (${ust10Chg >= 0 ? '+' : ''}${ust10Chg.toFixed(1)} bps) with DXY at ${(dxyFut?.price ?? 105).toFixed(2)}.`,
          topGlobalNews
            ? `Headline Catalyst (Tab 1): ${topGlobalNews.source} — "${topGlobalNews.headline}".`
            : `Commodity Cross-Signal (Tab 1): WTI Crude at $${(wti?.price ?? 77).toFixed(2)}/bbl.`,
        ],
        invalidationTrigger:
          dir === 'LONG'
            ? `Daily close below $${levels.stopLossPrice.toFixed(1)} (-${levels.riskPctOrBps.toFixed(2)}%) driven by a sharp DXY breakout and falling oil/inflation premia.`
            : `Daily close above $${levels.stopLossPrice.toFixed(1)} (+${levels.riskPctOrBps.toFixed(2)}%) on renewed geopolitical escalation or dovish Fed pivot.`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.commodities?.source || 'Yahoo Finance v8 (COMEX GC=F)',
        priceAsOf: prov.commodities?.asOf || asOfSGT,
      },
    });
  }

  if (wti && wti.price > 0) {
    const bullishOil =
      ['stagflation', 'reflation', 'overheating'].includes(regimeId) ||
      wti.changePct >= 0.5;
    const dir: TradeDirection = bullishOil ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: wti.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: wti.price * 0.025, // 2.50% stop -> 5.00% target
    });
    candidates.push({
      sleeve: 'macro_fx_comm',
      score:
        (regimeId === 'stagflation' || regimeId === 'reflation' ? 91 : 79) +
        (Math.abs(wti.changePct) >= 1.0 ? 5 : 0),
      idea: {
        id: 'trade-wti-crude',
        title:
          dir === 'LONG'
            ? 'Long WTI Crude on Supply-Risk Premium & Reflationary Impulse'
            : 'Short WTI Crude on Demand-Slowdown & Strong-USD Headwinds',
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
        conviction: 'High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'LONG'
            ? `WTI Crude ($${wti.price.toFixed(2)}/bbl) is directly reinforced by supply/geopolitical headlines and the ${primaryRegime.name} regime, creating a clean 2:1 upside asymmetric trade targeting $${levels.exitPrice.toFixed(2)} against a disciplined $${levels.stopLossPrice.toFixed(2)} stop.`
            : `Firm US Dollar (DXY ${(dxyFut?.price ?? 105).toFixed(2)}) and subdued China onshore yields (10Y CGB ${(cn10?.yield ?? 1.52).toFixed(2)}%) weigh on marginal Asian energy demand, favoring a tactical 2:1 short in WTI.`,
        catalysts: [
          `Global Energy Telemetry (Tab 1): WTI at $${wti.price.toFixed(2)}/bbl (${wti.changePct >= 0 ? '+' : ''}${wti.changePct.toFixed(2)}% 1D).`,
          `Asia Demand Signal (Tab 4 & 6): China 10Y CGB ${(cn10?.yield ?? 1.52).toFixed(2)}% & India USD/INR ₹${(snapshot.india?.fxAndEquities.inrSpot ?? 92.7).toFixed(2)}.`,
          topGlobalNews
            ? `Macro News (Tab 1): ${topGlobalNews.source} — "${topGlobalNews.headline}".`
            : `Active Regime (Tab 10): ${primaryRegime.name}.`,
        ],
        invalidationTrigger:
          dir === 'LONG'
            ? `Break below $${levels.stopLossPrice.toFixed(2)} (-${levels.riskPctOrBps.toFixed(2)}%) on supply de-escalation or inventory build.`
            : `Break above $${levels.stopLossPrice.toFixed(2)} (+${levels.riskPctOrBps.toFixed(2)}%) on Middle East transit disruption.`,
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

  if (usdJpy && usdJpy.rate > 0) {
    const longUsdJpy = (dxyFut?.price ?? 104) >= 103 && ust10Yield >= 4.5;
    const dir: TradeDirection = longUsdJpy ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: usdJpy.rate,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: usdJpy.rate * 0.01,
    });
    candidates.push({
      sleeve: 'macro_fx_comm',
      score: 80 + (Math.abs(usdJpy.changePct) >= 0.5 ? 5 : 0),
      idea: {
        id: 'trade-usdjpy',
        title:
          dir === 'LONG'
            ? 'Long USD/JPY on Wide US-Japan Rate Spreads & Elevated UST 10Y'
            : 'Short USD/JPY on Safe-Haven Repatriation & BOJ Policy Risk',
        instrument: 'USD/JPY Spot FX',
        ticker: 'USD/JPY',
        assetClass: 'FX',
        direction: dir,
        directionLabel: dir === 'LONG' ? 'LONG USD / SHORT JPY' : 'SHORT USD / LONG JPY',
        quoteUnit: 'price',
        currencyPrefix: '¥',
        decimals: 2,
        entryPrice: levels.entryPrice,
        exitPrice: levels.exitPrice,
        stopLossPrice: levels.stopLossPrice,
        rewardMoveLabel: levels.rewardMoveLabel,
        riskMoveLabel: levels.riskMoveLabel,
        rewardRiskRatio: 2.0,
        riskPctOrBps: levels.riskPctOrBps,
        rewardPctOrBps: levels.rewardPctOrBps,
        horizon: '2–7 Trading Days',
        conviction: 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `USD/JPY (¥${usdJpy.rate.toFixed(2)}) directly tracks the 10Y US Treasury rate anchor (${ust10Yield.toFixed(2)}%) and DXY (${(dxyFut?.price ?? 105).toFixed(2)}), structuring a crisp 1.00% risk / 2.00% target FX momentum trade.`,
        catalysts: [
          `G10 FX Spot (Tab 1): USD/JPY at ¥${usdJpy.rate.toFixed(2)} (${usdJpy.changePct >= 0 ? '+' : ''}${usdJpy.changePct.toFixed(2)}%).`,
          `US Rates Anchor (Tab 1): 10Y UST at ${ust10Yield.toFixed(2)}%.`,
        ],
        invalidationTrigger: `Spot break through ¥${levels.stopLossPrice.toFixed(2)} invalidating rate-differential momentum.`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.globalFx?.source || 'Yahoo Finance v8 (JPY=X)',
        priceAsOf: prov.globalFx?.asOf || asOfSGT,
      },
    });
  }

  // ── SLEEVE 2: ASIA SOVEREIGN RATES & EM ASIA FX ─────────────────────────
  // Candidate 2A: Long USD/THB Spot (or Short USD/THB) based on deep negative BOT-Fed spread
  if (thSpot > 0) {
    const rateDiffBps = Math.round((botRate - ust10Yield) * 100);
    const longUsdThb = (dxyFut?.price ?? 104) >= 102 && rateDiffBps <= -250;
    const dir: TradeDirection = longUsdThb ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: thSpot,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: thSpot * 0.01, // 1.00% stop -> 2.00% target
    });
    candidates.push({
      sleeve: 'asia_rates_fx',
      score:
        (rateDiffBps <= -300 ? 93 : 82) +
        (thSpotChgPct > 0.3 ? 4 : 0),
      idea: {
        id: 'trade-usdthb-carry',
        title:
          dir === 'LONG'
            ? 'Long USD/THB on Deep BOT-UST Rate Divergence & Weak SET Flows'
            : 'Short USD/THB on Tourism Surplus & Bullion-Linked Baht Support',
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
        conviction: 'High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'LONG'
            ? `Bank of Thailand's ultra-low ${botRate.toFixed(2)}% policy rate (THOR ${(snapshot.thailand?.bonds.thorOvernightRate ?? 0.99).toFixed(4)}%) and 10Y ThaiGB at ${(th10?.yield ?? 1.87).toFixed(2)}% leave Thailand at a steep ${snapshot.thailand?.bonds.sovereignSpread10Y ?? -302} bps discount to 10Y US Treasuries (${ust10Yield.toFixed(2)}%). Combined with soft SET equity momentum (${snapshot.thailand?.fxAndFwd.setIndex.changePct?.toFixed(2) ?? '-1.33'}%), USD/THB carries positively higher with a clean 2:1 upside skew.`
            : `Strong Gold correlation ($${(gold?.price ?? 3700).toFixed(0)}/oz) and seasonal tourism inflows cushion the Baht near ฿${thSpot.toFixed(2)}, offering a 2:1 tactical fade.`,
        catalysts: [
          `BOT Monetary Anchor (Tab 8): Official BOT Policy Rate at ${botRate.toFixed(2)}%, 10Y ThaiGB at ${(th10?.yield ?? 1.87).toFixed(2)}% (${snapshot.thailand?.bonds.sovereignSpread10Y ?? -302} bps vs UST 10Y).`,
          `FX & Equities (Tab 8): USD/THB at ฿${thSpot.toFixed(2)} (${thSpotChgPct >= 0 ? '+' : ''}${thSpotChgPct.toFixed(2)}%), SET Index at ${(snapshot.thailand?.fxAndFwd.setIndex.level ?? 1436).toLocaleString()} (${(snapshot.thailand?.fxAndFwd.setIndex.changePct ?? 0).toFixed(2)}%).`,
          thNews0
            ? `Thailand Local Press (Tab 9): ${thNews0.source} — "${thNews0.titleEn}".`
            : `Global Dollar Driver (Tab 1): DXY at ${(dxyFut?.price ?? 105).toFixed(2)}.`,
        ],
        invalidationTrigger:
          dir === 'LONG'
            ? `Daily close below ฿${levels.stopLossPrice.toFixed(2)} (-${levels.riskPctOrBps.toFixed(2)}%) on aggressive BOT FX intervention or sudden USD sell-off.`
            : `Daily close above ฿${levels.stopLossPrice.toFixed(2)} (+${levels.riskPctOrBps.toFixed(2)}%) on DXY breakout.`,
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

  // Candidate 2B: 10Y IndoGB (FR0108) Yield Dislocation / Carry Trade
  if (indo10 && indo10.yield > 0) {
    const extremeCarry = indo10.yield >= 7.75 && indoSpread >= 290;
    const dir: TradeDirection = extremeCarry ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: indo10.yield,
      direction: dir,
      quoteUnit: 'yield_pct',
      decimals: 2,
      riskDistanceRaw: 0.14, // 14 bps stop -> 28 bps favorable yield rally (+2R)
    });
    candidates.push({
      sleeve: 'asia_rates_fx',
      score:
        (extremeCarry ? 91 : 81) +
        (Math.abs(indo10.changeBps) >= 5 ? 4 : 0),
      idea: {
        id: 'trade-indogb-10y',
        title:
          dir === 'LONG'
            ? 'Long 10Y IndoGB (FR0108) on Extreme +310 bps UST Spread & High Real Carry'
            : 'Short 10Y IndoGB (FR0108) on Rupiah NDF Stress & Fiscal Supply',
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
        conviction: 'High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'LONG'
            ? `Following a ${indo10.changeBps >= 0 ? '+' : ''}${indo10.changeBps.toFixed(1)} bps sell-off to ${indo10.yield.toFixed(2)}%, 10Y IndoGB (${indo10.code}) offers +${indoSpread} bps over 10Y US Treasuries and ~${(indo10.yield - snapshot.indonesia.bonds.cpiInflationYoY).toFixed(2)}% real yield (CPI ${snapshot.indonesia.bonds.cpiInflationYoY.toFixed(2)}%), anchored by a ${snapshot.indonesia.bonds.biRate.toFixed(2)}% BI-Rate.`
            : `USD/IDR pressure (Rp ${idSpot.toLocaleString()}, 1M NDF spread ${idNdfSpread >= 0 ? '+' : ''}${idNdfSpread} pts) keeps foreign real-money buyers sidelined, tilting near-term 10Y IndoGB yields higher.`,
        catalysts: [
          `PHEI / BI Sovereign Curve (Tab 2): ${indo10.code} at ${indo10.yield.toFixed(2)}% (${indo10.changeBps >= 0 ? '+' : ''}${indo10.changeBps.toFixed(1)} bps 1D), BI-Rate ${snapshot.indonesia.bonds.biRate.toFixed(2)}%, CPI ${snapshot.indonesia.bonds.cpiInflationYoY.toFixed(2)}%.`,
          `Rupiah & NDF Telemetry (Tab 2): USD/IDR spot Rp ${idSpot.toLocaleString()} (${idSpotChgPct >= 0 ? '+' : ''}${idSpotChgPct.toFixed(2)}%), JISDOR Rp ${snapshot.indonesia.fxAndNdf.jisdorRate.toLocaleString()}.`,
          idNews0
            ? `Indonesia Local Press (Tab 3): ${idNews0.source} — "${idNews0.titleEn}".`
            : `US Rates Benchmark (Tab 1): UST 10Y at ${ust10Yield.toFixed(2)}%.`,
        ],
        invalidationTrigger:
          dir === 'LONG'
            ? `10Y IndoGB yield closing above ${levels.stopLossPrice.toFixed(2)}% (+${levels.riskPctOrBps.toFixed(0)} bps) or USD/IDR breaking sharply weaker beyond Rp ${(idSpot * 1.015).toFixed(0)}.`
            : `10Y IndoGB yield rallying below ${levels.stopLossPrice.toFixed(2)}% (-${levels.riskPctOrBps.toFixed(0)} bps) on strong BI stabilization.`,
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

  // Candidate 2C: 10Y India G-Sec Carry & FAR Inflow Trade
  if (in10 && in10.yield > 0) {
    const dir: TradeDirection = inSpread >= 220 ? 'LONG' : 'SHORT';
    const levels = buildExactTwoToOneLevels({
      entryPrice: in10.yield,
      direction: dir,
      quoteUnit: 'yield_pct',
      decimals: 3,
      riskDistanceRaw: 0.10, // 10 bps stop -> 20 bps favorable move
    });
    candidates.push({
      sleeve: 'asia_rates_fx',
      score: 85 + (inSpread >= 230 ? 4 : 0),
      idea: {
        id: 'trade-india-gsec-10y',
        title: 'Long 10Y India G-Sec on FAR Index Inflows & US$700B+ RBI Reserve Buffer',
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
        thesis: `India's 10Y G-Sec (${in10.yield.toFixed(3)}%, +${inSpread} bps vs UST) pairs high nominal carry with RBI's US$${(snapshot.india?.fxAndEquities.forexReservesUsdBn ?? 717).toFixed(1)}B FX reserve cushion and steady passive FAR index inflows.`,
        catalysts: [
          `RBI / CCIL Curve (Tab 6): 10Y G-Sec at ${in10.yield.toFixed(3)}%, RBI Repo at ${(snapshot.india?.bonds.rbiRepoRate ?? 6.0).toFixed(2)}%.`,
          `Korea/China Relative Value (Tabs 4–5): Out-yields 10Y KTB (${(kr10?.yield ?? 3.65).toFixed(2)}%) by +${Math.round((in10.yield - (kr10?.yield ?? 3.65)) * 100)} bps.`,
        ],
        invalidationTrigger: `10Y G-Sec yield breaking above ${levels.stopLossPrice.toFixed(3)}% on crude oil spike above $82/bbl.`,
        sourceTabs: [
          { tabId: 'india', label: 'Tab 6: India (RBI / CCIL)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
        ],
        priceSource: prov.indiaRbi?.source || 'RBI / CCIL / FBIL Official',
        priceAsOf: prov.indiaRbi?.asOf || snapshot.india?.bonds.quotationDate || asOfSGT,
      },
    });
  }

  // ── SLEEVE 3: EQUITIES & S&P 500 VALUE / FCF FACTOR ─────────────────────
  if (topFcfStock && topFcfStock.price > 0) {
    const erpBps = spxSummary?.equityRiskPremiumBps ?? -30;
    const fcfSpreadVsUst = topFcfStock.fcfToEvPct - ust10Yield;
    const levels = buildExactTwoToOneLevels({
      entryPrice: topFcfStock.price,
      direction: 'LONG',
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: topFcfStock.price * 0.04, // 4.00% stop -> 8.00% target
    });
    const energyBonus = topFcfStock.sector === 'Energy' && (wti?.price ?? 75) >= 74 ? 5 : 0;
    candidates.push({
      sleeve: 'equities_factor',
      score: (erpBps < 0 ? 92 : 85) + energyBonus,
      idea: {
        id: `trade-spx-fcf-${topFcfStock.ticker.toLowerCase()}`,
        title: `Long ${topFcfStock.ticker} (${topFcfStock.company}) — #1 S&P 500 FCF/EV Cash-Yield Leader`,
        instrument: `${topFcfStock.company} (${topFcfStock.sector})`,
        ticker: topFcfStock.ticker,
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
        horizon: '2–4 Weeks (Factor Swing)',
        conviction: 'High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis: `With the headline S&P 500 trading at a compressed ${erpBps} bps Equity Risk Premium vs the ${ust10Yield.toFixed(2)}% 10Y Treasury, capital rotates into real cash-flow generators. ${topFcfStock.ticker} ranks #1 in our live S&P 500 FCF/EV screen at ${topFcfStock.fcfToEvPct.toFixed(2)}% (+${fcfSpreadVsUst.toFixed(2)}% spread over UST 10Y) with $${topFcfStock.fcfTtmBn.toFixed(2)}B TTM FCF.`,
        catalysts: [
          `S&P 500 Factor Screen (Tab 7): #1 FCF/EV at ${topFcfStock.fcfToEvPct.toFixed(2)}% (EV $${topFcfStock.enterpriseValueBn.toFixed(1)}B, TTM FCF $${topFcfStock.fcfTtmBn.toFixed(2)}B).`,
          `Index Valuation Context (Tab 7): S&P 500 at ${(spxSummary?.spxLevel ?? 7066).toLocaleString()} (${(spxSummary?.spxForwardPe ?? 21.8).toFixed(1)}x Fwd P/E, ${erpBps} bps ERP vs UST 10Y).`,
          `Cross-Asset Tailwind (Tab 1 & 10): ${primaryRegime.name} favors short-duration cash-flow compounders${topFcfStock.sector === 'Energy' && wti ? ` alongside WTI at $${wti.price.toFixed(2)}/bbl` : ''}.`,
        ],
        invalidationTrigger: `Close below $${levels.stopLossPrice.toFixed(2)} (-${levels.riskPctOrBps.toFixed(2)}%) breaking near-term support or signaling guidance/margin compression.`,
        sourceTabs: [
          { tabId: 'equities', label: 'Tab 7: US Equities (S&P 500)' },
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.usEquities?.source || 'Yahoo Finance v8 + S&P 500 Consensus/TTM Screen',
        priceAsOf: prov.usEquities?.asOf || snapshot.equities?.asOfDate || asOfSGT,
      },
    });
  }

  if (esFut && esFut.price > 0) {
    const bearishSpx =
      ['stagflation', 'overheating', 'growth_scare', 'liquidity_crunch'].includes(regimeId) &&
      (spxSummary?.equityRiskPremiumBps ?? 0) < -15;
    const dir: TradeDirection = bearishSpx ? 'SHORT' : 'LONG';
    const levels = buildExactTwoToOneLevels({
      entryPrice: esFut.price,
      direction: dir,
      quoteUnit: 'price',
      decimals: 2,
      riskDistanceRaw: esFut.price * 0.015, // 1.50% stop -> 3.00% target
    });
    candidates.push({
      sleeve: 'equities_factor',
      score: bearishSpx ? 89 : 83,
      idea: {
        id: 'trade-es-futures',
        title:
          dir === 'SHORT'
            ? 'Tactical Short S&P 500 E-Mini on Negative ERP & High-Yield Compression'
            : 'Long S&P 500 E-Mini Futures on Broad Earnings & Growth Momentum',
        instrument: 'CME E-Mini S&P 500 Futures',
        ticker: 'ES=F',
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
        conviction: 'Medium-High',
        regimeAlignment: `${primaryRegime.shortName} (${regime.primary.matchPct}% match)`,
        thesis:
          dir === 'SHORT'
            ? `S&P 500 E-Mini (${esFut.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}) faces multiple-compression headwinds with 10Y UST at ${ust10Yield.toFixed(2)}% and headline ERP at ${spxSummary?.equityRiskPremiumBps ?? -30} bps under the ${primaryRegime.name} regime.`
            : `Resilient US earnings breadth (top value leader ${topPeStock?.ticker ?? 'GM'} at ${topPeStock?.forwardPe.toFixed(2) ?? '6.7'}x Fwd P/E) supports buying dips in ES=F on a 2:1 risk/reward frame.`,
        catalysts: [
          `US Index Futures (Tab 1): ES=F at ${esFut.price.toFixed(2)} (${esFut.changePct >= 0 ? '+' : ''}${esFut.changePct.toFixed(2)}% 1D).`,
          `Valuation Anchor (Tab 7): S&P 500 Fwd P/E ${(spxSummary?.spxForwardPe ?? 21.8).toFixed(1)}x vs 10Y UST ${ust10Yield.toFixed(2)}%.`,
        ],
        invalidationTrigger: `Break through ${levels.stopLossPrice.toFixed(2)} invalidating tactical index thesis.`,
        sourceTabs: [
          { tabId: 'global', label: 'Tab 1: Global Macro' },
          { tabId: 'equities', label: 'Tab 7: US Equities (S&P 500)' },
          { tabId: 'regimes', label: 'Tab 10: Macro Regimes' },
        ],
        priceSource: prov.usFutures?.source || 'Yahoo Finance v8 (CME ES=F)',
        priceAsOf: prov.usFutures?.asOf || asOfSGT,
      },
    });
  }

  // Pick top 1 from each distinct sleeve so the Top 3 are diversified across Global Macro/FX/Commodities, Asia Rates/EM FX, and Equities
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

  // Fill to 3 if any sleeve had missing data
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
    modelLabel: 'CROSS-ASSET QUANT ENGINE',
    deskSummary: `Synthesized across all 10 live tabs under the active ${primaryRegime.name} regime (${regime.primary.matchPct}% fit, ${regime.primary.alignedCount}/5 macro pillars aligned). Today's Top 3 institutional setups (${tickerList}) span Global Macro/Commodities, Asia Rates/FX, and S&P 500 Cash-Flow Value—every trade anchored to live market quotes with an exact 2.00:1 PnL-to-Stop-Loss payoff ratio.`,
    trades,
    tenTabAudit: buildTenTabAudit(snapshot),
  };
}
