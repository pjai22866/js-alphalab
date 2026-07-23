import { useEffect, useRef, useState } from "react";
import { RuleGroup } from "@/lib/api";
import { FormulaParseError, parseFormula, ParsedFormula, QualifierMode, stringifyRuleGroup } from "@/lib/ruleFormula";

export interface RuleFormulaBarProps {
  group: RuleGroup;
  htf?: { timeframe: string; rules: RuleGroup }[] | null;
  onParsed: (result: ParsedFormula) => void;
  baseTimeframe: string;
  qualifierMode?: QualifierMode;
  placeholder?: string;
}

const DEBOUNCE_MS = 500;

export default function RuleFormulaBar({
  group,
  htf,
  onParsed,
  baseTimeframe,
  qualifierMode = "none",
  placeholder,
}: RuleFormulaBarProps) {
  const [text, setText] = useState(() => stringifyRuleGroup(group, htf));
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Re-derive the displayed text from the click-built rows whenever they
  // change from outside (row edits, clone/hydrate, tab switch) -- but only
  // while the user isn't actively typing here, so we never clobber input.
  useEffect(() => {
    if (focused.current) return;
    setText(stringifyRuleGroup(group, htf));
    setError(null);
  }, [group, htf]);

  function tryParse(value: string) {
    try {
      const parsed = parseFormula(value, baseTimeframe, qualifierMode);
      setError(null);
      onParsed(parsed);
    } catch (err) {
      setError(err instanceof FormulaParseError ? err.message : String(err));
    }
  }

  function handleChange(value: string) {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => tryParse(value), DEBOUNCE_MS);
  }

  function handleBlur() {
    focused.current = false;
    if (timer.current) clearTimeout(timer.current);
    tryParse(text);
  }

  return (
    <div className="flex flex-col gap-1">
      <input
        className={`font-data w-full rounded-md border bg-page px-3 py-1.5 text-xs transition-colors duration-150 focus:outline-none ${
          error ? "border-loss" : "border-border focus:border-border-strong"
        }`}
        placeholder={placeholder ?? 'e.g. ema(9) > ema(20) and ema(200, daily) < close'}
        value={text}
        onFocus={() => {
          focused.current = true;
        }}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
      />
      {error && <p className="text-xs text-loss">{error}</p>}
    </div>
  );
}
