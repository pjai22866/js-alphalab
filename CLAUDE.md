# J's AlphaLab — Project Memory (CLAUDE.md)

**Tagline:** Research. Backtest. Optimize.

A professional, modular, indicator-based quantitative research and backtesting
platform for the Indian stock market (NSE, Nifty 500 universe). Historical
backtesting only — no live trading, no broker execution in V1.

This file is the single source of truth. It encodes 9 fully approved design
phases and 41 logged decisions made with the project owner (Jaimin). Do NOT
re-litigate settled decisions. If something seems wrong or ambiguous, ASK
before changing direction.

---

## Working rules (follow in every session)

1. Plan first, then confirm with the user, then code. Never skip the confirm step.
2. Do exactly what is asked. Never silently substitute a different design.
3. Ask before applying changes to files. Suggest, get a yes, then apply.
4. For UI work: describe/mock the layout and get approval before implementing.
5. List every changed file explicitly at the end of each task.
6. Run relevant tests after each change. A stage is done only when its verify
   gate (see Build stages) passes.
7. Commit per completed sub-task with clear messages. Repo is private.
8. Terminal commands: ASCII only, never use the `!` character (zsh issues).
9. When editing strings containing Unicode punctuation, use real literal
   characters, never escape sequences like \u2192.
10. Strategies and results live in the database only — never commit strategy
    configs, DB dumps, or exports to the repo (privacy rule D029).

## User context

- Experienced NSE/BSE F&O options trader with his own charting methodology.
- Communicates in Gujarati/Gujlish; reply in English. Keep explanations clear
  and step-by-step; he supervises and approves, you execute.
- Mac (Apple Silicon), zsh. Python 3.14 available.

---

## Tech stack (D007, D011–D014)

- Frontend: Next.js + React + Tailwind CSS (App Router)
- Backend: FastAPI (Python), plain REST
- Database: PostgreSQL in Docker (docker-compose)
- Migrations: Alembic from day 1 (D022)
- Long-running backtests: FastAPI BackgroundTasks + a job status table the UI
  polls (D012). No Celery/Redis in V1.
- Monorepo layout (D011):

```
alphalab/
├── frontend/                  # Next.js + React + Tailwind
│   └── src/
│       ├── app/               # pages: dashboard, builder, results,
│       │                      #   trades, data, settings, coming-soon
│       ├── components/
│       └── lib/api.ts         # typed API client (only place calling backend)
├── backend/
│   ├── app/
│   │   ├── api/               # FastAPI routers (thin, no business logic)
│   │   ├── engines/
│   │   │   ├── data/          # candle store + adapters/ (yfinance, upstox)
│   │   │   ├── indicators/    # 10 indicators, vectorized, one place only
│   │   │   ├── strategy/      # config-driven rule evaluator
│   │   │   ├── risk/          # SL/TP/sizing models
│   │   │   ├── backtest/      # event loop, fills, ledger
│   │   │   ├── analytics/     # metrics
│   │   │   └── reports/
│   │   ├── db/                # SQLAlchemy models + Alembic
│   │   └── core/              # config, logging, errors
│   └── tests/
├── docs/
└── docker-compose.yml
```

Engineering principles: modular; UI contains zero business logic; engines are
independent and individually testable; indicators implemented once and reused
everywhere; every backtest reproducible; every trade explainable;
configuration-driven (no hardcoded strategies). `api/` imports `engines/`,
never the reverse.

---

## V1 scope

- Universe: Nifty 500. History: 3 years. Timeframes: 15m, 30m, 1H, Daily.
- Indicator-based strategies only. No F&O/OI features in V1 (D020).
- Long, short, or both (explicit short rules, D031).
- Out of scope for V1: price action, SMC, candlestick engine, AI builder,
  portfolio backtesting, walk-forward, Monte Carlo, live trading.

## Data plan (Option B, D010, D023–D025)

