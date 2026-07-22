"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/Card";
import { api, RunOut, StrategyOut } from "@/lib/api";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString();
}

function formatStatus(run: RunOut): string {
  if (run.status === "running") return `Running - ${run.progress_pct}%`;
  return run.status.charAt(0).toUpperCase() + run.status.slice(1);
}

export default function ResultsIndexPage() {
  const [runs, setRuns] = useState<RunOut[]>([]);
  const [strategies, setStrategies] = useState<Record<number, StrategyOut>>({});
  const [sortBy, setSortBy] = useState<"created_at" | "sharpe">("created_at");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const list = await api.listRuns({ sort_by: sortBy, limit: 50 });
      if (cancelled) return;
      setRuns(list);

      const strategyIds = Array.from(new Set(list.map((r) => r.strategy_id)));
      const loaded = await Promise.all(strategyIds.map((id) => api.getStrategy(id)));
      if (cancelled) return;
      setStrategies(Object.fromEntries(loaded.map((s) => [s.id, s])));
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [sortBy]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Results</h1>
        <div className="flex gap-2 text-sm">
          <button
            onClick={() => setSortBy("created_at")}
            className={`rounded-full px-3 py-1 ${
              sortBy === "created_at"
                ? "bg-accent-pill-bg text-accent-pill-text"
                : "border border-border text-text-secondary"
            }`}
          >
            Newest
          </button>
          <button
            onClick={() => setSortBy("sharpe")}
            className={`rounded-full px-3 py-1 ${
              sortBy === "sharpe"
                ? "bg-accent-pill-bg text-accent-pill-text"
                : "border border-border text-text-secondary"
            }`}
          >
            Best Sharpe
          </button>
        </div>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-text-secondary">
              <th className="pb-2 font-normal">Strategy</th>
              <th className="pb-2 font-normal">Status</th>
              <th className="pb-2 font-normal">Sharpe</th>
              <th className="pb-2 font-normal">Net P&L</th>
              <th className="pb-2 font-normal">Max DD</th>
              <th className="pb-2 font-normal">Date</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.id} className="border-b border-border last:border-0">
                <td className="py-2">
                  <Link href={`/results/${run.id}`} className="hover:text-accent">
                    {strategies[run.strategy_id]?.name ?? `Strategy #${run.strategy_id}`}
                  </Link>
                </td>
                <td className="py-2">{formatStatus(run)}</td>
                <td className="font-data py-2">{run.sharpe != null ? run.sharpe.toFixed(2) : "—"}</td>
                <td
                  className={`font-data py-2 ${
                    run.net_pnl_pct != null
                      ? run.net_pnl_pct >= 0
                        ? "text-gain"
                        : "text-loss"
                      : ""
                  }`}
                >
                  {run.net_pnl_pct != null ? `${run.net_pnl_pct.toFixed(2)}%` : "—"}
                </td>
                <td className="font-data py-2 text-loss">
                  {run.max_dd_pct != null ? `${run.max_dd_pct.toFixed(2)}%` : "—"}
                </td>
                <td className="font-data py-2 text-text-secondary">{formatDate(run.created_at)}</td>
              </tr>
            ))}
            {!loading && runs.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-text-secondary">
                  No runs yet. Build a strategy and run a backtest to see results here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
