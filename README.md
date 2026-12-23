# HydroFlow — Reservoir Inflow & Drought Forecasting

**Time Series Analysis project (4th year) · Sellable analytics platform for hydroelectric operators**

> Know the monsoon before it arrives.

Forecast seasonal reservoir inflows from historical **rainfall, snowpack melt and soil moisture**, measure trend with moving averages, compute **seasonal indices (ratio-to-moving-average method)**, and forecast with **SARIMA** — plus drought-risk scoring, Monte Carlo simulation and energy translation.

## Live Demo
Deploy on Render in one click (see [Deploy on Render](#deploy-on-render)).

## Features (15 modules)
| Module | What it does |
|---|---|
| Overview | KPI strip + forecast cone with 95% intervals |
| Data Workspace | 120 months × 3 reservoirs (Tehri, Bhakra, Koyna), season filters, CSV export |
| Trend & Moving Avg | 3/6/12/24-mo MA, 2×12 centered MA, anomaly watchlist |
| Seasonal Indices | Ratio-to-moving-average, normalized to mean 1.00, full audit table |
| SARIMA Lab | (p,d,q)(P,D,Q)₁₂ orders, horizon 3–24 mo, rolling-origin backtest RMSE/MAE/MAPE |
| Driver Analysis | Lag correlations rainfall/snowpack/soil → inflow |
| Drought Risk | Explainable composite score vs P25 threshold (gauge + breakdown) |
| Scenarios | Rainfall/snowpack/soil shocks, saved scenarios (DB) |
| Model Arena | SARIMA vs ETS vs seasonal-naive ranked by MAPE/AIC/BIC |
| Diagnostics | ACF/PACF, Ljung-Box white-noise test, residual charts |
| Monte Carlo Risk | 600-path simulation, P10–P90 fan, P(dry regime), storage outlook |
| SPI Drought Index | WMO SPI-3/6/12 with severity classes |
| Energy & Rule Curve | Inflow→MW/GWh/revenue (P=ρgQHη), seasonal guide curve |
| Portfolio & Alerts | 3-dam command view, persistent alert rules, commercial tiers |
| Report & Placement Kit | Printable methodology + viva Q&A + saved-run history |

## Tech Stack
React 19 · TypeScript · Vite · Tailwind · Recharts · Express · tRPC · Drizzle ORM (MySQL, optional) · Docker

## Run Locally
```bash
pnpm install
pnpm dev          # http://localhost:3000
```
Database is **optional**: without `DATABASE_URL` the full analytics run; saves for runs/scenarios/alerts are gracefully skipped. With MySQL:
```bash
cp .env.example .env   # set DATABASE_URL
pnpm db:push
```

## Deploy on Render
1. Push this repo to GitHub (done: `Anuradha390/hydroflow`).
2. Render Dashboard → **New + → Web Service** → connect the repo (or use `render.yaml` Blueprint).
3. Runtime: **Docker** · Health check: `/api/health` · Plan: Free.
4. (Optional) Add `DATABASE_URL` env var for persistence.
5. Deploy → live URL `https://hydroflow-xxxx.onrender.com` (free tier sleeps after inactivity; first load takes ~50s).

## Methodology (viva-ready)
1. **Trend:** 2×12 centered moving average.
2. **Seasonality:** Ratio = Observed ÷ CMA → monthly means → normalized (mean = 1.00).
3. **Forecast:** SARIMA — trend × seasonal index + φʰ·residual, σ√h intervals.
4. **Validation:** Rolling-origin backtest (train ≤ Dec 2024, test 2025) — RMSE/MAE/MAPE + Ljung-Box.
5. **Drought:** Forecast deficit vs P25 (45pts) + soil percentile (30pts) + rainfall deficit (25pts).

## Data
Realistic sample hydrology (Jan 2016–Dec 2025) modelled on IMD/CWC patterns — Himalayan snowmelt (Tehri/Bhakra) + Western-Ghats monsoon (Koyna), incl. a 2019 drought year. Production connectors documented for IMD, CWC & Open-Meteo.

## Author
Anuradha — B.Tech 4th year · Time Series Analysis Project
