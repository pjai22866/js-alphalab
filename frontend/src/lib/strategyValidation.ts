import { RuleGroup, StrategyConfig } from "@/lib/api";
import { isFinerOrEqual } from "@/lib/ruleFormula";

export interface ValidationInput {
  direction: StrategyConfig["direction"];
  timeframe: string;
  entryLong: RuleGroup;
  entryShort: RuleGroup;
  htfEnabled: boolean;
  htfTimeframe: string;
  exitTimeframe: string | null;
}

/**
 * Mirrors the backend's actual Pydantic model-validators (app/engines/strategy/schema.py)
 * so the same defects are caught before the round-trip and can be anchored to the exact
 * control that's wrong, instead of only surfacing as a 422 banner after submission.
 */
export function validateStrategyDraft(input: ValidationInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if ((input.direction === "long" || input.direction === "both") && input.entryLong.all.length === 0) {
    errors.entry_long = "Entry rules (long) needs at least one condition before you can run this.";
  }
  if ((input.direction === "short" || input.direction === "both") && input.entryShort.all.length === 0) {
    errors.entry_short = "Entry rules (short) needs at least one condition before you can run this.";
  }
  if (input.htfEnabled && input.htfTimeframe === input.timeframe) {
    errors["htf_filter.timeframe"] = "HTF filter timeframe must differ from the base timeframe.";
  }
  if (
    input.exitTimeframe &&
    input.exitTimeframe !== input.timeframe &&
    !isFinerOrEqual(input.exitTimeframe, input.timeframe)
  ) {
    errors.exit_timeframe = `Exit timeframe (${input.exitTimeframe}) must be equal to or finer-grained than timeframe (${input.timeframe}).`;
  }

  return errors;
}
