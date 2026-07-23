import { RuleGroup, StrategyConfig } from "@/lib/api";
import { FormulaParseError, isFinerOrEqual, parseFormula } from "@/lib/ruleFormula";

const EMPTY_GROUP: RuleGroup = { all: [] };

const TIMEFRAME_ALIASES: Record<string, string> = {
  "15m": "15m",
  "30m": "30m",
  "1h": "1h",
  hourly: "1h",
  day: "day",
  daily: "day",
};

const KNOWN_PREFIXES = [
  "timeframe",
  "exit_timeframe",
  "direction",
  "entry",
  "exit",
  "entry_long",
  "entry_short",
  "exit_long",
  "exit_short",
] as const;

interface SpecLine {
  prefix: string;
  rest: string;
  raw: string;
}

export interface ParsedStrategySpec {
  timeframe: string;
  exitTimeframe: string | null;
  direction: StrategyConfig["direction"];
  entryLong: RuleGroup;
  exitLong: RuleGroup;
  entryShort: RuleGroup;
  exitShort: RuleGroup;
  htf: { timeframe: string; rules: RuleGroup }[];
}

function resolveTimeframe(raw: string, lineForError: string): string {
  const tf = TIMEFRAME_ALIASES[raw.toLowerCase()];
  if (!tf) {
    throw new FormulaParseError(
      `On "${lineForError}": unrecognized timeframe "${raw}" -- use one of 15m, 30m, 1h, day/daily`
    );
  }
  return tf;
}

/**
 * Parses a pasted multi-line strategy spec, e.g.:
 *
 *   timeframe: 1h
 *   exit_timeframe: 15m
 *   direction: long
 *   entry: close > ema(200, daily) and supertrend(10,3) == buy
 *   exit: supertrend(10,3) == sell
 *
 * Condition text after entry:/exit:/entry_long:/etc. is parsed by the same
 * parseFormula() grammar used everywhere else in the builder -- same AND/OR
 * splitting, same indicator/operator support, same inline HTF-timeframe
 * qualifier detection (only on the direction-appropriate entry line, same
 * "one side carries the HTF gate" convention used elsewhere in the app).
 * Unsuffixed entry:/exit: only work for a single-sided (long or short)
 * spec -- direction: both requires the explicit entry_long:/entry_short:
 * (and optionally exit_long:/exit_short:) form, matching D031 (never
 * auto-mirror short rules from long).
 */
export function parseStrategySpec(text: string): ParsedStrategySpec {
  const rawLines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) {
    throw new FormulaParseError(
      "Paste a strategy spec -- at minimum timeframe:, direction:, and entry: lines."
    );
  }

  const lines: SpecLine[] = rawLines.map((raw) => {
    const idx = raw.indexOf(":");
    if (idx === -1) {
      throw new FormulaParseError(`Line "${raw}" is missing a ":" -- expected "prefix: value"`);
    }
    const prefix = raw.slice(0, idx).trim().toLowerCase();
    const rest = raw.slice(idx + 1).trim();
    return { prefix, rest, raw };
  });

  for (const line of lines) {
    if (!(KNOWN_PREFIXES as readonly string[]).includes(line.prefix)) {
      throw new FormulaParseError(
        `Unrecognized line "${line.raw}" -- expected one of: ${KNOWN_PREFIXES.join(", ")}`
      );
    }
  }

  const seen = new Set<string>();
  for (const line of lines) {
    if (seen.has(line.prefix)) {
      throw new FormulaParseError(`Duplicate "${line.prefix}:" line -- only one is allowed`);
    }
    seen.add(line.prefix);
  }

  // --- Pass 1: scalar fields (timeframe, direction, exit_timeframe) ---
  let timeframe: string | null = null;
  let direction: StrategyConfig["direction"] | null = null;

  for (const line of lines) {
    if (line.prefix === "timeframe") {
      timeframe = resolveTimeframe(line.rest, line.raw);
    } else if (line.prefix === "direction") {
      const d = line.rest.toLowerCase();
      if (d !== "long" && d !== "short" && d !== "both") {
        throw new FormulaParseError(`On "${line.raw}": direction must be "long", "short", or "both"`);
      }
      direction = d;
    }
  }

  if (!timeframe) {
    throw new FormulaParseError('Missing a "timeframe:" line -- required, e.g. "timeframe: 1h"');
  }
  if (!direction) {
    throw new FormulaParseError('Missing a "direction:" line -- required, must be "long", "short", or "both"');
  }

  let exitTimeframe: string | null = null;
  for (const line of lines) {
    if (line.prefix === "exit_timeframe") {
      const tf = resolveTimeframe(line.rest, line.raw);
      if (!isFinerOrEqual(tf, timeframe)) {
        throw new FormulaParseError(
          `On "${line.raw}": exit_timeframe must be equal to or finer-grained than timeframe (${timeframe})`
        );
      }
      exitTimeframe = tf;
    }
  }

  // --- Pass 2: entry/exit rule lines ---
  const htfAwareSide: "long" | "short" = direction === "short" ? "short" : "long";

  let entryLong: RuleGroup = EMPTY_GROUP;
  let exitLong: RuleGroup = EMPTY_GROUP;
  let entryShort: RuleGroup = EMPTY_GROUP;
  let exitShort: RuleGroup = EMPTY_GROUP;
  let htf: { timeframe: string; rules: RuleGroup }[] = [];

  function parseRuleLine(line: SpecLine, allowHtf: boolean): RuleGroup {
    try {
      const parsed = parseFormula(line.rest, timeframe!, allowHtf ? "htf" : "none");
      if (parsed.group.all.length === 0) {
        throw new FormulaParseError("at least one condition is required");
      }
      if (parsed.htf.length > 0) htf = htf.concat(parsed.htf);
      return parsed.group;
    } catch (err) {
      const msg = err instanceof FormulaParseError ? err.message : String(err);
      throw new FormulaParseError(`On "${line.raw}": ${msg}`);
    }
  }

  for (const line of lines) {
    if (line.prefix === "entry") {
      if (direction === "both") {
        throw new FormulaParseError(
          `On "${line.raw}": "entry:" is ambiguous when direction is "both" -- use "entry_long:" and "entry_short:" instead`
        );
      }
      const group = parseRuleLine(line, htfAwareSide === "long");
      if (direction === "long") entryLong = group;
      else entryShort = group;
    } else if (line.prefix === "exit") {
      if (direction === "both") {
        throw new FormulaParseError(
          `On "${line.raw}": "exit:" is ambiguous when direction is "both" -- use "exit_long:" and "exit_short:" instead`
        );
      }
      const group = parseRuleLine(line, false);
      if (direction === "long") exitLong = group;
      else exitShort = group;
    } else if (line.prefix === "entry_long") {
      entryLong = parseRuleLine(line, htfAwareSide === "long");
    } else if (line.prefix === "entry_short") {
      entryShort = parseRuleLine(line, htfAwareSide === "short");
    } else if (line.prefix === "exit_long") {
      exitLong = parseRuleLine(line, false);
    } else if (line.prefix === "exit_short") {
      exitShort = parseRuleLine(line, false);
    }
  }

  return { timeframe, exitTimeframe, direction, entryLong, exitLong, entryShort, exitShort, htf };
}
