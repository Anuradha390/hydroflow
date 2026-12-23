# HydroFlow — Architecture & Design

## Design Movement
Drought Signal — a bold editorial operations dashboard. Warm charcoal surfaces, oxidized gold data ink, clay risk tones. Climate risk feels urgent and human, not alarmist. Inspired by dam control rooms meets editorial data journalism.

## Core Principles
- Data ink first: every chart earns its place; gold = forecast, clay/amber = risk, slate-teal = observed water.
- Explainability: every number shows its formula, window, and assumption.
- Placement-ready: methodology, diagnostics (RMSE/MAE/MAPE, Ljung-Box style residuals), and exportable report on every screen.

## Color Philosophy
Charcoal `#241F1B` grounds trust and seriousness; oxidized gold `#C98B4A` is the signature forecast color; deep teal `#2A7F6F` for observed inflow; clay red `#C65D3A` for drought anomalies. Light parchment cards `#F7F1E8` on charcoal for print-like readability.

## Layout Paradigm
Editorial masthead + sticky tab rail + asymmetric KPI strip. Charts full-bleed within parchment panels; right-rail "Analyst Notes" explanations.

## Signature Elements
- Gold forecast cone with 80/95% intervals
- Seasonal index dials per month
- Drought risk gauge with percentile thresholds

## Interaction Philosophy
Every control recomputes live: reservoir switch, MA window, SARIMA order, horizon, scenario sliders — instant, no page reload.

## Animation
Subtle fade/slide on tab change, animated counters, smooth chart transitions (Recharts).

## Typography
Manrope (body/UI) + Fraunces serif for display headlines (editorial contrast).

## Brand Essence
HydroFlow — seasonal inflow intelligence for hydro operators and analysts. Precise, urgent, credible.

## Brand Voice
"Know the monsoon before it arrives." / "Seasonality is not noise — it is the signal."

## Signature Color
Oxidized gold `#C98B4A`.

## Technical Architecture
- Frontend: React + Vite + Tailwind 4 + Recharts, wouter routing (single-page tab app at `/`)
- Time-series engine (client `lib/timeseries.ts`): seeded synthetic hydrology (3 reservoirs × 120 months), centered moving average, ratio-to-moving-average seasonal indices (normalized to mean 1.0), SARIMA-style forecast = trend extrapolation + seasonal index + AR(1) residual persistence, rolling-origin backtest metrics (RMSE/MAE/MAPE), lag correlation, drought scoring vs historical percentiles.
- Backend: tRPC + Drizzle/MySQL — persist forecast runs & scenarios (`forecast_runs`, `scenarios` tables). Server also exposes a schedule-refresh endpoint stub for recurring forecasts.
- Data API: simulated live refresh (seeded perturbation) + CSV/JSON export; documented connector points for IMD/CWC/Open-Meteo.
