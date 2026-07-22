"use client";

import { useEffect, useRef } from "react";
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
} from "chart.js";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

export interface PnlBucket {
  bucket_min: number;
  bucket_max: number;
  count: number;
}

export default function TradePnlHistogram({ buckets }: { buckets: PnlBucket[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current || buckets.length === 0) return;

    const labels = buckets.map((b) => `${b.bucket_min.toFixed(1)}%`);
    const data = buckets.map((b) => b.count);
    const colors = buckets.map((b) =>
      (b.bucket_min + b.bucket_max) / 2 >= 0 ? "rgba(74, 222, 128, 0.7)" : "rgba(248, 113, 113, 0.7)"
    );

    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors, borderRadius: 2, barPercentage: 0.9, categoryPercentage: 1 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#171d25",
            borderColor: "#262b2f",
            borderWidth: 1,
            titleColor: "#e5e9ea",
            bodyColor: "#8b9498",
            callbacks: {
              title: (items) => {
                const b = buckets[items[0].dataIndex];
                return `${b.bucket_min.toFixed(2)}% to ${b.bucket_max.toFixed(2)}%`;
              },
              label: (item) => `${item.parsed.y} trade${item.parsed.y === 1 ? "" : "s"}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: "#8b9498", maxRotation: 0, autoSkip: true, autoSkipPadding: 12 },
          },
          y: {
            beginAtZero: true,
            ticks: { color: "#8b9498", precision: 0 },
            grid: { color: "#262b2f" },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
    };
  }, [buckets]);

  if (buckets.length === 0 || buckets.every((b) => b.count === 0)) {
    return <div className="text-sm text-text-secondary">No trades yet.</div>;
  }

  return (
    <div className="h-64 w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}
