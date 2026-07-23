"use client";

import { useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import ChatStrategySummaryPanel from "@/components/ChatStrategySummaryPanel";
import Pill from "@/components/Pill";
import { Condition, RuleGroup, StrategyConfig } from "@/lib/api";
import { useBuilderDraft } from "@/lib/builderDraft";
import { DEFAULT_RISK } from "@/lib/presets";
import { FormulaParseError, isFinerOrEqual, parseFormula } from "@/lib/ruleFormula";
import { parseStrategySpec } from "@/lib/strategySpec";

const PASTE_PLACEHOLDER = `timeframe: 1h
exit_timeframe: 15m
direction: long
entry: close > ema(200, daily) and supertrend(10,3) == buy and ema(20) > ema(50) and adx(14) > 25
exit: supertrend(10,3) == sell`;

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
  | "mode_choice"
  | "paste"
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
  | "htf_more"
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

export default function ChatBuilderTab({ onSwitchToWizard }: { onSwitchToWizard: () => void }) {
  const draft = useBuilderDraft();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: "bot",
      text: "Let's build a strategy together. Want to answer step by step, or paste your whole strategy at once?",
    },
  ]);
  const [phase, setPhase] = useState<Phase>("mode_choice");
  const [freeText, setFreeText] = useState("");
  const [conditionError, setConditionError] = useState<string | null>(null);
  const [entryCombinator, setEntryCombinator] = useState<"and" | "or" | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [side, setSide] = useState<"long" | "short">("long");
  const [htfTimeframeDraft, setHtfTimeframeDraft] = useState<string | undefined>(undefined);

  // These three fields are optional/skippable in the conversation, so the
  // shared draft's resolved value alone can't distinguish "not asked yet"
  // from "asked and skipped" (both look like an empty rule group / disabled
  // HTF). Track that distinction locally without duplicating the data itself.
  const [exitLongAsked, setExitLongAsked] = useState(false);
  const [exitShortAsked, setExitShortAsked] = useState(false);
  const [htfAsked, setHtfAsked] = useState(false);

  const [answered, setAnswered] = useState({
    timeframe: false,
    direction: false,
    stop: false,
    targetRR: false,
    trailing: false,
    riskPct: false,
    capital: false,
    costs: false,
    maxPositions: false,
  });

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

  function submitModeChoice(choice: "steps" | "paste") {
    if (choice === "steps") {
      appendUser("Answer step by step");
      goTo("timeframe", "What timeframe should it trade on?");
      return;
    }
    appendUser("Paste my whole strategy");
    goTo(
      "paste",
      'Paste your strategy spec below -- timeframe:, direction:, and entry: are required; exit_timeframe: and exit: are optional. See the placeholder for the exact format.'
    );
  }

  function submitPaste(text: string) {
    try {
      const spec = parseStrategySpec(text);
      draft.resetDraft();
      draft.setTimeframe(spec.timeframe);
      draft.setExitTimeframe(spec.exitTimeframe);
      draft.setDirection(spec.direction);
      draft.setEntryLong(spec.entryLong);
      draft.setExitLong(spec.exitLong);
      draft.setEntryShort(spec.entryShort);
      draft.setExitShort(spec.exitShort);
      if (spec.htf.length > 0) {
        draft.setHtfFilters(spec.htf);
      }
      // Paste resolves everything in one shot -- nothing is "pending"
      // anymore, so mark every tracked field as answered/decided.
      setAnswered({
        timeframe: true,
        direction: true,
        stop: true,
        targetRR: true,
        trailing: true,
        riskPct: true,
        capital: true,
        costs: true,
        maxPositions: true,
      });
      setExitLongAsked(true);
      setExitShortAsked(true);
      setHtfAsked(true);
      setSide("long");
      setEntryCombinator(null);
      setConditionError(null);
      appendUser(text);
      setFreeText("");
      goTo("review", "Got it -- here's the full strategy. Ready to run it?");
    } catch (err) {
      setConditionError(err instanceof FormulaParseError ? err.message : String(err));
    }
  }

  function submitTimeframe(value: string) {
    if (!TIMEFRAMES.includes(value)) {
      setConditionError(`Timeframe must be one of ${TIMEFRAMES.join(", ")}`);
      return;
    }
    setConditionError(null);
    draft.setTimeframe(value);
    setAnswered((a) => ({ ...a, timeframe: true }));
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
    draft.setDirection(normalized as StrategyConfig["direction"]);
    setAnswered((a) => ({ ...a, direction: true }));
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
      const parsed = parseFormula(text, draft.timeframe, side === "long" ? "htf" : "none");
      if (parsed.group.all.length === 0) throw new FormulaParseError("Enter at least one condition.");
      const setEntry = side === "long" ? draft.setEntryLong : draft.setEntryShort;
      setEntry((prev) => mergeCondition(prev, parsed.group, entryCombinator));
      if (parsed.htf.length > 0 && side === "long") {
        draft.setHtfFilters((prev) => prev.concat(parsed.htf));
        setHtfAsked(true);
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
    if (draft.direction === "both" && side === "long") {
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
      (side === "long" ? setExitLongAsked : setExitShortAsked)(true);
      appendUser("Skip exit rule");
      afterExitForSide();
      return;
    }
    appendUser("Add exit condition");
    goTo(
      "exit_condition",
      'What\'s the exit condition? Add a timeframe inside the indicator, e.g. "rsi(14, 15m) > 70", to evaluate the exit on a finer timeframe than entries.'
    );
  }

  function submitExitCondition(text: string) {
    try {
      const parsed = parseFormula(text, draft.timeframe, "exit_tf");
      if (parsed.group.all.length === 0) throw new FormulaParseError("Enter at least one condition.");
      const setExit = side === "long" ? draft.setExitLong : draft.setExitShort;
      setExit((prev) => mergeCondition(prev, parsed.group, entryCombinator));
      if (parsed.exitTimeframe) draft.setExitTimeframe(parsed.exitTimeframe);
      (side === "long" ? setExitLongAsked : setExitShortAsked)(true);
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
      setHtfAsked(true);
      appendUser("Skip HTF filter");
      goTo("stop_type", "Now risk. What kind of stop-loss -- fixed %, ATR-based, or swing-low?");
      return;
    }
    appendUser("Add HTF filter");
    goTo("htf_timeframe", "Which higher timeframe should gate entries?");
  }

  function htfTimeframesAvailable(): string[] {
    const used = new Set(draft.htfFilters.map((hf) => hf.timeframe));
    return TIMEFRAMES.filter((tf) => !isFinerOrEqual(tf, draft.timeframe) && !used.has(tf));
  }

  function submitHtfTimeframe(value: string) {
    if (!TIMEFRAMES.includes(value) || isFinerOrEqual(value, draft.timeframe)) {
      setConditionError(`Pick a timeframe strictly coarser than the base (${draft.timeframe}).`);
      return;
    }
    if (draft.htfFilters.some((hf) => hf.timeframe === value)) {
      setConditionError(`You already have an HTF filter for ${value} -- pick a different timeframe.`);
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
      const parsed = parseFormula(text, htfTimeframeDraft ?? "day", "none");
      if (parsed.group.all.length === 0) throw new FormulaParseError("Enter at least one condition.");
      draft.setHtfFilters((prev) => [...prev, { timeframe: htfTimeframeDraft!, rules: parsed.group }]);
      setHtfAsked(true);
      setConditionError(null);
      appendUser(text);
      setFreeText("");
      goTo("htf_more", "Added. Add another HTF timeframe, or move on?");
    } catch (err) {
      setConditionError(err instanceof FormulaParseError ? err.message : String(err));
    }
  }

  function submitHtfMore(choice: "add" | "done") {
    if (choice === "done") {
      appendUser("Done with HTF filters");
      goTo("stop_type", "Now risk. What kind of stop-loss -- fixed %, ATR-based, or swing-low?");
      return;
    }
    appendUser("Add another HTF timeframe");
    goTo("htf_timeframe", "Which higher timeframe should gate entries?");
  }

  function submitStopType(value: "fixed" | "atr" | "swing") {
    draft.setStopType(value);
    appendUser(value);
    if (value === "fixed") goTo("stop_fixed_pct", "What stop % (e.g. 5)?");
    else if (value === "atr") goTo("stop_atr_period", "ATR period (e.g. 14)?");
    else goTo("stop_swing_period", "Swing lookback, in bars (e.g. 10)?");
  }

  function submitNumber(raw: string, onValid: (n: number) => void, next: Phase, botText: string) {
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
      draft.setTrailingEnabled(false);
      setAnswered((a) => ({ ...a, trailing: true }));
      appendUser("No trailing");
      goTo("risk_pct", "What % of capital should each trade risk (e.g. 1)?");
      return;
    }
    draft.setTrailingEnabled(true);
    draft.setTrailingAfter1R(choice === "after1r");
    appendUser(choice === "immediate" ? "Trail immediately" : "Trail after +1R");
    goTo("trailing_period", "Trailing ATR period (e.g. 14)?");
  }

  function submitCostsAsk(useDefaults: boolean) {
    if (useDefaults) {
      draft.setCommissionPct(DEFAULT_RISK.commission_pct ?? 0.03);
      draft.setSlippagePct(DEFAULT_RISK.slippage_pct ?? 0.05);
      setAnswered((a) => ({ ...a, costs: true }));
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
    if (phase === "stop_fixed_pct")
      return submitNumber(value, draft.setStopPct, "target_rr", "Target reward:risk (e.g. 2)?");
    if (phase === "stop_atr_period")
      return submitNumber(value, draft.setAtrPeriod, "stop_atr_mult", "ATR multiplier (e.g. 2)?");
    if (phase === "stop_atr_mult")
      return submitNumber(value, draft.setAtrMult, "target_rr", "Target reward:risk (e.g. 2)?");
    if (phase === "stop_swing_period")
      return submitNumber(
        value,
        draft.setSwingPeriod,
        "stop_swing_buffer",
        "Buffer % below the swing low (e.g. 0.5)?"
      );
    if (phase === "stop_swing_buffer")
      return submitNumber(value, draft.setSwingBuffer, "target_rr", "Target reward:risk (e.g. 2)?");
    if (phase === "target_rr")
      return submitNumber(
        value,
        (n) => {
          draft.setTargetRR(n);
          setAnswered((a) => ({ ...a, stop: true, targetRR: true }));
        },
        "trailing_ask",
        "Trail the stop as price moves in your favor?"
      );
    if (phase === "trailing_period")
      return submitNumber(value, draft.setTrailingPeriod, "trailing_mult", "Trailing ATR multiplier (e.g. 3)?");
    if (phase === "trailing_mult")
      return submitNumber(
        value,
        (n) => {
          draft.setTrailingMult(n);
          setAnswered((a) => ({ ...a, trailing: true }));
        },
        "risk_pct",
        "What % of capital should each trade risk (e.g. 1)?"
      );
    if (phase === "risk_pct")
      return submitNumber(
        value,
        (n) => {
          draft.setRiskPct(n);
          setAnswered((a) => ({ ...a, riskPct: true }));
        },
        "capital",
        "Starting capital (e.g. 1000000)?"
      );
    if (phase === "capital")
      return submitNumber(
        value,
        (n) => {
          draft.setCapital(n);
          setAnswered((a) => ({ ...a, capital: true }));
        },
        "costs_ask",
        "Use standard commission/slippage defaults?"
      );
    if (phase === "costs_commission")
      return submitNumber(value, draft.setCommissionPct, "costs_slippage", "Slippage % per fill (e.g. 0.05)?");
    if (phase === "costs_slippage")
      return submitNumber(
        value,
        (n) => {
          draft.setSlippagePct(n);
          setAnswered((a) => ({ ...a, costs: true }));
        },
        "max_positions",
        "Max open positions at once (e.g. 10)?"
      );
    if (phase === "max_positions")
      return submitNumber(
        value,
        (n) => {
          draft.setMaxOpenPositions(n);
          setAnswered((a) => ({ ...a, maxPositions: true }));
        },
        "review",
        "Here's the full strategy -- ready to run it?"
      );
  }

  function renderInput() {
    switch (phase) {
      case "mode_choice":
        return (
          <div className="flex flex-wrap gap-2">
            <Pill active={false} onClick={() => submitModeChoice("steps")}>
              Answer step by step
            </Pill>
            <Pill active={false} onClick={() => submitModeChoice("paste")}>
              Paste my whole strategy
            </Pill>
          </div>
        );
      case "paste":
        return <PasteTextArea value={freeText} onChange={setFreeText} onSubmit={submitPaste} />;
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
            {htfTimeframesAvailable().map((tf) => (
              <Pill key={tf} active={false} onClick={() => submitHtfTimeframe(tf)}>
                {tf}
              </Pill>
            ))}
          </div>
        );
      case "htf_more":
        return (
          <div className="flex flex-wrap gap-2">
            {htfTimeframesAvailable().length > 0 && (
              <Pill active={false} onClick={() => submitHtfMore("add")}>
                + Add another HTF timeframe
              </Pill>
            )}
            <Pill active={false} onClick={() => submitHtfMore("done")}>
              Done
            </Pill>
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
            {draft.globalError && (
              <div className="rounded-lg border border-loss/30 bg-loss/10 p-3 text-sm text-loss">
                {draft.globalError}
              </div>
            )}
            <button
              onClick={draft.handleRun}
              disabled={draft.running || draft.hasBlockingErrors}
              title={draft.runBlockedReason}
              className="w-fit rounded-lg bg-accent px-5 py-2 text-sm font-medium text-page transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
            >
              {draft.running ? "Starting..." : "Run backtest"}
            </button>
          </div>
        );
      default:
        return null;
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <button
          onClick={onSwitchToWizard}
          className="text-sm text-accent hover:underline"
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
                className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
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
            timeframe: answered.timeframe ? draft.timeframe : undefined,
            exitTimeframe: draft.exitTimeframe,
            direction: answered.direction ? draft.direction : undefined,
            entryLong: draft.entryLong.all.length > 0 ? draft.entryLong : undefined,
            exitLong: !exitLongAsked ? undefined : draft.exitLong.all.length > 0 ? draft.exitLong : "skipped",
            entryShort: draft.entryShort.all.length > 0 ? draft.entryShort : undefined,
            exitShort: !exitShortAsked ? undefined : draft.exitShort.all.length > 0 ? draft.exitShort : "skipped",
            htf: !htfAsked ? undefined : draft.htfFilters.length > 0 ? draft.htfFilters : "skipped",
            stopType: answered.stop ? draft.stopType : undefined,
            stopPct: draft.stopPct,
            atrPeriod: draft.atrPeriod,
            atrMult: draft.atrMult,
            swingPeriod: draft.swingPeriod,
            swingBuffer: draft.swingBuffer,
            targetRR: answered.targetRR ? draft.targetRR : undefined,
            trailingEnabled: answered.trailing ? draft.trailingEnabled : undefined,
            riskPct: answered.riskPct ? draft.riskPct : undefined,
            capital: answered.capital ? draft.capital : undefined,
            commissionPct: answered.costs ? draft.commissionPct : undefined,
            slippagePct: answered.costs ? draft.slippagePct : undefined,
            maxOpenPositions: answered.maxPositions ? draft.maxOpenPositions : undefined,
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
        type="text"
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

function PasteTextArea({
  value,
  onChange,
  onSubmit,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <textarea
        className="font-data min-h-[160px] w-full rounded-md border border-border bg-page px-3 py-2 text-xs transition-colors duration-150 focus:border-border-strong focus:outline-none"
        placeholder={PASTE_PLACEHOLDER}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && value.trim()) {
            onSubmit(value);
          }
        }}
      />
      <button
        onClick={() => value.trim() && onSubmit(value)}
        className="w-fit rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary transition-colors duration-150 hover:bg-hover hover:text-text"
      >
        Parse strategy
      </button>
    </div>
  );
}
