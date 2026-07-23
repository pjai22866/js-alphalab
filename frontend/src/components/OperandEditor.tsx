import { Operand } from "@/lib/api";
import Combobox from "./Combobox";
import NumberField from "./NumberField";

interface IndicatorDef {
  value: string;
  label: string;
  group: string;
  hasPeriod: boolean;
  hasMult?: boolean;
  fields: string[];
}

const INDICATORS: IndicatorDef[] = [
  { value: "ema", label: "EMA", group: "Moving averages", hasPeriod: true, fields: [] },
  { value: "sma", label: "SMA", group: "Moving averages", hasPeriod: true, fields: [] },
  { value: "vwma", label: "VWMA", group: "Moving averages", hasPeriod: true, fields: [] },
  { value: "rsi", label: "RSI", group: "Momentum", hasPeriod: true, fields: [] },
  { value: "macd", label: "MACD", group: "Momentum", hasPeriod: false, fields: ["macd_signal", "macd_hist"] },
  { value: "adx", label: "ADX", group: "Momentum", hasPeriod: true, fields: ["di_plus", "di_minus"] },
  { value: "atr", label: "ATR", group: "Volatility", hasPeriod: true, fields: [] },
  { value: "bollinger", label: "Bollinger", group: "Volatility", hasPeriod: true, fields: ["bb_upper", "bb_lower"] },
  { value: "obv", label: "OBV", group: "Volume", hasPeriod: false, fields: [] },
  { value: "supertrend", label: "Supertrend", group: "Trend", hasPeriod: true, hasMult: true, fields: ["st_dir"] },
];

const PRICE_FIELDS = ["open", "high", "low", "close", "volume"];

const KIND_OPTIONS = [
  { value: "ind", label: "Indicator" },
  { value: "price", label: "Price" },
  { value: "const", label: "Constant" },
];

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
      <Combobox className="w-28" value={kind} onChange={(v) => setKind(v as Kind)} options={KIND_OPTIONS} />

      {kind === "ind" && (
        <>
          <Combobox
            className="w-32"
            value={value.ind ?? "ema"}
            onChange={(ind) => {
              const newDef = INDICATORS.find((i) => i.value === ind);
              onChange({
                ind,
                period: newDef?.hasPeriod ? value.period ?? 20 : null,
                mult: newDef?.hasMult ? value.mult ?? 3 : null,
                field: newDef?.fields.includes(value.field ?? "") ? value.field : null,
              });
            }}
            options={INDICATORS.map((i) => ({ value: i.value, label: i.label, group: i.group }))}
          />
          {indicatorDef?.hasPeriod && (
            <NumberField
              className="w-16 rounded border border-border bg-page px-2 py-1 text-xs"
              value={value.period ?? 20}
              onChange={(period) => onChange({ ...value, period })}
            />
          )}
          {indicatorDef?.hasMult && (
            <NumberField
              step="0.1"
              className="w-16 rounded border border-border bg-page px-2 py-1 text-xs"
              value={value.mult ?? 3}
              onChange={(mult) => onChange({ ...value, mult })}
            />
          )}
          {indicatorDef && indicatorDef.fields.length > 0 && (
            <Combobox
              className="w-28"
              value={value.field ?? ""}
              onChange={(field) => onChange({ ...value, field: field || null })}
              options={[{ value: "", label: "(primary)" }, ...indicatorDef.fields.map((f) => ({ value: f, label: f }))]}
            />
          )}
        </>
      )}

      {kind === "price" && (
        <Combobox
          className="w-28"
          value={value.price ?? "close"}
          onChange={(price) => onChange({ price })}
          options={PRICE_FIELDS.map((f) => ({ value: f, label: f }))}
        />
      )}

      {kind === "const" && (
        <NumberField
          step="any"
          className="w-20 rounded border border-border bg-page px-2 py-1 text-xs"
          value={value.const ?? 0}
          onChange={(constVal) => onChange({ const: constVal })}
        />
      )}
    </div>
  );
}
