"use client";

import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries, IChartApi, UTCTimestamp } from "lightweight-charts";

export interface Candle {
  ts: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export default function CandleChart({
  candles,
  entryPrice,
  stopPrice,
  targetPrice,
}: {
  candles: Candle[];
  entryPrice: number;
  stopPrice?: number;
  targetPrice?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: { background: { color: "#171b1e" }, textColor: "#8b9498" },
      grid: { vertLines: { color: "#262b2f" }, horzLines: { color: "#262b2f" } },
      rightPriceScale: { borderColor: "#262b2f" },
      timeScale: { borderColor: "#262b2f" },
      width: containerRef.current.clientWidth,
      height: 320,
    });
    chartRef.current = chart;

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#4ADE80",
      downColor: "#F87171",
      borderVisible: false,
      wickUpColor: "#4ADE80",
      wickDownColor: "#F87171",
    });
    series.setData(
      candles.map((c) => ({
        time: (new Date(c.ts).getTime() / 1000) as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    series.createPriceLine({
      price: entryPrice,
      color: "#14B8A6",
      lineWidth: 2,
      lineStyle: 0,
      title: "Entry",
    });
    if (stopPrice != null) {
      series.createPriceLine({
        price: stopPrice,
        color: "#F87171",
        lineWidth: 1,
        lineStyle: 2,
        title: "SL",
      });
    }
    if (targetPrice != null) {
      series.createPriceLine({
        price: targetPrice,
        color: "#4ADE80",
        lineWidth: 1,
        lineStyle: 2,
        title: "TP",
      });
    }

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (containerRef.current) chart.applyOptions({ width: containerRef.current.clientWidth });
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [candles, entryPrice, stopPrice, targetPrice]);

  return <div ref={containerRef} className="w-full" />;
}
