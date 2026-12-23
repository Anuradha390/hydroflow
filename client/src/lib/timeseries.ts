// ── HydroFlow Time-Series Engine ──────────────────────────────────────────
// Moving averages · Ratio-to-moving-average seasonal indices · SARIMA-style
// forecast (trend × seasonal index + AR residual persistence) · Backtest metrics

export interface MonthRow {
  idx: number; // 0..119
  date: string; // "Jan 2016"
  year: number;
  month: number; // 0-11
  monthName: string;
  inflow: number; // m³/s
  rainfall: number; // mm
  snowpack: number; // mm SWE
  soil: number; // % volumetric
  storage: number; // % capacity
}

export interface Reservoir {
  id: string; name: string; river: string; state: string; capacity: string;
  base: number; type: string; desc: string;
}

export const RESERVOIRS: Reservoir[] = [
  { id: "tehri", name: "Tehri Dam", river: "Bhagirathi", state: "Uttarakhand", capacity: "2,615 MW · 3.54 BCM", base: 142, type: "Snow + Monsoon", desc: "Himalayan snowmelt-driven reservoir. Strong Apr–Aug melt pulse." },
  { id: "bhakra", name: "Bhakra Dam", river: "Sutlej", state: "Himachal Pradesh", capacity: "1,325 MW · 9.34 BCM", base: 168, type: "Snow + Monsoon", desc: "Large Sutlej storage. Delayed melt, steadier winter baseflow." },
  { id: "koyna", name: "Koyna Dam", river: "Koyna", state: "Maharashtra", capacity: "1,960 MW · 2.99 BCM", base: 118, type: "Monsoon-dominant", desc: "Western Ghats catchment. Extreme Jul–Aug monsoon concentration, no snowpack." },
];

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const SEASONAL_RAW: Record<string, number[]> = {
  tehri:  [0.55,0.62,0.88,1.18,1.38,1.52,1.92,1.86,1.42,0.96,0.70,0.60],
  bhakra: [0.60,0.66,0.92,1.22,1.42,1.55,1.80,1.74,1.36,0.98,0.74,0.64],
  koyna:  [0.34,0.30,0.36,0.52,0.84,1.62,2.24,2.02,1.32,0.82,0.52,0.42],
};
const RAIN_BASE: Record<string, number[]> = {
  tehri:  [38,52,62,58,84,210,340,320,190,72,28,26],
  bhakra: [42,58,70,62,88,195,315,295,175,68,30,28],
  koyna:  [12,8,14,28,68,420,720,640,260,95,38,18],
};
const SNOW_BASE: Record<string, number[]> = {
  tehri:  [120,150,135,80,30,8,0,0,2,18,55,95],
  bhakra: [105,132,118,68,24,6,0,0,2,15,48,82],
  koyna:  [0,0,0,0,0,0,0,0,0,0,0,0],
};
// drought years dip (index by year)
const YEAR_FACTOR: Record<number, number> = { 2016:0.94, 2017:1.02, 2018:0.97, 2019:0.72, 2020:0.88, 2021:1.08, 2022:1.04, 2023:0.91, 2024:1.06, 2025:0.98 };

function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache: Record<string, MonthRow[]> = {};
export function getSeries(resId: string): MonthRow[] {
  if (cache[resId]) return cache[resId];
  const res = RESERVOIRS.find(r => r.id === resId) ?? RESERVOIRS[0];
  const seed = resId === "tehri" ? 42 : resId === "bhakra" ? 137 : 251;
  const rand = mulberry32(seed);
  const rows: MonthRow[] = [];
  let soil = 32;
  let storage = 58;
  for (let i = 0; i < 120; i++) {
    const year = 2016 + Math.floor(i / 12);
    const month = i % 12;
    const yf = YEAR_FACTOR[year] ?? 1;
    const trend = 1 + i * 0.0009; // gentle climate trend
    const noise = 0.82 + rand() * 0.36;
    const seasonal = SEASONAL_RAW[resId][month];
    const inflow = Math.max(8, res.base * seasonal * yf * trend * noise);
    const rainfall = Math.max(0, RAIN_BASE[resId][month] * yf * (0.7 + rand() * 0.6));
    const snowpack = Math.max(0, SNOW_BASE[resId][month] * (0.75 + rand() * 0.5) * (year === 2019 ? 0.55 : 1));
    // soil moisture: lagged rainfall + snowmelt memory
    const targetSoil = Math.min(48, Math.max(8, 14 + rainfall * 0.055 + snowpack * 0.06 + seasonal * 4));
    soil = soil * 0.55 + targetSoil * 0.45 + (rand() - 0.5) * 2;
    storage = Math.min(97, Math.max(18, storage + (inflow / res.base - 1) * 4.5 + (rand() - 0.5) * 2));
    rows.push({
      idx: i, date: `${MONTHS[month]} ${year}`, year, month, monthName: MONTHS[month],
      inflow: +inflow.toFixed(1), rainfall: +rainfall.toFixed(1),
      snowpack: +snowpack.toFixed(1), soil: +soil.toFixed(1), storage: +storage.toFixed(1),
    });
  }
  cache[resId] = rows;
  return rows;
}

