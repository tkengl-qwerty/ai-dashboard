export interface MarketMetadata {
  lastUpdated: string;
  lastUpdatedSGT: string;
  nextRefreshSGT: string;
  edition: string;
  timezone: string;
}

export type MacroTabId =
  | 'global'
  | 'indonesia'
  | 'indonesiaNews'
  | 'china'
  | 'korea'
  | 'india'
  | 'equities'
  | 'thailand'
  | 'thailandNews'
  | 'regimes'
  | 'tradeIdeas';

export interface MacroNewsItem {
  id: string;
  headline: string;
  source: string;
  timeAgo: string;
  category: "Fed Policy" | "Inflation" | "Labor" | "Fiscal & Debt" | "Trade" | string;
  summary: string;
  macroTakeaway: string;
  impact: "Hawkish" | "Dovish" | "Risk-On" | "Risk-Off" | "Neutral";
  url?: string;
}

export interface YieldCurveTenor {
  label: string;
  years: number;
  yield: number;
  changeBps: number;
  priorClose: number;
}

export interface YieldCurveData {
  asOfDate?: string;
  source?: string;
  tenors: YieldCurveTenor[];
  spreads: {
    twoTenSpread: number;
    fiveTenSpread?: number;
    threeMonthTenSpread: number;
    fiveThirtySpread: number;
    isInverted: boolean;
  };
}

export interface MarketFuture {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePct: number;
}

export interface FxRate {
  pair: string;
  name: string;
  rate: number;
  change: number;
  changePct: number;
}

export interface Commodity {
  symbol: string;
  name: string;
  price: number;
  unit: string;
  change: number;
  changePct: number;
}

export interface IndoGBBond {
  tenor: string;
  code: string;
  maturity?: string;
  yield: number;
  changeBps: number;
  coupon: number;
}

export interface SRBIAuction {
  tenor: string;
  tenorDays: number;
  series?: string;
  auctionDate: string;
  weightedAvgYield: number;
  cutOffYield: number;
  biddingRateRange?: string;
  nominalBidsIDR?: string;
  awardedVolumeIDR: string;
  sourceUrl?: string;
}

export interface JisdorHistoryItem {
  date: string;
  rate: number;
}

export interface RegionalDisclosureItem {
  title: string;
  headline?: string;
  source: string;
  significance: string;
  url?: string;
  timeAgo?: string;
}

export interface IndonesiaCommentary {
  title: string;
  date: string;
  executiveSummary: string;
  macroPillars: Array<{
    heading: string;
    analysis: string;
  }>;
  biPolicyPosture: string;
  noteworthyHeadlines: RegionalDisclosureItem[];
  aiGenerated?: boolean;
  modelLabel?: string;
  updatedAtSGT?: string;
}

export interface IndonesiaBonds {
  indoGB: IndoGBBond[];
  srbi: SRBIAuction[];
  sovereignSpread10Y: number;
  biRate: number;
  cpiInflationYoY: number;
  valuationDate?: string;
  yieldSource?: string;
}

export interface IndonesiaFxAndNdf {
  spotRate: number;
  spotChange: number;
  spotChangePct: number;
  jisdorRate: number;
  jisdorChange?: number;
  jisdorHistory?: JisdorHistoryItem[];
  ndf1M: number;
  ndf3M: number;
  ndfSpread1M: number;
  annualizedBasis1M: number;
  ihsgIndex: {
    level: number;
    change: number;
    changePct: number;
  };
  foreignFlowsDaily: string;
  foreignFlowsYTD: string;
}

export interface CcdcBondItem {
  tenor: string;
  code: string;
  maturity?: string;
  yield: number;
  priorYield?: number;
  changeBps: number;
  coupon: number;
}

export interface ChinaMoneyRateItem {
  instrument: string;
  code: string;
  rate: number;
  changeBps: number;
  description: string;
}

export interface ChinaMacroData {
  argonCommentary?: ArgonCommentary;
  commentary: {
    title: string;
    date: string;
    executiveSummary: string;
    macroPillars: Array<{
      heading: string;
      analysis: string;
    }>;
    policyPosture: string;
    noteworthyHeadlines: RegionalDisclosureItem[];
    aiGenerated?: boolean;
    modelLabel?: string;
    updatedAtSGT?: string;
  };
  bonds: {
    curveDate: string;
    curveSource?: string;
    ccdcCgb: CcdcBondItem[];
    policyAndMoneyRates: ChinaMoneyRateItem[];
    pbocOmo7dRate: number;
    lpr1Y: number;
    lpr5Y: number;
    cpiInflationYoY: number;
    sovereignSpread10Y: number;
  };
  fxAndEquities: {
    cnySpot: number;
    cnyChange: number;
    cnyChangePct: number;
    cnhSpot: number;
    cnhChange: number;
    cnhChangePct: number;
    pbocFixing: number;
    pbocFixingChange: number;
    cnhCnySpreadPips: number;
    shanghaiComposite: {
      level: number;
      change: number;
      changePct: number;
    };
    csi300Index: {
      level: number;
      change: number;
      changePct: number;
    };
    northboundBondConnectFlow: string;
  };
}

