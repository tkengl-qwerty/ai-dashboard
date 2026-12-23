import { DailyMacroSnapshot, RegimeHorizon } from '../types/market';

export type { RegimeHorizon };
export const REGIME_HORIZONS: RegimeHorizon[] = ['1D', '5D', '1M', '3M'];
export const TRAJECTORY_ORDER: RegimeHorizon[] = ['3M', '1M', '5D', '1D'];

export type RegimeAssetKey = 'ust10y' | 'gold' | 'oil' | 'dxy' | 'sp500';
export type AssetDirection = 'UP' | 'DOWN' | 'FLAT';
export type ExpectedSignal = 'UP' | 'DOWN' | 'MIXED' | 'FLAT';
export type RegimeCategory = 'expansion' | 'inflation' | 'stress';

export type MacroRegimeId =
  | 'goldilocks'
  | 'reflation'
  | 'overheating'
  | 'stagflation'
  | 'fiscal_dominance'
  | 'growth_scare'
  | 'liquidity_crunch'
  | 'policy_pivot';

export interface AssetExpectation {
  direction: ExpectedSignal;
  label: string;
  rationale: string;
}

export interface MacroRegimeDefinition {
  id: MacroRegimeId;
  number: string;
  name: string;
  shortName: string;
  category: RegimeCategory;
  quadrant: string;
  tone: 'emerald' | 'sky' | 'amber' | 'rose' | 'violet' | 'cyan';
  tagline: string;
  overview: string;
  signature: Record<RegimeAssetKey, AssetExpectation>;
  whatToLookOutFor: string[];
  assetPlaybook: {
    winners: string[];
    losers: string[];
    ratesAndFx: string;
    asiaEmImpact: string;
  };
  historicalParallels: string;
}

export interface LiveAssetSignal {
  key: RegimeAssetKey;
  label: string;
  ticker: string;
  displayValue: string;
  displayDelta: string;
  rawValue: number;
  rawDelta: number;
  direction: AssetDirection;
  levelTag: string;
  levelScore: number; // +1 high/elevated, 0 neutral, -1 low/depressed
  anchorDate?: string;
  priorDisplayValue?: string;
  tradingDays?: number;
  source?: string;
}

export interface HorizonThresholdSpec {
  horizon: RegimeHorizon;
  label: string;
  shortLabel: string;
  tradingDaysTarget: number;
  deadbands: Record<RegimeAssetKey, number>;
  spRiskBandPct: number;
  deadbandLabels: Record<RegimeAssetKey, string>;
}

export const REGIME_HORIZON_CONFIG: Record<RegimeHorizon, HorizonThresholdSpec> = {
  '1D': {
    horizon: '1D',
    label: '1-Day Session',
    shortLabel: '1D',
    tradingDaysTarget: 1,
    deadbands: { ust10y: 2.0, gold: 0.25, oil: 0.5, dxy: 0.15, sp500: 0.25 },
    spRiskBandPct: 0.4,
    deadbandLabels: {
      ust10y: '±2.0 bps',
      sp500: '±0.25%',
      oil: '±0.50%',
      dxy: '±0.15%',
      gold: '±0.25%',
    },
  },
  '5D': {
    horizon: '5D',
    label: '5-Day (1 Week)',
    shortLabel: '5D',
    tradingDaysTarget: 5,
    deadbands: { ust10y: 5.0, gold: 0.7, oil: 1.2, dxy: 0.35, sp500: 0.6 },
    spRiskBandPct: 1.0,
    deadbandLabels: {
      ust10y: '±5.0 bps',
      sp500: '±0.60%',
      oil: '±1.20%',
      dxy: '±0.35%',
      gold: '±0.70%',
    },
  },
  '1M': {
    horizon: '1M',
    label: '1-Month (~21 TD)',
    shortLabel: '1M',
    tradingDaysTarget: 21,
    deadbands: { ust10y: 10.0, gold: 1.5, oil: 2.5, dxy: 0.75, sp500: 1.5 },
    spRiskBandPct: 2.25,
    deadbandLabels: {
      ust10y: '±10.0 bps',
      sp500: '±1.50%',
      oil: '±2.50%',
      dxy: '±0.75%',
      gold: '±1.50%',
    },
  },
  '3M': {
    horizon: '3M',
    label: '3-Month (~63 TD)',
    shortLabel: '3M',
    tradingDaysTarget: 63,
    deadbands: { ust10y: 18.0, gold: 2.5, oil: 4.5, dxy: 1.25, sp500: 2.75 },
    spRiskBandPct: 4.0,
    deadbandLabels: {
      ust10y: '±18.0 bps',
      sp500: '±2.75%',
      oil: '±4.50%',
      dxy: '±1.25%',
      gold: '±2.50%',
    },
  },
};

export interface RegimeScoreBreakdown {
  momentumPoints: number;
  structuralPoints: number;
  synergyBonus: number;
  synergyRule: string | null;
  maxDenominator: number;
}

export interface RegimeScoreResult {
  regime: MacroRegimeDefinition;
  matchPct: number;
  rawScore: number;
  alignedCount: number;
  assetAlignment: Record<RegimeAssetKey, 'aligned' | 'partial' | 'diverging'>;
  scoreBreakdown: RegimeScoreBreakdown;
}

export const REGIME_ASSET_WEIGHTS: Array<{
  key: RegimeAssetKey;
  label: string;
  weight: number;
  sharePct: number;
  deadband: string;
  structuralBands: string;
  rationale: string;
}> = [
  {
    key: 'sp500',
    label: 'S&P 500 Futures (ES=F)',
    weight: 1.3,
    sharePct: 23.0,
    deadband: '±0.25% 1D',
    structuralBands: 'Risk-On ≥ +0.40% · Risk-Off ≤ -0.40%',
    rationale: 'Primary equity growth & discount-rate risk barometer.',
  },
  {
    key: 'ust10y',
    label: '10Y US Treasury (US10Y)',
    weight: 1.25,
    sharePct: 22.1,
    deadband: '±2.0 bps 1D',
    structuralBands: 'Elevated ≥ 4.55% · Accommodative ≤ 3.75%',
    rationale: 'Global cost of capital, inflation expectations & term premium anchor.',
  },
  {
    key: 'oil',
    label: 'WTI Crude Oil (CL=F)',
    weight: 1.05,
    sharePct: 18.6,
    deadband: '±0.50% 1D',
    structuralBands: 'Inflationary ≥ $80 · Disinflationary ≤ $66',
    rationale: 'Separates demand-pull Reflation & Supply Shocks from Disinflation.',
  },
  {
    key: 'dxy',
    label: 'US Dollar Index (DX=F)',
    weight: 1.05,
    sharePct: 18.6,
    deadband: '±0.15% 1D',
    structuralBands: 'Strong ≥ 103 · Soft ≤ 99',
    rationale: 'Global USD funding liquidity & cross-border rate-differential channel.',
  },
  {
    key: 'gold',
    label: 'Gold Futures (GC=F)',
    weight: 1.0,
    sharePct: 17.7,
    deadband: '±0.25% 1D',
    structuralBands: 'Structural Bid ≥ $2,850 · Subdued ≤ $2,200',
    rationale: 'Real-yield inverse, geopolitical hedge & fiscal-debasement tell.',
  },
];

