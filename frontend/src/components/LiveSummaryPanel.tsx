import { RuleGroup, StrategyConfig } from "@/lib/api";
import { stringifyRuleGroup } from "@/lib/ruleFormula";
import Card from "./Card";

export interface LiveSummaryProps {
  timeframe: string;
  exitTimeframe: string | null;
  dateFrom: string;
  dateTo: string;
  direction: StrategyConfig["direction"];
  entryLong: RuleGroup;
  entryShort: RuleGroup;
  htfFilters: { timeframe: string; rules: RuleGroup }[];
  stopType: "fixed" | "atr" | "swing";
  stopPct: number;
  atrPeriod: number;
  atrMult: number;
  swingPeriod: number;
  swingBuffer: number;
  targetRR: number;
  trailingEnabled: boolean;
  riskPct: number;
  capital: number;
  sticky?: boolean;
}

function stopSummary(props: LiveSummaryProps): string {
  if (props.stopType === "fixed") return `fixed ${props.stopPct}% stop`;
  if (props.stopType === "atr") return `ATR(${props.atrPeriod}) x ${props.atrMult} stop`;
  return `swing low (${props.swingPeriod} bars) - ${props.swingBuffer}% stop`;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</div>
      <div className="text-sm text-text-secondary">{children}</div>
    </div>
  );
}

export default function LiveSummaryPanel(props: LiveSummaryProps) {
  const {
    timeframe,
    exitTimeframe,
    dateFrom,
    dateTo,
    direction,
    entryLong,
    entryShort,
    htfFilters,
    targetRR,
    trailingEnabled,
    riskPct,
    capital,
    sticky = true,
  } = props;

  const entryLongText = stringifyRuleGroup(entryLong);
  const entryShortText = stringifyRuleGroup(entryShort);

  return (
    <Card className={`flex flex-col gap-4 ${sticky ? "sticky top-8" : ""}`}>
      <div className="text-sm font-semibold text-text">Live summary</div>

      <Row label="Direction">
        {direction} on {timeframe}
        {exitTimeframe && exitTimeframe !== timeframe ? ` (exit on ${exitTimeframe})` : ""} &middot; {dateFrom} to{" "}
        {dateTo}
      </Row>

      {direction !== "short" && (
        <Row label="Entry (long)">{entryLongText || "no conditions yet"}</Row>
      )}
      {direction !== "long" && (
        <Row label="Entry (short)">{entryShortText || "no conditions yet"}</Row>
      )}

      <Row label="HTF filters">
        {htfFilters.length > 0 ? (
          <div className="flex flex-col gap-1">
            {htfFilters.map((hf) => (
              <div key={hf.timeframe}>
                gated by {hf.timeframe}: {stringifyRuleGroup(hf.rules) || "no conditions yet"}
              </div>
            ))}
          </div>
        ) : (
          "off"
        )}
      </Row>

      <Row label="Risk">
        {stopSummary(props)}, target {targetRR}R{trailingEnabled ? ", trailing on" : ""}, risk {riskPct}% of{" "}
        {capital.toLocaleString("en-IN")} capital
      </Row>
    </Card>
  );
}
