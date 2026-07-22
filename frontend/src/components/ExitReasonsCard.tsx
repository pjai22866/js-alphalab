import Card from "./Card";

const REASON_LABELS: Record<string, string> = {
  sl: "Stop loss",
  tp: "Target",
  exit_rule: "Exit rule",
  trailing_stop: "Trailing stop",
};

const REASON_DOT_CLASS: Record<string, string> = {
  sl: "bg-loss",
  tp: "bg-gain",
  exit_rule: "bg-info",
  trailing_stop: "bg-warning",
};

export interface ExitReasonBreakdown {
  [reason: string]: { count: number; pct: number };
}

export default function ExitReasonsCard({ breakdown }: { breakdown: ExitReasonBreakdown }) {
  const reasons = Object.keys(breakdown);

  return (
    <Card>
      <div className="mb-3 text-sm font-medium text-text-secondary">Exit reasons</div>
      {reasons.length === 0 ? (
        <div className="text-sm text-text-secondary">No data available.</div>
      ) : (
        <div className="flex flex-col gap-2">
          {reasons.map((reason) => {
            const { count, pct } = breakdown[reason];
            return (
              <div key={reason} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${REASON_DOT_CLASS[reason] ?? "bg-text-muted"}`} />
                  {REASON_LABELS[reason] ?? reason}
                </div>
                <div className="font-data text-text-secondary">
                  {count} ({pct.toFixed(1)}%)
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