export interface KofiaKtbBondItem {
  tenor: string;
  code: string;
  series: string;
  yield: number;
  priorYield?: number;
  changeBps: number;
  coupon: number;
}

export interface SofiaMoneyRateItem {
  instrument: string;
  code: string;
  rate: number;
  changeBps: number;
  description: string;
}

export interface KoreaMacroData {
  argonCommentary?: ArgonCommentary;
  commentary: {
    title: string;
    date: string;
    executiveSummary: string;
    macroPillars: Array<{
      heading: string;
      analysis: string;
    }>;
    policyPosture: string;
    noteworthyHeadlines: RegionalDisclosureItem[];
    aiGenerated?: boolean;
    modelLabel?: string;
    updatedAtSGT?: string;
  };
  bonds: {
    quotationDate: string;
    curveSource?: string;
    kofiaKtb: KofiaKtbBondItem[];
    sofiaAndMoneyRates: SofiaMoneyRateItem[];
    bokBaseRate: number;
    kofrOvernightRate: number;
    cd91dRate: number;
    cpiInflationYoY: number;
    sovereignSpread10Y: number;
  };
  fxAndEquities: {
    krwSpot: number;
    krwChange: number;
    krwChangePct: number;
    ndf1M: number;
    ndfSpread1M: number;
    kospiIndex: {
      level: number;
      change: number;
      changePct: number;
    };
    kosdaqIndex: {
      level: number;
      change: number;
      changePct: number;
    };
    foreignKtbFlows: string;
  };
}

export interface IndiaGSecBondItem {
  tenor: string;
  code: string;
  series: string;
  yield: number;
  rbiBenchmarkYield?: number;
  changeBps: number;
  coupon: number;
}

export interface IndiaMoneyRateItem {
  instrument: string;
  code: string;
  rate: number;
  changeBps: number;
  description: string;
}

export interface RbiOfficialReleaseItem {
  title: string;
  category: string;
  pubDate: string;
  summary: string;
  url: string;
}

export interface IndiaMacroData {
  argonCommentary?: ArgonCommentary;
  commentary: {
    title: string;
    date: string;
    executiveSummary: string;
    macroPillars: Array<{
      heading: string;
      analysis: string;
    }>;
    policyPosture: string;
    noteworthyHeadlines: RegionalDisclosureItem[];
    rbiOfficialReleases: RbiOfficialReleaseItem[];
    aiGenerated?: boolean;
    modelLabel?: string;
    updatedAtSGT?: string;
  };
  bonds: {
    quotationDate: string;
    curveSource?: string;
    gsecCurve: IndiaGSecBondItem[];
    rbiAndMoneyRates: IndiaMoneyRateItem[];
    rbiRepoRate: number;
    sdfRate: number;
    msfRate: number;
    crrRate: number;
    slrRate: number;
    callRateRange: string;
    tbill91dRate: number;
    tbill182dRate: number;
    tbill364dRate: number;
    cpiInflationYoY: number;
    sovereignSpread10Y: number;
    latestGsecAuctionSummary?: string;
  };
  fxAndEquities: {
    inrSpot: number;
    inrChange: number;
    inrChangePct: number;
    rbiReferenceUsd: number;
    rbiReferenceEur: number;
    rbiReferenceGbp: number;
    rbiReferenceJpy: number;
    forexReservesUsdBn: number;
    forexReservesWeeklyChgUsdBn: number;
    forexReservesDate: string;
    nifty50Index: {
      level: number;
      change: number;
      changePct: number;
    };
    sensexIndex: {
      level: number;
      change: number;
      changePct: number;
    };
    farIndexInflows: string;
  };
}

export interface SpxForwardPeItem {
  rank: number;
  ticker: string;
  company: string;
  sector: string;
  price: number;
  changePct: number;
  forwardEps: number;
  forwardPe: number;
  earningsYieldPct: number;
  marketCapBn: number;
}

export interface SpxFcfEvItem {
  rank: number;
  ticker: string;
  company: string;
  sector: string;
  price: number;
  changePct: number;
  fcfTtmBn: number;
  marketCapBn: number;
  netDebtBn: number;
  enterpriseValueBn: number;
  fcfToEvPct: number;
}

