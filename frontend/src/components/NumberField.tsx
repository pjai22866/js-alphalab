import { useEffect, useRef, useState } from "react";
import { parseNumberInput } from "@/lib/numberInput";

/**
 * A number input whose displayed text is local state, decoupled from the
 * committed numeric value. Plain `<input type="number" value={n}>` can't
 * show a genuinely blank field while editing: React's controlled-input
 * reconciliation reverts the DOM to the last committed prop whenever
 * `onChange` doesn't call setState (which it can't, meaningfully, for an
 * empty or partial string) -- so clearing the field just snaps it back to
 * the old value instead of staying blank, and typing lands wherever the
 * snapped-back cursor ends up. Buffering the raw text locally lets the
 * field show exactly what was typed and only commits upward once it
 * parses to a real number.
 */
export default function NumberField({
  value,
  onChange,
  className,
  step,
}: {
  value: number;
  onChange: (value: number) => void;
  className?: string;
  step?: string;
}) {
  const [raw, setRaw] = useState(String(value));
  const focused = useRef(false);

  useEffect(() => {
    if (focused.current) return;
    setRaw(String(value));
  }, [value]);

  return (
    <input
      type="number"
      step={step}
      className={className}
      value={raw}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        setRaw(String(value));
      }}
      onChange={(e) => {
        setRaw(e.target.value);
        const n = parseNumberInput(e.target.value);
        if (n !== undefined) onChange(n);
      }}
    />
  );
}