- Daily: yfinance, 3 years, auto_adjust=True.
- 15m and 30m: Upstox v3 historical API, 3 years, via a resumable backfill job.
- 1H: resampled from Upstox 30m (D025). No yfinance 1H.
- Normalization contract (both adapters output this):
  - timestamptz, bar-OPEN time, IST market hours (first intraday bar 09:15)
  - columns: symbol_id, timeframe, ts, open, high, low, close, volume
  - reject high < low and negative prices; log gaps vs NSE trading calendar
  - writes are idempotent: INSERT ... ON CONFLICT DO NOTHING
- Backfill job: chunk per symbol per quarter; checkpoint after each chunk in
  data_jobs.checkpoint; throttle ~25 req/min; on HTTP 429 exponential backoff
  2s/4s/8s then skip-and-log; fully resumable after restart.
- Split/bonus self-healing (D023): nightly-style consistency check compares
  daily close vs intraday close; mismatch > 2% means a corporate action —
  re-download that symbol's full intraday history.
- Refresh is manual via the Data manager UI (D024). No daemons.
- symbols master maps both yf_ticker and upstox_key per symbol.

## Multi-asset-ready architecture (D042)

V1 scope is unchanged: Nifty 500 equity only. But the schema and adapter
interface are built generic from Stage 1 so options, crypto, forex, and
commodities can slot in later as new asset adapters WITHOUT any core rework.

- symbols table carries `asset_class` (equity | option | future | crypto |
  forex | commodity, default 'equity' in V1) and a nullable `contract_spec`
  JSONB (lot size, tick size, expiry, margin — populated later per class).
- Data adapters already return a common OHLCV contract (Phase 4 design) —
  this alone makes new asset sources pluggable; do not special-case any
  asset type inside the core engines.
- Indicators, strategy evaluator, risk engine, backtest loop, and analytics
  are asset-agnostic by construction — they operate on the common candle
  shape and config schema only. Never let asset-specific logic leak into
  engines/ outside the data/ adapter layer.
- Trading-calendar-per-asset (NSE hours vs 24/7 crypto vs forex sessions) is
  a documented future need, NOT implemented in V1 — do not build it now.
- Options-specific fields (strike, expiry, greeks, IV) are intentionally
  deferred — out of scope until a future phase; do not add them now beyond
  the nullable contract_spec placeholder.

## Database schema (Phase 3, D020–D022, D042)

Tables: symbols, candles, strategies, backtest_runs, trades, equity_points,
data_jobs (+ settings key/value).

- symbols: includes asset_class (default 'equity') and nullable
  contract_spec JSONB per D042.
- candles: PK (symbol_id, timeframe, ts), PARTITION BY LIST (timeframe) with
  4 partitions (15m, 30m, 1h, day). No OI column in V1 (D020).
- strategies: config JSONB, version int (auto-increment on edit, D032),
  soft-archive instead of delete (D021).
- backtest_runs: config_snapshot JSONB (frozen copy for reproducibility),
  status, progress_pct, metrics JSONB, plus denormalized sortable columns
  sharpe, net_pnl_pct, max_dd_pct. Deleting a run CASCADE-deletes its trades
  and equity_points (D021).
- trades: direction, entry/exit ts+price, pnl, r_multiple, exit_reason,
  entry_snapshot JSONB (indicator values, HTF status, sizing math, costs at
  fill time — powers the "why this trade fired" panel).
- equity_points: daily granularity (run_id, date, equity, drawdown_pct).
- data_jobs: job_type, timeframe, status, checkpoint JSONB, stats JSONB.
- Indexes: trades(run_id), trades(symbol_id, entry_ts),
  runs(strategy_id, created_at desc), runs(sharpe desc).

## Strategy config JSON (Phase 6 contract)

The builder UI produces this document; all engines consume it. Example:

