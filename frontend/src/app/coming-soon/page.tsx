import { Lock } from "lucide-react";
import Card from "@/components/Card";

const FEATURES = [
  { title: "Options strategies", desc: "F&O strategy building and greeks-aware risk" },
  { title: "SMC engine", desc: "Smart money concepts and price action" },
  { title: "AI builder", desc: "Natural-language strategy generation" },
  { title: "Portfolio backtesting", desc: "Multi-strategy portfolio simulation" },
  { title: "Walk-forward", desc: "Rolling out-of-sample validation" },
  { title: "Monte Carlo", desc: "Randomized trade-sequence stress testing" },
];

export default function ComingSoonPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">Coming Soon</h1>
      <div className="grid grid-cols-3 gap-5">
        {FEATURES.map((f) => (
          <Card key={f.title} className="opacity-60">
            <Lock size={18} strokeWidth={1.75} className="text-text-muted" />
            <div className="mt-2 text-sm font-medium">{f.title}</div>
            <div className="mt-1 text-xs text-text-secondary">{f.desc}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}
