const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export interface StrategyConfig {
  name: string;
  version?: number;
  universe?: string;
  timeframe: string;
  exit_timeframe?: string | null;
  date_range: { from: string; to: string };
  direction: "long" | "short" | "both";
  entry_long?: RuleGroup | null;
  exit_long?: RuleGroup | null;
  entry_short?: RuleGroup | null;
  exit_short?: RuleGroup | null;
  htf_filter?: {
    enabled: boolean;
    timeframe?: string | null;
    all: (Condition | { any: Condition[] })[];
  };
  risk: RiskConfig;
}

export interface Operand {
  ind?: string | null;
  period?: number | null;
  mult?: number | null;
  source?: string | null;
  field?: string | null;
  price?: string | null;
  const?: number | null;
}

export interface Condition {
  left: Operand;
  op: string;
  right?: Operand | null;
  bars?: number | null;
}

export interface RuleGroup {
  all: (Condition | { any: Condition[] })[];
}

export interface RiskConfig {
  stop: { type: "fixed" | "atr" | "swing"; pct?: number | null; period?: number | null; mult?: number | null; buffer_pct?: number | null };
  target: { type: "rr"; ratio: number };
  trailing?: { enabled: boolean; period?: number | null; mult?: number | null; activate_after_1r?: boolean };
  sizing: { type: "risk_pct"; value: number };
  capital: number;
  commission_pct?: number;
  slippage_pct?: number;
  max_open_positions?: number;
  cooldown_bars?: number;
}

export interface StrategyOut {
  id: number;
  name: string;
  config: StrategyConfig;
  version: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface RunTriggerOut {
  run_id: number;
  status: string;
}

export interface RunStatusOut {
  id: number;
  status: string;
  progress_pct: number;
}

export interface RunOut {
  id: number;
  strategy_id: number;
  status: string;
  progress_pct: number;
  config_snapshot: StrategyConfig;
  metrics: Record<string, unknown> | null;
  sharpe: number | null;
  net_pnl_pct: number | null;
  max_dd_pct: number | null;
  created_at: string;
  updated_at: string;
}

export interface TradeOut {
  id: number;
  run_id: number;
  symbol: string;
  direction: string;
  entry_ts: string;
  entry_price: number;
  exit_ts: string | null;
  exit_price: number | null;
  pnl: number | null;
  r_multiple: number | null;
  exit_reason: string | null;
  entry_snapshot: Record<string, unknown> | null;
}

export interface DataJobOut {
  id: number;
  job_type: string;
  timeframe: string | null;
  status: string;
  checkpoint: Record<string, unknown> | null;
  stats: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface SettingsOut {
  default_capital: number;
  default_commission_pct: number;
  default_slippage_pct: number;
  rf_annual: number;
  upstox_api_key_masked: string;
  upstox_token_status: string;
  db_host: string;
  db_name: string;
}

interface PydanticValidationError {
  loc?: (string | number)[];
  msg?: string;
}

export interface FieldError {
  /** Dot-joined path, e.g. "htf_filter.timeframe". Empty for whole-config errors. */
  path: string;
  message: string;
}

export class ApiValidationError extends Error {
  fieldErrors: FieldError[];

  constructor(message: string, fieldErrors: FieldError[]) {
    super(message);
    this.name = "ApiValidationError";
    this.fieldErrors = fieldErrors;
  }
}

function parseApiError(status: number, body: string): Error {
  try {
    const parsed = JSON.parse(body);
    if (Array.isArray(parsed.detail)) {
      const fieldErrors: FieldError[] = (parsed.detail as PydanticValidationError[]).map((d) => {
        const path = Array.isArray(d.loc)
          ? d.loc.filter((p) => p !== "body" && !String(p).startsWith("function-after")).join(".")
          : "";
        return { path, message: d.msg ?? "Invalid request" };
      });
      const message = fieldErrors.map((f) => (f.path ? `${f.path}: ${f.message}` : f.message)).join("; ");
      return new ApiValidationError(message, fieldErrors);
    }
    if (typeof parsed.detail === "string") {
      return new ApiValidationError(parsed.detail, []);
    }
  } catch {
    // response body wasn't JSON -- fall through to the raw text below
  }
  return new Error(`Request failed (${status}): ${body}`);
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const body = await response.text();
    throw parseApiError(response.status, body);
  }
  return response.json();
}

export const api = {
  listStrategies: (includeArchived = false) =>
    request<StrategyOut[]>(`/strategies?include_archived=${includeArchived}`),
  getStrategy: (id: number) => request<StrategyOut>(`/strategies/${id}`),
  createStrategy: (config: StrategyConfig) =>
    request<StrategyOut>("/strategies", { method: "POST", body: JSON.stringify(config) }),
  updateStrategy: (id: number, config: StrategyConfig) =>
    request<StrategyOut>(`/strategies/${id}`, { method: "PUT", body: JSON.stringify(config) }),
  archiveStrategy: (id: number) => request<StrategyOut>(`/strategies/${id}`, { method: "DELETE" }),

  triggerRun: (strategyId: number) =>
    request<RunTriggerOut>(`/strategies/${strategyId}/run`, { method: "POST" }),
  getRunStatus: (runId: number) => request<RunStatusOut>(`/runs/${runId}/status`),
  getRun: (runId: number) => request<RunOut>(`/runs/${runId}`),
  getRunEquityPoints: (runId: number) => request<EquityPointOut[]>(`/runs/${runId}/equity-points`),
  listRuns: (params?: { strategy_id?: number; sort_by?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.strategy_id != null) q.set("strategy_id", String(params.strategy_id));
    if (params?.sort_by) q.set("sort_by", params.sort_by);
    if (params?.limit != null) q.set("limit", String(params.limit));
    return request<RunOut[]>(`/runs?${q.toString()}`);
  },

  listTrades: (params?: { run_id?: number; symbol?: string; win?: boolean; exit_reason?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.run_id != null) q.set("run_id", String(params.run_id));
    if (params?.symbol) q.set("symbol", params.symbol);
    if (params?.win != null) q.set("win", String(params.win));
    if (params?.exit_reason) q.set("exit_reason", params.exit_reason);
    if (params?.limit != null) q.set("limit", String(params.limit));
    return request<TradeOut[]>(`/trades?${q.toString()}`);
  },

  listDataJobs: () => request<DataJobOut[]>("/data-jobs"),
  getDataJob: (id: number) => request<DataJobOut>(`/data-jobs/${id}`),
  getDataCoverage: () => request<CoverageOut[]>("/data-coverage"),
  getUniverses: () => request<UniverseOut[]>("/universes"),

  getSettings: () => request<SettingsOut>("/settings"),
  updateSettings: (update: Partial<Pick<SettingsOut, "default_capital" | "default_commission_pct" | "default_slippage_pct" | "rf_annual">>) =>
    request<SettingsOut>("/settings", { method: "PUT", body: JSON.stringify(update) }),

  getCandles: (symbol: string, timeframe: string, dateFrom: string, dateTo: string) =>
    request<CandleOut[]>(
      `/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}&date_from=${dateFrom}&date_to=${dateTo}`
    ),
};

export interface CoverageOut {
  timeframe: string;
  source: string;
  symbols: number;
  earliest: string | null;
  latest: string | null;
  status: string;
}

export interface UniverseOut {
  key: string;
  label: string;
  asset_class: string;
  symbol_count: number;
}

export interface EquityPointOut {
  date: string;
  equity: number;
  drawdown_pct: number;
}

export interface CandleOut {
  ts: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
