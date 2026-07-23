import { Condition, Operand, RuleGroup } from "@/lib/api";

export class FormulaParseError extends Error {}

const TIMEFRAMES = ["15m", "30m", "1h", "day"];

const TIMEFRAME_RANK: Record<string, number> = Object.fromEntries(
  TIMEFRAMES.map((tf, i) => [tf, i])
);

/** True if `candidate` is the same granularity as or finer than `reference`. */
export function isFinerOrEqual(candidate: string, reference: string): boolean {
  return TIMEFRAME_RANK[candidate] <= TIMEFRAME_RANK[reference];
}

const TIMEFRAME_ALIASES: Record<string, string> = {
  "15m": "15m",
  "30m": "30m",
  "1h": "1h",
  hourly: "1h",
  day: "day",
  daily: "day",
};

interface IndicatorDef {
  canonical: string;
  aliases: string[];
  hasPeriod: boolean;
  /** A second numeric arg after period, e.g. supertrend(10, 3) -- period=10, mult=3. */
  hasMult?: boolean;
  fields: { alias: string; backend: string }[];
}

const INDICATORS: IndicatorDef[] = [
  { canonical: "ema", aliases: ["ema"], hasPeriod: true, fields: [] },
  { canonical: "sma", aliases: ["sma"], hasPeriod: true, fields: [] },
  { canonical: "vwma", aliases: ["vwma"], hasPeriod: true, fields: [] },
  { canonical: "rsi", aliases: ["rsi"], hasPeriod: true, fields: [] },
  { canonical: "atr", aliases: ["atr"], hasPeriod: true, fields: [] },
  {
    canonical: "adx",
    aliases: ["adx"],
    hasPeriod: true,
    fields: [
      { alias: "di_plus", backend: "di_plus" },
      { alias: "di_minus", backend: "di_minus" },
    ],
  },
  {
    canonical: "macd",
    aliases: ["macd"],
    hasPeriod: false,
    fields: [
      { alias: "signal", backend: "macd_signal" },
      { alias: "hist", backend: "macd_hist" },
    ],
  },
  {
    canonical: "bollinger",
    aliases: ["bollinger", "bb"],
    hasPeriod: true,
    fields: [
      { alias: "upper", backend: "bb_upper" },
      { alias: "lower", backend: "bb_lower" },
    ],
  },
  { canonical: "obv", aliases: ["obv"], hasPeriod: false, fields: [] },
  {
    canonical: "supertrend",
    aliases: ["supertrend", "st"],
    hasPeriod: true,
    hasMult: true,
    fields: [{ alias: "dir", backend: "st_dir" }],
  },
];

const PRICE_FIELDS = ["open", "high", "low", "close", "volume"];

const OPERATOR_TOKENS: Record<string, string> = {
  ">=": "gte",
  "<=": "lte",
  "==": "eq",
  "=": "eq",
  ">": "gt",
  "<": "lt",
};

type Token =
  | { kind: "word"; text: string }
  | { kind: "number"; value: number }
  | { kind: "op"; text: string }
  | { kind: "punct"; text: "(" | ")" | "," | "." };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = input.length;
  while (i < n) {
    const c = input[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (">=<=".includes(c)) {
      const two = input.slice(i, i + 2);
      if (two === ">=" || two === "<=" || two === "==") {
        tokens.push({ kind: "op", text: two });
        i += 2;
        continue;
      }
      tokens.push({ kind: "op", text: c });
      i += 1;
      continue;
    }
    if (c === "=") {
      tokens.push({ kind: "op", text: "=" });
      i += 1;
      continue;
    }
    if (c === "(" || c === ")" || c === "," || c === ".") {
      tokens.push({ kind: "punct", text: c });
      i += 1;
      continue;
    }
    if (/[0-9]/.test(c) || (c === "-" && /[0-9]/.test(input[i + 1] ?? ""))) {
      let j = i + 1;
      while (j < n && /[0-9.]/.test(input[j])) j++;
      // A digit run immediately followed by letters (e.g. "1h", "15m") is a
      // timeframe token, not a number split across two tokens.
      if (j < n && /[a-zA-Z]/.test(input[j])) {
        let k = j;
        while (k < n && /[a-zA-Z0-9_]/.test(input[k])) k++;
        tokens.push({ kind: "word", text: input.slice(i, k).toLowerCase() });
        i = k;
        continue;
      }
      const raw = input.slice(i, j);
      const value = Number(raw);
      if (Number.isNaN(value)) throw new FormulaParseError(`Invalid number "${raw}"`);
      tokens.push({ kind: "number", value });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(c)) {
      let j = i + 1;
      while (j < n && /[a-zA-Z0-9_]/.test(input[j])) j++;
      tokens.push({ kind: "word", text: input.slice(i, j).toLowerCase() });
      i = j;
      continue;
    }
    throw new FormulaParseError(`Unexpected character "${c}"`);
  }
  return tokens;
}