export interface LiveMacroRegimeAssessment {
  horizon: RegimeHorizon;
  horizonLabel: string;
  hasHistoricalData: boolean;
  anchorDateSummary: string;
  primary: RegimeScoreResult;
  secondary: RegimeScoreResult;
  ranked: RegimeScoreResult[];
  signals: LiveAssetSignal[];
  signalMap: Record<RegimeAssetKey, LiveAssetSignal>;
  twoTenSpreadBps: number;
  convictionLabel: 'High Alignment' | 'Moderate Alignment' | 'Transitional / Mixed';
  transitionWatch: string;
}

export interface RegimeTrajectoryStep {
  horizon: RegimeHorizon;
  horizonLabel: string;
  regime: MacroRegimeDefinition;
  matchPct: number;
  alignedCount: number;
  runnerUpShortName: string;
  runnerUpMatchPct: number;
  changedFromPrior: boolean;
  priorRegimeShortName: string | null;
  hasData: boolean;
  anchorDate: string;
}

export interface RegimeShiftSummary {
  status:
    | 'Entrenched Regime'
    | 'Regime Inflection'
    | 'Short-Term Rotation'
    | 'Tactical Counter-Trend'
    | '1D Snapshot Only';
  tone: 'emerald' | 'amber' | 'sky' | 'rose' | 'slate';
  headline: string;
  detail: string;
}

export interface AssetMultiHorizonRow {
  key: RegimeAssetKey;
  label: string;
  ticker: string;
  spotDisplay: string;
  unit: 'bps' | '%';
  source: string;
  byHorizon: Record<
    RegimeHorizon,
    {
      hasData: boolean;
      displayDelta: string;
      rawDelta: number;
      direction: AssetDirection;
      anchorDate: string;
      priorDisplay: string;
    }
  >;
}

export interface MultiHorizonRegimeAssessment {
  hasMultiHorizonData: boolean;
  historyAsOfSGT: string;
  historySources: string;
  byHorizon: Record<RegimeHorizon, LiveMacroRegimeAssessment>;
  trajectory: RegimeTrajectoryStep[];
  shiftSummary: RegimeShiftSummary;
  assetMatrixRows: AssetMultiHorizonRow[];
}

