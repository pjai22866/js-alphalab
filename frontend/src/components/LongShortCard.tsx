import Card from "./Card";

interface DirectionSide {
  count: number;
  win_rate_pct: number | null;
  avg_pnl_pct: number | null;
}

export interface DirectionBreakdown {
  long: DirectionSide;
  short: DirectionSide;
}

function fmtPct(v: number | null): string {
  return v == null ? "—" : `${v.toFixed(1)}%`;
}

export default function LongShortCard({ breakdown }: { breakdown: DirectionBreakdown }) {
  return (
    <Card>
      <div className="mb-3 text-sm font-medium text-text-secondary">Long vs short</div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-text-secondary">
            <th className="pb-2 font-normal"> </th>
            <th className="pb-2 font-normal">Trades</th>
            <th className="pb-2 font-normal">Win rate</th>
            <th className="pb-2 font-normal">Avg P&L</th>
          </tr>
        </thead>
        <tbody>
          {(["long", "short"] as const).map((side) => (
            <tr key={side} className="border-t border-border">
              <td className="py-1.5 capitalize">{side}</td>
              <td className="font-data py-1.5">{breakdown[side].count}</td>
              <td className="font-data py-1.5">{fmtPct(breakdown[side].win_rate_pct)}</td>
              <td className="font-data py-1.5">{fmtPct(breakdown[side].avg_pnl_pct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