interface ParsedOperand {
  operand: Operand;
  timeframeQualifier: string | null;
}

class TokenCursor {
  constructor(private tokens: Token[], private pos = 0) {}

  peek(offset = 0): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  next(): Token {
    const t = this.tokens[this.pos];
    if (!t) throw new FormulaParseError("Unexpected end of formula");
    this.pos++;
    return t;
  }

  atEnd(): boolean {
    return this.pos >= this.tokens.length;
  }

  expectWord(...options: string[]): string {
    const t = this.next();
    if (t.kind !== "word" || !options.includes(t.text)) {
      throw new FormulaParseError(`Expected one of [${options.join(", ")}], got "${describeToken(t)}"`);
    }
    return t.text;
  }

  expectPunct(text: "(" | ")" | "," | "."): void {
    const t = this.next();
    if (t.kind !== "punct" || t.text !== text) {
      throw new FormulaParseError(`Expected "${text}", got "${describeToken(t)}"`);
    }
  }
}

function describeToken(t: Token | undefined): string {
  if (!t) return "end of formula";
  if (t.kind === "word") return t.text;
  if (t.kind === "number") return String(t.value);
  return t.text;
}

function resolveTimeframeAlias(word: string): string {
  const tf = TIMEFRAME_ALIASES[word];
  if (!tf) {
    throw new FormulaParseError(
      `Unrecognized timeframe "${word}" -- use one of 15m, 30m, 1h, day/daily`
    );
  }
  return tf;
}

function parseOperand(cur: TokenCursor): ParsedOperand {
  const t = cur.next();

  if (t.kind === "number") {
    return { operand: { const: t.value }, timeframeQualifier: null };
  }

  if (t.kind !== "word") {
    throw new FormulaParseError(`Expected an operand, got "${describeToken(t)}"`);
  }

  const isCall = cur.peek()?.kind === "punct" && (cur.peek() as Token & { kind: "punct" }).text === "(";

  if (!isCall && PRICE_FIELDS.includes(t.text)) {
    return { operand: { price: t.text }, timeframeQualifier: null };
  }

  const indicatorDef = INDICATORS.find((i) => i.aliases.includes(t.text));
  if (!indicatorDef) {
    throw new FormulaParseError(
      `Unrecognized operand "${t.text}" -- expected a price field (open/high/low/close/volume) or an indicator (ema, sma, vwma, rsi, atr, adx, macd, bollinger, obv, supertrend)`
    );
  }

  let period: number | undefined;
  let mult: number | undefined;
  let timeframeQualifier: string | null = null;

  if (isCall) {
    cur.expectPunct("(");
    const args: Token[] = [];
    if (!(cur.peek()?.kind === "punct" && (cur.peek() as Token & { kind: "punct" }).text === ")")) {
      args.push(cur.next());
      while (cur.peek()?.kind === "punct" && (cur.peek() as Token & { kind: "punct" }).text === ",") {
        cur.next();
        args.push(cur.next());
      }
    }
    cur.expectPunct(")");

    let numbersSeen = 0;
    for (const arg of args) {
      if (arg.kind === "number") {
        numbersSeen++;
        if (numbersSeen === 1) {
          period = arg.value;
        } else if (numbersSeen === 2 && indicatorDef.hasMult) {
          mult = arg.value;
        } else {
          throw new FormulaParseError(
            indicatorDef.hasMult
              ? `${indicatorDef.canonical}(...) takes a period and a multiplier, got an extra number`
              : `${indicatorDef.canonical}(...) only takes a period, got an extra number`
          );
        }
      } else if (arg.kind === "word") {
        timeframeQualifier = resolveTimeframeAlias(arg.text);
      } else {
        throw new FormulaParseError(`Unexpected argument in ${indicatorDef.canonical}(...)`);
      }
    }

    if (indicatorDef.hasPeriod && period === undefined) {
      throw new FormulaParseError(`${indicatorDef.canonical}(...) requires a period, e.g. ${indicatorDef.canonical}(20)`);
    }
    if (!indicatorDef.hasPeriod && period !== undefined) {
      throw new FormulaParseError(`${indicatorDef.canonical} does not take a period`);
    }
  } else if (indicatorDef.hasPeriod) {
    throw new FormulaParseError(`${indicatorDef.canonical} requires a period, e.g. ${indicatorDef.canonical}(20)`);
  }

  let field: string | undefined;
  if (cur.peek()?.kind === "punct" && (cur.peek() as Token & { kind: "punct" }).text === ".") {
    cur.next();
    const fieldToken = cur.next();
    if (fieldToken.kind !== "word") {
      throw new FormulaParseError(`Expected a field name after "."`);
    }
    const fieldDef = indicatorDef.fields.find((f) => f.alias === fieldToken.text || f.backend === fieldToken.text);
    if (!fieldDef) {
      const allowed = indicatorDef.fields.map((f) => f.alias).join(", ");
      throw new FormulaParseError(
        `${indicatorDef.canonical} has no field "${fieldToken.text}"${allowed ? ` -- expected one of ${allowed}` : ""}`
      );
    }
    field = fieldDef.backend;
  }

  const operand: Operand = { ind: indicatorDef.canonical };
  if (period !== undefined) operand.period = period;
  if (mult !== undefined) operand.mult = mult;
  if (field !== undefined) operand.field = field;

  return { operand, timeframeQualifier };
}

