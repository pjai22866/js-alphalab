const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function cellColor(pct: number | undefined): string {
  if (pct == null) return "transparent";
  const clamped = Math.max(-10, Math.min(10, pct));
  const intensity = Math.abs(clamped) / 10;
  return pct >= 0
    ? `rgba(74, 222, 128, ${0.15 + intensity * 0.55})`
    : `rgba(248, 113, 113, ${0.15 + intensity * 0.55})`;
}

export default function MonthlyHeatmap({
  monthlyReturns,
}: {
  monthlyReturns: Record<string, Record<string, number>>;
}) {
  const years = Object.keys(monthlyReturns).sort();

  if (years.length === 0) {
    return <div className="text-sm text-text-secondary">No monthly data yet.</div>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="text-sm">
        <thead>
          <tr>
            <th className="pr-3 text-left font-normal text-text-secondary">Year</th>
            {MONTH_LABELS.map((m) => (
              <th key={m} className="px-1 pb-2 text-center font-normal text-text-secondary">
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {years.map((year) => (
            <tr key={year}>
              <td className="pr-3 font-medium">{year}</td>
              {MONTH_LABELS.map((_, i) => {
                const monthKey = String(i + 1);
                const pct = monthlyReturns[year]?.[monthKey];
                return (
                  <td key={i} className="p-0.5">
                    <div
                      className="flex h-10 w-14 items-center justify-center rounded text-xs"
                      style={{ backgroundColor: cellColor(pct) }}
                    >
                      {pct != null ? `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%` : ""}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
