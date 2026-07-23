"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import Card from "@/components/Card";
import NumberField from "@/components/NumberField";
import Pill from "@/components/Pill";
import RuleFormulaBar from "@/components/RuleFormulaBar";
import RuleGroupEditor from "@/components/RuleGroupEditor";
import { StrategyConfig } from "@/lib/api";
import { useBuilderDraft } from "@/lib/builderDraft";

const TIMEFRAMES = ["15m", "30m", "1h", "day"];
const DIRECTIONS: StrategyConfig["direction"][] = ["long", "short", "both"];

const BLOCKS = ["setup", "entry", "exit", "risk", "filters"] as const;
type Block = (typeof BLOCKS)[number];
const BLOCK_LABELS: Record<Block, string> = {
  setup: "Setup",
  entry: "Entry",
  exit: "Exit",
  risk: "Risk",
  filters: "Filters",
};
const BLOCK_HINTS: Record<Block, string> = {
  setup: "Universe, timeframe, date range, and direction.",
  entry: "Conditions that trigger a new position.",
  exit: "Optional rule-based exits, in addition to stop-loss and target.",
  risk: "Stop-loss, target, sizing, and costs applied to every trade this strategy takes.",
  filters: "Optional higher-timeframe gate for entries.",
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-loss">{message}</p>;
}

const inputClass =
  "font-data rounded-md border border-border bg-page px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none";

