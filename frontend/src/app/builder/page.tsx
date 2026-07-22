"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import Card from "@/components/Card";
import RuleGroupEditor from "@/components/RuleGroupEditor";
import { api, CoverageOut, RuleGroup, StrategyConfig } from "@/lib/api";

const TIMEFRAMES = ["15m", "30m", "1h", "day"];
const DIRECTIONS: StrategyConfig["direction"][] = ["long", "short", "both"];
const EMPTY_RULE_GROUP: RuleGroup = { all: [] };

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-sm transition-colors duration-150 ${
        active ? "bg-accent-pill-bg text-accent-pill-text" : "border border-border text-text-secondary"
      }`}
    >
      {children}
    </button>
  );
}

function Step({
  index,
  title,
  isLast = false,
  children,
}: {
  index: number;
  title: string;
  isLast?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <div className="font-data flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-strong bg-panel text-xs text-text-secondary">
          {index}
        </div>
        {!isLast && <div className="mt-1 w-px flex-1 bg-border" />}
      </div>
      <div className="flex-1 pb-8">
        <div className="mb-3 text-sm font-semibold text-text">{title}</div>
        {children}
      </div>
    </div>
  );
}

const inputClass =
  "font-data rounded-md border border-border bg-page px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none";

export default function BuilderPage() {
  const router = useRouter();
  const [name, setName] = useState("New strategy");
  const [timeframe, setTimeframe] = useState("day");
  const [dateFrom, setDateFrom] = useState("2024-01-01");
  const [dateTo, setDateTo] = useState("2026-07-01");
  const [direction, setDirection] = useState<StrategyConfig["direction"]>("long");
  const [coverage, setCoverage] = useState<CoverageOut[]>([]);

  useEffect(() => {
    api.getDataCoverage().then(setCoverage);
  }, []);

  const [entryLong, setEntryLong] = useState<RuleGroup>({
    all: [
      {
        left: { ind: "ema", period: 20 },
        op: "crosses_above",
        right: { ind: "ema", period: 50 },
      },
    ],
  });
  const [exitLong, setExitLong] = useState<RuleGroup>(EMPTY_RULE_GROUP);
  const [entryShort, setEntryShort] = useState<RuleGroup>(EMPTY_RULE_GROUP);
  const [exitShort, setExitShort] = useState<RuleGroup>(EMPTY_RULE_GROUP);
  const [showExit, setShowExit] = useState(false);

  const [htfExpanded, setHtfExpanded] = useState(false);
  const [htfEnabled, setHtfEnabled] = useState(false);
  const [htfTimeframe, setHtfTimeframe] = useState("day");
  const [htfRules, setHtfRules] = useState<RuleGroup>(EMPTY_RULE_GROUP);

  const [stopType, setStopType] = useState<"fixed" | "atr" | "swing">("atr");
  const [stopPct, setStopPct] = useState(5);
  const [atrPeriod, setAtrPeriod] = useState(14);
  const [atrMult, setAtrMult] = useState(2.0);
  const [swingPeriod, setSwingPeriod] = useState(10);
  const [swingBuffer, setSwingBuffer] = useState(0.5);
  const [targetRR, setTargetRR] = useState(2.0);
  const [trailingEnabled, setTrailingEnabled] = useState(false);
  const [trailingPeriod, setTrailingPeriod] = useState(14);
  const [trailingMult, setTrailingMult] = useState(3.0);
  const [trailingAfter1R, setTrailingAfter1R] = useState(false);
  const [riskPct, setRiskPct] = useState(1.0);
  const [capital, setCapital] = useState(1_000_000);
  const [commissionPct, setCommissionPct] = useState(0.03);
  const [slippagePct, setSlippagePct] = useState(0.05);
  const [maxOpenPositions, setMaxOpenPositions] = useState(10);

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One-time hydration from localStorage on mount ("Clone and edit" hand-off) --
  // there's no cleaner alternative since localStorage isn't available during render.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const raw = localStorage.getItem("alphalab_clone_config");
    if (!raw) return;
    localStorage.removeItem("alphalab_clone_config");
    try {
      const config: StrategyConfig = JSON.parse(raw);
      setName(`${config.name} (clone)`);
      setTimeframe(config.timeframe);
      setDateFrom(config.date_range.from);
      setDateTo(config.date_range.to);
      setDirection(config.direction);
      if (config.entry_long) setEntryLong(config.entry_long);
      if (config.exit_long) {
        setExitLong(config.exit_long);
        setShowExit(true);
      }
      if (config.entry_short) setEntryShort(config.entry_short);
      if (config.exit_short) setExitShort(config.exit_short);
      if (config.htf_filter?.enabled) {
        setHtfEnabled(true);
        setHtfTimeframe(config.htf_filter.timeframe ?? "day");
        setHtfRules({ all: config.htf_filter.all });
      }

      const stop = config.risk.stop;
      setStopType(stop.type);
      if (stop.pct != null) setStopPct(stop.pct);
      if (stop.period != null) {
        if (stop.type === "atr") setAtrPeriod(stop.period);
        if (stop.type === "swing") setSwingPeriod(stop.period);
      }
      if (stop.mult != null) setAtrMult(stop.mult);
      if (stop.buffer_pct != null) setSwingBuffer(stop.buffer_pct);

      setTargetRR(config.risk.target.ratio);

      if (config.risk.trailing?.enabled) {
        setTrailingEnabled(true);
        if (config.risk.trailing.period != null) setTrailingPeriod(config.risk.trailing.period);
        if (config.risk.trailing.mult != null) setTrailingMult(config.risk.trailing.mult);
        setTrailingAfter1R(Boolean(config.risk.trailing.activate_after_1r));
      }

      setRiskPct(config.risk.sizing.value);
      setCapital(config.risk.capital);
      if (config.risk.commission_pct != null) setCommissionPct(config.risk.commission_pct);
      if (config.risk.slippage_pct != null) setSlippagePct(config.risk.slippage_pct);
      if (config.risk.max_open_positions != null) setMaxOpenPositions(config.risk.max_open_positions);
    } catch {
      // malformed clone payload -- ignore, keep defaults
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function buildConfig(): StrategyConfig {
    const stop =
      stopType === "fixed"
        ? { type: "fixed" as const, pct: stopPct }
        : stopType === "atr"
        ? { type: "atr" as const, period: atrPeriod, mult: atrMult }
        : { type: "swing" as const, period: swingPeriod, buffer_pct: swingBuffer };

    return {
      name,
      universe: "nifty500",
      timeframe,
      date_range: { from: dateFrom, to: dateTo },
      direction,
      entry_long: direction !== "short" ? entryLong : null,
      exit_long: direction !== "short" && exitLong.all.length > 0 ? exitLong : null,
      entry_short: direction !== "long" ? entryShort : null,
      exit_short: direction !== "long" && exitShort.all.length > 0 ? exitShort : null,
      htf_filter: htfEnabled
        ? { enabled: true, timeframe: htfTimeframe, all: htfRules.all }
        : { enabled: false, timeframe: null, all: [] },
      risk: {
        stop,
        target: { type: "rr", ratio: targetRR },
        trailing: trailingEnabled
          ? { enabled: true, period: trailingPeriod, mult: trailingMult, activate_after_1r: trailingAfter1R }
          : { enabled: false },
        sizing: { type: "risk_pct", value: riskPct },
        capital,
        commission_pct: commissionPct,
        slippage_pct: slippagePct,
        max_open_positions: maxOpenPositions,
      },
    };
  }

  function validationError(): string | null {
    if ((direction === "long" || direction === "both") && entryLong.all.length === 0) {
      return "Entry rules (long) needs at least one condition before you can run this.";
    }
    if ((direction === "short" || direction === "both") && entryShort.all.length === 0) {
      return "Entry rules (short) needs at least one condition before you can run this.";
    }
    return null;
  }

  async function handleRun() {
    const validationMessage = validationError();
    if (validationMessage) {
      setError(validationMessage);
      return;
    }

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

  async function handleSaveTemplate() {
    setError(null);
    try {
      await api.createStrategy(buildConfig());
      alert("Strategy saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="flex flex-col gap-6 pb-16">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Strategy Builder</h1>
        <button
          onClick={handleSaveTemplate}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary transition-colors duration-150 hover:bg-hover hover:text-text"
        >
          Save as template
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-loss/30 bg-loss/10 p-3 text-sm text-loss">{error}</div>
      )}

      <Step index={1} title="Setup">
        <Card>
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-3 text-sm">
              Name
              <input
                className={`flex-1 ${inputClass}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            <div className="flex items-center gap-3 text-sm">
              Universe <span className="text-text-secondary">Nifty 500 (fixed in V1)</span>
            </div>

            <div className="flex items-center gap-2 text-sm">
              Timeframe
              {TIMEFRAMES.map((tf) => (
                <Pill key={tf} active={timeframe === tf} onClick={() => setTimeframe(tf)}>
                  {tf}
                </Pill>
              ))}
            </div>
            {(() => {
              const selected = coverage.find((c) => c.timeframe === timeframe);
              if (!selected || selected.status === "ok") return null;
              return (
                <p className="text-xs text-warning">
                  {selected.status === "none"
                    ? `${timeframe}: no data backfilled yet -- a run here will produce no trades.`
                    : `${timeframe}: only ${selected.symbols}/500 symbols backfilled so far -- results will be based on a partial universe.`}
                </p>
              );
            })()}

            <div className="flex items-center gap-3 text-sm">
              Date range
              <input
                type="date"
                className={inputClass}
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
              to
              <input
                type="date"
                className={inputClass}
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2 text-sm">
              Direction
              {DIRECTIONS.map((d) => (
                <Pill key={d} active={direction === d} onClick={() => setDirection(d)}>
                  {d}
                </Pill>
              ))}
            </div>
          </div>
        </Card>
      </Step>

      <Step index={2} title="Entry rules">
        <div className="flex flex-col gap-4">
          {direction !== "short" && (
            <Card>
              <div className="mb-1 text-sm font-medium text-text-secondary">Long</div>
              <p className="mb-3 text-xs text-text-secondary">
                Combine conditions with AND; add an OR group for alternatives.
              </p>
              <RuleGroupEditor value={entryLong} onChange={setEntryLong} minConditions={1} />
            </Card>
          )}

          {direction !== "long" && (
            <Card>
              <div className="mb-1 text-sm font-medium text-text-secondary">Short</div>
              <p className="mb-3 text-xs text-text-secondary">
                Combine conditions with AND; add an OR group for alternatives.
              </p>
              <RuleGroupEditor value={entryShort} onChange={setEntryShort} minConditions={1} />
            </Card>
          )}
        </div>
      </Step>

      <Step index={3} title="Exit rules (optional)">
        <Card>
          <button
            type="button"
            onClick={() => setShowExit((v) => !v)}
            className="flex items-center gap-1.5 text-sm text-text-secondary transition-colors duration-150 hover:text-text"
          >
            {showExit ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            Configure exit rules
          </button>
          {showExit && (
            <div className="mt-3 flex flex-col gap-4">
              {direction !== "short" && (
                <div>
                  <div className="mb-2 text-xs text-text-secondary">Exit long</div>
                  <RuleGroupEditor value={exitLong} onChange={setExitLong} />
                </div>
              )}
              {direction !== "long" && (
                <div>
                  <div className="mb-2 text-xs text-text-secondary">Exit short</div>
                  <RuleGroupEditor value={exitShort} onChange={setExitShort} />
                </div>
              )}
            </div>
          )}
        </Card>
      </Step>

      <Step index={4} title="Risk">
        <Card>
          <p className="mb-3 text-xs text-text-secondary">
            Stop-loss, target, sizing, and costs applied to every trade this strategy takes.
          </p>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                SL type
                {(["fixed", "atr", "swing"] as const).map((t) => (
                  <Pill key={t} active={stopType === t} onClick={() => setStopType(t)}>
                    {t}
                  </Pill>
                ))}
              </div>
              {stopType === "fixed" && (
                <label className="flex items-center gap-2">
                  Stop %
                  <input
                    type="number"
                    className={`w-20 ${inputClass}`}
                    value={stopPct}
                    onChange={(e) => setStopPct(Number(e.target.value))}
                  />
                </label>
              )}
              {stopType === "atr" && (
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2">
                    Period
                    <input
                      type="number"
                      className={`w-16 ${inputClass}`}
                      value={atrPeriod}
                      onChange={(e) => setAtrPeriod(Number(e.target.value))}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    Mult
                    <input
                      type="number"
                      step="0.1"
                      className={`w-16 ${inputClass}`}
                      value={atrMult}
                      onChange={(e) => setAtrMult(Number(e.target.value))}
                    />
                  </label>
                </div>
              )}
              {stopType === "swing" && (
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2">
                    N bars
                    <input
                      type="number"
                      className={`w-16 ${inputClass}`}
                      value={swingPeriod}
                      onChange={(e) => setSwingPeriod(Number(e.target.value))}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    Buffer %
                    <input
                      type="number"
                      step="0.1"
                      className={`w-16 ${inputClass}`}
                      value={swingBuffer}
                      onChange={(e) => setSwingBuffer(Number(e.target.value))}
                    />
                  </label>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2">
              Target RR
              <input
                type="number"
                step="0.1"
                className={`w-20 ${inputClass}`}
                value={targetRR}
                onChange={(e) => setTargetRR(Number(e.target.value))}
              />
            </label>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                Trailing
                <Pill active={!trailingEnabled} onClick={() => setTrailingEnabled(false)}>
                  off
                </Pill>
                <Pill active={trailingEnabled} onClick={() => setTrailingEnabled(true)}>
                  on
                </Pill>
              </div>
              {trailingEnabled && (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2">
                    Period
                    <input
                      type="number"
                      className={`w-16 ${inputClass}`}
                      value={trailingPeriod}
                      onChange={(e) => setTrailingPeriod(Number(e.target.value))}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    Mult
                    <input
                      type="number"
                      step="0.1"
                      className={`w-16 ${inputClass}`}
                      value={trailingMult}
                      onChange={(e) => setTrailingMult(Number(e.target.value))}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={trailingAfter1R}
                      onChange={(e) => setTrailingAfter1R(e.target.checked)}
                    />
                    activate after +1R
                  </label>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2">
              Risk %
              <input
                type="number"
                step="0.1"
                className={`w-20 ${inputClass}`}
                value={riskPct}
                onChange={(e) => setRiskPct(Number(e.target.value))}
              />
            </label>
            <label className="flex items-center gap-2">
              Capital
              <input
                type="number"
                className={`w-32 ${inputClass}`}
                value={capital}
                onChange={(e) => setCapital(Number(e.target.value))}
              />
            </label>
            <label className="flex items-center gap-2">
              Commission %
              <input
                type="number"
                step="0.01"
                className={`w-20 ${inputClass}`}
                value={commissionPct}
                onChange={(e) => setCommissionPct(Number(e.target.value))}
              />
            </label>
            <label className="flex items-center gap-2">
              Slippage %
              <input
                type="number"
                step="0.01"
                className={`w-20 ${inputClass}`}
                value={slippagePct}
                onChange={(e) => setSlippagePct(Number(e.target.value))}
              />
            </label>
            <label className="flex items-center gap-2">
              Max open positions
              <input
                type="number"
                className={`w-20 ${inputClass}`}
                value={maxOpenPositions}
                onChange={(e) => setMaxOpenPositions(Number(e.target.value))}
              />
            </label>
          </div>
        </Card>
      </Step>

      <Step index={5} title="Filters" isLast>
        <Card>
          <button
            type="button"
            onClick={() => setHtfExpanded((v) => !v)}
            className="flex items-center gap-1.5 text-sm text-text-secondary transition-colors duration-150 hover:text-text"
          >
            {htfExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            HTF filter (optional, off by default)
          </button>
          {htfExpanded && (
            <div className="mt-3 flex flex-col gap-3">
              <p className="text-xs text-text-secondary">
                Only take trades when a higher timeframe is also trending your way. Uses the last
                fully closed higher-timeframe bar, so it never looks ahead.
              </p>
              <div className="flex items-center gap-2 text-sm">
                Enabled
                <Pill active={!htfEnabled} onClick={() => setHtfEnabled(false)}>
                  off
                </Pill>
                <Pill
                  active={htfEnabled}
                  onClick={() => {
                    setHtfEnabled(true);
                    if (htfRules.all.length === 0) {
                      setHtfRules({
                        all: [{ left: { ind: "ema", period: 50 }, op: "rising", bars: 3 }],
                      });
                    }
                  }}
                >
                  on
                </Pill>
              </div>
              {htfEnabled && (
                <>
                  <div className="flex items-center gap-2 text-sm">
                    HTF timeframe
                    {TIMEFRAMES.filter((tf) => tf !== timeframe).map((tf) => (
                      <Pill key={tf} active={htfTimeframe === tf} onClick={() => setHtfTimeframe(tf)}>
                        {tf}
                      </Pill>
                    ))}
                  </div>
                  <RuleGroupEditor value={htfRules} onChange={setHtfRules} />
                </>
              )}
            </div>
          )}
        </Card>
      </Step>

      <div className="flex justify-end">
        <button
          onClick={handleRun}
          disabled={running}
          className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-page transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
        >
          {running ? "Starting..." : "Run backtest"}
        </button>
      </div>
    </div>
  );
}
