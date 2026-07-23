import { X } from "lucide-react";
import { RuleGroup } from "@/lib/api";
import { isFinerOrEqual, TIMEFRAMES } from "@/lib/ruleFormula";
import Pill from "./Pill";
import RuleGroupEditor from "./RuleGroupEditor";

export interface HtfFilterEntry {
  timeframe: string;
  rules: RuleGroup;
}

const DEFAULT_HTF_RULES: RuleGroup = {
  all: [{ left: { ind: "ema", period: 50 }, op: "rising", bars: 3 }],
};

/**
 * A repeatable list of HTF gates -- one timeframe picker + RuleGroupEditor
 * per entry, add/remove freely. Presence in the list is what makes a gate
 * active (mirrors the backend: no separate enabled flag). Each entry's
 * timeframe picker only offers timeframes strictly coarser than the base
 * timeframe and not already used by a sibling entry, since duplicates and
 * finer-or-equal timeframes are both rejected downstream.
 */
export default function HtfFilterListEditor({
  baseTimeframe,
  value,
  onChange,
  errorMessage,
}: {
  baseTimeframe: string;
  value: HtfFilterEntry[];
  onChange: (next: HtfFilterEntry[]) => void;
  errorMessage?: string;
}) {
  const coarserTimeframes = TIMEFRAMES.filter((tf) => !isFinerOrEqual(tf, baseTimeframe));

  function availableFor(index: number): string[] {
    const usedBySiblings = new Set(value.filter((_, i) => i !== index).map((hf) => hf.timeframe));
    return coarserTimeframes.filter((tf) => !usedBySiblings.has(tf));
  }

  function addEntry() {
    const used = new Set(value.map((hf) => hf.timeframe));
    const next = coarserTimeframes.find((tf) => !used.has(tf));
    if (!next) return;
    onChange([...value, { timeframe: next, rules: { all: [...DEFAULT_HTF_RULES.all] } }]);
  }

  function updateEntry(index: number, entry: HtfFilterEntry) {
    const next = [...value];
    next[index] = entry;
    onChange(next);
  }

  function removeEntry(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-text-secondary">
        Only take trades when every configured higher timeframe also agrees. Each gate uses the last
        fully closed bar on its own timeframe, so it never looks ahead. Add as many distinct timeframes
        as you need -- they&apos;re all ANDed together.
      </p>

      {value.map((entry, index) => {
        const options = availableFor(index);
        return (
          <div key={index} className="flex flex-col gap-2 rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm">
                Timeframe
                {options.map((tf) => (
                  <Pill
                    key={tf}
                    active={entry.timeframe === tf}
                    onClick={() => updateEntry(index, { ...entry, timeframe: tf })}
                  >
                    {tf}
                  </Pill>
                ))}
              </div>
              <button
                type="button"
                onClick={() => removeEntry(index)}
                className="text-text-muted transition-colors duration-150 hover:text-loss"
                title="Remove this HTF filter"
              >
                <X size={14} />
              </button>
            </div>
            <RuleGroupEditor
              value={entry.rules}
              onChange={(rules) => updateEntry(index, { ...entry, rules })}
            />
          </div>
        );
      })}

      {errorMessage && <p className="text-xs text-loss">{errorMessage}</p>}

      {coarserTimeframes.length > value.length && (
        <button
          type="button"
          onClick={addEntry}
          className="self-start rounded-md border border-border px-3 py-1 text-xs text-text-secondary transition-colors duration-150 hover:bg-hover hover:text-text"
        >
          + Add HTF filter
        </button>
      )}
    </div>
  );
}