export interface SpxDividendYieldItem {
  rank: number;
  ticker: string;
  company: string;
  sector: string;
  price: number;
  changePct: number;
  annualDividendPerShare: number;
  dividendYieldPct: number;
  fcfPayoutRatioPct: number;
  marketCapBn: number;
}

export interface TableMethodologySubNote {
  dataSource: string;
  formula: string;
  derivationAndMeaning: string;
  screeningRule: string;
}

export interface UsEquitiesData {
  argonCommentary?: ArgonCommentary;
  asOfDate: string;
  dataSource?: string;
  indexSummary: {
    spxLevel: number;
    spxChange: number;
    spxChangePct: number;
    spxForwardPe: number;
    spxEarningsYieldPct: number;
    us10YYieldPct: number;
    equityRiskPremiumBps: number;
    spxDividendYieldPct: number;
    spxFcfYieldPct: number;
  };
  topForwardPe: SpxForwardPeItem[];
  forwardPeSubNote: TableMethodologySubNote;
  topFcfToEv: SpxFcfEvItem[];
  fcfToEvSubNote: TableMethodologySubNote;
  topDividendYield: SpxDividendYieldItem[];
  dividendYieldSubNote: TableMethodologySubNote;
  noteworthyHeadlines: RegionalDisclosureItem[];
}

export interface ArgonCriticalLevel {
  asset: string;
  current: string;
  support: string;
  resistance: string;
  implication: string;
}

export type WatchEventCategory =
  | 'Monetary Policy'
  | 'Inflation'
  | 'Sovereign Supply'
  | 'Macro Data'
  | 'Market Catalyst';

export interface ArgonWatchEvent {
  event: string;
  timing: string;
  isoDate?: string;
  category?: WatchEventCategory;
  impact: "High" | "Critical" | "Medium";
  watchFor: string;
  source?: string;
  sourceAsOf?: string;
  aiSelected?: boolean;
}

export interface ArgonCommentary {
  modelLabel: string;
  title: string;
  regimeBadge: string;
  updatedAtSGT?: string;
  dominantRegime?: string;
  aiGenerated?: boolean;
  conviction: string;
  synthesis: string;
  positioningTakeaway: string;
  criticalLevels: ArgonCriticalLevel[];
  eventsToWatch: ArgonWatchEvent[];
}

export interface IndonesiaTranslatedNewsItem {
  rank: number;
  id: string;
  titleEn: string;
  titleId: string;
  source: string;
  feedSection: string;
  timeAgo: string;
  category: string;
  impactDirection: 'Market-Moving' | 'Supportive' | 'Risk-Off' | 'Policy Watch' | string;
  impactScore: number;
  readPopularityBadge: string;
  summaryEn: string;
  marketSignificance: string;
  url: string;
}

export interface IndonesiaLocalNewsData {
  asOfDate: string;
  sourcesMonitored: string[];
  translationEngine: string;
  argonCommentary?: ArgonCommentary;
  topImportant: IndonesiaTranslatedNewsItem[];
  topRead: IndonesiaTranslatedNewsItem[];
}

export interface ThaiGBBond {
  tenor: string;
  code: string;
  maturity?: string;
  yield: number;
  changeBps: number;
  coupon: number;
}

export interface BotBondAuction {
  tenor: string;
  tenorDays: number;
  series?: string;
  auctionDate: string;
  weightedAvgYield: number;
  cutOffYield: number;
  bidToCover?: string;
  nominalBidsTHB?: string;
  awardedVolumeTHB: string;
  sourceUrl?: string;
}

export interface BotRefHistoryItem {
  date: string;
  rate: number;
}

export interface ThailandCommentary {
  title: string;
  date: string;
  executiveSummary: string;
  macroPillars: Array<{
    heading: string;
    analysis: string;
  }>;
  botPolicyPosture: string;
  noteworthyHeadlines: RegionalDisclosureItem[];
  aiGenerated?: boolean;
  modelLabel?: string;
  updatedAtSGT?: string;
}

export interface ThailandBonds {
  thaiGB: ThaiGBBond[];
  botBonds: BotBondAuction[];
  sovereignSpread10Y: number;
  botPolicyRate: number;
  botPolicyDate?: string;
  thorOvernightRate: number;
  thorDate?: string;
  cpiInflationYoY: number;
  valuationDate?: string;
  yieldSource?: string;
}

export interface ThailandFxAndFwd {
  spotRate: number;
  spotChange: number;
  spotChangePct: number;
  botRefRate: number;
  botRefChange?: number;
  botRefHistory?: BotRefHistoryItem[];
  fwd1M: number;
  fwd3M: number;
  fwdPoints1M: number;
  annualizedBasis1M: number;
  setIndex: {
    level: number;
    change: number;
    changePct: number;
  };
  foreignFlowsDaily: string;
  foreignFlowsYTD: string;
}

