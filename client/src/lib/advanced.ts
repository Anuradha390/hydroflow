import { centeredMA, forecastSARIMA, getSeries, RESERVOIRS, SARIMA_SPECS, backtest, seasonalIndices, droughtScore, type MonthRow, type SarimaSpec } from "./timeseries";

// ── seeded normal ──────────────────────────────────────────────────────────
function mulberry(seed: number) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(rand: () => number) { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// ── ACF / PACF (Yule-Walker via Levinson-Durbin) ───────────────────────────
export function acf(series: number[], maxLag = 24) {
  const n = series.length; const mean = series.reduce((a, b) => a + b, 0) / n;
  const denom = series.reduce((a, x) => a + (x - mean) ** 2, 0);
  const out: { lag: number; acf: number; pacf: number }[] = [];
  const r: number[] = [1];
  for (let k = 1; k <= maxLag; k++) { let s = 0; for (let t = k; t < n; t++) s += (series[t] - mean) * (series[t - k] - mean); r.push(denom ? s / denom : 0); }
  // Levinson-Durbin for PACF
  const pacf: number[] = [1]; let phi: number[] = [];
  for (let k = 1; k <= maxLag; k++) {
    if (k === 1) { phi = [r[1]]; pacf.push(r[1]); continue; }
    const num = r[k] - phi.reduce((a, p, i) => a + p * r[k - 1 - i], 0);
    const den = 1 - phi.reduce((a, p, i) => a + p * r[i + 1], 0);
    const phikk = den !== 0 ? num / den : 0;
    const next = phi.map((p, i) => p - phikk * phi[phi.length - 1 - i]); next.push(phikk); phi = next; pacf.push(phikk);
  }
  for (let k = 0; k <= maxLag; k++) out.push({ lag: k, acf: +r[k].toFixed(3), pacf: +(pacf[k] ?? 0).toFixed(3) });
  return out;
}
export function residualsOf(rows: MonthRow[], indices: number[]) {
  const cma = centeredMA(rows.map(r => r.inflow), 12);
  const res: number[] = []; const labels: string[] = [];
  rows.forEach((r, i) => { if (cma[i]) { res.push(r.inflow - (cma[i] as number) * indices[r.month]); labels.push(r.date); } });
  return { res, labels, cma };
}
export function ljungBox(res: number[], lags = 24) {
  const a = acf(res, lags); const n = res.length; let q = 0;
  for (let k = 1; k <= lags; k++) q += (a[k].acf ** 2) / (n - k);
  q = n * (n + 2) * q;
  // chi-square approx p-value (Wilson-Hilferty)
  const df = lags; const z = (Math.cbrt(q / df) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  const p = 0.5 * (1 - erf(z / Math.SQRT2));
  return { Q: +q.toFixed(2), p: +Math.max(0, Math.min(1, p)).toFixed(4), df, crit95: +(df + 1.645 * Math.sqrt(2 * df)).toFixed(1) };
}
function erf(x: number) { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }

// ── Model comparison (all SARIMA orders + seasonal-naive + ETS-style) ──────
export function modelComparison(rows: MonthRow[], indices: number[]) {
  const rowsOut = SARIMA_SPECS.map(spec => {
    const bt = backtest(rows, spec);
    const k = spec.p + spec.q + spec.P + spec.Q + 2;
    const sse = bt.rmse ** 2 * 12; const aic = +(12 * Math.log(Math.max(1e-9, sse / 12)) + 2 * k).toFixed(1);
    const bic = +(12 * Math.log(Math.max(1e-9, sse / 12)) + k * Math.log(12)).toFixed(1);
    return { name: spec.label, kind: "SARIMA", rmse: bt.rmse, mae: bt.mae, mape: bt.mape, aic, bic, k };
  });
  // seasonal naive: same month last year
  const test = rows.slice(108); let se = 0, ae = 0, ape = 0;
  test.forEach((t, i) => { const pred = rows[96 + i].inflow; const e = t.inflow - pred; se += e * e; ae += Math.abs(e); ape += Math.abs(e) / t.inflow; });
  rowsOut.push({ name: "Seasonal Naive (benchmark)", kind: "Benchmark", rmse: +(Math.sqrt(se / 12)).toFixed(2), mae: +(ae / 12).toFixed(2), mape: +((ape / 12) * 100).toFixed(2), aic: +(12 * Math.log(se / 12)).toFixed(1), bic: +(12 * Math.log(se / 12)).toFixed(1), k: 0 });
  // ETS-style: trend x seasonal index (no AR) = our forecast with phi=0
  const etsSpec: SarimaSpec = { ...SARIMA_SPECS[0], label: "ETS(A,A,A) Holt-Winters", phi: 0 };
  const bt2 = backtest(rows, etsSpec);
  rowsOut.push({ name: "ETS Holt-Winters (trend×seasonal)", kind: "ETS", rmse: bt2.rmse, mae: bt2.mae, mape: bt2.mape, aic: +(12 * Math.log(bt2.rmse ** 2)).toFixed(1), bic: +(12 * Math.log(bt2.rmse ** 2)).toFixed(1), k: 6 });
  return rowsOut.sort((a, b) => a.mape - b.mape);
}

// ── Monte Carlo simulation ─────────────────────────────────────────────────
export interface MCResult { horizon: number; bands: { h: number; date: string; p10: number; p25: number; p50: number; p75: number; p90: number; mean: number }[]; probBelowP25: number; probBelowMean: number; storagePaths: { label: string; p10: number; p50: number; p90: number }[]; paths: number[][]; }
export function monteCarlo(rows: MonthRow[], indices: number[], spec: SarimaSpec, horizon: number, sims = 600, seed = 7): MCResult {
  const rand = mulberry(seed * 997 + rows.length);
  const baseFc = forecastSARIMA(rows, indices, spec, horizon);
  const { res } = residualsOf(rows, indices);
  const sigma = Math.sqrt(res.reduce((a, r) => a + r * r, 0) / Math.max(1, res.length - 1)) || 12;
  const p25hist = [...rows.map(r => r.inflow)].sort((a, b) => a - b)[Math.floor(0.25 * rows.length)];
  const meanHist = rows.reduce((a, r) => a + r.inflow, 0) / rows.length;
  const paths: number[][] = Array.from({ length: sims }, () => []);
  const storageStart = rows[rows.length - 1].storage;
  const storageSims: number[][] = Array.from({ length: sims }, () => []);
  for (let s = 0; s < sims; s++) {
    let ar = 0; let stor = storageStart;
    for (let h = 0; h < horizon; h++) {
      ar = spec.phi * ar + gauss(rand) * sigma * 0.55;
      const v = Math.max(3, baseFc[h].forecast + ar + gauss(rand) * sigma * 0.35 * Math.sqrt(h + 1) * 0.4);
      paths[s].push(+v.toFixed(1));
      const release = meanHist * 0.92; // policy: release 92% of mean inflow
      stor = Math.min(99, Math.max(4, stor + ((v - release) / meanHist) * 5.2));
      storageSims[s].push(+stor.toFixed(1));
    }
  }
  const pct = (arr: number[], p: number) => { const s = [...arr].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.max(0, Math.floor(p * s.length)))].toFixed(1); };
  const bands = baseFc.map((f, h) => { const col = paths.map(p => p[h]); return { h: h + 1, date: f.date, p10: pct(col, 0.10), p25: pct(col, 0.25), p50: pct(col, 0.5), p75: pct(col, 0.75), p90: pct(col, 0.9), mean: +(col.reduce((a, b) => a + b, 0) / col.length).toFixed(1) }; });
  const first6 = paths.map(p => p.slice(0, 6).reduce((a, b) => a + b, 0) / 6);
  return {
    horizon, bands, paths,
    probBelowP25: +(first6.filter(v => v < p25hist).length / sims * 100).toFixed(1),
    probBelowMean: +(first6.filter(v => v < meanHist).length / sims * 100).toFixed(1),
    storagePaths: baseFc.map((f, h) => { const col = storageSims.map(p => p[h]); return { label: f.date, p10: pct(col, 0.1), p50: pct(col, 0.5), p90: pct(col, 0.9) }; }),
  };
}

