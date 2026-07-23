"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  ApiValidationError,
  api,
  CoverageOut,
  RuleGroup,
  StrategyConfig,
  UniverseOut,
} from "@/lib/api";
import { DEFAULT_RISK } from "@/lib/presets";
import { validateStrategyDraft } from "@/lib/strategyValidation";

const EMPTY_RULE_GROUP: RuleGroup = { all: [] };

export type StopType = "fixed" | "atr" | "swing";

export interface BuilderDraft {
  name: string;
  setName: (v: string) => void;
  timeframe: string;
  setTimeframe: (v: string) => void;
  /** null = same as timeframe (the default). */
  exitTimeframe: string | null;
  setExitTimeframe: (v: string | null) => void;
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
  direction: StrategyConfig["direction"];
  setDirection: (v: StrategyConfig["direction"]) => void;
  coverage: CoverageOut[];
  universes: UniverseOut[];

  entryLong: RuleGroup;
  setEntryLong: (v: RuleGroup | ((prev: RuleGroup) => RuleGroup)) => void;
  exitLong: RuleGroup;
  setExitLong: (v: RuleGroup | ((prev: RuleGroup) => RuleGroup)) => void;
  entryShort: RuleGroup;
  setEntryShort: (v: RuleGroup | ((prev: RuleGroup) => RuleGroup)) => void;
  exitShort: RuleGroup;
  setExitShort: (v: RuleGroup | ((prev: RuleGroup) => RuleGroup)) => void;

  htfEnabled: boolean;
  setHtfEnabled: (v: boolean) => void;
  htfTimeframe: string;
  setHtfTimeframe: (v: string) => void;
  htfRules: RuleGroup;
  setHtfRules: (v: RuleGroup | ((prev: RuleGroup) => RuleGroup)) => void;

  stopType: StopType;
  setStopType: (v: StopType) => void;
  stopPct: number;
  setStopPct: (v: number) => void;
  atrPeriod: number;
  setAtrPeriod: (v: number) => void;
  atrMult: number;
  setAtrMult: (v: number) => void;
  swingPeriod: number;
  setSwingPeriod: (v: number) => void;
  swingBuffer: number;
  setSwingBuffer: (v: number) => void;
  targetRR: number;
  setTargetRR: (v: number) => void;
  trailingEnabled: boolean;
  setTrailingEnabled: (v: boolean) => void;
  trailingPeriod: number;
  setTrailingPeriod: (v: number) => void;
  trailingMult: number;
  setTrailingMult: (v: number) => void;
  trailingAfter1R: boolean;
  setTrailingAfter1R: (v: boolean) => void;
  riskPct: number;
  setRiskPct: (v: number) => void;
  capital: number;
  setCapital: (v: number) => void;
  commissionPct: number;
  setCommissionPct: (v: number) => void;
  slippagePct: number;
  setSlippagePct: (v: number) => void;
  maxOpenPositions: number;
  setMaxOpenPositions: (v: number) => void;

  fieldErrors: Record<string, string>;
  hasBlockingErrors: boolean;
  runBlockedReason: string | undefined;
  running: boolean;
  globalError: string | null;

  buildConfig: () => StrategyConfig;
  handleRun: () => Promise<void>;
  handleSaveTemplate: () => Promise<void>;
  loadConfig: (config: StrategyConfig) => void;
  resetDraft: () => void;
}

const BuilderDraftContext = createContext<BuilderDraft | null>(null);

export function useBuilderDraft(): BuilderDraft {
  const ctx = useContext(BuilderDraftContext);
  if (!ctx) throw new Error("useBuilderDraft must be used within a BuilderDraftProvider");
  return ctx;
}

function mapApiPathToLocalKey(path: string): string | null {
  if (path.startsWith("htf_filter")) return "htf_filter.timeframe";
  if (path.startsWith("entry_long")) return "entry_long";
  if (path.startsWith("entry_short")) return "entry_short";
  if (path.startsWith("exit_timeframe")) return "exit_timeframe";
  return null;
}