export default function VisualFlowTab() {
  const draft = useBuilderDraft();
  const [activeBlock, setActiveBlock] = useState<Block | null>("setup");
  const htfAwareSide: "long" | "short" = draft.direction === "short" ? "short" : "long";

  function toggleBlock(block: Block) {
    setActiveBlock((prev) => (prev === block ? null : block));
  }

  return (
    <div className="flex flex-col">
      {BLOCKS.map((block, i) => {
        const isActive = activeBlock === block;
        return (
          <div key={block} className="flex flex-col">
            <Card className={isActive ? "border-accent" : ""}>
              <button
                type="button"
                onClick={() => toggleBlock(block)}
                className="flex w-full items-center gap-1.5 text-left text-sm font-medium text-text transition-colors duration-150 hover:text-accent"
              >
                {isActive ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                {BLOCK_LABELS[block]}
              </button>
              <p className="mt-1 text-xs text-text-secondary">{BLOCK_HINTS[block]}</p>

              {isActive && (
                <div className="mt-4 flex flex-col gap-4">
                  {block === "setup" && (
                    <div className="flex flex-col gap-3 text-sm">
                      <label className="flex items-center gap-3">
                        Name
                        <input
                          className={`flex-1 ${inputClass}`}
                          value={draft.name}
                          onChange={(e) => draft.setName(e.target.value)}
                        />
                      </label>

                      <div className="flex items-center gap-3">
                        Universe{" "}
                        <span className="text-text-secondary">
                          {draft.universes[0]?.label ?? "Nifty 500"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        Timeframe
                        {TIMEFRAMES.map((tf) => (
                          <Pill key={tf} active={draft.timeframe === tf} onClick={() => draft.setTimeframe(tf)}>
                            {tf}
                          </Pill>
                        ))}
                      </div>
                      {(() => {
                        const selected = draft.coverage.find((c) => c.timeframe === draft.timeframe);
                        if (!selected || selected.status === "ok") return null;
                        return (
                          <p className="text-xs text-warning">
                            {selected.status === "none"
                              ? `${draft.timeframe}: no data backfilled yet -- a run here will produce no trades.`
                              : `${draft.timeframe}: only ${selected.symbols}/500 symbols backfilled so far -- results will be based on a partial universe.`}
                          </p>
                        );
                      })()}

                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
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

                      <div className="flex items-center gap-3">
                        Date range
                        <input
                          type="date"
                          className={inputClass}
                          value={draft.dateFrom}
                          onChange={(e) => draft.setDateFrom(e.target.value)}
                        />
                        to
                        <input
                          type="date"
                          className={inputClass}
                          value={draft.dateTo}
                          onChange={(e) => draft.setDateTo(e.target.value)}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        Direction
                        {DIRECTIONS.map((d) => (
                          <Pill key={d} active={draft.direction === d} onClick={() => draft.setDirection(d)}>
                            {d}
                          </Pill>
                        ))}
                      </div>
                    </div>
                  )}

                  {block === "entry" && (
                    <>
                      {draft.direction !== "short" && (
                        <div>
                          <div className="mb-1 text-sm font-medium text-text-secondary">Long</div>
                          <p className="mb-3 text-xs text-text-secondary">
                            Combine conditions with AND; add an OR group for alternatives. Or type a
                            formula below -- a timeframe qualifier like &quot;, daily&quot; is
                            auto-detected as an HTF filter condition.
                          </p>
                          <div className="mb-3">
                            <RuleFormulaBar
                              group={draft.entryLong}
                              htf={
                                htfAwareSide === "long" && draft.htfEnabled
                                  ? { timeframe: draft.htfTimeframe, rules: draft.htfRules }
                                  : null
                              }
                              qualifierMode={htfAwareSide === "long" ? "htf" : "none"}
                              baseTimeframe={draft.timeframe}
                              onParsed={(result) => {
                                draft.setEntryLong(result.group);
                                if (htfAwareSide === "long") {
                                  if (result.htf) {
                                    draft.setHtfEnabled(true);
                                    draft.setHtfTimeframe(result.htf.timeframe);
                                    draft.setHtfRules(result.htf.rules);
                                  } else {
                                    draft.setHtfEnabled(false);
                                  }
                                }
                              }}
                            />
                          </div>
                          <RuleGroupEditor value={draft.entryLong} onChange={draft.setEntryLong} minConditions={1} />
                          <FieldError message={draft.fieldErrors.entry_long} />
                        </div>
                      )}

                      {draft.direction !== "long" && (
                        <div>
                          <div className="mb-1 text-sm font-medium text-text-secondary">Short</div>
                          <p className="mb-3 text-xs text-text-secondary">
                            Combine conditions with AND; add an OR group for alternatives.
                          </p>
                          <div className="mb-3">
                            <RuleFormulaBar
                              group={draft.entryShort}
                              htf={
                                htfAwareSide === "short" && draft.htfEnabled
                                  ? { timeframe: draft.htfTimeframe, rules: draft.htfRules }
                                  : null
                              }
                              qualifierMode={htfAwareSide === "short" ? "htf" : "none"}
                              baseTimeframe={draft.timeframe}
                              onParsed={(result) => {
                                draft.setEntryShort(result.group);
                                if (htfAwareSide === "short") {
                                  if (result.htf) {
                                    draft.setHtfEnabled(true);
                                    draft.setHtfTimeframe(result.htf.timeframe);
                                    draft.setHtfRules(result.htf.rules);
                                  } else {
                                    draft.setHtfEnabled(false);
                                  }
                                }
                              }}
                            />
                          </div>
                          <RuleGroupEditor
                            value={draft.entryShort}
                            onChange={draft.setEntryShort}
                            minConditions={1}
                          />
                          <FieldError message={draft.fieldErrors.entry_short} />
                        </div>
                      )}
                    </>
                  )}

                  {block === "exit" && (
                    <>
                      {draft.direction !== "short" && (
                        <div>
                          <div className="mb-2 text-xs text-text-secondary">Exit long</div>
                          <div className="mb-2">
                            <RuleFormulaBar
                              group={draft.exitLong}
                              qualifierMode="none"
                              baseTimeframe={draft.timeframe}
                              onParsed={(result) => draft.setExitLong(result.group)}
                            />
                          </div>
                          <RuleGroupEditor value={draft.exitLong} onChange={draft.setExitLong} />
                        </div>
                      )}
                      {draft.direction !== "long" && (
                        <div>
                          <div className="mb-2 text-xs text-text-secondary">Exit short</div>
                          <div className="mb-2">
                            <RuleFormulaBar
                              group={draft.exitShort}
                              qualifierMode="none"
                              baseTimeframe={draft.timeframe}
                              onParsed={(result) => draft.setExitShort(result.group)}
                            />
                          </div>
                          <RuleGroupEditor value={draft.exitShort} onChange={draft.setExitShort} />
                        </div>
                      )}
                    </>
                  )}

                  {block === "risk" && (
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          SL type
                          {(["fixed", "atr", "swing"] as const).map((t) => (
                            <Pill key={t} active={draft.stopType === t} onClick={() => draft.setStopType(t)}>
                              {t}
                            </Pill>
                          ))}
                        </div>
                        {draft.stopType === "fixed" && (
                          <label className="flex items-center gap-2">
                            Stop %
                            <NumberField
                              className={`w-20 ${inputClass}`}
                              value={draft.stopPct}
                              onChange={draft.setStopPct}
                            />
                          </label>
                        )}
                        {draft.stopType === "atr" && (
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-2">
                              Period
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
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-2">
                              N bars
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

                      <label className="flex items-center gap-2">
                        Target RR
                        <NumberField
                          step="0.1"
                          className={`w-20 ${inputClass}`}
                          value={draft.targetRR}
                          onChange={draft.setTargetRR}
                        />
                      </label>

                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          Trailing
                          <Pill active={!draft.trailingEnabled} onClick={() => draft.setTrailingEnabled(false)}>
                            off
                          </Pill>
                          <Pill active={draft.trailingEnabled} onClick={() => draft.setTrailingEnabled(true)}>
                            on
                          </Pill>
                        </div>
                        {draft.trailingEnabled && (
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="flex items-center gap-2">
                              Period
                              <NumberField
                                className={`w-16 ${inputClass}`}
                                value={draft.trailingPeriod}
                                onChange={draft.setTrailingPeriod}
                              />
                            </label>
                            <label className="flex items-center gap-2">
                              Mult
                              <NumberField
                                step="0.1"
                                className={`w-16 ${inputClass}`}
                                value={draft.trailingMult}
                                onChange={draft.setTrailingMult}
                              />
                            </label>
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={draft.trailingAfter1R}
                                onChange={(e) => draft.setTrailingAfter1R(e.target.checked)}
                              />
                              activate after +1R
                            </label>
                          </div>
                        )}
                      </div>

                      <label className="flex items-center gap-2">
                        Risk %
                        <NumberField
                          step="0.1"
                          className={`w-20 ${inputClass}`}
                          value={draft.riskPct}
                          onChange={draft.setRiskPct}
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        Capital
                        <NumberField
                          className={`w-32 ${inputClass}`}
                          value={draft.capital}
                          onChange={draft.setCapital}
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        Commission %
                        <NumberField
                          step="0.01"
                          className={`w-20 ${inputClass}`}
                          value={draft.commissionPct}
                          onChange={draft.setCommissionPct}
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        Slippage %
                        <NumberField
                          step="0.01"
                          className={`w-20 ${inputClass}`}
                          value={draft.slippagePct}
                          onChange={draft.setSlippagePct}
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        Max open positions
                        <NumberField
                          className={`w-20 ${inputClass}`}
                          value={draft.maxOpenPositions}
                          onChange={draft.setMaxOpenPositions}
                        />
                      </label>
                    </div>
                  )}

                  {block === "filters" && (
                    <div className="flex flex-col gap-3">
                      <p className="text-xs text-text-secondary">
                        Only take trades when a higher timeframe is also trending your way. Uses the
                        last fully closed higher-timeframe bar, so it never looks ahead.
                      </p>
                      <div className="flex items-center gap-2 text-sm">
                        Enabled
                        <Pill active={!draft.htfEnabled} onClick={() => draft.setHtfEnabled(false)}>
                          off
                        </Pill>
                        <Pill
                          active={draft.htfEnabled}
                          onClick={() => {
                            draft.setHtfEnabled(true);
                            if (draft.htfRules.all.length === 0) {
                              draft.setHtfRules({
                                all: [{ left: { ind: "ema", period: 50 }, op: "rising", bars: 3 }],
                              });
                            }
                          }}
                        >
                          on
                        </Pill>
                      </div>
                      {draft.htfEnabled && (
                        <>
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 text-sm">
                              HTF timeframe
                              {TIMEFRAMES.filter((tf) => tf !== draft.timeframe).map((tf) => (
                                <Pill
                                  key={tf}
                                  active={draft.htfTimeframe === tf}
                                  onClick={() => draft.setHtfTimeframe(tf)}
                                >
                                  {tf}
                                </Pill>
                              ))}
                            </div>
                            <FieldError message={draft.fieldErrors["htf_filter.timeframe"]} />
                          </div>
                          <RuleGroupEditor value={draft.htfRules} onChange={draft.setHtfRules} />
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Card>

            {i < BLOCKS.length - 1 && (
              <div className="flex justify-center py-1">
                <div className="h-4 w-px bg-border" />
              </div>
            )}
          </div>
        );
      })}

      {draft.globalError && (
        <div className="mt-4 rounded-lg border border-loss/30 bg-loss/10 p-3 text-sm text-loss">
          {draft.globalError}
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <button
          onClick={draft.handleRun}
          disabled={draft.running || draft.hasBlockingErrors}
          title={draft.runBlockedReason}
          className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-page transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
        >
          {draft.running ? "Starting..." : "Run backtest"}
        </button>
      </div>
    </div>
  );
}