export const MACRO_REGIMES: MacroRegimeDefinition[] = [
  {
    id: 'goldilocks',
    number: '01',
    name: 'Goldilocks (Disinflationary Expansion)',
    shortName: 'Goldilocks',
    category: 'expansion',
    quadrant: 'Growth ↑ · Inflation ↓',
    tone: 'emerald',
    tagline: 'Resilient earnings and cooling price pressures allow multiples to expand without bond stress.',
    overview:
      'The highest-Sharpe environment for balanced portfolios. Real economic growth stays positive while inflation drifts toward central bank targets, letting 10Y Treasury yields stay contained or drift lower while the S&P 500 advances and energy costs stay tame.',
    signature: {
      ust10y: { direction: 'DOWN', label: 'Flat / Lower', rationale: 'Cooling inflation caps term premium and supports gradual easing.' },
      gold: { direction: 'UP', label: 'Steady / Higher', rationale: 'Lower real yields keep a quiet floor under bullion.' },
      oil: { direction: 'DOWN', label: 'Contained / Lower', rationale: 'Benign energy prices act as a tax cut for consumers and margins.' },
      dxy: { direction: 'DOWN', label: 'Soft / Rangebound', rationale: 'Reduced Fed hawkishness softens USD rate differentials.' },
      sp500: { direction: 'UP', label: 'Higher', rationale: 'Steady EPS growth plus valuation support drives broad rallies.' },
    },
    whatToLookOutFor: [
      'A sudden re-acceleration in WTI Crude above $82–$85/bbl or sticky Core Services CPI that forces 10Y UST back above 4.50%–4.75%.',
      'Equity Risk Premium (S&P 500 E/P minus 10Y UST) turning deeply negative, leaving growth multiples fragile to any yield backup.',
      'A stealth rise in initial jobless claims or credit spreads signaling that disinflation is morphing into a Growth Scare.',
    ],
    assetPlaybook: {
      winners: ['Quality Growth & Tech Equities', 'Investment-Grade Credit', '5Y–10Y Duration & EM Local Bonds'],
      losers: ['Long USD Cash / Defensive Volatility Hedges', 'Short-Equity Beta', 'Energy Producers on Supply Surplus'],
      ratesAndFx: 'Modest bull steepening in USTs; orderly USD softening supports carry currencies.',
      asiaEmImpact: 'Strong foreign inflows into IndoGB, ThaiGB, Indian G-Secs, and North Asian tech equities (KOSPI / Taiwan).',
    },
    historicalParallels: '2017 Synchronized Low-Vol Expansion · Late 2023–Mid 2024 Soft-Landing Rally',
  },
  {
    id: 'reflation',
    number: '02',
    name: 'Reflation (Pro-Cyclical Boom)',
    shortName: 'Reflation',
    category: 'expansion',
    quadrant: 'Growth ↑ · Inflation ↑',
    tone: 'sky',
    tagline: 'Broadening global demand lifts cyclicals, commodities, and bond yields in tandem.',
    overview:
      'Nominal GDP accelerates cleanly—often driven by fiscal impulse, capex cycles, or industrial restocking. Equities rally because earnings upgrades outpace rising yields, while Oil climbs on real demand and the Dollar softens as global growth catches up to the US.',
    signature: {
      ust10y: { direction: 'UP', label: 'Higher (Orderly)', rationale: 'Higher real growth and breakevens lift long-end yields.' },
      gold: { direction: 'UP', label: 'Firm / Higher', rationale: 'Rising inflation breakevens and softer USD offset nominal yield rise.' },
      oil: { direction: 'UP', label: 'Higher', rationale: 'Industrial and transport demand tightens physical crude balances.' },
      dxy: { direction: 'DOWN', label: 'Lower / Soft', rationale: 'Capital rotates out of defensive USD into cyclical RoW assets.' },
      sp500: { direction: 'UP', label: 'Higher', rationale: 'Cyclicals, financials, industrials, and energy power index gains.' },
    },
    whatToLookOutFor: [
      '10Y UST rising too quickly (>15–20 bps per week) until bond volatility (MOVE) starts compressing equity multiples—transitioning to Overheating.',
      'Central banks abandoning patience and pivoting from hold/cut guidance back toward explicit rate-hike rhetoric.',
      'Oil crossing pain thresholds ($90+/bbl) where demand-pull turns into a consumer margin squeeze.',
    ],
    assetPlaybook: {
      winners: ['Cyclicals, Financials, Industrials & Energy', 'Commodities & Copper/Oil', 'Commodity FX (AUD, BRL, IDR)'],
      losers: ['Long-Duration Sovereign Bonds (20Y–30Y UST)', 'Bond-Proxy Utilities & Staples', 'Low-Yielding Defensive FX'],
      ratesAndFx: 'Bear steepening across the 2s10s curve; favor TIPS / inflation linkers over nominal duration.',
      asiaEmImpact: 'Supports commodity exporters (Indonesia coal/nickel, Malaysia) and Korean/Taiwanese industrial exports, though higher UST yields cap local bond rallies.',
    },
    historicalParallels: '2004–2006 Global Capex Cycle · Q4 2020–Q2 2021 Post-Lockdown Reopening',
  },
  {
    id: 'overheating',
    number: '03',
    name: 'Overheating & Hawkish Tightening',
    shortName: 'Overheating',
    category: 'inflation',
    quadrant: 'Growth Sticky · Policy Tightening',
    tone: 'amber',
    tagline: 'Good economic data turns toxic as higher real yields and a surging Dollar squeeze valuations.',
    overview:
      'Inflation proves too sticky for central banks to ease, pushing front-end and 10Y Treasury yields higher alongside a strong US Dollar. Higher real yields act as gravity on both long-duration equities (S&P 500 / Nasdaq) and non-yielding Gold.',
    signature: {
      ust10y: { direction: 'UP', label: 'Higher (Elevated)', rationale: 'Hawkish Fed repricing drives real yields and term premia up.' },
      gold: { direction: 'DOWN', label: 'Lower / Pressured', rationale: 'Rising real yields and stronger USD raise gold opportunity cost.' },
      oil: { direction: 'UP', label: 'Firm / Sticky', rationale: 'Resilient demand or tariff/supply friction keeps inflation elevated.' },
      dxy: { direction: 'UP', label: 'Higher (Strong)', rationale: 'Widening US rate advantage draws global capital into the Dollar.' },
      sp500: { direction: 'DOWN', label: 'Lower / Pressured', rationale: 'Discount-rate shock compresses forward P/E multiples.' },
    },
    whatToLookOutFor: [
      '2Y UST breaking sharply higher as markets price out Fed cuts or price in renewed hikes.',
      'Asian FX intervention stress (USD/JPY > 158, USD/IDR > 17,500–18,000, USD/KRW > 1,380) forcing regional central banks to defend currencies.',
      'Credit or regional banking cracks triggered by prolonged high financing costs, flipping the regime rapidly into a Liquidity Crunch or Growth Scare.',
    ],
    assetPlaybook: {
      winners: ['US Dollar (DXY) & T-Bills / Front-End Cash', 'Energy & Short-Duration Value Equities', 'Floating-Rate Credit'],
      losers: ['Long-Duration Tech & High-Multiple Growth', 'Long-End Sovereign Bonds', 'Non-Yielding Metals & EM FX'],
      ratesAndFx: 'Bear flattening as front-end reprices hawkishly; stay short duration and long USD carry.',
      asiaEmImpact: 'High pressure on BI (SRBI defense), RBI FX smoothing, and Thai/Korean outflows; favor short-tenor sovereign bills (SRBI / BOT Bills) over long duration.',
    },
    historicalParallels: 'Aug–Oct 2023 "Higher-for-Longer" Yield Surge · Q3 2022 Aggressive Fed Hiking',
  },
  {
    id: 'stagflation',
    number: '04',
    name: 'Stagflation / Supply Shock',
    shortName: 'Stagflation',
    category: 'inflation',
    quadrant: 'Growth ↓ · Inflation ↑',
    tone: 'rose',
    tagline: 'Energy or tariff shocks lift prices while choking growth—breaking the classic 60/40 hedge.',
    overview:
      'The most punishing regime for traditional stock-bond portfolios. Supply disruptions (geopolitical oil spikes, Hormuz/shipping bottlenecks, or tariffs) keep Oil elevated and inflation sticky even as corporate margins and growth deteriorate—forcing stocks down while bonds fail to hedge.',
    signature: {
      ust10y: { direction: 'UP', label: 'Higher / Sticky', rationale: 'Inflation risk premia prevent yields from falling despite weak growth.' },
      gold: { direction: 'UP', label: 'Higher (Hedge Bid)', rationale: 'Stagflation and geopolitical stress trigger sovereign and private gold demand.' },
      oil: { direction: 'UP', label: 'Surging / High', rationale: 'Physical supply shock or geopolitical disruption keeps crude elevated.' },
      dxy: { direction: 'MIXED', label: 'Mixed / Firm', rationale: 'Terms-of-trade support USD vs oil importers, though real purchasing power erodes.' },
      sp500: { direction: 'DOWN', label: 'Lower', rationale: 'Dual squeeze from higher input costs and slowing top-line demand.' },
    },
    whatToLookOutFor: [
      'Escalation in Middle East / maritime chokepoints (Strait of Hormuz, Red Sea) or new broad tariff rounds feeding directly into inflation expectations.',
      'Rising 5Y5Y inflation breakevens alongside falling ISM New Orders or weakening payrolls.',
      'Demand destruction finally breaking Oil prices lower—the classic catalyst that ends Stagflation and shifts markets into a Deflationary Growth Scare.',
    ],
    assetPlaybook: {
      winners: ['Physical Gold & Precious Metals', 'Crude Oil & Energy Equities', 'TIPS & Short-Term T-Bills'],
      losers: ['Traditional 60/40 Stock-Bond Portfolios', 'Consumer Discretionary & Airlines', 'Oil-Importing EM Equities & Currencies'],
      ratesAndFx: 'Avoid unhedged nominal duration; barbell short-term cash with inflation protection and commodity hedges.',
      asiaEmImpact: 'Severe current-account drag on net oil importers (India, Thailand, Korea); fiscal fuel-subsidy pressure on Indonesia APBN.',
    },
    historicalParallels: '1973–1974 Oil Embargo · H1 2022 Ukraine Energy & Inflation Shock',
  },
  {
    id: 'fiscal_dominance',
    number: '05',
    name: 'Fiscal Dominance / Debasement Hedge',
    shortName: 'Fiscal Dominance',
    category: 'inflation',
    quadrant: 'Deficits ↑ · Hard-Asset Bid',
    tone: 'violet',
    tagline: 'Heavy sovereign issuance pushes term premia up while Gold rallies and the Dollar loses traction.',
    overview:
      'Bond vigilantes demand higher compensation to absorb structural government deficits (steepening the long end of the curve), yet markets doubt central banks can sustainably hike without breaking sovereign debt math. The hallmark divergence: Gold climbs even with high 10Y yields while DXY weakens.',
    signature: {
      ust10y: { direction: 'UP', label: 'Higher (Steepening)', rationale: 'Treasury supply and term-premium repricing pressure 10Y–30Y bonds.' },
      gold: { direction: 'UP', label: 'Strongly Higher', rationale: 'Central bank reserve diversification and sovereign-debt hedging.' },
      oil: { direction: 'MIXED', label: 'Firm / Neutral', rationale: 'Nominal commodity floor holds up on real-asset allocation.' },
      dxy: { direction: 'DOWN', label: 'Lower / Soft', rationale: 'Fiscal credibility concerns and reserve rotation weigh on USD.' },
      sp500: { direction: 'MIXED', label: 'Resilient / Choppy', rationale: 'Nominal earnings and fiscal spending cushion stocks until yields bite.' },
    },
    whatToLookOutFor: [
      'Weak 10Y or 30Y US Treasury auction tails (low bid-to-cover, rising primary dealer takedown) pushing 2s10s and 5s30s steeper.',
      'Gold decoupling positively from rising 10Y real yields—a classic institutional tell of sovereign reserve diversification.',
      'Emergency liquidity facilities, QT tapering, or yield-curve control talk if 10Y UST breaches 5.00%–5.25%.',
    ],
    assetPlaybook: {
      winners: ['Gold, Silver & Hard Assets', '2s10s / 5s30s Curve Steepeners', 'High Free-Cash-Flow Real-Asset Equities'],
      losers: ['Unhedged 20Y–30Y Nominal Treasuries', 'Cash Eroded by Structural Inflation', 'Long USD vs Hard-Currency / Surplus FX'],
      ratesAndFx: 'Stay underweight ultra-long nominal bonds; favor curve steepeners, TIPS, and hard-asset hedges.',
      asiaEmImpact: 'Weaker DXY eases FX pressure across Asia, supporting THB, MYR, and CNY, while fiscal-deficit economies (Indonesia) face parallel bond-vigilante scrutiny.',
    },
    historicalParallels: '2024–2026 Structural Deficit & Central Bank Gold Accumulation Cycle',
  },
  {
    id: 'growth_scare',
    number: '06',
    name: 'Risk-Off Growth Scare (Deflationary Slowdown)',
    shortName: 'Growth Scare',
    category: 'stress',
    quadrant: 'Growth ↓ · Inflation ↓',
    tone: 'cyan',
    tagline: 'Recession fears revive the bond-equity hedge: stocks and oil fall while Treasuries rally sharply.',
    overview:
      'Macro momentum rolls over—often triggered by deteriorating labor prints, manufacturing contraction, or AI/capex earnings disappointments. Unlike Stagflation, cooling oil and easing inflation allow 10Y US Treasuries to rally (yields drop sharply) as markets rush to price Fed rate cuts.',
    signature: {
      ust10y: { direction: 'DOWN', label: 'Sharply Lower', rationale: 'Flight-to-quality bid and aggressive Fed cut pricing compress yields.' },
      gold: { direction: 'UP', label: 'Higher (Safe Haven)', rationale: 'Falling real yields and recession hedging support bullion.' },
      oil: { direction: 'DOWN', label: 'Lower', rationale: 'Recession demand fears weigh heavily on crude and industrial metals.' },
      dxy: { direction: 'UP', label: 'Higher (Defensive)', rationale: 'Global risk aversion triggers defensive repatriation into USD & JPY.' },
      sp500: { direction: 'DOWN', label: 'Lower', rationale: 'Forward EPS downgrade risk drives cyclical and beta selloffs.' },
    },
    whatToLookOutFor: [
      'US Non-Farm Payrolls misses, rising unemployment rate (Sahm Rule triggers), or widening high-yield credit spreads (>450 bps).',
      'Bull steepening as 2Y UST plunges faster than 10Y UST—signaling imminent emergency or accelerated Fed easing.',
      'Spillover from orderly growth repricing into forced cross-asset liquidation (if Gold starts falling alongside stocks, it is turning into a Liquidity Crunch).',
    ],
    assetPlaybook: {
      winners: ['10Y–30Y US Treasuries & High-Grade Sovereign Bonds', 'Gold & Defensive Staples / Healthcare', 'Safe-Haven FX (USD, JPY, CHF)'],
      losers: ['Cyclical & Small-Cap Equities (Russell 2000)', 'Crude Oil & Industrial Commodities', 'High-Yield Credit & High-Beta EM FX'],
      ratesAndFx: 'Long sovereign duration works again as a true portfolio hedge; favor bull steepeners and quality FX.',
      asiaEmImpact: 'Lower UST yields and falling Oil are a strong tailwind for low-beta Asian duration (ThaiGB, KTB, CGB, Indian G-Sec), while export equities lag.',
    },
    historicalParallels: 'Aug 2024 Yen-Carry / Payrolls Scare · Q4 2018 Growth Slowdown · 2019 Mid-Cycle Scare',
  },
  {
    id: 'liquidity_crunch',
    number: '07',
    name: 'Liquidity Crunch (USD Wrecking Ball)',
    shortName: 'Liquidity Crunch',
    category: 'stress',
    quadrant: 'Funding Stress · Correlations → 1',
    tone: 'rose',
    tagline: 'Forced deleveraging drives a scramble for US Dollars—selling stocks, oil, and even gold to raise cash.',
    overview:
      'In acute funding or margin-call stress, cross-asset correlations spike toward 1. Investors liquidate winners (including Gold and equities) to meet USD obligations, driving DXY sharply higher while crude collapses and Treasury liquidity turns choppy.',
    signature: {
      ust10y: { direction: 'MIXED', label: 'Volatile / Choppy', rationale: 'Dash-for-cash bond selling battles flight-to-safety inflows.' },
      gold: { direction: 'DOWN', label: 'Lower (Margin Sales)', rationale: 'Liquid winners are sold first to meet USD margin calls.' },
      oil: { direction: 'DOWN', label: 'Sharply Lower', rationale: 'Deleveraging and sudden-stop growth fears hit energy hard.' },
      dxy: { direction: 'UP', label: 'Surging (Squeeze)', rationale: 'Global offshore USD funding shortage triggers dollar squeeze.' },
      sp500: { direction: 'DOWN', label: 'Sharply Lower', rationale: 'De-risking and volatility spikes trigger systematic equity selling.' },
    },
    whatToLookOutFor: [
      'Cross-currency basis swaps (EUR/USD, USD/JPY) blowing out, repo spikes, or VIX jumping above 30–35.',
      'Gold falling simultaneously with S&P 500 and Oil while DXY surges—the unmistakable signature of forced liquidation.',
      'Central bank backstop signals (Fed swap lines, emergency liquidity facilities, or coordinated FX intervention), which mark the bottom and trigger a Policy Pivot.',
    ],
    assetPlaybook: {
      winners: ['US Dollar Cash & Ultra-Short T-Bills (1M–3M)', 'Long Volatility / Tail-Risk Hedges', 'Swiss Franc & Sovereign Bills'],
      losers: ['Leveraged Equities & EM Assets', 'Commodities & High-Yield Credit', 'Initially even Gold during acute margin calls'],
      ratesAndFx: 'Preserve capital in USD T-Bills and dry powder; wait for central bank liquidity injection before re-entering risk.',
      asiaEmImpact: 'Severe foreign outflows across ASEAN (Indonesia, Thailand) and Korea; central banks prioritize FX defense over growth.',
    },
    historicalParallels: 'March 2020 Dash-for-Cash · Oct 2008 Lehman Funding Freeze · Sept 2022 UK Gilt / DXY 114 Peak',
  },
  {
    id: 'policy_pivot',
    number: '08',
    name: 'Policy Pivot / Liquidity Recovery',
    shortName: 'Policy Pivot',
    category: 'expansion',
    quadrant: 'Easing Cycle · Liquidity ↑',
    tone: 'emerald',
    tagline: 'Dovish central bank pivot lowers yields and the Dollar, igniting a broad relief rally in equities and gold.',
    overview:
      'Following a scare or tightening cycle, credible central bank rate cuts or liquidity injections ease financial conditions. Both 10Y Treasury yields and DXY decline simultaneously, unleashing powerful upside across S&P 500 equities, Gold, and Emerging Market assets.',
    signature: {
      ust10y: { direction: 'DOWN', label: 'Lower', rationale: 'Credible rate-cut cycle pulls yields down across the curve.' },
      gold: { direction: 'UP', label: 'Strongly Higher', rationale: 'Dual tailwind from falling real yields and weaker US Dollar.' },
      oil: { direction: 'MIXED', label: 'Stabilizing / Higher', rationale: 'Easing financial conditions put a floor under cyclical demand.' },
      dxy: { direction: 'DOWN', label: 'Lower', rationale: 'Shrinking US rate differential unlocks global risk-on FX rotation.' },
      sp500: { direction: 'UP', label: 'Strongly Higher', rationale: 'Multiple expansion and easing financial conditions lift equities.' },
    },
    whatToLookOutFor: [
      'Whether the easing cycle is a "proactive soft-landing cut" (bullish for equities) vs a "panic cut" into collapsing payrolls.',
      'Rapid USD/Asia strengthening giving BI, BOT, BOK, and RBI room to cut domestic policy rates without FX instability.',
      'Early signs of commodity re-acceleration that could eventually shift the cycle from Policy Pivot into Reflation.',
    ],
    assetPlaybook: {
      winners: ['Gold & Precious Metals', 'S&P 500 Growth + EM Equities', 'EM Local-Currency Bonds (IndoGB, ThaiGB, Indian G-Sec)'],
      losers: ['US Dollar Index (DXY)', 'Short-Volatility Cash Hoarding', 'Defensive Underweights'],
      ratesAndFx: 'Long duration + short USD is the highest-conviction macro pairing; rotate into beaten-down EM carry.',
      asiaEmImpact: 'Optimal sweet spot for Asian fixed income and FX: capital inflows lift IHSG, SET, KOSPI, and compress IndoGB/ThaiGB spreads.',
    },
    historicalParallels: 'Q1 2019 Fed Powell Pivot · Q4 2023 FOMC Dovish Shift · Q2 2020 Liquidity Surge',
  },
];

