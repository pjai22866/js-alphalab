"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Repeat,
  Shrink,
  TrendingUp,
  Wand2,
} from "lucide-react";
import Card from "@/components/Card";
import NumberField from "@/components/NumberField";
import Pill from "@/components/Pill";
import { api, RiskConfig, StrategyConfig, UniverseOut } from "@/lib/api";
import { DEFAULT_RISK, PresetDef, PRESETS } from "@/lib/presets";
import { stringifyRuleGroup } from "@/lib/ruleFormula";

const TIMEFRAMES = ["15m", "30m", "1h", "day"];

const PRESET_ICONS: Record<string, typeof TrendingUp> = {
  golden_cross: TrendingUp,
  rsi_reversal: Repeat,
  macd_momentum: Activity,
  breakout: ArrowUpRight,
  bollinger_squeeze: Shrink,
};

const inputClass =
  "font-data rounded-md border border-border bg-page px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none";

function buildStopConfig(
  stopType: "fixed" | "atr" | "swing",
  stopPct: number,
  atrPeriod: number,
  atrMult: number,
  swingPeriod: number,
  swingBuffer: number
): RiskConfig["stop"] {
  if (stopType === "fixed") return { type: "fixed", pct: stopPct };
  if (stopType === "atr") return { type: "atr", period: atrPeriod, mult: atrMult };
  return { type: "swing", period: swingPeriod, buffer_pct: swingBuffer };
}

