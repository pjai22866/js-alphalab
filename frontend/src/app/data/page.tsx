"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import Card from "@/components/Card";
import { api, CoverageOut, DataJobOut } from "@/lib/api";

function statusBadge(status: string) {
  const map: Record<string, { label: string; className: string }> = {
    ok: { label: "OK", className: "text-gain" },
    partial: { label: "Partial", className: "text-warning" },
    none: { label: "—", className: "text-text-muted" },
  };
  const s = map[status] ?? map.none;
  return <span className={s.className}>{s.label}</span>;
}

export default function DataManagerPage() {
  const [coverage, setCoverage] = useState<CoverageOut[]>([]);
  const [jobs, setJobs] = useState<DataJobOut[]>([]);

  useEffect(() => {
    function load() {
      api.getDataCoverage().then(setCoverage);
      api.listDataJobs().then(setJobs);
    }
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, []);

  const activeJobs = jobs.filter((j) => j.status === "running" || j.status === "paused");

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">Data Manager</h1>

      <Card>
        <div className="mb-3 text-sm font-medium text-text-secondary">Coverage</div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-text-secondary">
              <th className="pb-2 font-normal">Timeframe</th>
              <th className="pb-2 font-normal">Source</th>
              <th className="pb-2 font-normal">Symbols</th>
              <th className="pb-2 font-normal">Range</th>
              <th className="pb-2 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {coverage.map((c) => (
              <tr key={c.timeframe} className="border-b border-border last:border-0">
                <td className="font-data py-2 uppercase">{c.timeframe}</td>
                <td className="py-2 text-text-secondary">{c.source}</td>
                <td className="font-data py-2">{c.symbols}</td>
                <td className="font-data py-2 text-text-secondary">
                  {c.earliest ? `${c.earliest} .. ${c.latest}` : "—"}
                </td>
                <td className="py-2">{statusBadge(c.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card>
        <div className="mb-3 text-sm font-medium text-text-secondary">Active / recent jobs</div>
        {activeJobs.length === 0 && jobs.length === 0 && (
          <div className="text-sm text-text-secondary">No data jobs yet.</div>
        )}
        <div className="flex flex-col gap-3">
          {jobs.slice(0, 5).map((job) => {
            const stats = (job.stats ?? {}) as Record<string, unknown>;
            const checkpoint = (job.checkpoint ?? {}) as Record<string, unknown>;
            const completed = Array.isArray(checkpoint.completed) ? checkpoint.completed.length : null;
            const failedChunks = Array.isArray(stats.failed_chunks) ? stats.failed_chunks.length : 0;

            return (
              <div key={job.id} className="rounded border border-border p-3">
                <div className="flex items-center justify-between text-sm">
                  <div>
                    {job.job_type} · {job.timeframe ?? "—"}
                  </div>
                  <div className="text-text-secondary">{job.status}</div>
                </div>
                {completed != null && (
                  <div className="mt-2 h-2 w-full overflow-hidden rounded bg-page">
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${Math.min(100, (completed / 6500) * 100)}%` }}
                    />
                  </div>
                )}
                <div className="mt-2 flex gap-4 text-xs text-text-secondary">
                  <span>throttle: ~25/min</span>
                  <span>failed chunks logged: {failedChunks}</span>
                  <span className="flex items-center gap-1">
                    <CheckCircle2 size={12} strokeWidth={1.75} />
                    resumable
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