```json
{
  "name": "EMA cross + RSI filter",
  "version": 3,
  "universe": "nifty500",
  "timeframe": "1h",
  "date_range": {"from": "2023-07-01", "to": "2026-07-01"},
  "direction": "long",
  "entry_long": {
    "all": [
      {"left": {"ind": "ema", "period": 20}, "op": "crosses_above",
       "right": {"ind": "ema", "period": 50}},
      {"left": {"ind": "rsi", "period": 14}, "op": "lt", "right": {"const": 60}},
      {"any": [
        {"left": {"price": "volume"}, "op": "gt",
         "right": {"ind": "sma", "period": 20, "source": "volume"}},
        {"left": {"ind": "adx", "period": 14}, "op": "gt", "right": {"const": 25}}
      ]}
    ]
  },
  "exit_long": {
    "all": [
      {"left": {"ind": "ema", "period": 20}, "op": "crosses_below",
       "right": {"ind": "ema", "period": 50}}
    ]
  },
  "htf_filter": {
    "enabled": true,
    "timeframe": "day",
    "all": [
      {"left": {"ind": "ema", "period": 50}, "op": "rising", "bars": 3}
    ]
  },
  "risk": {
    "stop": {"type": "atr", "period": 14, "mult": 2.0},
    "target": {"type": "rr", "ratio": 2.0},
    "trailing": {"enabled": false},
    "sizing": {"type": "risk_pct", "value": 1.0},
    "capital": 1000000,
    "commission_pct": 0.03,
    "slippage_pct": 0.05,
    "max_open_positions": 10
  }
}
```

Semantics:
- Operators: crosses_above, crosses_below (prev vs current bar), gt, lt, gte,
  lte, eq, rising, falling (n consecutive bars).
- Operands: indicator (params + optional source), price field
  (open/high/low/close/volume), constant.
- Grouping: top level is ALL (AND); any slot may be one ANY (OR) group; one
  nesting level only.
- htf_filter is a gate evaluated on the LAST CLOSED higher-TF candle only
  (D019) — never the still-forming candle. Lookahead here is a critical bug.
- Bars where any referenced indicator is NaN (warmup) are skipped; run info
  reports how many warmup bars were skipped.
- Backend validates configs on save with clear errors.
- Exit rules are optional; SL/TP from risk are always active.
- direction "both" or "short" requires explicit entry_short/exit_short rules
  (never auto-mirror long rules, D031).

## Indicator framework (Phase 5, D026–D028)

- Hand-rolled numpy/pandas implementations. No TA-Lib, no pandas-ta (D026).
- Wilder RMA smoothing for RSI, ATR, ADX, Supertrend — matches TradingView
  (D027).
- Registry pattern: each indicator registers by name; builder dropdowns,
  compute step, and validation all read the registry.
- Pure functions: compute(df, **params) -> dict[column_name, Series].
- The 10 indicators and output columns:
  - EMA -> ema_{p} (seed = SMA of first p)
  - SMA -> sma_{p}
  - VWMA -> vwma_{p}
  - RSI -> rsi_{p}
  - MACD(12,26,9) -> macd, macd_signal, macd_hist
  - ATR -> atr_{p} (also feeds risk engine)
  - ADX -> adx_{p}, di_plus, di_minus
  - Bollinger(20,2) -> bb_upper, bb_mid, bb_lower
  - OBV -> obv
  - Supertrend(10,3) -> st_line, st_dir (+1/-1)
- Price fields usable as operands alongside indicators.
- Unit tests validate each indicator against hand-verified TradingView values
  on fixed sample data (D028). This is the trust layer — do not skip.

## Risk engine (Phase 7, D033–D035)

Long-side math (short mirrored):
- Fixed SL: stop = entry * (1 - pct/100)
- ATR SL: stop = entry - mult * ATR(period), ATR frozen at entry bar
- Swing SL: stop = min(low, last N bars) - buffer pct (N default 10)
- Target: target = entry + rr * (entry - stop)
- Trailing: chandelier trail = highest_high_since_entry - mult * ATR, updated
  on bar close only, never moves down. Config option: activate immediately or
  only after +1R move (D034).
- Sizing: qty = floor((capital * risk_pct) / (entry - stop)), capped by
  available capital / entry and max_open_positions.
- Costs: commission both legs; slippage worsens both fills.

Honesty rules (correctness-critical):
- Intrabar SL vs TP both touched in one candle: PESSIMISTIC — SL fills first
  (D033). Mark such trades "both-touched bar" in the ledger.
- Gap through stop: fill at the actual open price, not the stop price. Losses
  beyond 1R are real and must show.
