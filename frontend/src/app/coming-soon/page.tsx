import Card from "@/components/Card";

const FEATURES = [
  { icon: "🔒", title: "Options strategies", desc: "F&O strategy building and greeks-aware risk" },
  { icon: "🔒", title: "SMC engine", desc: "Smart money concepts and price action" },
  { icon: "🔒", title: "AI builder", desc: "Natural-language strategy generation" },
  { icon: "🔒", title: "Portfolio backtesting", desc: "Multi-strategy portfolio simulation" },
  { icon: "🔒", title: "Walk-forward", desc: "Rolling out-of-sample validation" },
  { icon: "🔒", title: "Monte Carlo", desc: "Randomized trade-sequence stress testing" },
];

export default function ComingSoonPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Coming Soon</h1>
      <div className="grid grid-cols-3 gap-4">
        {FEATURES.map((f) => (
          <Card key={f.title} className="opacity-60">
            <div className="text-2xl">{f.icon}</div>
            <div className="mt-2 text-sm font-medium">{f.title}</div>
            <div className="mt-1 text-xs text-text-secondary">{f.desc}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}
