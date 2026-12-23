# HydroFlow Requirements

## Product
Advanced, sellable time-series platform for hydroelectric reservoir inflow & drought forecasting — usable for a 4th-year placement project/demo.

## Core Features
1. **Overview Dashboard** — KPI cards (current inflow, next-month forecast, reservoir storage %, drought risk, model confidence), main inflow chart with forecast cone.
2. **Historical Data Workspace** — rainfall, snowpack melt, soil moisture, inflow for 3 reservoirs (Tehri, Bhakra, Koyna), 120 months; filter by reservoir/season; data table + CSV export.
3. **Trend Analysis** — configurable moving averages (3/6/12/24m), centered MA trend, anomaly residuals.
4. **Seasonal Indices** — ratio-to-moving-average method: step-by-step table (Observed, CMA, Ratio, monthly index normalized), seasonal chart.
5. **SARIMA Forecast Lab** — configurable (p,d,q)(P,D,Q)₁₂ presets, horizon 3–24m, confidence intervals, observed vs fitted, backtest metrics RMSE/MAE/MAPE.
6. **Driver Analysis** — correlations & lag analysis rainfall/snowpack/soil-moisture → inflow.
7. **Drought Risk** — score combining forecast deficit vs P25 threshold, anomaly severity, soil moisture; gauge + explainability breakdown.
8. **Scenario Simulator** — sliders for rainfall/snowpack/soil-moisture shocks; compare inflow & drought outcomes; save scenarios (persisted).
9. **Reports & Placement Kit** — methodology, formulas, viva Q&A, export/print report; save forecast runs (persisted).

## Data
Seeded synthetic hydrology with realistic monsoon/snowmelt seasonality per reservoir; clearly labelled sample data with connector notes for live IMD/CWC/Open-Meteo feeds.

## Success Criteria
All tabs interactive and recompute live; formulas mathematically correct (CMA, ratio-to-MA normalized indices, MAE/RMSE/MAPE); placement narrative complete.