- Same-bar entry-and-stop-out is allowed (D035).

## Backtest engine (Phase 8, D030, D036–D038)

Event-driven core with vectorized indicator precompute (D009). One
chronological bar clock across all symbols. Per-bar order of operations
(never reorder — lookahead bias):

1. Bar t opens (all symbols at this timestamp)
2. Fill queued entries at open: slot check (max_open_positions), sizing,
   slippage. Signal priority when slots are scarce: rank by 20-day average
   turnover (close * volume) descending — deterministic (D036). Skipped
   signals logged as "skipped: no slot".
3. Check SL/TP intrabar for open positions (gap fills at open; pessimistic
   SL-first rule).
4. On close: update trailing stops; evaluate exit rules (exit-rule exits fill
   at next bar open).
5. Evaluate entry signals on close; queue fills for bar t+1 open (D030 —
   signals never fill on their own bar's close).
6. Mark to market; record daily equity point; advance clock.

- Portfolio state: cash, open positions map, realized P&L; every mutation
  goes to the trade ledger.
- Speed: precompute per-symbol boolean entry-signal arrays vectorized; the
  loop only visits bars with a fired signal or an open position.
- No pyramiding: one position per symbol (D037). No same-bar re-entry after
  exit; optional cooldown_bars config, default 0 (D038).
- Zero randomness. Same config + same data = byte-identical trades. Stamp an
  engine version on every run.
- Progress: report progress_pct to backtest_runs; the dashboard polls it.

## Analytics (Phase 9, D039–D041)

Computed only from equity_points + trade ledger:
- Net P&L (rupees and % on capital, costs already inside trades)
- CAGR = (final/initial)^(365.25/calendar_days) - 1; if run < 1 year, show
  plain return % instead of CAGR with a note
- Sharpe = mean(daily r - rf_daily)/std * sqrt(252); rf default 0,
  configurable in settings (D039, D040); std=0 -> display "—"
- Sortino (downside deviation), Calmar = CAGR/|MaxDD|
- Max drawdown (daily equity, peak-to-trough) + duration + recovery days;
  underwater curve for the Equity & DD tab
- Profit factor (display infinity symbol if no losses, never crash),
  expectancy = mean(r_multiple), win rate, avg win/loss, largest win/loss,
  max consecutive wins/losses, avg hold (bars and days)
- Exposure = % of days with at least one open position (D041)
- Monthly returns: calendar-month equity change %, year x month heatmap

## UI (Phase 2, D015–D018, all wireframes approved)

- Dark theme: page #0F1214, cards #171B1E, borders #262B2F, text #E5E9EA /
  secondary #8B9498 / muted #5A646A, accent teal #14B8A6 (active pill bg
  #14342F, text #5EEAD4), gain #4ADE80, loss #F87171, warning #FACC15.
- Persistent left sidebar: Dashboard, Strategy builder, Results,
  Trade explorer, Data manager, Settings, Coming soon.
- Strategy builder: setup cards (universe, timeframe pills, date range,
  direction) + entry rules as sentence-style pill rows with AND/OR + optional
  exit rules + optional HTF filter section (off by default) + risk grid (SL
  type, target RR, trailing, risk %, capital, commission, slippage, max open
  positions). Run backtest = teal primary button. Save-as-template supported.
- Results: header (run info, Clone and edit, Export) + tabs Overview /
  Equity and drawdown / Trades / Monthly returns / Config. Overview = 8 metric
  cards + equity curve with red drawdown shading. Config tab shows the frozen
  config_snapshot. Trades tab = trade explorer pre-filtered to this run.
- Trade explorer: filter bar (run, symbol, wins/losses, exit reason) + table
  (symbol, dir, entry, exit, R, P&L, exit reason) + drill-down: candle chart
  with entry/SL/TP markers + "Why this trade fired" panel from entry_snapshot.
- Dashboard: stat cards (best strategy by Sharpe, runs this week, data
  health) + recent runs table with live "Running - N%" status.
- Data manager: per-TF coverage table (source badge, symbols, range, last
  update, status) + active job card (progress bar, throttle info, 429 count,
  ETA, pause, "resumable" note).
- Settings: Upstox keys, default capital/costs, rf rate, DB info. Coming
  soon: locked feature cards. (No wireframes — keep simple, match theme.)

## Build stages and verify gates

Work strictly stage by stage. A stage is complete only when its gate passes
and the user approves.

- Stage 0 Scaffold: repo, folders, docker-compose Postgres, FastAPI /health,
  Next.js skeleton, Alembic init. GATE: both dev servers run, DB pings.
- Stage 1 Schema: SQLAlchemy models + migration 1 (7 tables, partitioned
  candles). GATE: tables in psql; migration up/down clean.
- Stage 2 Data daily: symbols master (Nifty 500), yfinance adapter, daily 3yr
  download. GATE: ~500 symbols populated; spot-check values vs TradingView.
- Stage 3 Data intraday: Upstox adapter, resumable backfill job, 30m + 15m,
  1H resample, split-check job. GATE: Data manager coverage correct; job
  survives a kill-and-restart.
- Stage 4 Indicators: 10 indicators + TradingView test vectors. GATE: all
  unit tests green.
- Stage 5 Strategy eval: config validation + vectorized signals. GATE: known
  config on known data produces hand-verified signal dates.
- Stage 6 Risk engine: SL/TP/trail/sizing + unit tests on synthetic candles.
  GATE: tests green including edge cases.
- Stage 7 Backtest engine: event loop, portfolio, ledger. GATE: synthetic
  scenario tests pass — gap-through-SL, both-touched bar, slot contention,
  warmup skip — each asserting exact expected fills.
- Stage 8 Analytics: all metrics. GATE: match hand-computed values on a small
  fixture equity series.
- Stage 9 API: strategies CRUD, run/status, results, trades, data jobs.
  GATE: curl round-trips work.
- Stage 10 Frontend: shell, then Builder, Results, Trade explorer, Dashboard,
  Data manager, Settings. GATE: each screen matches its approved wireframe.
- Stage 11 Integration: full loop — build strategy in UI, run, view results,
  drill into a trade. GATE: end-to-end pass + test suite green.

## Decision log

D001 Project name: J's AlphaLab. D002 Tagline: Research. Backtest. Optimize.
D003 Standalone project. D004 V1 = indicator strategies only. D005 Dashboard
project stays separate. D006 Full project phase-by-phase with approval gates.
D007 Next.js + React + Tailwind / FastAPI / PostgreSQL. D008 New folder +
separate private GitHub repo. D009 Event-driven backtest core + vectorized
indicator precompute. D010 Fresh data layer, historical only. D011 Monorepo.
D012 BackgroundTasks + job status table. D013 Postgres in Docker. D014
Postgres-only storage in V1. D015 Dark theme + teal accent. D016 Rule-row
strategy builder. D017 Tabbed results page. D018 Data manager page added.
D019 MTF HTF filter in V1, last-closed-candle rule. D020 No OI column in V1.
D021 CASCADE delete runs; soft-archive strategies. D022 Alembic from day 1.
D023 Split self-healing consistency check. D024 Manual data refresh only.
D025 1H resampled from Upstox 30m. D026 Hand-rolled numpy/pandas indicators.
D027 Wilder RMA smoothing everywhere. D028 TradingView-verified test vectors.
D029 Code/data separation: strategies never in repo. D030 Signals fill at
next bar open. D031 Explicit short rules, no auto-mirror. D032 Config
versioning with frozen run snapshots. D033 Pessimistic intrabar SL-first.
D034 Trailing +1R activation option. D035 Same-bar entry-and-SL allowed.
D036 Slot priority by 20d turnover descending. D037 No pyramiding. D038 No
same-bar re-entry; cooldown_bars config. D039 rf configurable, default 0.
D040 Sharpe on daily portfolio returns. D041 Exposure metric included.
D042 Schema and adapters built asset-class-ready (symbols.asset_class +
contract_spec JSONB, generic adapter contract) so options/crypto/forex/
commodities can be added later as new adapters with zero core rework; V1
build scope stays Nifty 500 equity only, no other asset class built now.
