"use client";

import { useEffect, useRef } from "react";
import { createChart, AreaSeries, IChartApi, UTCTimestamp } from "lightweight-charts";

interface UnderwaterPoint {
  date: string;
  drawdown_pct: number;
}

export default function EquityChart({
  equityPoints,
  underwaterCurve,
}: {
  equityPoints: { date: string; equity: number }[];
  underwaterCurve: UnderwaterPoint[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: "#171b1e" },
        textColor: "#8b9498",
      },
      grid: {
        vertLines: { color: "#262b2f" },
        horzLines: { color: "#262b2f" },
      },
      rightPriceScale: { borderColor: "#262b2f" },
      timeScale: { borderColor: "#262b2f" },
      width: containerRef.current.clientWidth,
      height: 280,
    });
    chartRef.current = chart;

    const equitySeries = chart.addSeries(AreaSeries, {
      lineColor: "#14b8a6",
      topColor: "rgba(20, 184, 166, 0.25)",
      bottomColor: "rgba(20, 184, 166, 0.0)",
      lineWidth: 2,
      priceScaleId: "right",
    });
    equitySeries.setData(
      equityPoints.map((p) => ({
        time: (new Date(p.date).getTime() / 1000) as UTCTimestamp,
        value: p.equity,
      }))
    );

    const ddSeries = chart.addSeries(AreaSeries, {
      lineColor: "#F87171",
      topColor: "rgba(248, 113, 113, 0.35)",
      bottomColor: "rgba(248, 113, 113, 0.05)",
      lineWidth: 1,
      priceScaleId: "dd",
    });
    chart.priceScale("dd").applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
      visible: false,
    });
    ddSeries.setData(
      underwaterCurve.map((p) => ({
        time: (new Date(p.date).getTime() / 1000) as UTCTimestamp,
        value: p.drawdown_pct,
      }))
    );

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [equityPoints, underwaterCurve]);

  return <div ref={containerRef} className="w-full" />;
}
