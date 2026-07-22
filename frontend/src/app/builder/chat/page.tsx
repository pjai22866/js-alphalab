"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import ChatStrategySummaryPanel from "@/components/ChatStrategySummaryPanel";
import Pill from "@/components/Pill";
import { api, Condition, RuleGroup, StrategyConfig } from "@/lib/api";
import { DEFAULT_RISK } from "@/lib/presets";
import { FormulaParseError, parseFormula } from "@/lib/ruleFormula";

const TIMEFRAMES = ["15m", "30m", "1h", "day"];
const DIRECTIONS: StrategyConfig["direction"][] = ["long", "short", "both"];

const ENTRY_CONDITION_CHIPS = [
  "ema(20) crosses above ema(50)",
  "rsi(14) < 30",
  "close > sma(20)",
  "macd crosses above macd.signal",
];
const EXIT_CONDITION_CHIPS = ["ema(20) crosses below ema(50)", "rsi(14) > 70", "close < sma(20)"];

type Phase =
  | "timeframe"
  | "direction"
  | "entry_condition"
  | "entry_more"
  | "exit_ask"
  | "exit_condition"
  | "exit_more"
  | "htf_ask"
  | "htf_timeframe"
  | "htf_condition"
  | "stop_type"
  | "stop_fixed_pct"
  | "stop_atr_period"
  | "stop_atr_mult"
  | "stop_swing_period"
  | "stop_swing_buffer"
  | "target_rr"
  | "trailing_ask"
  | "trailing_period"
  | "trailing_mult"
  | "risk_pct"
  | "capital"
  | "costs_ask"
  | "costs_commission"
  | "costs_slippage"
  | "max_positions"
  | "review";

interface ChatMessage {
  id: number;
  role: "bot" | "user";
  text: string;
}

const EMPTY_GROUP: RuleGroup = { all: [] };

function mergeCondition(
  group: RuleGroup,
  parsedGroup: RuleGroup,
  combinator: "and" | "or" | null
): RuleGroup {
  const newItems = parsedGroup.all;
  if (combinator !== "or" || group.all.length === 0) {
    return { all: [...group.all, ...newItems] };
  }
  const last = group.all[group.all.length - 1];
  const lastConditions: Condition[] = "any" in last ? last.any : [last];
  const newConditions: Condition[] = newItems.flatMap((item) => ("any" in item ? item.any : [item]));
  return { all: [...group.all.slice(0, -1), { any: [...lastConditions, ...newConditions] }] };
}