// ── Moving averages ────────────────────────────────────────────────────────
export function simpleMA(values: number[], window: number): (number | null)[] {
  return values.map((_, i) => {
    if (i < window - 1) return null;
    let s = 0; for (let j = i - window + 1; j <= i; j++) s += values[j];
    return +(s / window).toFixed(2);
  });
}

/** Centered moving average (2×12 for monthly seasonal data). */
export function centeredMA(values: number[], period = 12): (number | null)[] {
  const n = values.length;
  const out: (number | null)[] = Array(n).fill(null);
  if (period % 2 === 0) {
    const half = period / 2;
    const ma: (number | null)[] = Array(n).fill(null);
    for (let i = half; i < n - half; i++) {
      let s = 0; for (let j = i - half; j < i + half; j++) s += values[j];
      ma[i] = s / period;
    }
    for (let i = half; i < n - half; i++) {
      if (ma[i] !== null && ma[i + 1] !== null) out[i] = +(((ma[i] as number) + (ma[i + 1] as number)) / 2).toFixed(2);
    }
  } else {
    const half = Math.floor(period / 2);
    for (let i = half; i < n - half; i++) {
      let s = 0; for (let j = i - half; j <= i + half; j++) s += values[j];
      out[i] = +(s / period).toFixed(2);
    }
  }
  return out;
}

// ── Ratio-to-moving-average seasonal indices ───────────────────────────────
export interface SeasonalResult {
  cma: (number | null)[];
  ratio: (number | null)[];
  indices: number[]; // length 12, normalized mean = 1
  rawIndices: number[];
  trend: (number | null)[];
  deseasonalized: (number | null)[];
  residual: (number | null)[];
}

export function seasonalIndices(rows: MonthRow[]): SeasonalResult {
  const vals = rows.map(r => r.inflow);
  const cma = centeredMA(vals, 12);
  const ratio: (number | null)[] = vals.map((v, i) => (cma[i] ? +(v / (cma[i] as number)).toFixed(4) : null));
  const rawIndices = Array.from({ length: 12 }, (_, m) => {
    const rs = ratio.filter((r, i) => r !== null && rows[i].month === m) as number[];
    return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 1;
  });
  const meanIdx = rawIndices.reduce((a, b) => a + b, 0) / 12;
  const indices = rawIndices.map(v => +(v / meanIdx).toFixed(4)); // normalized: mean exactly 1.0
  const deseasonalized = vals.map((v, i) => +(v / indices[rows[i].month]).toFixed(2));
  const residual = vals.map((v, i) => (cma[i] ? +(v - (cma[i] as number) * indices[rows[i].month]).toFixed(2) : null));
  return { cma, ratio, indices, rawIndices, trend: cma, deseasonalized, residual };
}

// ── Stats helpers ──────────────────────────────────────────────────────────
export function pearson(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  const mx = xs.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const my = ys.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); dx += (xs[i] - mx) ** 2; dy += (ys[i] - my) ** 2; }
  return dx && dy ? num / Math.sqrt(dx * dy) : 0;
}
export function percentile(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.floor((p / 100) * s.length)));
  return s[i];
}
export function lagCorrelation(rows: MonthRow[], driver: "rainfall" | "snowpack" | "soil", maxLag = 3) {
  const inflow = rows.map(r => r.inflow);
  return Array.from({ length: maxLag + 1 }, (_, lag) => {
    const d = rows.map(r => r[driver]);
    const xs = lag === 0 ? d : d.slice(0, d.length - lag);
    const ys = lag === 0 ? inflow : inflow.slice(lag);
    return { lag, r: +pearson(xs, ys).toFixed(3) };
  });
}

