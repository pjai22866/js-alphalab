/**
 * Parses a number-input's raw string value, returning `undefined` for a
 * blank field instead of coercing it to 0. Fixes the classic controlled
 * `<input type="number">` bug: clearing a field makes `Number("") === 0`,
 * which survives a `?? default` fallback and briefly renders "0" -- the
 * next digit then lands after it (clearing "20" and typing "9" renders
 * "09"). Skipping the state update on a blank field leaves the DOM
 * genuinely empty until a real digit is typed.
 */
export function parseNumberInput(raw: string): number | undefined {
  if (raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isNaN(n) ? undefined : n;
}
