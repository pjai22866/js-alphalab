import { Condition } from "@/lib/api";
import OperandEditor from "./OperandEditor";

const OPERATORS = [
  { value: "crosses_above", label: "crosses above" },
  { value: "crosses_below", label: "crosses below" },
  { value: "gt", label: "greater than" },
  { value: "lt", label: "less than" },
  { value: "gte", label: "greater or equal" },
  { value: "lte", label: "less or equal" },
  { value: "eq", label: "equals" },
  { value: "rising", label: "rising for" },
  { value: "falling", label: "falling for" },
];

const NEEDS_BARS = new Set(["rising", "falling"]);

export default function ConditionRow({
  value,
  onChange,
  onRemove,
}: {
  value: Condition;
  onChange: (next: Condition) => void;
  onRemove?: () => void;
}) {
  const isUnary = NEEDS_BARS.has(value.op);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded border border-border bg-page/50 p-2">
      <OperandEditor value={value.left} onChange={(left) => onChange({ ...value, left })} />

      <select
        className="rounded border border-border bg-page px-2 py-1 text-xs"
        value={value.op}
        onChange={(e) => {
          const op = e.target.value;
          onChange(
            NEEDS_BARS.has(op)
              ? { ...value, op, right: null, bars: value.bars ?? 3 }
              : { ...value, op, bars: null, right: value.right ?? { const: 0 } }
          );
        }}
      >
        {OPERATORS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      {isUnary ? (
        <div className="flex items-center gap-1 text-xs text-text-secondary">
          <input
            type="number"
            className="w-14 rounded border border-border bg-page px-2 py-1 text-xs text-text"
            value={value.bars ?? 3}
            onChange={(e) => onChange({ ...value, bars: Number(e.target.value) })}
          />
          bars
        </div>
      ) : (
        <OperandEditor
          value={value.right ?? { const: 0 }}
          onChange={(right) => onChange({ ...value, right })}
        />
      )}

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="ml-auto text-xs text-text-secondary hover:text-loss"
        >
          remove
        </button>
      )}
    </div>
  );
}
