import React from 'react';
import { DailyMacroSnapshot, RegimeHorizon } from '../types/market';
import { MarketTickerMatrices } from './MarketTickerMatrices';
import { YieldCurveChart } from './YieldCurveChart';
import { TopMacroNews } from './TopMacroNews';
import { ArgonCommentaryBox } from './ArgonCommentaryBox';
import { MacroRegimeCard } from './MacroRegimeCard';
import { buildGlobalArgonCommentary } from '../utils/argonSynthesis';

interface GlobalMacroTabProps {
  data: DailyMacroSnapshot;
  selectedRegimeHorizon?: RegimeHorizon;
  onRegimeHorizonChange?: (horizon: RegimeHorizon) => void;
  canRegenerate?: boolean;
  isRegenerating?: boolean;
  regenerateError?: string | null;
  onRegenerate?: () => void;
  onOpenRegimeGuide?: () => void;
}

export const GlobalMacroTab: React.FC<GlobalMacroTabProps> = ({
  data,
  selectedRegimeHorizon = '1D',
  onRegimeHorizonChange,
  canRegenerate = false,
  isRegenerating = false,
  regenerateError = null,
  onRegenerate,
  onOpenRegimeGuide,
}) => {
  const { futures, fxRates, commodities, yieldCurve, topNews } = data.globalMacro;
  const argonCommentary = data.globalMacro.argonCommentary ?? buildGlobalArgonCommentary(data);

  return (
    <div className="space-y-4">
      {/* 1. Market Tickers Bar: Futures, FX, and Commodities */}
      <MarketTickerMatrices
        futures={futures}
        fxRates={fxRates}
        commodities={commodities}
        provenance={data.dataProvenance}
        lastUpdatedSGT={data.metadata.lastUpdatedSGT}
      />

      {/* 2. Live 5-Asset Macro Regime Classifier (10Y UST, Gold, Oil, DXY, S&P 500) */}
      <MacroRegimeCard
        data={data}
        selectedHorizon={selectedRegimeHorizon}
        onHorizonChange={onRegimeHorizonChange}
        onOpenRegimeGuide={onOpenRegimeGuide}
      />

      {/* 3. Gemini 4 Global Macro Synthesis & Critical Watchlist */}
      <ArgonCommentaryBox
        commentary={argonCommentary}
        lastUpdatedSGT={data.metadata.lastUpdatedSGT}
        canRegenerate={canRegenerate}
        isRegenerating={isRegenerating}
        regenerateError={regenerateError}
        onRegenerate={onRegenerate}
      />

      {/* 3. Main Two-Section Layout: Yield Curve & Top 10 Macro News */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* US Treasury Yield Curve Benchmark (5 cols) */}
        <div className="lg:col-span-5">
          <YieldCurveChart
            data={yieldCurve}
            provenance={data.dataProvenance?.usYieldCurve}
            lastUpdatedSGT={data.metadata.lastUpdatedSGT}
          />
        </div>

        {/* Top 10 Global & US Macro News (7 cols) */}
        <div className="lg:col-span-7">
          <TopMacroNews
            news={topNews}
            provenance={data.dataProvenance?.globalNews}
            lastUpdatedSGT={data.metadata.lastUpdatedSGT}
          />
        </div>
      </div>
    </div>
  );
};

