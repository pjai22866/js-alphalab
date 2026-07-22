"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Activity, HeartPulse } from "lucide-react";
import Card from "@/components/Card";
import MetricCard from "@/components/MetricCard";
import { api, DataJobOut, RunOut, StrategyOut } from "@/lib/api";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString();
}

export default function DashboardPage() {
  const [runs, setRuns] = useState<RunOut[]>([]);
  const [bestRun, setBestRun] = useState<RunOut | null>(null);
  const [strategies, setStrategies] = useState<Record<number, StrategyOut>>({});
  const [dataJobs, setDataJobs] = useState<DataJobOut[]>([]);
  const [runsThisWeek, setRunsThisWeek] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [recent, best, jobs] = await Promise.all([
        api.listRuns({ sort_by: "created_at", limit: 10 }),
        api.listRuns({ sort_by: "sharpe", limit: 1 }),
        api.listDataJobs(),
      ]);
      if (cancelled) return;

      setRuns(recent);
      setBestRun(best[0] ?? null);
      setDataJobs(jobs);

      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      setRunsThisWeek(recent.filter((r) => new Date(r.created_at).getTime() >= weekAgo).length);

      const strategyIds = Array.from(
        new Set([...recent.map((r) => r.strategy_id), ...best.map((r) => r.strategy_id)])
      );
      const loaded = await Promise.all(strategyIds.map((id) => api.getStrategy(id)));
      if (cancelled) return;
      setStrategies(Object.fromEntries(loaded.map((s) => [s.id, s])));
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const dataHealthy = !dataJobs.some((j) => j.status === "failed");

  if (loading) {
    return <div className="text-text-secondary">Loading dashboard...</div>;
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>

      <div className="grid grid-cols-3 gap-5">
        <MetricCard
          icon={Trophy}
          label="Best strategy by Sharpe"
          value={
            bestRun && bestRun.sharpe != null
              ? `${strategies[bestRun.strategy_id]?.name ?? "—"} · ${bestRun.sharpe.toFixed(2)}`
              : "—"
          }
        />
        <MetricCard icon={Activity} label="Runs this week" value={String(runsThisWeek)} />
        <MetricCard
          icon={HeartPulse}
          label="Data health"
          value={dataHealthy ? "OK" : "Attention needed"}
          tone={dataHealthy ? "gain" : "loss"}
        />
      </div>

      <Card>
        <div className="mb-4 text-sm font-semibold text-text-secondary">Recent runs</div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-text-secondary border-b border-border">
              <th className="pb-3 font-normal">Strategy</th>
              <th className="pb-3 font-normal">Status</th>
              <th className="pb-3 font-normal">Sharpe</th>
              <th className="pb-3 font-normal">Net P&L</th>
              <th className="pb-3 font-normal">Date</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr
                key={run.id}
                className="border-b border-border last:border-0 transition-colors duration-150 hover:bg-hover"
              >
                <td className="py-3">
                  <Link href={`/results/${run.id}`} className="hover:text-accent">
                    {strategies[run.strategy_id]?.name ?? `Strategy #${run.strategy_id}`}
                  </Link>
                </td>
                <td className="py-3">
                  {run.status === "running"
                    ? `Running - ${run.progress_pct}%`
                    : run.status.charAt(0).toUpperCase() + run.status.slice(1)}
                </td>
                <td className="font-data py-3">{run.sharpe != null ? run.sharpe.toFixed(2) : "—"}</td>
                <td
                  className={`font-data py-3 ${
                    run.net_pnl_pct != null
                      ? run.net_pnl_pct >= 0
                        ? "text-gain"
                        : "text-loss"
                      : ""
                  }`}
                >
                  {run.net_pnl_pct != null ? `${run.net_pnl_pct.toFixed(2)}%` : "—"}
                </td>
                <td className="font-data py-3 text-text-secondary">{formatDate(run.created_at)}</td>
              </tr>
            ))}
            {runs.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-text-secondary">
                  No runs yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