interface ParsedCondition {
  condition: Condition;
  timeframeQualifier: string | null;
}

function parseCondition(cur: TokenCursor): ParsedCondition {
  const left = parseOperand(cur);

  const next = cur.peek();
  if (next?.kind === "word" && next.text === "crosses") {
    cur.next();
    const dir = cur.expectWord("above", "below");
    const right = parseOperand(cur);
    const qualifier = mergeQualifiers(left.timeframeQualifier, right.timeframeQualifier);
    return {
      condition: { left: left.operand, op: dir === "above" ? "crosses_above" : "crosses_below", right: right.operand },
      timeframeQualifier: qualifier,
    };
  }

  if (next?.kind === "word" && (next.text === "rising" || next.text === "falling")) {
    cur.next();
    cur.expectWord("for");
    const barsToken = cur.next();
    if (barsToken.kind !== "number") {
      throw new FormulaParseError(`Expected a number of bars, got "${describeToken(barsToken)}"`);
    }
    cur.expectWord("bars", "bar");
    return {
      condition: { left: left.operand, op: next.text, bars: barsToken.value },
      timeframeQualifier: left.timeframeQualifier,
    };
  }

  if (next?.kind === "op") {
    cur.next();
    const op = OPERATOR_TOKENS[next.text];

    // Friendly Supertrend alias: `supertrend(10,3) == buy/sell` instead of
    // writing `supertrend(10,3).dir == 1/-1` -- only valid for `==` against
    // a supertrend operand (with or without an explicit .dir already set).
    const peek = cur.peek();
    if (op === "eq" && peek?.kind === "word" && (peek.text === "buy" || peek.text === "sell")) {
      if (left.operand.ind !== "supertrend") {
        throw new FormulaParseError(
          `"${peek.text}" is only valid when comparing a supertrend(...) indicator, not "${stringifyOperand(left.operand, null)}"`
        );
      }
      cur.next();
      const leftOperand: Operand = { ...left.operand, field: "st_dir" };
      const constValue = peek.text === "buy" ? 1 : -1;
      return {
        condition: { left: leftOperand, op, right: { const: constValue } },
        timeframeQualifier: left.timeframeQualifier,
      };
    }

    const right = parseOperand(cur);
    const qualifier = mergeQualifiers(left.timeframeQualifier, right.timeframeQualifier);
    return {
      condition: { left: left.operand, op, right: right.operand },
      timeframeQualifier: qualifier,
    };
  }

  throw new FormulaParseError(
    `Expected a comparison after the first operand (>, <, >=, <=, ==, crosses above/below, rising/falling for N bars), got "${describeToken(next)}"`
  );
}

