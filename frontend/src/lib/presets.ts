import { RiskConfig, RuleGroup } from "@/lib/api";

export const DEFAULT_RISK: RiskConfig = {
  stop: { type: "atr", period: 14, mult: 2.0 },
  target: { type: "rr", ratio: 2.0 },
  trailing: { enabled: false },
  sizing: { type: "risk_pct", value: 1.0 },
  capital: 1_000_000,
  commission_pct: 0.03,
  slippage_pct: 0.05,
  max_open_positions: 10,
};

export interface PresetPeriodField {
  key: string;
  label: string;
  default: number;
}

export interface PresetRules {
  entryLong: RuleGroup;
  exitLong: RuleGroup;
}

export interface PresetDef {
  key: string;
  title: string;
  description: string;
  defaultTimeframe: string;
  defaultDirection: "long" | "short" | "both";
  periodFields: PresetPeriodField[];
  buildRules: (periods: Record<string, number>) => PresetRules;
}

export const PRESETS: PresetDef[] = [
  {
    key: "golden_cross",
    title: "Golden Cross",
    description: "Classic trend-following: fast EMA crossing above a slow EMA.",
    defaultTimeframe: "day",
    defaultDirection: "long",
    periodFields: [
      { key: "fast", label: "Fast EMA", default: 50 },
      { key: "slow", label: "Slow EMA", default: 200 },
    ],
    buildRules: (p) => ({
      entryLong: {
        all: [{ left: { ind: "ema", period: p.fast }, op: "crosses_above", right: { ind: "ema", period: p.slow } }],
      },
      exitLong: {
        all: [{ left: { ind: "ema", period: p.fast }, op: "crosses_below", right: { ind: "ema", period: p.slow } }],
      },
    }),
  },
  {
    key: "rsi_reversal",
    title: "RSI Reversal",
    description: "Enter as RSI recovers out of oversold; exit once it reaches overbought.",
    defaultTimeframe: "1h",
    defaultDirection: "long",
    periodFields: [
      { key: "rsi_period", label: "RSI period", default: 14 },
      { key: "oversold", label: "Oversold level", default: 30 },
      { key: "overbought", label: "Overbought level", default: 70 },
    ],
    buildRules: (p) => ({
      entryLong: {
        all: [{ left: { ind: "rsi", period: p.rsi_period }, op: "crosses_above", right: { const: p.oversold } }],
      },
      exitLong: {
        all: [{ left: { ind: "rsi", period: p.rsi_period }, op: "crosses_above", right: { const: p.overbought } }],
      },
    }),
  },
  {
    key: "macd_momentum",
    title: "MACD Momentum",
    description: "Enter on a MACD/signal-line crossover, exit on the reverse cross.",
    defaultTimeframe: "1h",
    defaultDirection: "long",
    periodFields: [],
    buildRules: () => ({
      entryLong: {
        all: [{ left: { ind: "macd" }, op: "crosses_above", right: { ind: "macd", field: "macd_signal" } }],
      },
      exitLong: {
        all: [{ left: { ind: "macd" }, op: "crosses_below", right: { ind: "macd", field: "macd_signal" } }],
      },
    }),
  },
  {
    key: "breakout",
    title: "Breakout",
    description: "Enter when price closes above the Bollinger upper band, exit when the trend (EMA 20) breaks.",
    defaultTimeframe: "day",
    defaultDirection: "long",
    periodFields: [{ key: "bb_period", label: "Bollinger period", default: 20 }],
    buildRules: (p) => ({
      entryLong: {
        all: [
          {
            left: { price: "close" },
            op: "crosses_above",
            right: { ind: "bollinger", period: p.bb_period, field: "bb_upper" },
          },
        ],
      },
      exitLong: {
        all: [{ left: { price: "close" }, op: "crosses_below", right: { ind: "ema", period: 20 } }],
      },
    }),
  },
  {
    key: "bollinger_squeeze",
    title: "Bollinger Squeeze",
    description:
      "A tighter-band breakout: uses a shorter Bollinger lookback than the standard Breakout preset, so its band hugs price more closely and fires earlier/more often.",
    defaultTimeframe: "day",
    defaultDirection: "long",
    periodFields: [{ key: "bb_period", label: "Bollinger period", default: 10 }],
    buildRules: (p) => ({
      entryLong: {
        all: [
          {
            left: { price: "close" },
            op: "crosses_above",
            right: { ind: "bollinger", period: p.bb_period, field: "bb_upper" },
          },
        ],
      },
      exitLong: {
        all: [{ left: { price: "close" }, op: "crosses_below", right: { ind: "ema", period: 20 } }],
      },
    }),
  },
];
