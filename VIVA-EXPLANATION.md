# HydroFlow — Viva Explanation for Sir (Ready to Speak)

## 1. One-Line Introduction (Say First)
"Good morning Sir. My project HydroFlow forecasts seasonal water inflow in hydroelectric reservoirs and estimates drought risk, using historical rainfall, snowpack melt and soil moisture data with Moving Averages, Seasonal Indices and SARIMA models."

## 2. Problem Statement
Hydro dams depend on future water inflow. If inflow is over-estimated, the reservoir may spill water and waste energy. If under-estimated, there may be shortage for power, irrigation and drinking water. So forecasting inflow 3 to 24 months ahead helps operators plan releases, energy generation and drought action in advance.

## 3. Data Used
- Period: Jan 2016 to Dec 2025 = 120 months
- Reservoirs: Tehri (Bhagirathi, Uttarakhand), Bhakra (Sutlej, Himachal), Koyna (Maharashtra)
- Variables: Inflow (m3/s), Rainfall (mm), Snowpack SWE (mm), Soil moisture (%), Storage (%)
- Note honestly: sample data modelled on IMD/CWC patterns, with 2019 as a drought year. Live IMD/CWC/Open-Meteo connectors are the production next step.

## 4. Methodology — The Core (Demo in this order)
### Step 1: Trend by Moving Averages
Simple MA (3/6/12/24) smooths noise. For monthly seasonal data we use 2x12 Centered Moving Average (CMA) because period 12 is even — averaging two 12-month MAs centers the trend on the actual month.

### Step 2: Seasonal Indices — Ratio-to-Moving-Average
1) CMA removes trend+seasonality. 2) Ratio = Observed / CMA. 3) Average ratios month-wise (Jan avg, Feb avg...). 4) Normalize: divide by mean of 12 indices so they average exactly 1.00 (sum = 12). Index >1 = above-average month (e.g. Koyna Aug ~2.0), <1 = lean month. Deseasonalized = Observed / Index.

### Step 3: SARIMA Forecast
Model: SARIMA(p,d,q)(P,D,Q)12. p,q = non-seasonal AR/MA, P,Q = seasonal AR/MA, d = ordinary differencing (removes trend), D = seasonal differencing at lag 12 (removes seasonal unit root) -> stationarity. Forecast = Trend x Seasonal Index + phi^h x last residual, with sigma x sqrt(h) confidence cone (80%/95%).

### Step 4: Validation (Most Important)
Rolling-origin backtest: train up to Dec 2024, predict 2025, report RMSE, MAE, MAPE. Never judge by in-sample fit. Model Arena compares 5 SARIMA orders vs Holt-Winters ETS vs Seasonal-Naive benchmark ranked by MAPE/AIC/BIC.

### Step 5: Diagnostics
ACF/PACF plots + Ljung-Box test. If p-value > 0.05, residuals are white noise = model has captured all signal. This is the Box-Jenkins model-building cycle: Identification -> Estimation -> Diagnostic Checking -> Forecasting.

### Step 6: Driver Analysis
Pearson correlation at lags 0-3 months: rainfall leads inflow ~1 month, snowpack ~2 months (melt lag, Tehri/Bhakra), soil moisture is the integrator. Koyna has no snowpack — monsoon-only. Future scope: SARIMAX with these as exogenous regressors.

### Step 7: Drought Risk Score (Explainable, 100 pts)
Forecast deficit vs historical P25 inflow = 45 pts + Soil-moisture percentile = 30 pts + 12-month rainfall deficit = 25 pts. Every point shows its evidence — no black box.

### Step 8: Advanced Modules
- Scenarios: shock rainfall/snowpack/soil (e.g. monsoon -30%) and see inflow + drought response live.
- Monte Carlo: 600 simulated futures -> P10-P90 fan, P(dry regime), storage outlook.
- SPI: WMO Standardized Precipitation Index (3/6/12 month), -1.5 severe, -2.0 extreme.
- Energy: P = rho x g x Q x H x eta -> MW/GWh/revenue in Rs lakh; Rule Curve vs actual storage.
- Portfolio & Alerts: all 3 dams together + threshold alert rules (DB saved).

## 5. Why This Is Sellable (Say Last)
Same engine, 3 tiers: Student (free, sample data) -> Operator (Rs 24,999/dam/month: live feeds, scheduled forecasts, alerts, energy) -> Utility Enterprise (custom: portfolio, API/SCADA, SLA). ROI line: "A 5% better inflow forecast on a 2600 MW plant is worth crores in avoided spill and peak-price energy."

## 6. Likely Sir Questions — Short Answers
- Why 2x12 CMA? 12 is even; single MA falls between months. Averaging centers it.
- Why normalize indices? So 12 indices average 1.00; annual total is preserved.
- d vs D? d removes trend unit root, D (lag 12) removes seasonal unit root.
- Why SARIMA not ARIMA? Monthly inflow has period-12 seasonality; ARIMA alone cannot capture it.
- Why MAPE? Scale-free percentage error — comparable across reservoirs.
- How do you know model is good? Backtest MAPE + beats seasonal-naive + Ljung-Box p>0.05.
- Limitations? Sample data; univariate SARIMA (drivers used in correlation/scenarios); next step SARIMAX + live IMD/CWC feeds + scheduled refresh.

## 7. Closing Line
"Seasonality is not noise — it is the signal. HydroFlow first removes seasonality to find trend, then uses seasonality to forecast, and finally converts the forecast into drought risk, storage and energy decisions. Thank you, Sir."