function mergeQualifiers(a: string | null, b: string | null): string | null {
  if (a && b && a !== b) {
    throw new FormulaParseError(`A single condition can't mix two different timeframes ("${a}" and "${b}")`);
  }
  return a ?? b;
}

function splitOnWord(tokens: Token[], word: string): Token[][] {
  const groups: Token[][] = [];
  let current: Token[] = [];
  for (const t of tokens) {
    if (t.kind === "word" && t.text === word) {
      groups.push(current);
      current = [];
    } else {
      current.push(t);
    }
  }
  groups.push(current);
  return groups;
}

export interface ParsedFormula {
  group: RuleGroup;
  /** One entry per distinct higher timeframe referenced in the formula
   * (e.g. both ", daily" and ", 1h" in the same entry rule) -- empty when
   * none were used. Each is ANDed as its own independent gate. */
  htf: { timeframe: string; rules: RuleGroup }[];
  /** Set only when qualifierMode is "exit_tf" and the formula carried an
   * inline qualifier -- the exit rule as a whole should evaluate on this
   * (finer-or-equal) timeframe instead of the base one. */
  exitTimeframe: string | null;
}

/**
 * How an inline timeframe qualifier (e.g. "ema(200, daily)") is interpreted
 * at this call site:
 * - "htf": qualified clauses are split out into a higher-timeframe gate
 *   (entry conditions) -- the existing, original behavior.
 * - "exit_tf": a qualified clause sets the whole exit rule's evaluation
 *   timeframe (exit conditions) -- conditions stay together in one group.
 * - "none": qualifiers aren't meaningful here at all (e.g. inside an HTF
 *   gate's own condition) and are rejected.
 */
export type QualifierMode = "htf" | "exit_tf" | "none";

export function parseFormula(
  text: string,
  baseTimeframe: string,
  qualifierMode: QualifierMode
): ParsedFormula {
  const trimmed = text.trim();
  if (!trimmed) return { group: { all: [] }, htf: [], exitTimeframe: null };

  const tokens = tokenize(trimmed);
  const andGroups = splitOnWord(tokens, "and");

  const clauses: (ParsedCondition | ParsedCondition[])[] = andGroups.map((andGroup) => {
    if (andGroup.length === 0) throw new FormulaParseError('Empty clause around "and"');
    const orGroups = splitOnWord(andGroup, "or");
    const parsed = orGroups.map((orGroup) => {
      if (orGroup.length === 0) throw new FormulaParseError('Empty clause around "or"');
      const cur = new TokenCursor(orGroup);
      const cond = parseCondition(cur);
      if (!cur.atEnd()) {
        throw new FormulaParseError(`Unexpected extra text near "${describeToken(cur.peek())}"`);
      }
      return cond;
    });
    return parsed.length === 1 ? parsed[0] : parsed;
  });

  const baseItems: (Condition | { any: Condition[] })[] = [];
  const htfItemsByTimeframe = new Map<string, Condition[]>();
  let exitTimeframe: string | null = null;

  for (const clause of clauses) {
    const items = Array.isArray(clause) ? clause : [clause];
    const qualifiers = new Set(items.map((i) => i.timeframeQualifier).filter(Boolean));
    if (qualifiers.size > 1) {
      throw new FormulaParseError("An OR group can't mix conditions from different timeframes");
    }
    const qualifier = items[0].timeframeQualifier;
    const isQualified = qualifier != null && qualifier !== baseTimeframe;

    if (qualifierMode === "none") {
      if (isQualified) {
        throw new FormulaParseError(
          `Timeframe-qualified conditions (e.g. ", ${qualifier}") aren't supported here`
        );
      }
      baseItems.push(Array.isArray(clause) ? { any: items.map((i) => i.condition) } : clause.condition);
      continue;
    }

    if (qualifierMode === "htf") {
      if (isQualified) {
        if (isFinerOrEqual(qualifier, baseTimeframe)) {
          throw new FormulaParseError(
            `HTF timeframe "${qualifier}" must be strictly coarser than "${baseTimeframe}" -- ` +
              `an HTF filter gates entries using a HIGHER timeframe, not the same or a finer one`
          );
        }
        if (items.length > 1) {
          throw new FormulaParseError("An OR group can't be routed into the HTF filter -- use a single condition");
        }
        const existing = htfItemsByTimeframe.get(qualifier);
        if (existing) {
          existing.push(items[0].condition);
        } else {
          htfItemsByTimeframe.set(qualifier, [items[0].condition]);
        }
        continue;
      }
      baseItems.push(Array.isArray(clause) ? { any: items.map((i) => i.condition) } : clause.condition);
      continue;
    }

    // qualifierMode === "exit_tf": the qualifier (if any) sets the exit
    // rule's own timeframe as a whole -- every condition stays in one group,
    // none are split out into a separate structure.
    if (isQualified) {
      if (exitTimeframe && exitTimeframe !== qualifier) {
        throw new FormulaParseError(
          `An exit rule can only reference one exit timeframe at a time (found both "${exitTimeframe}" and "${qualifier}")`
        );
      }
      if (!isFinerOrEqual(qualifier, baseTimeframe)) {
        throw new FormulaParseError(
          `Exit timeframe "${qualifier}" must be equal to or finer-grained than "${baseTimeframe}" -- ` +
            `e.g. entry on "1h" with exit on "15m" is valid, the reverse is not`
        );
      }
      exitTimeframe = qualifier;
    }
    baseItems.push(Array.isArray(clause) ? { any: items.map((i) => i.condition) } : clause.condition);
  }

  return {
    group: { all: baseItems },
    htf: Array.from(htfItemsByTimeframe.entries()).map(([timeframe, items]) => ({
      timeframe,
      rules: { all: items },
    })),
    exitTimeframe,
  };
}