export default function ChatBuilderPage() {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 0, role: "bot", text: "Let's build a strategy together. What timeframe should it trade on?" },
  ]);
  const [phase, setPhase] = useState<Phase>("timeframe");
  const [freeText, setFreeText] = useState("");
  const [conditionError, setConditionError] = useState<string | null>(null);
  const [entryCombinator, setEntryCombinator] = useState<"and" | "or" | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [timeframe, setTimeframe] = useState<string | undefined>(undefined);
  const [direction, setDirection] = useState<StrategyConfig["direction"] | undefined>(undefined);
  const [side, setSide] = useState<"long" | "short">("long");
  const [entryLong, setEntryLong] = useState<RuleGroup>(EMPTY_GROUP);
  const [exitLong, setExitLong] = useState<RuleGroup | "skipped" | undefined>(undefined);
  const [entryShort, setEntryShort] = useState<RuleGroup>(EMPTY_GROUP);
  const [exitShort, setExitShort] = useState<RuleGroup | "skipped" | undefined>(undefined);
  const [htf, setHtf] = useState<{ timeframe: string; rules: RuleGroup } | "skipped" | undefined>(undefined);
  const [htfTimeframeDraft, setHtfTimeframeDraft] = useState<string | undefined>(undefined);

  const [stopType, setStopType] = useState<"fixed" | "atr" | "swing" | undefined>(undefined);
  const [stopPct, setStopPct] = useState<number | undefined>(undefined);
  const [atrPeriod, setAtrPeriod] = useState<number | undefined>(undefined);
  const [atrMult, setAtrMult] = useState<number | undefined>(undefined);
  const [swingPeriod, setSwingPeriod] = useState<number | undefined>(undefined);
  const [swingBuffer, setSwingBuffer] = useState<number | undefined>(undefined);
  const [targetRR, setTargetRR] = useState<number | undefined>(undefined);
  const [trailingEnabled, setTrailingEnabled] = useState<boolean | undefined>(undefined);
  const [trailingAfter1R, setTrailingAfter1R] = useState(false);
  const [trailingPeriod, setTrailingPeriod] = useState<number | undefined>(undefined);
  const [trailingMult, setTrailingMult] = useState<number | undefined>(undefined);
  const [riskPct, setRiskPct] = useState<number | undefined>(undefined);
  const [capital, setCapital] = useState<number | undefined>(undefined);
  const [commissionPct, setCommissionPct] = useState<number | undefined>(undefined);
  const [slippagePct, setSlippagePct] = useState<number | undefined>(undefined);
  const [maxOpenPositions, setMaxOpenPositions] = useState<number | undefined>(undefined);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, phase]);

  function appendBot(text: string) {
    setMessages((prev) => [...prev, { id: prev.length, role: "bot", text }]);
  }

  function appendUser(text: string) {
    setMessages((prev) => [...prev, { id: prev.length, role: "user", text }]);
  }

  function goTo(next: Phase, botText: string) {
    setPhase(next);
    appendBot(botText);
  }

  function submitTimeframe(value: string) {
    if (!TIMEFRAMES.includes(value)) {
      setConditionError(`Timeframe must be one of ${TIMEFRAMES.join(", ")}`);
      return;
    }
    setConditionError(null);
    setTimeframe(value);
    appendUser(value);
    setFreeText("");
    goTo("direction", "Got it. Which direction -- long, short, or both?");
  }

  function submitDirection(value: string) {
    const normalized = value.toLowerCase().trim();
    if (!DIRECTIONS.includes(normalized as StrategyConfig["direction"])) {
      setConditionError('Direction must be "long", "short", or "both"');
      return;
    }
    setConditionError(null);
    setDirection(normalized as StrategyConfig["direction"]);
    appendUser(normalized);
    setFreeText("");
    const firstSide = normalized === "short" ? "short" : "long";
    setSide(firstSide);
    // D031: short-side rules are always collected explicitly, never mirrored
    // from long -- so "both" walks through the entry/exit questions twice.
    const prompt =
      normalized === "both"
        ? 'Let\'s start with the LONG side. Type an entry condition (e.g. "ema(9) > ema(20)") or pick one below.'
        : 'Now the entry rule. Type a condition (e.g. "ema(9) > ema(20)") or pick one below.';
    goTo("entry_condition", prompt);
  }

  function submitEntryCondition(text: string) {
    try {
      const parsed = parseFormula(text, timeframe ?? "day", side === "long");
      if (parsed.group.all.length === 0) throw new FormulaParseError("Enter at least one condition.");
      const setEntry = side === "long" ? setEntryLong : setEntryShort;
      setEntry((prev) => mergeCondition(prev, parsed.group, entryCombinator));
      if (parsed.htf && side === "long") {
        setHtf({ timeframe: parsed.htf.timeframe, rules: parsed.htf.rules });
      }
      setConditionError(null);
      setEntryCombinator(null);
      appendUser(text);
      setFreeText("");
      goTo("entry_more", "Added. Want to add another condition, or move on?");
    } catch (err) {
      setConditionError(err instanceof FormulaParseError ? err.message : String(err));
    }
  }

  function submitEntryMore(choice: "and" | "or" | "done") {
    if (choice === "done") {
      appendUser("Done with entry rules");
      goTo("exit_ask", "Want to set an exit rule too, or rely on stop-loss/target only?");
      return;
    }
    setEntryCombinator(choice);
    appendUser(choice === "and" ? "Add another (AND)" : "Add an alternative (OR)");
    goTo("entry_condition", "What's the next condition?");
  }

  function afterExitForSide() {
    if (direction === "both" && side === "long") {
      setSide("short");
      setEntryCombinator(null);
      goTo(
        "entry_condition",
        'Now the SHORT side. Type an entry condition (e.g. "ema(9) < ema(20)") or pick one below.'
      );
      return;
    }
    goTo("htf_ask", "Want to gate entries with a higher-timeframe filter, or skip that?");
  }

  function submitExitAsk(add: boolean) {
    if (!add) {
      (side === "long" ? setExitLong : setExitShort)("skipped");
      appendUser("Skip exit rule");
      afterExitForSide();
      return;
    }
    appendUser("Add exit condition");
    goTo("exit_condition", "What's the exit condition?");
  }

  function submitExitCondition(text: string) {
    try {
      const parsed = parseFormula(text, timeframe ?? "day", false);
      if (parsed.group.all.length === 0) throw new FormulaParseError("Enter at least one condition.");
      const setExit = side === "long" ? setExitLong : setExitShort;
      setExit((prev) => mergeCondition(prev === "skipped" || !prev ? EMPTY_GROUP : prev, parsed.group, entryCombinator));
      setConditionError(null);
      setEntryCombinator(null);
      appendUser(text);
      setFreeText("");
      goTo("exit_more", "Added. Add another exit condition, or move on?");
    } catch (err) {
      setConditionError(err instanceof FormulaParseError ? err.message : String(err));
    }
  }

  function submitExitMore(choice: "and" | "or" | "done") {
    if (choice === "done") {
      appendUser("Done with exit rules");
      afterExitForSide();
      return;
    }
    setEntryCombinator(choice);
    appendUser(choice === "and" ? "Add another (AND)" : "Add an alternative (OR)");
    goTo("exit_condition", "What's the next exit condition?");
  }

  function submitHtfAsk(add: boolean) {
    if (!add) {
      setHtf("skipped");
      appendUser("Skip HTF filter");
      goTo("stop_type", "Now risk. What kind of stop-loss -- fixed %, ATR-based, or swing-low?");
      return;
    }
    appendUser("Add HTF filter");
    goTo("htf_timeframe", "Which higher timeframe should gate entries?");
  }

  function submitHtfTimeframe(value: string) {
    if (!TIMEFRAMES.includes(value) || value === timeframe) {
      setConditionError(`Pick a timeframe other than the base (${timeframe}).`);
      return;
    }
    setConditionError(null);
    setHtfTimeframeDraft(value);
    appendUser(value);
    setFreeText("");
    goTo("htf_condition", `What condition should hold on the ${value} chart?`);
  }

  function submitHtfCondition(text: string) {
    try {
      const parsed = parseFormula(text, htfTimeframeDraft ?? "day", false);
      if (parsed.group.all.length === 0) throw new FormulaParseError("Enter at least one condition.");
      setHtf({ timeframe: htfTimeframeDraft!, rules: parsed.group });
      setConditionError(null);
      appendUser(text);
      setFreeText("");
      goTo("stop_type", "Now risk. What kind of stop-loss -- fixed %, ATR-based, or swing-low?");
    } catch (err) {
      setConditionError(err instanceof FormulaParseError ? err.message : String(err));
    }
  }

  function submitStopType(value: "fixed" | "atr" | "swing") {
    setStopType(value);
    appendUser(value);
    if (value === "fixed") goTo("stop_fixed_pct", "What stop % (e.g. 5)?");
    else if (value === "atr") goTo("stop_atr_period", "ATR period (e.g. 14)?");
    else goTo("stop_swing_period", "Swing lookback, in bars (e.g. 10)?");
  }

  function submitNumber(
    raw: string,
    onValid: (n: number) => void,
    next: Phase,
    botText: string
  ) {
    const n = Number(raw);
    if (raw.trim() === "" || Number.isNaN(n)) {
      setConditionError("Enter a number.");
      return;
    }
    setConditionError(null);
    onValid(n);
    appendUser(raw);
    setFreeText("");
    goTo(next, botText);
  }

  function submitTrailingAsk(choice: "no" | "immediate" | "after1r") {
    if (choice === "no") {
      setTrailingEnabled(false);
      appendUser("No trailing");
      goTo("risk_pct", "What % of capital should each trade risk (e.g. 1)?");
      return;
    }
    setTrailingEnabled(true);
    setTrailingAfter1R(choice === "after1r");
    appendUser(choice === "immediate" ? "Trail immediately" : "Trail after +1R");
    goTo("trailing_period", "Trailing ATR period (e.g. 14)?");
  }

  function submitCostsAsk(useDefaults: boolean) {
    if (useDefaults) {
      setCommissionPct(DEFAULT_RISK.commission_pct);
      setSlippagePct(DEFAULT_RISK.slippage_pct);
      appendUser(`Use defaults (${DEFAULT_RISK.commission_pct}% / ${DEFAULT_RISK.slippage_pct}%)`);
      goTo("max_positions", "Max open positions at once (e.g. 10)?");
      return;
    }
    appendUser("Set my own costs");
    goTo("costs_commission", "Commission % per fill (e.g. 0.03)?");
  }

  function handleChipOrSubmit(value: string) {
    if (phase === "timeframe") return submitTimeframe(value);
    if (phase === "direction") return submitDirection(value);
    if (phase === "entry_condition") return submitEntryCondition(value);
    if (phase === "exit_condition") return submitExitCondition(value);
    if (phase === "htf_timeframe") return submitHtfTimeframe(value);
    if (phase === "htf_condition") return submitHtfCondition(value);
    if (phase === "stop_fixed_pct") return submitNumber(value, setStopPct, "target_rr", "Target reward:risk (e.g. 2)?");
    if (phase === "stop_atr_period") return submitNumber(value, setAtrPeriod, "stop_atr_mult", "ATR multiplier (e.g. 2)?");
    if (phase === "stop_atr_mult")
      return submitNumber(value, setAtrMult, "target_rr", "Target reward:risk (e.g. 2)?");
    if (phase === "stop_swing_period")
      return submitNumber(value, setSwingPeriod, "stop_swing_buffer", "Buffer % below the swing low (e.g. 0.5)?");
    if (phase === "stop_swing_buffer")
      return submitNumber(value, setSwingBuffer, "target_rr", "Target reward:risk (e.g. 2)?");
    if (phase === "target_rr")
      return submitNumber(value, setTargetRR, "trailing_ask", "Trail the stop as price moves in your favor?");
    if (phase === "trailing_period")
      return submitNumber(value, setTrailingPeriod, "trailing_mult", "Trailing ATR multiplier (e.g. 3)?");
    if (phase === "trailing_mult")
      return submitNumber(value, setTrailingMult, "risk_pct", "What % of capital should each trade risk (e.g. 1)?");
    if (phase === "risk_pct")
      return submitNumber(value, setRiskPct, "capital", "Starting capital (e.g. 1000000)?");
    if (phase === "capital")
      return submitNumber(value, setCapital, "costs_ask", "Use standard commission/slippage defaults?");
    if (phase === "costs_commission")
      return submitNumber(value, setCommissionPct, "costs_slippage", "Slippage % per fill (e.g. 0.05)?");
    if (phase === "costs_slippage")
      return submitNumber(value, setSlippagePct, "max_positions", "Max open positions at once (e.g. 10)?");
    if (phase === "max_positions")
      return submitNumber(value, setMaxOpenPositions, "review", "Here's the full strategy -- ready to run it?");
  }

  function buildConfig(): StrategyConfig {
    const stop =
      stopType === "fixed"
        ? { type: "fixed" as const, pct: stopPct ?? 5 }
        : stopType === "swing"
        ? { type: "swing" as const, period: swingPeriod ?? 10, buffer_pct: swingBuffer ?? 0.5 }
        : // Falls back to DEFAULT_RISK's own stop type/params when the stop
          // question hasn't been answered yet (e.g. switching to the classic
          // form early), rather than defaulting to a different type here.
          {
            type: "atr" as const,
            period: atrPeriod ?? DEFAULT_RISK.stop.period ?? 14,
            mult: atrMult ?? DEFAULT_RISK.stop.mult ?? 2.0,
          };

    const dir = direction ?? "long";
    return {
      name: "Chat-built strategy",
      timeframe: timeframe ?? "day",
      date_range: { from: "2024-01-01", to: "2026-07-01" },
      direction: dir,
      entry_long: dir !== "short" ? entryLong : null,
      exit_long: dir !== "short" && exitLong && exitLong !== "skipped" ? exitLong : null,
      entry_short: dir !== "long" ? entryShort : null,
      exit_short: dir !== "long" && exitShort && exitShort !== "skipped" ? exitShort : null,
      htf_filter:
        htf && htf !== "skipped"
          ? { enabled: true, timeframe: htf.timeframe, all: htf.rules.all }
          : { enabled: false, timeframe: null, all: [] },
      risk: {
        stop,
        target: { type: "rr", ratio: targetRR ?? DEFAULT_RISK.target.ratio },
        trailing: trailingEnabled
          ? {
              enabled: true,
              period: trailingPeriod ?? 14,
              mult: trailingMult ?? 3.0,
              activate_after_1r: trailingAfter1R,
            }
          : { enabled: false },
        sizing: { type: "risk_pct", value: riskPct ?? DEFAULT_RISK.sizing.value },
        capital: capital ?? DEFAULT_RISK.capital,
        commission_pct: commissionPct ?? DEFAULT_RISK.commission_pct,
        slippage_pct: slippagePct ?? DEFAULT_RISK.slippage_pct,
        max_open_positions: maxOpenPositions ?? DEFAULT_RISK.max_open_positions,
      },
    };
  }

  async function handleRun() {
    setRunning(true);
    setRunError(null);
    try {
      const strategy = await api.createStrategy(buildConfig());
      const { run_id } = await api.triggerRun(strategy.id);
      router.push(`/results/${run_id}`);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : String(err));
      setRunning(false);
    }
  }

  function handleSwitchToClassic() {
    localStorage.setItem("alphalab_clone_config", JSON.stringify(buildConfig()));
    router.push("/builder/classic?clone=1");
  }

  function renderInput() {
    switch (phase) {
      case "timeframe":
        return (
          <div className="flex flex-wrap gap-2">
            {TIMEFRAMES.map((tf) => (
              <Pill key={tf} active={false} onClick={() => submitTimeframe(tf)}>
                {tf}
              </Pill>
            ))}
          </div>
        );
      case "direction":
        return (
          <div className="flex flex-wrap gap-2">
            {DIRECTIONS.map((d) => (
              <Pill key={d} active={false} onClick={() => submitDirection(d)}>
                {d}
              </Pill>
            ))}
          </div>
        );
      case "entry_condition":
      case "exit_condition":
      case "htf_condition":
        return (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              {(phase === "exit_condition" ? EXIT_CONDITION_CHIPS : ENTRY_CONDITION_CHIPS).map((c) => (
                <Pill key={c} active={false} onClick={() => handleChipOrSubmit(c)}>
                  {c}
                </Pill>
              ))}
            </div>
            <FreeTextRow value={freeText} onChange={setFreeText} onSubmit={handleChipOrSubmit} />
          </div>
        );
      case "entry_more":
        return (
          <div className="flex flex-wrap gap-2">
            <Pill active={false} onClick={() => submitEntryMore("and")}>
              + Add AND condition
            </Pill>
            <Pill active={false} onClick={() => submitEntryMore("or")}>
              + Add OR alternative
            </Pill>
            <Pill active={false} onClick={() => submitEntryMore("done")}>
              Done
            </Pill>
          </div>
        );
      case "exit_more":
        return (
          <div className="flex flex-wrap gap-2">
            <Pill active={false} onClick={() => submitExitMore("and")}>
              + Add AND condition
            </Pill>
            <Pill active={false} onClick={() => submitExitMore("or")}>
              + Add OR alternative
            </Pill>
            <Pill active={false} onClick={() => submitExitMore("done")}>
              Done
            </Pill>
          </div>
        );
      case "exit_ask":
        return (
          <div className="flex flex-wrap gap-2">
            <Pill active={false} onClick={() => submitExitAsk(true)}>
              Add exit condition
            </Pill>
            <Pill active={false} onClick={() => submitExitAsk(false)}>
              Skip
            </Pill>
          </div>
        );
      case "htf_ask":
        return (
          <div className="flex flex-wrap gap-2">
            <Pill active={false} onClick={() => submitHtfAsk(true)}>
              Add HTF filter
            </Pill>
            <Pill active={false} onClick={() => submitHtfAsk(false)}>
              Skip
            </Pill>
          </div>
        );
      case "htf_timeframe":
        return (
          <div className="flex flex-wrap gap-2">
            {TIMEFRAMES.filter((tf) => tf !== timeframe).map((tf) => (
              <Pill key={tf} active={false} onClick={() => submitHtfTimeframe(tf)}>
                {tf}
              </Pill>
            ))}
          </div>
        );
      case "stop_type":
        return (
          <div className="flex flex-wrap gap-2">
            {(["fixed", "atr", "swing"] as const).map((t) => (
              <Pill key={t} active={false} onClick={() => submitStopType(t)}>
                {t}
              </Pill>
            ))}
          </div>
        );
      case "trailing_ask":
        return (
          <div className="flex flex-wrap gap-2">
            <Pill active={false} onClick={() => submitTrailingAsk("no")}>
              No trailing
            </Pill>
            <Pill active={false} onClick={() => submitTrailingAsk("immediate")}>
              Yes, trail immediately
            </Pill>
            <Pill active={false} onClick={() => submitTrailingAsk("after1r")}>
              Yes, trail after +1R
            </Pill>
          </div>
        );
      case "costs_ask":
        return (
          <div className="flex flex-wrap gap-2">
            <Pill active={false} onClick={() => submitCostsAsk(true)}>
              Use defaults ({DEFAULT_RISK.commission_pct}% / {DEFAULT_RISK.slippage_pct}%)
            </Pill>
            <Pill active={false} onClick={() => submitCostsAsk(false)}>
              Set my own
            </Pill>
          </div>
        );
      case "stop_fixed_pct":
      case "stop_atr_period":
      case "stop_atr_mult":
      case "stop_swing_period":
      case "stop_swing_buffer":
      case "target_rr":
      case "trailing_period":
      case "trailing_mult":
      case "risk_pct":
      case "capital":
      case "costs_commission":
      case "costs_slippage":
      case "max_positions":
        return <FreeTextRow value={freeText} onChange={setFreeText} onSubmit={handleChipOrSubmit} numeric />;
      case "review":
        return (
          <div className="flex flex-col gap-3">
            {runError && (
              <div className="rounded-lg border border-loss/30 bg-loss/10 p-3 text-sm text-loss">{runError}</div>
            )}
            <button
              onClick={handleRun}
              disabled={running}
              className="w-fit rounded-lg bg-accent px-5 py-2 text-sm font-medium text-page transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
            >
              {running ? "Starting..." : "Run backtest"}
            </button>
          </div>
        );
      default:
        return null;
    }
  }

  return (
    <div className="flex flex-col gap-6 pb-16">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Chat Builder</h1>
        <button
          onClick={handleSwitchToClassic}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary transition-colors duration-150 hover:bg-hover hover:text-text"
        >
          Switch to classic form
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="flex flex-col gap-4">
          <div ref={scrollRef} className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                  m.role === "bot"
                    ? "self-start bg-panel text-text-secondary"
                    : "self-end bg-accent-pill-bg text-accent-pill-text"
                }`}
              >
                {m.text}
              </div>
            ))}
          </div>

          {conditionError && <p className="text-xs text-loss">{conditionError}</p>}
          {phase !== "review" && <div className="border-t border-border pt-3">{renderInput()}</div>}
          {phase === "review" && renderInput()}
        </Card>

        <ChatStrategySummaryPanel
          state={{
            timeframe,
            direction,
            entryLong: entryLong.all.length > 0 ? entryLong : undefined,
            exitLong,
            entryShort: entryShort.all.length > 0 ? entryShort : undefined,
            exitShort,
            htf,
            stopType,
            stopPct,
            atrPeriod,
            atrMult,
            swingPeriod,
            swingBuffer,
            targetRR,
            trailingEnabled,
            riskPct,
            capital,
            commissionPct,
            slippagePct,
            maxOpenPositions,
          }}
        />
      </div>
    </div>
  );
}

function FreeTextRow({
  value,
  onChange,
  onSubmit,
  numeric,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  numeric?: boolean;
}) {
  return (
    <div className="flex gap-2">
      <input
        type={numeric ? "text" : "text"}
        className="font-data flex-1 rounded-md border border-border bg-page px-3 py-1.5 text-sm transition-colors duration-150 focus:border-border-strong focus:outline-none"
        placeholder={numeric ? "Type a number..." : "Or type your own..."}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && value.trim()) onSubmit(value.trim());
        }}
      />
      <button
        onClick={() => value.trim() && onSubmit(value.trim())}
        className="rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary transition-colors duration-150 hover:bg-hover hover:text-text"
      >
        Send
      </button>
    </div>
  );
}
