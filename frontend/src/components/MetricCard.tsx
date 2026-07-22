import { LucideIcon } from "lucide-react";
import Card from "./Card";

function toneClass(tone?: "gain" | "loss" | "info" | "neutral") {
  if (tone === "gain") return "text-gain";
  if (tone === "loss") return "text-loss";
  if (tone === "info") return "text-info";
  return "text-text";
}

export default function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  icon?: LucideIcon;
  tone?: "gain" | "loss" | "info" | "neutral";
}) {
  return (
    <Card hoverable>
      {Icon && <Icon size={16} className="text-text-muted" strokeWidth={1.75} />}
      <div className={`font-data mt-2 text-2xl font-semibold tracking-tight ${toneClass(tone)}`}>
        {value}
      </div>
      <div className="mt-1 text-xs text-text-muted">{label}</div>
    </Card>
  );
}
