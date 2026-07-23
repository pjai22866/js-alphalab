import { RuleGroup } from "@/lib/api";
import { stringifyRuleGroup } from "@/lib/ruleFormula";
import Card from "./Card";

export interface ChatSummaryState {
  timeframe?: string;
  exitTimeframe?: string | null;
  direction?: "long" | "short" | "both";
  entryLong?: RuleGroup;
  exitLong?: RuleGroup | "skipped";
  entryShort?: RuleGroup;
  exitShort?: RuleGroup | "skipped";
  htf?: { timeframe: string; rules: RuleGroup }[] | "skipped";
  stopType?: "fixed" | "atr" | "swing";
  stopPct?: number;
  atrPeriod?: number;
  atrMult?: number;
  swingPeriod?: number;
  swingBuffer?: number;
  targetRR?: number;
  trailingEnabled?: boolean;
  riskPct?: number;
  capital?: number;
  commissionPct?: number;
  slippagePct?: number;
  maxOpenPositions?: number;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</div>
      <div className="text-sm text-text-secondary">{children}</div>
    </div>
  );
}

function Pending() {
  return <span className="italic text-text-muted">pending...</span>;
}

function stopIsAnswered(state: ChatSummaryState): boolean {
  if (state.stopType === "fixed") return state.stopPct != null;
  if (state.stopType === "atr") return state.atrPeriod != null && state.atrMult != null;
  if (state.stopType === "swing") return state.swingPeriod != null && state.swingBuffer != null;
  return false;
}

function stopSummary(state: ChatSummaryState): string {
  if (state.stopType === "fixed") return `fixed ${state.stopPct}% stop`;
  if (state.stopType === "atr") return `ATR(${state.atrPeriod}) x ${state.atrMult} stop`;
  return `swing low (${state.swingPeriod} bars) - ${state.swingBuffer}% stop`;
}

function conditionRow(group: RuleGroup | undefined): React.ReactNode {
  return group && group.all.length > 0 ? stringifyRuleGroup(group) : <Pending />;
}

function exitRow(exit: RuleGroup | "skipped" | undefined): React.ReactNode {
  if (exit === "skipped") return "none (skipped)";
  if (exit) return stringifyRuleGroup(exit);
  return <Pending />;
}

export default function ChatStrategySummaryPanel({ state }: { state: ChatSummaryState }) {
  const showLong = state.direction !== "short";
  const showShort = state.direction !== "long" && state.direction != null;

  return (
    <Card className="sticky top-8 flex flex-col gap-4">
      <div className="text-sm font-semibold text-text">Strategy so far</div>

      <Row label="Timeframe">{state.timeframe ?? <Pending />}</Row>
      {state.exitTimeframe && (
        <Row label="Exit timeframe">{state.exitTimeframe}</Row>
      )}
      <Row label="Direction">{state.direction ?? <Pending />}</Row>

      {showLong && (
        <>
          <Row label={state.direction === "both" ? "Entry (long)" : "Entry"}>
            {conditionRow(state.entryLong)}
          </Row>
          <Row label={state.direction === "both" ? "Exit (long)" : "Exit"}>{exitRow(state.exitLong)}</Row>
        </>
      )}
      {showShort && (
        <>
          <Row label={state.direction === "both" ? "Entry (short)" : "Entry"}>
            {conditionRow(state.entryShort)}
          </Row>
          <Row label={state.direction === "both" ? "Exit (short)" : "Exit"}>{exitRow(state.exitShort)}</Row>
        </>
      )}

      <Row label="HTF filters">
        {state.htf === "skipped" ? (
          "off (skipped)"
        ) : state.htf ? (
          state.htf.length > 0 ? (
            <div className="flex flex-col gap-1">
              {state.htf.map((hf) => (
                <div key={hf.timeframe}>
                  gated by {hf.timeframe}: {stringifyRuleGroup(hf.rules)}
                </div>
              ))}
            </div>
          ) : (
            "off"
          )
        ) : (
          <Pending />
        )}
      </Row>

      <Row label="Stop loss">{stopIsAnswered(state) ? stopSummary(state) : <Pending />}</Row>
      <Row label="Target">{state.targetRR != null ? `${state.targetRR}R` : <Pending />}</Row>
      <Row label="Trailing">
        {state.trailingEnabled == null ? <Pending /> : state.trailingEnabled ? "on" : "off"}
      </Row>
      <Row label="Risk per trade">{state.riskPct != null ? `${state.riskPct}%` : <Pending />}</Row>
      <Row label="Capital">
        {state.capital != null ? state.capital.toLocaleString("en-IN") : <Pending />}
      </Row>
      <Row label="Costs">
        {state.commissionPct != null && state.slippagePct != null ? (
          `${state.commissionPct}% commission, ${state.slippagePct}% slippage`
        ) : (
          <Pending />
        )}
      </Row>
      <Row label="Max open positions">{state.maxOpenPositions ?? <Pending />}</Row>
    </Card>
  );
}