// ── SPI (Standardized Precipitation Index, empirical) ──────────────────────
export function spiSeries(rows: MonthRow[], window = 6) {
  const sums: (number | null)[] = rows.map((_, i) => { if (i < window - 1) return null; let s = 0; for (let j = i - window + 1; j <= i; j++) s += rows[j].rainfall; return s; });
  return rows.map((r, i) => {
    if (sums[i] === null) return { label: r.date, spi: null as number | null };
    const clim = sums.filter((s, j) => s !== null && rows[j].month === r.month) as number[];
    const m = clim.reduce((a, b) => a + b, 0) / clim.length;
    const sd = Math.sqrt(clim.reduce((a, b) => a + (b - m) ** 2, 0) / clim.length) || 1;
    return { label: r.date, spi: +(((sums[i] as number) - m) / sd).toFixed(2) };
  });
}

// ── Energy ─────────────────────────────────────────────────────────────────
export const HEADS: Record<string, number> = { tehri: 205, bhakra: 168, koyna: 103 };
export function powerMW(inflow: number, resId: string, eff = 0.88) { const H = HEADS[resId] ?? 150; return +(1000 * 9.81 * inflow * H * eff / 1e6).toFixed(1); }
export function energyGWh(inflow: number, resId: string, hoursInMonth = 730) { return +(powerMW(inflow, resId) * hoursInMonth / 1000).toFixed(2); }

// ── Multi-reservoir snapshot ───────────────────────────────────────────────
export function allReservoirSnapshot(spec: SarimaSpec) {
  return RESERVOIRS.map(res => {
    const rows = getSeries(res.id);
    const s = seasonalIndices(rows);
    const fc = forecastSARIMA(rows, s.indices, spec, 12);
    const dr = droughtScore(rows, fc);
    return { res, rows, last: rows[rows.length - 1], mean: +(rows.reduce((a, r) => a + r.inflow, 0) / rows.length).toFixed(0), nextForecast: fc[0].forecast, drought: dr.score, droughtLevel: dr.level };
  });
}
