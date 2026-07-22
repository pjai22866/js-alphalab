"use client";

import { useEffect, useState } from "react";
import TradeTable from "@/components/TradeTable";
import { api, RunOut } from "@/lib/api";

export default function TradeExplorerPage() {
  const [runs, setRuns] = useState<RunOut[]>([]);
  const [runId, setRunId] = useState<number | undefined>(undefined);
  const [symbol, setSymbol] = useState("");
  const [winFilter, setWinFilter] = useState<"all" | "wins" | "losses">("all");
  const [exitReason, setExitReason] = useState("");

  useEffect(() => {
    api.listRuns({ limit: 100 }).then(setRuns);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold tracking-tight">Trade Explorer</h1>

      <div className="sticky top-0 z-10 -mx-8 flex flex-wrap items-center gap-3 border-b border-border bg-page px-8 py-3 text-sm">
        <select
          className="rounded-md border border-border bg-card px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none"
          value={runId ?? ""}
          onChange={(e) => setRunId(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">All runs</option>
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              Run #{r.id}
            </option>
          ))}
        </select>

        <input
          placeholder="Symbol"
          className="font-data w-32 rounded-md border border-border bg-card px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
        />

        <div className="flex gap-1">
          {(["all", "wins", "losses"] as const).map((w) => (
            <button
              key={w}
              onClick={() => setWinFilter(w)}
              className={`rounded-full px-3 py-1 transition-colors duration-150 ${
                winFilter === w
                  ? "bg-accent-pill-bg text-accent-pill-text"
                  : "border border-border text-text-secondary"
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <select
          className="rounded-md border border-border bg-card px-2 py-1 transition-colors duration-150 focus:border-border-strong focus:outline-none"
          value={exitReason}
          onChange={(e) => setExitReason(e.target.value)}
        >
          <option value="">All exit reasons</option>
          <option value="sl">SL</option>
          <option value="tp">TP</option>
          <option value="trailing_stop">Trailing stop</option>
          <option value="exit_rule">Exit rule</option>
        </select>
      </div>

      <TradeTable
        runId={runId}
        symbolFilter={symbol || undefined}
        winFilter={winFilter === "all" ? undefined : winFilter === "wins"}
        exitReasonFilter={exitReason || undefined}
      />
    </div>
  );
}