function getDirection(value: number, flatThreshold: number): AssetDirection {
  if (value > flatThreshold) return 'UP';
  if (value < -flatThreshold) return 'DOWN';
  return 'FLAT';
}

function formatPriorAssetValue(key: RegimeAssetKey, val: number): string {
  if (key === 'ust10y') return `${val.toFixed(2)}%`;
  if (key === 'gold') return `$${val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  if (key === 'oil') return `$${val.toFixed(2)}`;
  if (key === 'dxy') return val.toFixed(2);
  return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function assessLiveMacroRegime(
  data: DailyMacroSnapshot,
  horizon: RegimeHorizon = '1D'
): LiveMacroRegimeAssessment {
  const cfg = REGIME_HORIZON_CONFIG[horizon];
  const histAssets = data.globalMacro.regimeHistory?.assets;

  const tenors = data.globalMacro.yieldCurve.tenors || [];
  const ust10yObj = tenors.find((t) => t.label === '10Y');
  const ust10yYield = ust10yObj?.yield ?? 4.50;
  const ust10yChgBps1D = ust10yObj?.changeBps ?? 0;
  const twoTenSpreadBps = data.globalMacro.yieldCurve.spreads?.twoTenSpread ?? 0;

  const spFuture =
    data.globalMacro.futures.find((f) => f.symbol === 'ES=F' || f.name.toLowerCase().includes('s&p')) ?? {
      symbol: 'ES=F',
      name: 'S&P 500 E-mini',
      price: data.equities?.indexSummary.spxLevel ?? 6800,
      change: 0,
      changePct: data.equities?.indexSummary.spxChangePct ?? 0,
    };

  const dxyFuture =
    data.globalMacro.futures.find((f) => f.symbol === 'DX=F' || f.name.toLowerCase().includes('dollar')) ?? {
      symbol: 'DX=F',
      name: 'US Dollar Index',
      price: 102.0,
      change: 0,
      changePct: 0,
    };

  const goldComm =
    data.globalMacro.commodities.find((c) => c.symbol === 'GC=F' || c.name.toLowerCase().includes('gold')) ?? {
      symbol: 'GC=F',
      name: 'Gold Futures',
      price: 3000,
      unit: '$/t.oz',
      change: 0,
      changePct: 0,
    };

  const oilComm =
    data.globalMacro.commodities.find((c) => c.symbol === 'CL=F' || c.name.toLowerCase().includes('wti')) ??
    data.globalMacro.commodities.find((c) => c.symbol === 'BZ=F' || c.name.toLowerCase().includes('brent')) ?? {
      symbol: 'CL=F',
      name: 'WTI Crude Oil',
      price: 75,
      unit: '$/bbl',
      change: 0,
      changePct: 0,
    };

  const getHorizonPoint = (key: RegimeAssetKey) => histAssets?.[key]?.horizons?.[horizon];

  const ustPt = getHorizonPoint('ust10y');
  const goldPt = getHorizonPoint('gold');
  const oilPt = getHorizonPoint('oil');
  const dxyPt = getHorizonPoint('dxy');
  const spPt = getHorizonPoint('sp500');

  const availablePointsCount = [ustPt, goldPt, oilPt, dxyPt, spPt].filter(Boolean).length;
  const hasHistoricalData = horizon === '1D' ? true : availablePointsCount >= 4;

  const ust10yDelta = horizon === '1D' ? ust10yChgBps1D : (ustPt?.change ?? 0);
  const goldDelta = horizon === '1D' ? goldComm.changePct : (goldPt?.change ?? 0);
  const oilDelta = horizon === '1D' ? oilComm.changePct : (oilPt?.change ?? 0);
  const dxyDelta = horizon === '1D' ? dxyFuture.changePct : (dxyPt?.change ?? 0);
  const spDelta = horizon === '1D' ? spFuture.changePct : (spPt?.change ?? 0);

  const ustDir = getDirection(ust10yDelta, cfg.deadbands.ust10y);
  const goldDir = getDirection(goldDelta, cfg.deadbands.gold);
  const oilDir = getDirection(oilDelta, cfg.deadbands.oil);
  const dxyDir = getDirection(dxyDelta, cfg.deadbands.dxy);
  const spDir = getDirection(spDelta, cfg.deadbands.sp500);

  const ustLevelScore = ust10yYield >= 4.55 ? 1 : ust10yYield <= 3.75 ? -1 : 0;
  const ustLevelTag =
    ust10yYield >= 4.55 ? 'Elevated (Restrictive)' : ust10yYield <= 3.75 ? 'Accommodative' : 'Neutral Band';

  const goldLevelScore = goldComm.price >= 2850 ? 1 : goldComm.price <= 2200 ? -1 : 0;
  const goldLevelTag =
    goldComm.price >= 2850 ? 'Structural Bid' : goldComm.price <= 2200 ? 'Subdued' : 'Rangebound';

  const oilLevelScore = oilComm.price >= 80 ? 1 : oilComm.price <= 66 ? -1 : 0;
  const oilLevelTag =
    oilComm.price >= 80 ? 'Inflationary (>$80)' : oilComm.price <= 66 ? 'Disinflationary (<$66)' : 'Balanced ($66–$80)';

  const dxyLevelScore = dxyFuture.price >= 103 ? 1 : dxyFuture.price <= 99 ? -1 : 0;
  const dxyLevelTag =
    dxyFuture.price >= 103 ? 'Strong USD (>103)' : dxyFuture.price <= 99 ? 'Soft USD (<99)' : 'Mid-Range (99–103)';

  const spLevelScore = spDelta >= cfg.spRiskBandPct ? 1 : spDelta <= -cfg.spRiskBandPct ? -1 : 0;
  const spLevelTag =
    spDelta >= cfg.spRiskBandPct
      ? `Risk-On (${horizon})`
      : spDelta <= -cfg.spRiskBandPct
        ? `Risk-Off (${horizon})`
        : 'Consolidating';

  const signals: LiveAssetSignal[] = [
    {
      key: 'ust10y',
      label: '10Y US Treasury',
      ticker: 'US10Y',
      displayValue: `${ust10yYield.toFixed(2)}%`,
      displayDelta:
        !hasHistoricalData && !ustPt
          ? '—'
          : `${ust10yDelta >= 0 ? '+' : ''}${ust10yDelta.toFixed(1)} bps`,
      rawValue: ust10yYield,
      rawDelta: ust10yDelta,
      direction: ustDir,
      levelTag: ustLevelTag,
      levelScore: ustLevelScore,
      anchorDate: ustPt?.anchorDate,
      priorDisplayValue: ustPt ? formatPriorAssetValue('ust10y', ustPt.priorValue) : undefined,
      tradingDays: ustPt?.tradingDays,
      source: histAssets?.ust10y?.source || data.globalMacro.yieldCurve.source || 'US Treasury CSV + CNBC',
    },
    {
      key: 'gold',
      label: 'Gold Futures',
      ticker: goldComm.symbol,
      displayValue: `$${goldComm.price.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`,
      displayDelta:
        !hasHistoricalData && !goldPt
          ? '—'
          : `${goldDelta >= 0 ? '+' : ''}${goldDelta.toFixed(2)}%`,
      rawValue: goldComm.price,
      rawDelta: goldDelta,
      direction: goldDir,
      levelTag: goldLevelTag,
      levelScore: goldLevelScore,
      anchorDate: goldPt?.anchorDate,
      priorDisplayValue: goldPt ? formatPriorAssetValue('gold', goldPt.priorValue) : undefined,
      tradingDays: goldPt?.tradingDays,
      source: histAssets?.gold?.source || 'Yahoo Finance v8 (GC=F)',
    },
    {
      key: 'oil',
      label: 'WTI Crude Oil',
      ticker: oilComm.symbol,
      displayValue: `$${oilComm.price.toFixed(2)}`,
      displayDelta:
        !hasHistoricalData && !oilPt
          ? '—'
          : `${oilDelta >= 0 ? '+' : ''}${oilDelta.toFixed(2)}%`,
      rawValue: oilComm.price,
      rawDelta: oilDelta,
      direction: oilDir,
      levelTag: oilLevelTag,
      levelScore: oilLevelScore,
      anchorDate: oilPt?.anchorDate,
      priorDisplayValue: oilPt ? formatPriorAssetValue('oil', oilPt.priorValue) : undefined,
      tradingDays: oilPt?.tradingDays,
      source: histAssets?.oil?.source || 'Yahoo Finance v8 (CL=F)',
    },
    {
      key: 'dxy',
      label: 'US Dollar Index',
      ticker: dxyFuture.symbol,
      displayValue: dxyFuture.price.toFixed(2),
      displayDelta:
        !hasHistoricalData && !dxyPt
          ? '—'
          : `${dxyDelta >= 0 ? '+' : ''}${dxyDelta.toFixed(2)}%`,
      rawValue: dxyFuture.price,
      rawDelta: dxyDelta,
      direction: dxyDir,
      levelTag: dxyLevelTag,
      levelScore: dxyLevelScore,
      anchorDate: dxyPt?.anchorDate,
      priorDisplayValue: dxyPt ? formatPriorAssetValue('dxy', dxyPt.priorValue) : undefined,
      tradingDays: dxyPt?.tradingDays,
      source: histAssets?.dxy?.source || 'Yahoo Finance v8 (DX-Y.NYB)',
    },
    {
      key: 'sp500',
      label: 'S&P 500 Futures',
      ticker: spFuture.symbol,
      displayValue: spFuture.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      displayDelta:
        !hasHistoricalData && !spPt
          ? '—'
          : `${spDelta >= 0 ? '+' : ''}${spDelta.toFixed(2)}%`,
      rawValue: spFuture.price,
      rawDelta: spDelta,
      direction: spDir,
      levelTag: spLevelTag,
      levelScore: spLevelScore,
      anchorDate: spPt?.anchorDate,
      priorDisplayValue: spPt ? formatPriorAssetValue('sp500', spPt.priorValue) : undefined,
      tradingDays: spPt?.tradingDays,
      source: histAssets?.sp500?.source || 'Yahoo Finance v8 (ES=F)',
    },
  ];

  const signalMap: Record<RegimeAssetKey, LiveAssetSignal> = {
    ust10y: signals[0],
    gold: signals[1],
    oil: signals[2],
    dxy: signals[3],
    sp500: signals[4],
  };

  // Structural-level alignment weights per regime (captures macro backdrop alongside horizon momentum)
  const structuralExpectation: Record<MacroRegimeId, Partial<Record<RegimeAssetKey, number>>> = {
    goldilocks: { ust10y: -1, oil: -1, dxy: -1, gold: 1 },
    reflation: { ust10y: 1, oil: 1, dxy: -1 },
    overheating: { ust10y: 1, dxy: 1, oil: 1 },
    stagflation: { ust10y: 1, oil: 1, gold: 1 },
    fiscal_dominance: { ust10y: 1, gold: 1, dxy: -1 },
    growth_scare: { oil: -1, dxy: 1, gold: 1 },
    liquidity_crunch: { dxy: 1, oil: -1 },
    policy_pivot: { ust10y: -1, dxy: -1, gold: 1 },
  };

  // Asset weights: S&P 500 and 10Y UST carry slightly higher macro regime diagnostic weight
  const assetWeights: Record<RegimeAssetKey, number> = {
    ust10y: 1.25,
    sp500: 1.3,
    oil: 1.05,
    dxy: 1.05,
    gold: 1.0,
  };

  const scored: RegimeScoreResult[] = MACRO_REGIMES.map((regime) => {
    let momentumPoints = 0;
    let structuralPoints = 0;
    let maxPossible = 0;
    let alignedCount = 0;
    const assetAlignment: Record<RegimeAssetKey, 'aligned' | 'partial' | 'diverging'> = {
      ust10y: 'partial',
      gold: 'partial',
      oil: 'partial',
      dxy: 'partial',
      sp500: 'partial',
    };

    const keys: RegimeAssetKey[] = ['ust10y', 'gold', 'oil', 'dxy', 'sp500'];
    for (const k of keys) {
      const w = assetWeights[k];
      const live = signalMap[k];
      const exp = regime.signature[k].direction;
      maxPossible += w * 1.35;

      // Horizon Momentum alignment (0 to 1.0 * w)
      let momPoints = 0;
      if (exp === 'MIXED') {
        momPoints = 0.55 * w;
        assetAlignment[k] = 'partial';
      } else if (exp === 'FLAT') {
        momPoints = live.direction === 'FLAT' ? 1.0 * w : 0.4 * w;
        assetAlignment[k] = live.direction === 'FLAT' ? 'aligned' : 'partial';
      } else if (live.direction === exp) {
        momPoints = 1.0 * w;
        assetAlignment[k] = 'aligned';
        alignedCount += 1;
      } else if (live.direction === 'FLAT') {
        const structExp = structuralExpectation[regime.id][k];
        if (structExp !== undefined && live.levelScore === structExp) {
          momPoints = 0.78 * w;
          assetAlignment[k] = 'aligned';
          alignedCount += 1;
        } else {
          momPoints = 0.45 * w;
          assetAlignment[k] = 'partial';
        }
      } else {
        const structExp = structuralExpectation[regime.id][k];
        if (structExp !== undefined && live.levelScore === structExp) {
          momPoints = 0.35 * w;
          assetAlignment[k] = 'partial';
        } else {
          momPoints = -0.25 * w;
          assetAlignment[k] = 'diverging';
        }
      }

      // Structural Level bonus (0 to 0.35 * w)
      let structBonus = 0.12 * w;
      const structExp = structuralExpectation[regime.id][k];
      if (structExp !== undefined) {
        if (live.levelScore === structExp) {
          structBonus = 0.35 * w;
        } else if (live.levelScore === -structExp) {
          structBonus = -0.1 * w;
        }
      }

      momentumPoints += momPoints;
      structuralPoints += structBonus;
    }

    // Specific cross-asset synergy adjustments for institutional realism
    let synergyBonus = 0;
    let synergyRule: string | null = null;
    if (regime.id === 'growth_scare' && ustDir === 'DOWN' && spDir === 'DOWN' && oilDir === 'DOWN') {
      synergyBonus = 0.95;
      synergyRule = `UST ↓ + S&P ↓ + Oil ↓ (${horizon}) flight-to-safety triad (+0.95)`;
    }
    if (regime.id === 'stagflation' && oilLevelScore === 1 && ustLevelScore === 1 && spDir === 'DOWN') {
      synergyBonus = 0.65;
      synergyRule = `Elevated Oil + Elevated UST + S&P ↓ (${horizon}) supply-shock squeeze (+0.65)`;
    }
    if (regime.id === 'overheating' && ustDir === 'UP' && dxyDir === 'UP' && spDir === 'DOWN') {
      synergyBonus = 0.85;
      synergyRule = `UST ↑ + DXY ↑ + S&P ↓ (${horizon}) hawkish tightening squeeze (+0.85)`;
    }
    if (regime.id === 'goldilocks' && spDir === 'UP' && ustDir !== 'UP' && oilDir !== 'UP') {
      synergyBonus = 0.85;
      synergyRule = `S&P ↑ with contained UST & Oil (${horizon}) disinflationary rally (+0.85)`;
    }
    if (regime.id === 'reflation' && spDir === 'UP' && ustDir === 'UP' && oilDir === 'UP') {
      synergyBonus = 0.85;
      synergyRule = `S&P ↑ + UST ↑ + Oil ↑ (${horizon}) pro-cyclical boom triad (+0.85)`;
    }
    if (regime.id === 'liquidity_crunch' && dxyDir === 'UP' && spDir === 'DOWN' && goldDir === 'DOWN' && oilDir === 'DOWN') {
      synergyBonus = 1.05;
      synergyRule = `DXY ↑ while S&P, Gold & Oil drop (${horizon}) margin liquidation (+1.05)`;
    }
    if (regime.id === 'policy_pivot' && ustDir === 'DOWN' && dxyDir === 'DOWN' && spDir === 'UP') {
      synergyBonus = 0.9;
      synergyRule = `UST ↓ + DXY ↓ + S&P ↑ (${horizon}) liquidity easing triad (+0.90)`;
    }
    if (regime.id === 'fiscal_dominance' && ustLevelScore === 1 && goldLevelScore === 1 && twoTenSpreadBps >= 20 && dxyDir !== 'UP') {
      synergyBonus = 0.7;
      synergyRule = `High UST + Steep 2s10s + Structural Gold Bid + Soft DXY (${horizon}) (+0.70)`;
    }

    const score = momentumPoints + structuralPoints + synergyBonus;
    const maxDenominator = maxPossible + 0.5;
    const clampedPct = Math.max(12, Math.min(96, Math.round((score / maxDenominator) * 100)));
    return {
      regime,
      matchPct: clampedPct,
      rawScore: score,
      alignedCount,
      assetAlignment,
      scoreBreakdown: {
        momentumPoints: Number(momentumPoints.toFixed(2)),
        structuralPoints: Number(structuralPoints.toFixed(2)),
        synergyBonus: Number(synergyBonus.toFixed(2)),
        synergyRule,
        maxDenominator: Number(maxDenominator.toFixed(2)),
      },
    };
  });

  scored.sort((a, b) => b.rawScore - a.rawScore);

  const primary = scored[0];
  const secondary = scored[1];
  const spreadGap = primary.matchPct - secondary.matchPct;
  const convictionLabel: LiveMacroRegimeAssessment['convictionLabel'] =
    primary.alignedCount >= 4 && spreadGap >= 8
      ? 'High Alignment'
      : primary.alignedCount >= 3 || spreadGap >= 4
        ? 'Moderate Alignment'
        : 'Transitional / Mixed';

  const anchorSample = spPt?.anchorDate || ustPt?.anchorDate || oilPt?.anchorDate || '';
  const anchorDateSummary = anchorSample
    ? `vs ${anchorSample} close`
    : horizon === '1D'
      ? 'vs prior session close'
      : 'Historical lookback pending refresh';

  const divergingSignals = signals.filter((s) => primary.assetAlignment[s.key] === 'diverging');
  const transitionWatch = !hasHistoricalData
    ? `Historical ${horizon} closes are not yet embedded in this snapshot; refresh live market data to score the ${cfg.label} window.`
    : divergingSignals.length > 0
      ? `Over ${horizon}, ${divergingSignals.map((s) => `${s.label} (${s.displayDelta})`).join(' & ')} diverge from textbook ${primary.regime.shortName}; watch if this widens into ${secondary.regime.shortName}.`
      : `Core 5-asset ${horizon} move confirms ${primary.regime.shortName}; monitor ${secondary.regime.shortName} transition risk if 10Y UST (${signalMap.ust10y.displayValue}) or Oil (${signalMap.oil.displayValue}) reverses direction.`;

  return {
    horizon,
    horizonLabel: cfg.label,
    hasHistoricalData,
    anchorDateSummary,
    primary,
    secondary,
    ranked: scored,
    signals,
    signalMap,
    twoTenSpreadBps,
    convictionLabel,
    transitionWatch,
  };
}

export function assessMultiHorizonMacroRegime(data: DailyMacroSnapshot): MultiHorizonRegimeAssessment {
  const byHorizon: Record<RegimeHorizon, LiveMacroRegimeAssessment> = {
    '1D': assessLiveMacroRegime(data, '1D'),
    '5D': assessLiveMacroRegime(data, '5D'),
    '1M': assessLiveMacroRegime(data, '1M'),
    '3M': assessLiveMacroRegime(data, '3M'),
  };

  const hasMultiHorizonData = byHorizon['5D'].hasHistoricalData && byHorizon['1M'].hasHistoricalData && byHorizon['3M'].hasHistoricalData;

  const trajectory: RegimeTrajectoryStep[] = TRAJECTORY_ORDER.map((h, idx) => {
    const curr = byHorizon[h];
    const prev = idx > 0 ? byHorizon[TRAJECTORY_ORDER[idx - 1]] : null;
    const changedFromPrior =
      Boolean(prev && prev.hasHistoricalData && curr.hasHistoricalData && prev.primary.regime.id !== curr.primary.regime.id);
    const anchorDate =
      curr.signalMap.sp500.anchorDate ||
      curr.signalMap.ust10y.anchorDate ||
      curr.signalMap.oil.anchorDate ||
      (h === '1D' ? 'Prior Close' : 'Pending');

    return {
      horizon: h,
      horizonLabel: REGIME_HORIZON_CONFIG[h].label,
      regime: curr.primary.regime,
      matchPct: curr.primary.matchPct,
      alignedCount: curr.primary.alignedCount,
      runnerUpShortName: curr.secondary.regime.shortName,
      runnerUpMatchPct: curr.secondary.matchPct,
      changedFromPrior,
      priorRegimeShortName: prev ? prev.primary.regime.shortName : null,
      hasData: curr.hasHistoricalData,
      anchorDate,
    };
  });

  // Compute plain-English shift summary comparing 3M -> 1M -> 5D -> 1D
  let shiftSummary: RegimeShiftSummary;
  if (!hasMultiHorizonData) {
    shiftSummary = {
      status: '1D Snapshot Only',
      tone: 'slate',
      headline: `1D Active: ${byHorizon['1D'].primary.regime.shortName} (${byHorizon['1D'].primary.matchPct}% Fit) · Multi-horizon history pending refresh`,
      detail: 'Run a live market data refresh to populate verified 5D, 1M, and 3M historical closes for cross-horizon regime comparison.',
    };
  } else {
    const r3m = byHorizon['3M'].primary.regime;
    const r1m = byHorizon['1M'].primary.regime;
    const r5d = byHorizon['5D'].primary.regime;
    const r1d = byHorizon['1D'].primary.regime;

    // Identify biggest asset direction reversals between 3M/1M and 1D/5D
    const flips: string[] = [];
    const assetOrder: RegimeAssetKey[] = ['ust10y', 'sp500', 'oil', 'dxy', 'gold'];
    for (const k of assetOrder) {
      const d3m = byHorizon['3M'].signalMap[k];
      const d1d = byHorizon['1D'].signalMap[k];
      if (d3m.direction !== 'FLAT' && d1d.direction !== 'FLAT' && d3m.direction !== d1d.direction) {
        flips.push(`${d1d.label} (3M ${d3m.displayDelta} vs 1D ${d1d.displayDelta})`);
      }
    }
    const driverNote =
      flips.length > 0
        ? `Key divergence: ${flips.slice(0, 2).join('; ')}.`
        : `All core assets remain broadly aligned across 3M (${r3m.shortName}) and 1D (${r1d.shortName}).`;

    if (r3m.id === r1m.id && r1m.id === r5d.id && r5d.id === r1d.id) {
      shiftSummary = {
        status: 'Entrenched Regime',
        tone: 'emerald',
        headline: `${r1d.shortName} persists across every horizon (3M → 1M → 5D → 1D)`,
        detail: `No regime break detected from 3-month structural trend into today's 1D tape (${byHorizon['3M'].primary.matchPct}% 3M fit vs ${byHorizon['1D'].primary.matchPct}% 1D fit). ${driverNote}`,
      };
    } else if (r3m.id === r1m.id && r5d.id === r1d.id && r1m.id !== r5d.id) {
      shiftSummary = {
        status: 'Regime Inflection',
        tone: 'amber',
        headline: `Shifted from ${r3m.shortName} (3M/1M) into ${r1d.shortName} (5D/1D)`,
        detail: `Multi-day 5D and 1D price action have both rotated out of the 1M–3M backdrop, signaling an emerging regime inflection rather than a single-session anomaly. ${driverNote}`,
      };
    } else if (r3m.id === r1m.id && r1m.id === r5d.id && r1d.id !== r5d.id) {
      shiftSummary = {
        status: 'Tactical Counter-Trend',
        tone: 'sky',
        headline: `1D ${r1d.shortName} diverges from entrenched 5D–3M ${r3m.shortName}`,
        detail: `Today's 1-day move breaks from the 5D, 1M, and 3M regime (${r3m.shortName}); watch whether 5D momentum confirms before treating as a structural shift. ${driverNote}`,
      };
    } else if (r1m.id === r5d.id && r5d.id === r1d.id && r3m.id !== r1m.id) {
      shiftSummary = {
        status: 'Regime Inflection',
        tone: 'amber',
        headline: `Confirmed transition from 3M ${r3m.shortName} to ${r1d.shortName} (1M–1D)`,
        detail: `The regime shift has now persisted across 1M, 5D, and 1D windows, establishing ${r1d.shortName} as the active medium-term backdrop. ${driverNote}`,
      };
    } else {
      shiftSummary = {
        status: 'Short-Term Rotation',
        tone: 'rose',
        headline: `Active rotation across horizons: 3M ${r3m.shortName} → 1M ${r1m.shortName} → 5D ${r5d.shortName} → 1D ${r1d.shortName}`,
        detail: `Cross-asset leadership is actively churning between lookback windows, indicating a transitional macro tape with elevated inflection risk. ${driverNote}`,
      };
    }
  }

  const orderedAssetKeys: RegimeAssetKey[] = ['ust10y', 'sp500', 'oil', 'dxy', 'gold'];
  const assetMatrixRows: AssetMultiHorizonRow[] = orderedAssetKeys.map((k) => {
    const sig1D = byHorizon['1D'].signalMap[k];
    const unit: 'bps' | '%' = k === 'ust10y' ? 'bps' : '%';
    return {
      key: k,
      label: sig1D.label,
      ticker: sig1D.ticker,
      spotDisplay: sig1D.displayValue,
      unit,
      source: sig1D.source || 'Live Feed',
      byHorizon: {
        '1D': {
          hasData: true,
          displayDelta: byHorizon['1D'].signalMap[k].displayDelta,
          rawDelta: byHorizon['1D'].signalMap[k].rawDelta,
          direction: byHorizon['1D'].signalMap[k].direction,
          anchorDate: byHorizon['1D'].signalMap[k].anchorDate || 'Prior Close',
          priorDisplay: byHorizon['1D'].signalMap[k].priorDisplayValue || '—',
        },
        '5D': {
          hasData: byHorizon['5D'].hasHistoricalData && Boolean(byHorizon['5D'].signalMap[k].anchorDate),
          displayDelta: byHorizon['5D'].signalMap[k].displayDelta,
          rawDelta: byHorizon['5D'].signalMap[k].rawDelta,
          direction: byHorizon['5D'].signalMap[k].direction,
          anchorDate: byHorizon['5D'].signalMap[k].anchorDate || 'Pending',
          priorDisplay: byHorizon['5D'].signalMap[k].priorDisplayValue || '—',
        },
        '1M': {
          hasData: byHorizon['1M'].hasHistoricalData && Boolean(byHorizon['1M'].signalMap[k].anchorDate),
          displayDelta: byHorizon['1M'].signalMap[k].displayDelta,
          rawDelta: byHorizon['1M'].signalMap[k].rawDelta,
          direction: byHorizon['1M'].signalMap[k].direction,
          anchorDate: byHorizon['1M'].signalMap[k].anchorDate || 'Pending',
          priorDisplay: byHorizon['1M'].signalMap[k].priorDisplayValue || '—',
        },
        '3M': {
          hasData: byHorizon['3M'].hasHistoricalData && Boolean(byHorizon['3M'].signalMap[k].anchorDate),
          displayDelta: byHorizon['3M'].signalMap[k].displayDelta,
          rawDelta: byHorizon['3M'].signalMap[k].rawDelta,
          direction: byHorizon['3M'].signalMap[k].direction,
          anchorDate: byHorizon['3M'].signalMap[k].anchorDate || 'Pending',
          priorDisplay: byHorizon['3M'].signalMap[k].priorDisplayValue || '—',
        },
      },
    };
  });

  return {
    hasMultiHorizonData,
    historyAsOfSGT: data.globalMacro.regimeHistory?.asOfSGT || data.metadata.lastUpdatedSGT,
    historySources:
      data.globalMacro.regimeHistory?.sources ||
      data.dataProvenance?.macroRegime?.source ||
      'US Treasury Par Curve CSV + Yahoo Finance v8 (6M Daily)',
    byHorizon,
    trajectory,
    shiftSummary,
    assetMatrixRows,
  };
}