function stringifyOperand(op: Operand, qualifier: string | null): string {
  if (op.const !== undefined && op.const !== null) return String(op.const);
  if (op.price) return op.price;

  const indicatorDef = INDICATORS.find((i) => i.canonical === op.ind);
  const name = indicatorDef?.canonical ?? op.ind ?? "?";
  const args: string[] = [];
  if (op.period != null) args.push(String(op.period));
  if (op.mult != null) args.push(String(op.mult));
  if (qualifier) args.push(qualifier === "day" ? "daily" : qualifier);

  const call = indicatorDef?.hasPeriod || args.length > 0 ? `${name}(${args.join(", ")})` : name;
  const fieldDef = indicatorDef?.fields.find((f) => f.backend === op.field);
  return fieldDef ? `${call}.${fieldDef.alias}` : call;
}

function stringifyCondition(cond: Condition, qualifier: string | null): string {
  const left = stringifyOperand(cond.left, qualifier);
  if (cond.op === "crosses_above") return `${left} crosses above ${stringifyOperand(cond.right!, qualifier)}`;
  if (cond.op === "crosses_below") return `${left} crosses below ${stringifyOperand(cond.right!, qualifier)}`;
  if (cond.op === "rising") return `${left} rising for ${cond.bars} bars`;
  if (cond.op === "falling") return `${left} falling for ${cond.bars} bars`;
  const symbol = { gt: ">", lt: "<", gte: ">=", lte: "<=", eq: "==" }[cond.op] ?? cond.op;
  return `${left} ${symbol} ${stringifyOperand(cond.right!, qualifier)}`;
}

export function stringifyRuleGroup(
  group: RuleGroup,
  htf?: { timeframe: string; rules: RuleGroup }[] | null
): string {
  const parts: string[] = [];
  for (const item of group.all) {
    if ("any" in item) {
      parts.push(item.any.map((c) => stringifyCondition(c, null)).join(" or "));
    } else {
      parts.push(stringifyCondition(item, null));
    }
  }
  if (htf) {
    for (const htfEntry of htf) {
      for (const item of htfEntry.rules.all) {
        if ("any" in item) continue;
        parts.push(stringifyCondition(item, htfEntry.timeframe));
      }
    }
  }
  return parts.join(" and ");
}

export { TIMEFRAMES };