export default function BuilderLandingPage() {
  const router = useRouter();
  const [universes, setUniverses] = useState<UniverseOut[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState("day");
  const [periods, setPeriods] = useState<Record<string, number>>({});

  const defaultStop = DEFAULT_RISK.stop;
  const [stopType, setStopType] = useState<"fixed" | "atr" | "swing">(defaultStop.type);
  const [stopPct, setStopPct] = useState(5);
  const [atrPeriod, setAtrPeriod] = useState(defaultStop.period ?? 14);
  const [atrMult, setAtrMult] = useState(defaultStop.mult ?? 2.0);
  const [swingPeriod, setSwingPeriod] = useState(10);
  const [swingBuffer, setSwingBuffer] = useState(0.5);

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getUniverses().then(setUniverses);
  }, []);

  const selectedPreset = PRESETS.find((p) => p.key === selectedKey) ?? null;

  function selectPreset(preset: PresetDef) {
    setSelectedKey(preset.key);
    setTimeframe(preset.defaultTimeframe);
    setPeriods(Object.fromEntries(preset.periodFields.map((f) => [f.key, f.default])));
    setStopType(defaultStop.type);
    setAtrPeriod(defaultStop.period ?? 14);
    setAtrMult(defaultStop.mult ?? 2.0);
    setError(null);
  }

  function buildConfig(): StrategyConfig {
    const rules = selectedPreset!.buildRules(periods);
    return {
      name: selectedPreset!.title,
      universe: universes[0]?.key ?? "nifty500",
      timeframe,
      date_range: { from: "2024-01-01", to: "2026-07-01" },
      direction: "long",
      entry_long: rules.entryLong,
      exit_long: rules.exitLong,
      htf_filter: { enabled: false, timeframe: null, all: [] },
      risk: {
        ...DEFAULT_RISK,
        stop: buildStopConfig(stopType, stopPct, atrPeriod, atrMult, swingPeriod, swingBuffer),
      },
    };
  }

  async function handleRun() {
    if (!selectedPreset) return;
    setRunning(true);
    setError(null);
    try {
      const strategy = await api.createStrategy(buildConfig());
      const { run_id } = await api.triggerRun(strategy.id);
      router.push(`/results/${run_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setRunning(false);
    }
  }

  function handleCustomizeFurther() {
    if (!selectedPreset) return;
    localStorage.setItem("alphalab_clone_config", JSON.stringify(buildConfig()));
    router.push("/builder/classic?clone=1");
  }

  const rules = selectedPreset ? selectedPreset.buildRules(periods) : null;

  return (
    <div className="flex flex-col gap-6 pb-16">
      <h1 className="text-3xl font-bold tracking-tight">Strategy Builder</h1>

      <div className="grid grid-cols-3 gap-4">
        {PRESETS.map((preset) => {
          const Icon = PRESET_ICONS[preset.key];
          const active = selectedKey === preset.key;
          return (
            <Card
              key={preset.key}
              hoverable
              className={`cursor-pointer text-left ${active ? "border-accent" : ""}`}
            >
              <button type="button" onClick={() => selectPreset(preset)} className="w-full text-left">
                <Icon size={18} className="text-text-muted" strokeWidth={1.75} />
                <div className="mt-2 text-sm font-medium">{preset.title}</div>
                <div className="mt-1 text-xs text-text-secondary">{preset.description}</div>
              </button>
            </Card>
          );
        })}

        <Card hoverable className="cursor-pointer text-left">
          <button type="button" onClick={() => router.push("/builder/classic")} className="w-full text-left">
            <Wand2 size={18} className="text-text-muted" strokeWidth={1.75} />
            <div className="mt-2 text-sm font-medium">From scratch</div>
            <div className="mt-1 text-xs text-text-secondary">
              Build a strategy from nothing, step by step.
            </div>
          </button>
        </Card>
      </div>

      {selectedPreset && rules && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
          <Card className="flex flex-col gap-4">
            <div className="text-sm font-semibold">{selectedPreset.title} -- tweak and run</div>

            <div className="flex items-center gap-2 text-sm">
              Timeframe
              {TIMEFRAMES.map((tf) => (
                <Pill key={tf} active={timeframe === tf} onClick={() => setTimeframe(tf)}>
                  {tf}
                </Pill>
              ))}
            </div>

            <div className="flex items-center gap-3 text-sm">
              Direction <span className="text-text-secondary">long (this preset is long-only)</span>
            </div>

            {selectedPreset.periodFields.length > 0 && (
              <div className="flex flex-wrap items-center gap-4 text-sm">
                {selectedPreset.periodFields.map((f) => (
                  <label key={f.key} className="flex items-center gap-2">
                    {f.label}
                    <NumberField
                      className={`w-16 ${inputClass}`}
                      value={periods[f.key] ?? f.default}
                      onChange={(v) => setPeriods((prev) => ({ ...prev, [f.key]: v }))}
                    />
                  </label>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm">
                Stop loss
                {(["fixed", "atr", "swing"] as const).map((t) => (
                  <Pill key={t} active={stopType === t} onClick={() => setStopType(t)}>
                    {t}
                  </Pill>
                ))}
              </div>
              {stopType === "fixed" && (
                <label className="flex items-center gap-2 text-sm">
                  Stop % <NumberField className={`w-20 ${inputClass}`} value={stopPct} onChange={setStopPct} />
                </label>
              )}
              {stopType === "atr" && (
                <div className="flex items-center gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    Period <NumberField className={`w-16 ${inputClass}`} value={atrPeriod} onChange={setAtrPeriod} />
                  </label>
                  <label className="flex items-center gap-2">
                    Mult
                    <NumberField step="0.1" className={`w-16 ${inputClass}`} value={atrMult} onChange={setAtrMult} />
                  </label>
                </div>
              )}
              {stopType === "swing" && (
                <div className="flex items-center gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    N bars
                    <NumberField className={`w-16 ${inputClass}`} value={swingPeriod} onChange={setSwingPeriod} />
                  </label>
                  <label className="flex items-center gap-2">
                    Buffer %
                    <NumberField
                      step="0.1"
                      className={`w-16 ${inputClass}`}
                      value={swingBuffer}
                      onChange={setSwingBuffer}
                    />
                  </label>
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-lg border border-loss/30 bg-loss/10 p-3 text-sm text-loss">{error}</div>
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={handleRun}
                disabled={running}
                className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-page transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
              >
                {running ? "Starting..." : "Run backtest"}
              </button>
              <button
                onClick={handleCustomizeFurther}
                className="text-sm text-accent hover:underline"
              >
                Customize further
              </button>
            </div>
          </Card>

          <Card className="sticky top-8 flex flex-col gap-3">
            <div className="text-sm font-semibold">Preview</div>
            <div className="text-sm text-text-secondary">
              {universes[0]?.label ?? "Nifty 500"} &middot; {timeframe}
              {" "}&middot; long
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-text-muted">Entry</div>
              <div className="text-sm text-text-secondary">{stringifyRuleGroup(rules.entryLong)}</div>
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-text-muted">Exit</div>
              <div className="text-sm text-text-secondary">{stringifyRuleGroup(rules.exitLong)}</div>
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-text-muted">Risk</div>
              <div className="text-sm text-text-secondary">
                {stopType === "fixed" && `fixed ${stopPct}% stop`}
                {stopType === "atr" && `ATR(${atrPeriod}) x ${atrMult} stop`}
                {stopType === "swing" && `swing low (${swingPeriod} bars) - ${swingBuffer}% stop`}, target{" "}
                {DEFAULT_RISK.target.ratio}R, risk {DEFAULT_RISK.sizing.value}% of{" "}
                {DEFAULT_RISK.capital.toLocaleString("en-IN")} capital
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
