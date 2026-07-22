import { Operand } from "@/lib/api";

const INDICATORS = [
  { value: "ema", label: "EMA", hasPeriod: true, fields: [] },
  { value: "sma", label: "SMA", hasPeriod: true, fields: [] },
  { value: "vwma", label: "VWMA", hasPeriod: true, fields: [] },
  { value: "rsi", label: "RSI", hasPeriod: true, fields: [] },
  { value: "atr", label: "ATR", hasPeriod: true, fields: [] },
  { value: "adx", label: "ADX", hasPeriod: true, fields: ["di_plus", "di_minus"] },
  { value: "macd", label: "MACD", hasPeriod: false, fields: ["macd_signal", "macd_hist"] },
  { value: "bollinger", label: "Bollinger", hasPeriod: true, fields: ["bb_upper", "bb_lower"] },
  { value: "obv", label: "OBV", hasPeriod: false, fields: [] },
  { value: "supertrend", label: "Supertrend", hasPeriod: true, fields: ["st_dir"] },
];

const PRICE_FIELDS = ["open", "high", "low", "close", "volume"];

type Kind = "ind" | "price" | "const";

function kindOf(op: Operand): Kind {
  if (op.ind) return "ind";
  if (op.price) return "price";
  return "const";
}

export default function OperandEditor({
  value,
  onChange,
}: {
  value: Operand;
  onChange: (next: Operand) => void;
}) {
  const kind = kindOf(value);
  const indicatorDef = INDICATORS.find((i) => i.value === value.ind);

  function setKind(next: Kind) {
    if (next === "ind") onChange({ ind: "ema", period: 20 });
    if (next === "price") onChange({ price: "close" });
    if (next === "const") onChange({ const: 0 });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        className="rounded border border-border bg-page px-2 py-1 text-xs"
        value={kind}
        onChange={(e) => setKind(e.target.value as Kind)}
      >
        <option value="ind">Indicator</option>
        <option value="price">Price</option>
        <option value="const">Constant</option>
      </select>

      {kind === "ind" && (
        <>
          <select
            className="rounded border border-border bg-page px-2 py-1 text-xs"
            value={value.ind ?? "ema"}
            onChange={(e) => onChange({ ind: e.target.value, period: value.period ?? 20 })}
          >
            {INDICATORS.map((i) => (
              <option key={i.value} value={i.value}>
                {i.label}
              </option>
            ))}
          </select>
          {indicatorDef?.hasPeriod && (
            <input
              type="number"
              className="w-16 rounded border border-border bg-page px-2 py-1 text-xs"
              value={value.period ?? 20}
              onChange={(e) => onChange({ ...value, period: Number(e.target.value) })}
            />
          )}
          {indicatorDef && indicatorDef.fields.length > 0 && (
            <select
              className="rounded border border-border bg-page px-2 py-1 text-xs"
              value={value.field ?? ""}
              onChange={(e) => onChange({ ...value, field: e.target.value || null })}
            >
              <option value="">(primary)</option>
              {indicatorDef.fields.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}
        </>
      )}

      {kind === "price" && (
        <select
          className="rounded border border-border bg-page px-2 py-1 text-xs"
          value={value.price ?? "close"}
          onChange={(e) => onChange({ price: e.target.value })}
        >
          {PRICE_FIELDS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      )}

      {kind === "const" && (
        <input
          type="number"
          step="any"
          className="w-20 rounded border border-border bg-page px-2 py-1 text-xs"
          value={value.const ?? 0}
          onChange={(e) => onChange({ const: Number(e.target.value) })}
        />
      )}
    </div>
  );
}