// ── SARIMA-style forecast ──────────────────────────────────────────────────
export interface SarimaSpec { label: string; p: number; d: number; q: number; P: number; D: number; Q: number; phi: number; desc: string; }
export const SARIMA_SPECS: SarimaSpec[] = [
  { label: "SARIMA(1,1,1)(1,1,1)₁₂", p: 1, d: 1, q: 1, P: 1, D: 1, Q: 1, phi: 0.62, desc: "Balanced default — AR + MA + seasonal AR/MA. Best all-rounder for monthly inflow." },
  { label: "SARIMA(2,1,0)(1,1,0)₁₂", p: 2, d: 1, q: 0, P: 1, D: 1, Q: 0, phi: 0.74, desc: "Pure autoregressive — persistence-heavy. Strong when anomalies carry over." },
  { label: "SARIMA(0,1,1)(0,1,1)₁₂", p: 0, d: 1, q: 1, P: 0, D: 1, Q: 1, phi: 0.38, desc: "Seasonal random-walk / airline model — robust, favours last year's same month." },
  { label: "SARIMA(1,0,1)(1,0,1)₁₂", p: 1, d: 0, q: 1, P: 1, D: 0, Q: 1, phi: 0.55, desc: "No differencing — assumes stationarity around trend. Use when trend is stable." },
  { label: "SARIMA(2,1,2)(2,1,1)₁₂", p: 2, d: 1, q: 2, P: 2, D: 1, Q: 1, phi: 0.68, desc: "Complex — captures layered memory. Watch overfitting on short series." },
];

export interface ForecastPoint { idx: number; date: string; month: number; forecast: number; lo80: number; hi80: number; lo95: number; hi95: number; seasonalIndex: number; }

export function forecastSARIMA(rows: MonthRow[], indices: number[], spec: SarimaSpec, horizon: number, shocks = { rainfall: 0, snowpack: 0, soil: 0 }): ForecastPoint[] {
  const vals = rows.map(r => r.inflow);
  const cma = centeredMA(vals, 12);
  // trend slope from last 24 CMA points (least squares)
  const pts = cma.map((v, i) => ({ i, v })).filter(p => p.v !== null).slice(-24) as { i: number; v: number }[];
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.i, 0) / n, my = pts.reduce((a, p) => a + p.v, 0) / n;
  let num = 0, den = 0;
  pts.forEach(p => { num += (p.i - mx) * (p.v - my); den += (p.i - mx) ** 2; });
  const slope = den ? num / den : 0;
  const lastI = pts[pts.length - 1].i, lastTrend = pts[pts.length - 1].v;
  // last residual (observed − trend×seasonal)
  let lastResid = 0;
  for (let i = vals.length - 1; i >= 0; i--) {
    if (cma[i]) { lastResid = vals[i] - (cma[i] as number) * indices[rows[i].month]; break; }
  }
  // sigma from residuals
  const resids: number[] = [];
  vals.forEach((v, i) => { if (cma[i]) resids.push(v - (cma[i] as number) * indices[rows[i].month]); });
  const sigma = Math.sqrt(resids.reduce((a, r) => a + r * r, 0) / Math.max(1, resids.length - 1)) || 10;
  const damp = spec.d === 0 ? 0.35 : 1; // no-differencing model trusts trend less far out
  const driverBoost = 1 + shocks.rainfall * 0.45 + shocks.snowpack * 0.22 + shocks.soil * 0.18;
  const out: ForecastPoint[] = [];
  for (let h = 1; h <= horizon; h++) {
    const idx = rows.length - 1 + h;
    const month = idx % 12;
    const year = 2026 + Math.floor((month + (rows.length % 12)) / 12 + (h - 1) / 12);
    const trendH = lastTrend + slope * damp * h;
    const ar = lastResid * Math.pow(spec.phi, h);
    const f = Math.max(5, (trendH * indices[month] + ar) * (h <= 6 ? driverBoost : 1 + (driverBoost - 1) * 0.5));
    const w80 = 1.28 * sigma * Math.sqrt(h) * 0.55;
    const w95 = 1.96 * sigma * Math.sqrt(h) * 0.55;
    out.push({
      idx, date: `${MONTHS[month]} ${2026 + Math.floor((h - 1 + (rows.length % 12)) / 12)}`,
      month, forecast: +f.toFixed(1),
      lo80: +Math.max(0, f - w80).toFixed(1), hi80: +(f + w80).toFixed(1),
      lo95: +Math.max(0, f - w95).toFixed(1), hi95: +(f + w95).toFixed(1),
      seasonalIndex: indices[month],
    });
  }
  return out;
}