export function BuilderDraftProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [name, setName] = useState("New strategy");
  const [timeframe, setTimeframe] = useState("day");
  const [exitTimeframe, setExitTimeframe] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState("2024-01-01");
  const [dateTo, setDateTo] = useState("2026-07-01");
  const [direction, setDirection] = useState<StrategyConfig["direction"]>("long");
  const [coverage, setCoverage] = useState<CoverageOut[]>([]);
  const [universes, setUniverses] = useState<UniverseOut[]>([]);

  useEffect(() => {
    api.getDataCoverage().then(setCoverage);
    api.getUniverses().then(setUniverses);
  }, []);

  const [entryLong, setEntryLong] = useState<RuleGroup>(EMPTY_RULE_GROUP);
  const [exitLong, setExitLong] = useState<RuleGroup>(EMPTY_RULE_GROUP);
  const [entryShort, setEntryShort] = useState<RuleGroup>(EMPTY_RULE_GROUP);
  const [exitShort, setExitShort] = useState<RuleGroup>(EMPTY_RULE_GROUP);

  const [htfEnabled, setHtfEnabled] = useState(false);
  const [htfTimeframe, setHtfTimeframe] = useState("day");
  const [htfRules, setHtfRules] = useState<RuleGroup>(EMPTY_RULE_GROUP);

  const [stopType, setStopType] = useState<StopType>(DEFAULT_RISK.stop.type as StopType);
  const [stopPct, setStopPct] = useState(5);
  const [atrPeriod, setAtrPeriod] = useState(DEFAULT_RISK.stop.period ?? 14);
  const [atrMult, setAtrMult] = useState(DEFAULT_RISK.stop.mult ?? 2.0);
  const [swingPeriod, setSwingPeriod] = useState(10);
  const [swingBuffer, setSwingBuffer] = useState(0.5);
  const [targetRR, setTargetRR] = useState(DEFAULT_RISK.target.ratio);
  const [trailingEnabled, setTrailingEnabled] = useState(false);
  const [trailingPeriod, setTrailingPeriod] = useState(14);
  const [trailingMult, setTrailingMult] = useState(3.0);
  const [trailingAfter1R, setTrailingAfter1R] = useState(false);
  const [riskPct, setRiskPct] = useState(DEFAULT_RISK.sizing.value);
  const [capital, setCapital] = useState(DEFAULT_RISK.capital);
  const [commissionPct, setCommissionPct] = useState(DEFAULT_RISK.commission_pct ?? 0.03);
  const [slippagePct, setSlippagePct] = useState(DEFAULT_RISK.slippage_pct ?? 0.05);
  const [maxOpenPositions, setMaxOpenPositions] = useState(DEFAULT_RISK.max_open_positions ?? 10);

  const [running, setRunning] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [apiFieldErrors, setApiFieldErrors] = useState<Record<string, string>>({});

  function loadConfig(config: StrategyConfig) {
    setName(config.name);
    setTimeframe(config.timeframe);
    setExitTimeframe(config.exit_timeframe ?? null);
    setDateFrom(config.date_range.from);
    setDateTo(config.date_range.to);
    setDirection(config.direction);
    setEntryLong(config.entry_long ?? EMPTY_RULE_GROUP);
    setExitLong(config.exit_long ?? EMPTY_RULE_GROUP);
    setEntryShort(config.entry_short ?? EMPTY_RULE_GROUP);
    setExitShort(config.exit_short ?? EMPTY_RULE_GROUP);

    if (config.htf_filter?.enabled) {
      setHtfEnabled(true);
      setHtfTimeframe(config.htf_filter.timeframe ?? "day");
      setHtfRules({ all: config.htf_filter.all });
    } else {
      setHtfEnabled(false);
      setHtfTimeframe("day");
      setHtfRules(EMPTY_RULE_GROUP);
    }

    const stop = config.risk.stop;
    setStopType(stop.type);
    setStopPct(stop.pct ?? 5);
    if (stop.type === "atr") {
      setAtrPeriod(stop.period ?? DEFAULT_RISK.stop.period ?? 14);
      setAtrMult(stop.mult ?? DEFAULT_RISK.stop.mult ?? 2.0);
    }
    if (stop.type === "swing") {
      setSwingPeriod(stop.period ?? 10);
      setSwingBuffer(stop.buffer_pct ?? 0.5);
    }

    setTargetRR(config.risk.target.ratio);

    if (config.risk.trailing?.enabled) {
      setTrailingEnabled(true);
      setTrailingPeriod(config.risk.trailing.period ?? 14);
      setTrailingMult(config.risk.trailing.mult ?? 3.0);
      setTrailingAfter1R(Boolean(config.risk.trailing.activate_after_1r));
    } else {
      setTrailingEnabled(false);
    }

    setRiskPct(config.risk.sizing.value);
    setCapital(config.risk.capital);
    setCommissionPct(config.risk.commission_pct ?? DEFAULT_RISK.commission_pct ?? 0.03);
    setSlippagePct(config.risk.slippage_pct ?? DEFAULT_RISK.slippage_pct ?? 0.05);
    setMaxOpenPositions(config.risk.max_open_positions ?? DEFAULT_RISK.max_open_positions ?? 10);
  }

  function resetDraft() {
    setName("New strategy");
    setTimeframe("day");
    setExitTimeframe(null);
    setDateFrom("2024-01-01");
    setDateTo("2026-07-01");
    setDirection("long");
    setEntryLong(EMPTY_RULE_GROUP);
    setExitLong(EMPTY_RULE_GROUP);
    setEntryShort(EMPTY_RULE_GROUP);
    setExitShort(EMPTY_RULE_GROUP);
    setHtfEnabled(false);
    setHtfTimeframe("day");
    setHtfRules(EMPTY_RULE_GROUP);
    setStopType(DEFAULT_RISK.stop.type as StopType);
    setStopPct(5);
    setAtrPeriod(DEFAULT_RISK.stop.period ?? 14);
    setAtrMult(DEFAULT_RISK.stop.mult ?? 2.0);
    setSwingPeriod(10);
    setSwingBuffer(0.5);
    setTargetRR(DEFAULT_RISK.target.ratio);
    setTrailingEnabled(false);
    setTrailingPeriod(14);
    setTrailingMult(3.0);
    setTrailingAfter1R(false);
    setRiskPct(DEFAULT_RISK.sizing.value);
    setCapital(DEFAULT_RISK.capital);
    setCommissionPct(DEFAULT_RISK.commission_pct ?? 0.03);
    setSlippagePct(DEFAULT_RISK.slippage_pct ?? 0.05);
    setMaxOpenPositions(DEFAULT_RISK.max_open_positions ?? 10);
    setGlobalError(null);
    setApiFieldErrors({});
  }

  // One-time hydration from localStorage on mount ("Clone and edit" hand-off
  // from the Results page) -- there's no cleaner alternative since
  // localStorage isn't available during render.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const raw = localStorage.getItem("alphalab_clone_config");
    if (!raw) return;
    localStorage.removeItem("alphalab_clone_config");
    try {
      loadConfig(JSON.parse(raw) as StrategyConfig);
    } catch {
      // malformed clone payload -- ignore, keep defaults
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const draftErrors = useMemo(
    () =>
      validateStrategyDraft({
        direction,
        timeframe,
        entryLong,
        entryShort,
        htfEnabled,
        htfTimeframe,
        exitTimeframe,
      }),
    [direction, timeframe, entryLong, entryShort, htfEnabled, htfTimeframe, exitTimeframe]
  );

  const fieldErrors = { ...apiFieldErrors, ...draftErrors };
  const hasBlockingErrors = Object.keys(fieldErrors).length > 0;
  const runBlockedReason = hasBlockingErrors
    ? `Fix before running: ${Object.values(fieldErrors).join(" ")}`
    : undefined;

  function buildConfig(): StrategyConfig {
    const stop =
      stopType === "fixed"
        ? { type: "fixed" as const, pct: stopPct }
        : stopType === "atr"
        ? { type: "atr" as const, period: atrPeriod, mult: atrMult }
        : { type: "swing" as const, period: swingPeriod, buffer_pct: swingBuffer };

    return {
      name,
      universe: universes[0]?.key ?? "nifty500",
      timeframe,
      exit_timeframe: exitTimeframe,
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

  function handleApiError(err: unknown) {
    if (err instanceof ApiValidationError && err.fieldErrors.length > 0) {
      const mapped: Record<string, string> = {};
      const unmapped: string[] = [];
      for (const fe of err.fieldErrors) {
        const key = mapApiPathToLocalKey(fe.path);
        if (key) mapped[key] = fe.message;
        else unmapped.push(fe.path ? `${fe.path}: ${fe.message}` : fe.message);
      }
      setApiFieldErrors(mapped);
      setGlobalError(unmapped.length > 0 ? unmapped.join("; ") : null);
    } else {
      setGlobalError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleRun() {
    if (hasBlockingErrors) return;
    setRunning(true);
    setGlobalError(null);
    setApiFieldErrors({});
    try {
      const strategy = await api.createStrategy(buildConfig());
      const { run_id } = await api.triggerRun(strategy.id);
      router.push(`/results/${run_id}`);
    } catch (err) {
      handleApiError(err);
      setRunning(false);
    }
  }

  async function handleSaveTemplate() {
    setGlobalError(null);
    setApiFieldErrors({});
    try {
      await api.createStrategy(buildConfig());
      alert("Strategy saved.");
    } catch (err) {
      handleApiError(err);
    }
  }

  const value: BuilderDraft = {
    name, setName,
    timeframe, setTimeframe,
    exitTimeframe, setExitTimeframe,
    dateFrom, setDateFrom,
    dateTo, setDateTo,
    direction, setDirection,
    coverage,
    universes,
    entryLong, setEntryLong,
    exitLong, setExitLong,
    entryShort, setEntryShort,
    exitShort, setExitShort,
    htfEnabled, setHtfEnabled,
    htfTimeframe, setHtfTimeframe,
    htfRules, setHtfRules,
    stopType, setStopType,
    stopPct, setStopPct,
    atrPeriod, setAtrPeriod,
    atrMult, setAtrMult,
    swingPeriod, setSwingPeriod,
    swingBuffer, setSwingBuffer,
    targetRR, setTargetRR,
    trailingEnabled, setTrailingEnabled,
    trailingPeriod, setTrailingPeriod,
    trailingMult, setTrailingMult,
    trailingAfter1R, setTrailingAfter1R,
    riskPct, setRiskPct,
    capital, setCapital,
    commissionPct, setCommissionPct,
    slippagePct, setSlippagePct,
    maxOpenPositions, setMaxOpenPositions,
    fieldErrors, hasBlockingErrors, runBlockedReason,
    running, globalError,
    buildConfig, handleRun, handleSaveTemplate, loadConfig, resetDraft,
  };

  return <BuilderDraftContext.Provider value={value}>{children}</BuilderDraftContext.Provider>;
}
