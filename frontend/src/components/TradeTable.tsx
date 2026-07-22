"use client";

import { useEffect, useState } from "react";
import Card from "./Card";
import CandleChart, { Candle } from "./CandleChart";
import { api, CandleOut, TradeOut } from "@/lib/api";

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString();
}

export default function TradeTable({
  runId,
  symbolFilter,
  winFilter,
  exitReasonFilter,
}: {
  runId?: number;
  symbolFilter?: string;
  winFilter?: boolean;
  exitReasonFilter?: string;
}) {
  const [trades, setTrades] = useState<TradeOut[]>([]);
  const [selected, setSelected] = useState<TradeOut | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .listTrades({ run_id: runId, symbol: symbolFilter, win: winFilter, exit_reason: exitReasonFilter })
      .then((data) => {
        if (!cancelled) {
          setTrades(data);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [runId, symbolFilter, winFilter, exitReasonFilter]);

  async function handleRowClick(trade: TradeOut) {
    setSelected(trade);
    if (!trade.exit_ts) return;
    const from = new Date(trade.entry_ts);
    from.setDate(from.getDate() - 15);
    const to = new Date(trade.exit_ts);
    to.setDate(to.getDate() + 15);
    const data: CandleOut[] = await api.getCandles(
      trade.symbol,
      "day",
      from.toISOString().slice(0, 10),
      to.toISOString().slice(0, 10)
    );
    setCandles(data);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-text-secondary">
              <th className="pb-2 font-normal">Symbol</th>
              <th className="pb-2 font-normal">Dir</th>
              <th className="pb-2 font-normal">Entry</th>
              <th className="pb-2 font-normal">Exit</th>
              <th className="pb-2 font-normal">R</th>
              <th className="pb-2 font-normal">P&L</th>
              <th className="pb-2 font-normal">Exit reason</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr
                key={t.id}
                onClick={() => handleRowClick(t)}
                className="cursor-pointer border-b border-border last:border-0 hover:bg-page"
              >
                <td className="py-2">{t.symbol}</td>
                <td className="py-2 capitalize">{t.direction}</td>
                <td className="py-2">
                  {t.entry_price.toFixed(2)} <span className="text-text-secondary">{fmtDate(t.entry_ts)}</span>
                </td>
                <td className="py-2">
                  {t.exit_price?.toFixed(2) ?? "—"}{" "}
                  <span className="text-text-secondary">{fmtDate(t.exit_ts)}</span>
                </td>
                <td className={`py-2 ${t.r_multiple != null && t.r_multiple >= 0 ? "text-gain" : "text-loss"}`}>
                  {t.r_multiple?.toFixed(2) ?? "—"}
                </td>
                <td className={`py-2 ${t.pnl != null && t.pnl >= 0 ? "text-gain" : "text-loss"}`}>
                  {t.pnl?.toFixed(2) ?? "—"}
                </td>
                <td className="py-2 text-text-secondary">{t.exit_reason ?? "—"}</td>
              </tr>
            ))}
            {!loading && trades.length === 0 && (
              <tr>
                <td colSpan={7} className="py-4 text-center text-text-secondary">
                  No trades found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {selected && (
        <Card>
          <div className="mb-2 text-sm font-medium text-text-secondary">
            {selected.symbol} · {fmtDate(selected.entry_ts)} → {fmtDate(selected.exit_ts)}
          </div>
          {candles.length > 0 ? (
            <CandleChart
              candles={candles}
              entryPrice={selected.entry_price}
              stopPrice={(selected.entry_snapshot?.stop as number) ?? undefined}
              targetPrice={(selected.entry_snapshot?.target as number) ?? undefined}
            />
          ) : (
            <div className="text-sm text-text-secondary">Loading chart...</div>
          )}

          <div className="mt-3 text-sm">
            <div className="mb-1 font-medium text-text-secondary">Why this trade fired</div>
            <pre className="overflow-x-auto text-xs text-text-secondary">
              {JSON.stringify(selected.entry_snapshot, null, 2)}
            </pre>
          </div>
        </Card>
      )}
    </div>
  );
}