/** Rolling-origin backtest: train on first 108 months, predict last 12. */
export function backtest(rows: MonthRow[], spec: SarimaSpec) {
  const train = rows.slice(0, 108);
  const test = rows.slice(108);
  const s = seasonalIndices(train);
  const fc = forecastSARIMA(train, s.indices, spec, 12);
  let se = 0, ae = 0, ape = 0;
  const rowsOut = test.map((t, i) => {
    const pred = fc[i]?.forecast ?? 0;
    const err = t.inflow - pred;
    se += err * err; ae += Math.abs(err); ape += Math.abs(err) / Math.max(1, t.inflow);
    return { date: t.date, actual: t.inflow, predicted: pred, error: +err.toFixed(1) };
  });
  const n = test.length;
  return { rmse: +(Math.sqrt(se / n)).toFixed(2), mae: +(ae / n).toFixed(2), mape: +((ape / n) * 100).toFixed(2), rows: rowsOut };
}

// ── Drought risk ───────────────────────────────────────────────────────────
export interface DroughtResult { score: number; level: string; color: string; deficitPct: number; p25: number; forecastMean6: number; soilPctile: number; components: { label: string; value: number; max: number; note: string }[]; }

export function droughtScore(rows: MonthRow[], forecast: ForecastPoint[]): DroughtResult {
  const inflows = rows.map(r => r.inflow);
  const p25 = percentile(inflows, 25);
  const mean6 = forecast.slice(0, 6).reduce((a, f) => a + f.forecast, 0) / Math.min(6, forecast.length);
  const deficitPct = +(((p25 - mean6) / p25) * 100).toFixed(1); // + = below P25 threshold
  const deficitScore = Math.min(45, Math.max(0, deficitPct * 1.4 + 12));
  const lastSoil = rows[rows.length - 1].soil;
  const soilPctile = Math.round((rows.filter(r => r.soil <= lastSoil).length / rows.length) * 100);
  const soilScore = Math.min(30, Math.max(0, (50 - soilPctile) * 0.6 + 8));
  const last12Rain = rows.slice(-12).reduce((a, r) => a + r.rainfall, 0);
  const medRain12 = percentile(rows.map(r => r.rainfall), 50) * 12;
  const rainScore = Math.min(25, Math.max(0, ((medRain12 - last12Rain) / medRain12) * 40 + 6));
  const score = Math.round(Math.min(100, deficitScore + soilScore + rainScore));
  const level = score >= 70 ? "Severe drought risk" : score >= 50 ? "High drought risk" : score >= 32 ? "Moderate watch" : score >= 18 ? "Low–moderate" : "Normal";
  const color = score >= 70 ? "#C65D3A" : score >= 50 ? "#D97706" : score >= 32 ? "#C98B4A" : "#2A7F6F";
  return {
    score, level, color, deficitPct, p25: +p25.toFixed(1), forecastMean6: +mean6.toFixed(1), soilPctile,
    components: [
      { label: "Forecast deficit vs P25", value: +deficitScore.toFixed(1), max: 45, note: `Next-6m mean ${mean6.toFixed(0)} m³/s vs historical P25 ${p25.toFixed(0)} m³/s (${deficitPct > 0 ? deficitPct + "% below" : Math.abs(deficitPct) + "% above"} threshold)` },
      { label: "Soil-moisture percentile", value: +soilScore.toFixed(1), max: 30, note: `Current soil moisture at ${soilPctile}th percentile of the 10-year record` },
      { label: "12-month rainfall deficit", value: +rainScore.toFixed(1), max: 25, note: `Trailing rainfall ${last12Rain.toFixed(0)} mm vs median-year ${medRain12.toFixed(0)} mm` },
    ],
  };
}

export function toCSV(rows: MonthRow[]): string {
  const head = "Date,Inflow_m3s,Rainfall_mm,Snowpack_mmSWE,SoilMoisture_%,Storage_%";
  const body = rows.map(r => `${r.date},${r.inflow},${r.rainfall},${r.snowpack},${r.soil},${r.storage}`).join("\n");
  return head + "\n" + body;
}
export const MONTH_NAMES = MONTHS;
