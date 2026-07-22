import Card from "./Card";

function toneClass(tone?: "gain" | "loss" | "neutral") {
  if (tone === "gain") return "text-gain";
  if (tone === "loss") return "text-loss";
  return "text-text";
}

export default function MetricCard({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "gain" | "loss" | "neutral";
}) {
  return (
    <Card>
      <div className="text-xs text-text-secondary">{label}</div>
      <div className={`mt-1 text-xl font-semibold ${toneClass(tone)}`}>{value}</div>
    </Card>
  );
}
