"use client";

import { useEffect } from "react";
import { Activity, ArrowUpRight, Repeat, Shrink, TrendingUp, Wand2 } from "lucide-react";
import Card from "@/components/Card";
import NumberField from "@/components/NumberField";
import Pill from "@/components/Pill";
import { useBuilderDraft } from "@/lib/builderDraft";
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

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-loss">{message}</p>;
}

export default function PresetTab({
  selectedKey,
  setSelectedKey,
  periods,
  setPeriods,
  onFromScratch,
}: {
  selectedKey: string | null;
  setSelectedKey: (key: string | null) => void;
  periods: Record<string, number>;
  setPeriods: (v: Record<string, number> | ((prev: Record<string, number>) => Record<string, number>)) => void;
  onFromScratch: () => void;
}) {
  const draft = useBuilderDraft();
  const selectedPreset = PRESETS.find((p) => p.key === selectedKey) ?? null;

  // Keep the shared draft's entry/exit rules in sync with whichever preset
  // + period tweaks are currently selected, so switching to another tab
  // (Wizard, Chat, Visual flow) always reflects the latest preset choice.
  useEffect(() => {
    if (!selectedPreset) return;
    const rules = selectedPreset.buildRules(periods);
    draft.setEntryLong(rules.entryLong);
    draft.setExitLong(rules.exitLong);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPreset, periods]);

  function selectPreset(preset: PresetDef) {
    setSelectedKey(preset.key);
    setPeriods(Object.fromEntries(preset.periodFields.map((f) => [f.key, f.default])));
    draft.setName(preset.title);
    draft.setTimeframe(preset.defaultTimeframe);
    draft.setExitTimeframe(null);
    draft.setDirection("long");
    draft.setStopType(DEFAULT_RISK.stop.type as "fixed" | "atr" | "swing");
    draft.setAtrPeriod(DEFAULT_RISK.stop.period ?? 14);
    draft.setAtrMult(DEFAULT_RISK.stop.mult ?? 2.0);
  }

  const rules = selectedPreset ? selectedPreset.buildRules(periods) : null;

  return (
    <div className="flex flex-col gap-6">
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
          <button type="button" onClick={onFromScratch} className="w-full text-left">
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
                <Pill key={tf} active={draft.timeframe === tf} onClick={() => draft.setTimeframe(tf)}>
                  {tf}
                </Pill>
              ))}
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-sm">
                Exit timeframe
                <Pill active={draft.exitTimeframe === null} onClick={() => draft.setExitTimeframe(null)}>
                  same as entry
                </Pill>
                {TIMEFRAMES.map((tf) => (
                  <Pill
                    key={tf}
                    active={draft.exitTimeframe === tf}
                    onClick={() => draft.setExitTimeframe(tf)}
                  >
                    {tf}
                  </Pill>
                ))}
              </div>
              <FieldError message={draft.fieldErrors.exit_timeframe} />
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
                  <Pill key={t} active={draft.stopType === t} onClick={() => draft.setStopType(t)}>
                    {t}
                  </Pill>
                ))}
              </div>
              {draft.stopType === "fixed" && (
                <label className="flex items-center gap-2 text-sm">
                  Stop %{" "}
                  <NumberField className={`w-20 ${inputClass}`} value={draft.stopPct} onChange={draft.setStopPct} />
                </label>
              )}
              {draft.stopType === "atr" && (
                <div className="flex items-center gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    Period{" "}
                    <NumberField
                      className={`w-16 ${inputClass}`}
                      value={draft.atrPeriod}
                      onChange={draft.setAtrPeriod}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    Mult
                    <NumberField
                      step="0.1"
                      className={`w-16 ${inputClass}`}
                      value={draft.atrMult}
                      onChange={draft.setAtrMult}
                    />
                  </label>
                </div>
              )}
              {draft.stopType === "swing" && (
                <div className="flex items-center gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    N bars{" "}
                    <NumberField
                      className={`w-16 ${inputClass}`}
                      value={draft.swingPeriod}
                      onChange={draft.setSwingPeriod}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    Buffer %
                    <NumberField
                      step="0.1"
                      className={`w-16 ${inputClass}`}
                      value={draft.swingBuffer}
                      onChange={draft.setSwingBuffer}
                    />
                  </label>
                </div>
              )}
            </div>

            {draft.globalError && (
              <div className="rounded-lg border border-loss/30 bg-loss/10 p-3 text-sm text-loss">
                {draft.globalError}
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={draft.handleRun}
                disabled={draft.running || draft.hasBlockingErrors}
                title={draft.runBlockedReason}
                className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-page transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
              >
                {draft.running ? "Starting..." : "Run backtest"}
              </button>
            </div>
          </Card>

          <Card className="sticky top-8 flex flex-col gap-3">
            <div className="text-sm font-semibold">Preview</div>
            <div className="text-sm text-text-secondary">
              {draft.universes[0]?.label ?? "Nifty 500"} &middot; {draft.timeframe}
              {draft.exitTimeframe && draft.exitTimeframe !== draft.timeframe
                ? ` (exit on ${draft.exitTimeframe})`
                : ""}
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
                {draft.stopType === "fixed" && `fixed ${draft.stopPct}% stop`}
                {draft.stopType === "atr" && `ATR(${draft.atrPeriod}) x ${draft.atrMult} stop`}
                {draft.stopType === "swing" &&
                  `swing low (${draft.swingPeriod} bars) - ${draft.swingBuffer}% stop`}
                , target {draft.targetRR}R, risk {draft.riskPct}% of {draft.capital.toLocaleString("en-IN")}{" "}
                capital
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
