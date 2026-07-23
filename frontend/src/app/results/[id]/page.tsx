"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Card from "@/components/Card";
import MetricCard from "@/components/MetricCard";
import EquityChart from "@/components/EquityChart";
import ExitReasonsCard, { ExitReasonBreakdown } from "@/components/ExitReasonsCard";
import LongShortCard, { DirectionBreakdown } from "@/components/LongShortCard";
import MonthlyHeatmap from "@/components/MonthlyHeatmap";
import TradePnlHistogram, { PnlBucket } from "@/components/TradePnlHistogram";
import TradeTable from "@/components/TradeTable";
import { api, EquityPointOut, RunOut, StrategyOut } from "@/lib/api";

const TABS = ["Overview", "Equity & DD", "Trades", "Monthly returns", "Config"] as const;
type Tab = (typeof TABS)[number];

function fmtPct(v: unknown): string {
  if (v == null) return "—";
  if (v === "Infinity") return "∞";
  if (v === "-Infinity") return "-∞";
  if (typeof v === "number") return `${v.toFixed(2)}%`;
  return String(v);
}

function fmtNum(v: unknown, digits = 2): string {
  if (v == null) return "—";
  if (v === "Infinity") return "∞";
  if (v === "-Infinity") return "-∞";
  if (typeof v === "number") return v.toFixed(digits);
  return String(v);
}