export interface ThailandMacroData {
  argonCommentary?: ArgonCommentary;
  commentary: ThailandCommentary;
  bonds: ThailandBonds;
  fxAndFwd: ThailandFxAndFwd;
}

export interface ThailandTranslatedNewsItem {
  rank: number;
  id: string;
  titleEn: string;
  titleTh: string;
  source: string;
  feedSection: string;
  timeAgo: string;
  category: string;
  impactDirection: 'Market-Moving' | 'Supportive' | 'Risk-Off' | 'Policy Watch' | string;
  impactScore: number;
  readPopularityBadge: string;
  summaryEn: string;
  marketSignificance: string;
  url: string;
}

export interface ThailandLocalNewsData {
  asOfDate: string;
  sourcesMonitored: string[];
  translationEngine: string;
  argonCommentary?: ArgonCommentary;
  topImportant: ThailandTranslatedNewsItem[];
  topRead: ThailandTranslatedNewsItem[];
}

export interface DataProvenanceEntry {
  source: string;
  asOf: string;
  status?: 'live' | 'official' | 'derived';
}

export type TradeDirection = 'LONG' | 'SHORT';

export type TradeQuoteUnit = 'price' | 'yield_pct';

export interface TradeSourceTabRef {
  tabId: Exclude<MacroTabId, 'tradeIdeas'>;
  label: string;
}

export interface DailyTradeIdea {
  rank: 1 | 2 | 3;
  id: string;
  title: string;
  instrument: string;
  ticker: string;
  assetClass: 'FX' | 'Sovereign Rates' | 'Commodities' | 'Equities' | 'EM Asia Rates' | 'Cross-Asset';
  direction: TradeDirection;
  directionLabel: string;
  quoteUnit: TradeQuoteUnit;
  currencyPrefix: string;
  decimals: number;
  entryPrice: number;
  exitPrice: number;
  stopLossPrice: number;
  rewardMoveLabel: string;
  riskMoveLabel: string;
  rewardRiskRatio: number;
  riskPctOrBps: number;
  rewardPctOrBps: number;
  horizon: string;
  conviction: 'High' | 'Medium-High';
  regimeAlignment: string;
  thesis: string;
  catalysts: string[];
  invalidationTrigger: string;
  sourceTabs: TradeSourceTabRef[];
  priceSource: string;
  priceAsOf: string;
}

export interface TradeInputAuditRow {
  tabId: Exclude<MacroTabId, 'tradeIdeas'>;
  tabLabel: string;
  keyMetric: string;
  signalBias: string;
  source: string;
  asOf: string;
}

export interface TradeIdeasData {
  asOfSGT: string;
  activeRegimeName: string;
  activeRegimeFitPct: number;
  aiGenerated: boolean;
  modelLabel: string;
  deskSummary: string;
  trades: DailyTradeIdea[];
  tenTabAudit: TradeInputAuditRow[];
}

export type RegimeHorizon = '1D' | '5D' | '1M' | '3M';

export interface RegimeHorizonPoint {
  change: number;
  priorValue: number;
  anchorDate: string;
  tradingDays: number;
}

export interface RegimeAssetHistory {
  ticker: string;
  spot: number;
  unit: 'bps' | '%';
  source: string;
  horizons: Partial<Record<RegimeHorizon, RegimeHorizonPoint>>;
}

export interface RegimeHistoryData {
  asOfSGT: string;
  sources: string;
  assets: Partial<Record<'ust10y' | 'gold' | 'oil' | 'dxy' | 'sp500', RegimeAssetHistory>>;
}

export interface DailyMacroSnapshot {
  metadata: MarketMetadata;
  dataProvenance?: Record<string, DataProvenanceEntry>;
  globalMacro: {
    argonCommentary?: ArgonCommentary;
    topNews: MacroNewsItem[];
    yieldCurve: YieldCurveData;
    futures: MarketFuture[];
    fxRates: FxRate[];
    commodities: Commodity[];
    regimeHistory?: RegimeHistoryData;
  };
  indonesia: {
    argonCommentary?: ArgonCommentary;
    commentary: IndonesiaCommentary;
    bonds: IndonesiaBonds;
    fxAndNdf: IndonesiaFxAndNdf;
  };
  indonesiaLocalNews?: IndonesiaLocalNewsData;
  thailand?: ThailandMacroData;
  thailandLocalNews?: ThailandLocalNewsData;
  china?: ChinaMacroData;
  korea?: KoreaMacroData;
  india?: IndiaMacroData;
  equities?: UsEquitiesData;
  tradeIdeas?: TradeIdeasData;
}