function fmtRupee(v: unknown): string {
  if (v == null || typeof v !== "number") return "—";
  return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function fmtDays(v: unknown): string {
  if (v == null || typeof v !== "number") return "—";
  return `${v.toFixed(1)}d`;
}

export default function ResultsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const runId = Number(params.id);

  const [run, setRun] = useState<RunOut | null>(null);
  const [strategy, setStrategy] = useState<StrategyOut | null>(null);
  const [equityPoints, setEquityPoints] = useState<EquityPointOut[]>([]);
  const [tab, setTab] = useState<Tab>("Overview");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const r = await api.getRun(runId);
        if (cancelled) return;
        setRun(r);
        setLoadError(null);
        const s = await api.getStrategy(r.strategy_id);
        if (cancelled) return;
        setStrategy(s);

        if (r.status === "completed") {
          const points = await api.getRunEquityPoints(runId);
          if (!cancelled) setEquityPoints(points);
        }

        if (r.status === "pending" || r.status === "running") {
          pollRef.current = setInterval(async () => {
            try {
              const status = await api.getRunStatus(runId);
              setPollError(null);
              if (status.status !== "pending" && status.status !== "running") {
                const full = await api.getRun(runId);
                setRun(full);
                if (full.status === "completed") {
                  const points = await api.getRunEquityPoints(runId);
                  setEquityPoints(points);
                }
                if (pollRef.current) clearInterval(pollRef.current);
              } else {
                setRun((prev) =>
                  prev ? { ...prev, progress_pct: status.progress_pct, status: status.status } : prev
                );
              }
            } catch (err) {
              // Transient failure (e.g. the dev backend hot-reloading) -- skip
              // this tick and let the interval retry on the next one instead
              // of crashing the page with an unhandled rejection.
              setPollError(err instanceof Error ? err.message : String(err));
            }
          }, 3000);
        }
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      }
    }

    load();
    return () => {
      cancelled = true;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [runId, retryKey]);

  function handleCloneAndEdit() {
    if (!run) return;
    const cloned = { ...run.config_snapshot, name: `${run.config_snapshot.name} (clone)` };
    localStorage.setItem("alphalab_clone_config", JSON.stringify(cloned));
    router.push("/builder?clone=1");
  }

  function handleExport() {
    if (!run) return;
    const blob = new Blob([JSON.stringify(run, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `run-${run.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!run && loadError) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <div className="text-sm text-loss">Couldn&apos;t load this run: {loadError}</div>
        <button
          onClick={() => setRetryKey((k) => k + 1)}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary hover:text-text"
        >
          Retry
        </button>
      </Card>
    );
  }

  if (!run) return <div className="text-text-secondary">Loading...</div>;

  const metrics = run.metrics ?? {};

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {strategy?.name ?? `Strategy #${run.strategy_id}`} · Run #{run.id}
          </h1>
          <div className="text-sm text-text-secondary">
            {run.status === "running" ? `Running - ${run.progress_pct}%` : run.status} ·{" "}
            {run.config_snapshot.universe} · {run.config_snapshot.timeframe}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleCloneAndEdit}
            className="rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary hover:text-text"
          >
            Clone and edit
          </button>
          <button
            onClick={handleExport}
            className="rounded-md border border-border px-3 py-1.5 text-sm text-text-secondary hover:text-text"
          >
            Export
          </button>
        </div>
      </div>

      <div className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-sm ${
              tab === t
                ? "border-b-2 border-accent text-text"
                : "text-text-secondary hover:text-text"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {pollError && (run.status === "pending" || run.status === "running") && (
        <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
          Having trouble reaching the server -- retrying...
        </div>
      )}

      {run.status !== "completed" && tab !== "Config" && (
        <Card>
          <div className="text-sm text-text-secondary">
            {run.status === "failed"
              ? `Run failed: ${String(metrics.error ?? "unknown error")}`
              : `Run ${run.status} - ${run.progress_pct}% complete...`}
          </div>
        </Card>
      )}

      {run.status === "completed" && tab === "Overview" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-4">
            <MetricCard label="Net P&L" value={fmtPct(run.net_pnl_pct)} tone={run.net_pnl_pct != null && run.net_pnl_pct >= 0 ? "gain" : "loss"} />
            <MetricCard label={String(metrics.return_metric ?? "Return")} value={fmtPct(metrics.return_metric_value)} />
            <MetricCard label="Sharpe" value={fmtNum(run.sharpe)} />
            <MetricCard label="Max DD" value={fmtPct(run.max_dd_pct)} tone="loss" />
            <MetricCard label="Win rate" value={fmtPct(metrics.win_rate_pct)} />
            <MetricCard label="Profit factor" value={fmtNum(metrics.profit_factor)} />
            <MetricCard label="Exposure" value={fmtPct(metrics.exposure_pct)} />
            <MetricCard label="Expectancy (R)" value={fmtNum(metrics.expectancy)} />
            <MetricCard
              label="Avg monthly return"
              value={fmtPct(metrics.avg_monthly_return_pct)}
              tone={
                typeof metrics.avg_monthly_return_pct === "number"
                  ? metrics.avg_monthly_return_pct >= 0
                    ? "gain"
                    : "loss"
                  : undefined
              }
            />
            <MetricCard label="Total fees" value={fmtRupee(metrics.total_fees)} tone="loss" />
            <MetricCard label="Avg win duration" value={fmtDays(metrics.avg_win_duration_days)} />
            <MetricCard label="Avg loss duration" value={fmtDays(metrics.avg_loss_duration_days)} />
          </div>
          <Card>
            <div className="mb-2 text-sm font-medium text-text-secondary">Equity curve</div>
            <EquityChart
              equityPoints={equityPoints.map((p) => ({ date: p.date, equity: p.equity }))}
              underwaterCurve={equityPoints.map((p) => ({ date: p.date, drawdown_pct: p.drawdown_pct }))}
            />
          </Card>
          <div className="grid grid-cols-2 gap-4">
            <ExitReasonsCard breakdown={(metrics.exit_reason_breakdown as ExitReasonBreakdown) ?? {}} />
            {metrics.direction_breakdown != null && (
              <LongShortCard breakdown={metrics.direction_breakdown as DirectionBreakdown} />
            )}
          </div>
        </div>
      )}

      {run.status === "completed" && tab === "Equity & DD" && (
        <Card>
          <EquityChart
            equityPoints={equityPoints.map((p) => ({ date: p.date, equity: p.equity }))}
            underwaterCurve={equityPoints.map((p) => ({ date: p.date, drawdown_pct: p.drawdown_pct }))}
          />
          <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-text-secondary">DD duration</div>
              <div>{String(metrics.dd_duration_days ?? "—")} days</div>
            </div>
            <div>
              <div className="text-text-secondary">Recovery</div>
              <div>{metrics.dd_recovery_days != null ? `${metrics.dd_recovery_days} days` : "not yet recovered"}</div>
            </div>
            <div>
              <div className="text-text-secondary">Trough date</div>
              <div>{String(metrics.dd_trough_date ?? "—")}</div>
            </div>
          </div>
        </Card>
      )}

      {run.status === "completed" && tab === "Trades" && (
        <div className="flex flex-col gap-4">
          <Card>
            <div className="mb-2 text-sm font-medium text-text-secondary">Trade P&L distribution</div>
            <TradePnlHistogram buckets={(metrics.trade_pnl_distribution as PnlBucket[]) ?? []} />
          </Card>
          <TradeTable runId={run.id} />
        </div>
      )}

      {run.status === "completed" && tab === "Monthly returns" && (
        <Card>
          <MonthlyHeatmap monthlyReturns={(metrics.monthly_returns as Record<string, Record<string, number>>) ?? {}} />
        </Card>
      )}

      {tab === "Config" && (
        <Card>
          <pre className="overflow-x-auto text-xs text-text-secondary">
            {JSON.stringify(run.config_snapshot, null, 2)}
          </pre>
        </Card>
      )}
    </div>
  );
}
