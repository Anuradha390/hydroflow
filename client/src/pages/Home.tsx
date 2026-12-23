import { useMemo, useState } from "react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CalendarRange, CloudRain, Database, Download, Droplets, FileText, FlaskConical, Gauge, LineChart as LineIcon, Printer, Save, Snowflake, Sparkles, Sprout, Trash2, TrendingUp, Waves, BookOpen, Trophy, Stethoscope, Dices, Zap, Globe2, Bell, Building2, Target } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { RESERVOIRS, SARIMA_SPECS, backtest, centeredMA, droughtScore, forecastSARIMA, getSeries, lagCorrelation, seasonalIndices, simpleMA, toCSV, MONTH_NAMES, type MonthRow, type SarimaSpec } from "@/lib/timeseries";
import { acf, residualsOf, ljungBox, modelComparison, monteCarlo, spiSeries, powerMW, energyGWh, allReservoirSnapshot } from "@/lib/advanced";

const GOLD = "#C98B4A", TEAL = "#2A7F6F", CLAY = "#C65D3A", INK = "#241F1B";
const card: React.CSSProperties = { background: "#F7F1E8", border: "1px solid #E3D5BE", borderRadius: 16, padding: 20, boxShadow: "0 2px 10px rgba(36,31,27,.06)" };
const serif: React.CSSProperties = { fontFamily: "'Fraunces', Georgia, serif" };
const sans: React.CSSProperties = { fontFamily: "'Manrope', system-ui, sans-serif" };

function Kpi({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: string }) {
  return (
    <div style={card}>
      <div style={{ fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase", color: "#8A7A63", fontWeight: 800 }}>{label}</div>
      <div style={{ ...serif, fontSize: 28, fontWeight: 700, color: accent ?? INK, marginTop: 4 }}>{value}</div>
      <div style={{ fontSize: 12.5, color: "#6B5D4A", marginTop: 2 }}>{sub}</div>
    </div>
  );
}
function PanelTitle({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 12 }}>
      <div style={{ background: GOLD, color: "#fff", borderRadius: 10, padding: 8, display: "flex" }}>{icon}</div>
      <div>
        <h3 style={{ ...serif, fontSize: 20, margin: 0, color: INK }}>{title}</h3>
        <p style={{ margin: "2px 0 0", fontSize: 13, color: "#6B5D4A" }}>{sub}</p>
      </div>
    </div>
  );
}
function Note({ children }: { children: React.ReactNode }) {
  return <div style={{ background: "#241F1B", color: "#F3E9D7", borderRadius: 12, padding: "12px 16px", fontSize: 13.5, lineHeight: 1.65 }}>{children}</div>;
}
const selStyle: React.CSSProperties = { background: "#fff", border: "1px solid #D8C6A5", borderRadius: 10, padding: "8px 10px", fontSize: 13.5, fontWeight: 600, color: INK };
const btnStyle: React.CSSProperties = { background: GOLD, color: "#fff", border: "none", borderRadius: 10, padding: "9px 16px", fontWeight: 700, fontSize: 13.5, display: "inline-flex", gap: 6, alignItems: "center", cursor: "pointer" };
const ghostBtn: React.CSSProperties = { ...btnStyle, background: "transparent", color: INK, border: "1px solid #C9B48C" };

function download(name: string, text: string, type = "text/csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

const TABS = [
  { id: "overview", label: "Overview", icon: <Waves size={15} /> },
  { id: "data", label: "Data Workspace", icon: <Database size={15} /> },
  { id: "trend", label: "Trend & Moving Avg", icon: <TrendingUp size={15} /> },
  { id: "seasonal", label: "Seasonal Indices", icon: <CalendarRange size={15} /> },
  { id: "sarima", label: "SARIMA Lab", icon: <FlaskConical size={15} /> },
  { id: "drivers", label: "Driver Analysis", icon: <CloudRain size={15} /> },
  { id: "drought", label: "Drought Risk", icon: <AlertTriangle size={15} /> },
  { id: "scenarios", label: "Scenarios", icon: <Sparkles size={15} /> },
  { id: "arena", label: "Model Arena", icon: <Trophy size={15} /> },
  { id: "diagnostics", label: "Diagnostics", icon: <Stethoscope size={15} /> },
  { id: "montecarlo", label: "Monte Carlo Risk", icon: <Dices size={15} /> },
  { id: "spi", label: "SPI Drought Index", icon: <Target size={15} /> },
  { id: "energy", label: "Energy & Rule Curve", icon: <Zap size={15} /> },
  { id: "portfolio", label: "Portfolio & Alerts", icon: <Globe2 size={15} /> },
  { id: "report", label: "Report & Placement Kit", icon: <FileText size={15} /> },
] as const;
type TabId = typeof TABS[number]["id"];

export default function Home() {
  const [tab, setTab] = useState<TabId>("overview");
  const [resId, setResId] = useState("tehri");
  const [maWindow, setMaWindow] = useState(12);
  const [specIdx, setSpecIdx] = useState(0);
  const [horizon, setHorizon] = useState(12);
  const [shocks, setShocks] = useState({ rainfall: 0, snowpack: 0, soil: 0 });
  const [seasonFilter, setSeasonFilter] = useState("all");
  const [scenarioName, setScenarioName] = useState("");

  const res = RESERVOIRS.find(r => r.id === resId) ?? RESERVOIRS[0];
  const rows = useMemo(() => getSeries(resId), [resId]);
  const seasonal = useMemo(() => seasonalIndices(rows), [rows]);
  const spec = SARIMA_SPECS[specIdx];
  const forecast = useMemo(() => forecastSARIMA(rows, seasonal.indices, spec, horizon), [rows, seasonal, spec, horizon]);
  const scenForecast = useMemo(() => forecastSARIMA(rows, seasonal.indices, spec, 12, shocks), [rows, seasonal, spec, shocks]);
  const drought = useMemo(() => droughtScore(rows, forecast), [rows, forecast]);
  const scenDrought = useMemo(() => droughtScore(rows, scenForecast), [rows, scenForecast]);
  const bt = useMemo(() => backtest(rows, spec), [rows, spec]);
  const last = rows[rows.length - 1];
  const nextFc = forecast[0];
  const conf = Math.max(55, Math.min(94, Math.round(92 - bt.mape * 1.6)));

  const runsQ = trpc.hydro.listRuns.useQuery(undefined, { refetchInterval: 8000 });
  const scenQ = trpc.hydro.listScenarios.useQuery(undefined, { refetchInterval: 8000 });
  const saveRun = trpc.hydro.saveRun.useMutation();
  const saveScen = trpc.hydro.saveScenario.useMutation();
  const delScen = trpc.hydro.deleteScenario.useMutation();

  const combined = useMemo(() => {
    const hist = rows.slice(-36).map(r => ({ label: r.date, inflow: r.inflow, fc: null as number | null, lo: null as number | null, hi: null as number | null }));
    const fc = forecast.map(f => ({ label: f.date, inflow: null as number | null, fc: f.forecast, lo: f.lo95, hi: f.hi95 }));
    return [...hist, ...fc];
  }, [rows, forecast]);

  const seasonOf = (m: number) => (m >= 5 && m <= 8 ? "Monsoon" : m >= 2 && m <= 4 ? "Spring melt" : m >= 9 && m <= 10 ? "Post-monsoon" : "Winter");
  const filteredRows = seasonFilter === "all" ? rows : rows.filter(r => seasonOf(r.month) === seasonFilter);
  const inflowChange = scenForecast[0] && nextFc ? +(((scenForecast[0].forecast - nextFc.forecast) / nextFc.forecast) * 100).toFixed(1) : 0;

  return (
    <div style={{ ...sans, background: INK, minHeight: "100vh", color: INK }}>
      <header style={{ background: "linear-gradient(120deg,#241F1B,#3A2E22 60%,#57432B)", color: "#F7F1E8", padding: "28px 24px 20px" }}>
        <div style={{ maxWidth: 1240, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ background: GOLD, borderRadius: 12, padding: 10, display: "flex" }}><Waves size={26} color="#fff" /></div>
                <span style={{ ...serif, fontSize: 38, fontWeight: 800, letterSpacing: -0.5 }}>Hydro<span style={{ color: GOLD }}>Flow</span></span>
              </div>
              <p style={{ ...serif, fontStyle: "italic", fontSize: 18, color: "#E8D9BE", margin: "6px 0 0" }}>Know the monsoon before it arrives.</p>
              <p style={{ fontSize: 13.5, margin: "4px 0 0", maxWidth: 640, color: "#CBB99B" }}>
                Seasonal reservoir-inflow forecasting &amp; drought intelligence — moving averages, ratio-to-moving-average seasonal indices, and SARIMA modeling on rainfall, snowpack &amp; soil moisture.
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#CBB99B" }}>Reservoir</label>
              <select value={resId} onChange={e => setResId(e.target.value)} style={{ ...selStyle, background: "#F7F1E8" }}>
                {RESERVOIRS.map(r => <option key={r.id} value={r.id}>{r.name} — {r.river}</option>)}
              </select>
              <button style={btnStyle} onClick={() => download(`hydroflow-${resId}.csv`, toCSV(rows))}><Download size={15} /> Export CSV</button>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap", fontSize: 12.5 }}>
            <span style={{ background: "#3A2E22", border: "1px solid #6B5638", padding: "5px 12px", borderRadius: 999 }}>{res.name} · {res.river} River, {res.state}</span>
            <span style={{ background: "#3A2E22", border: "1px solid #6B5638", padding: "5px 12px", borderRadius: 999 }}>{res.capacity}</span>
            <span style={{ background: "#3A2E22", border: "1px solid #6B5638", padding: "5px 12px", borderRadius: 999 }}>{res.type} catchment</span>
            <span style={{ background: GOLD, color: "#241F1B", padding: "5px 12px", borderRadius: 999, fontWeight: 800 }}>● Live sample feed · Jan 2016 – Dec 2025 (120 months)</span>
          </div>
        </div>
      </header>

      <nav style={{ position: "sticky", top: 0, zIndex: 20, background: "#2E2822", borderBottom: "2px solid " + GOLD }}>
        <div style={{ maxWidth: 1240, margin: "0 auto", display: "flex", gap: 2, padding: "8px 12px", overflowX: "auto" }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{ display: "flex", gap: 6, alignItems: "center", whiteSpace: "nowrap", border: "none", cursor: "pointer", padding: "8px 13px", borderRadius: 10, fontWeight: 700, fontSize: 13, background: tab === t.id ? GOLD : "transparent", color: tab === t.id ? "#241F1B" : "#E8D9BE" }}>{t.icon}{t.label}</button>
          ))}
        </div>
      </nav>

      <main style={{ maxWidth: 1240, margin: "0 auto", padding: "22px 16px 60px", display: "grid", gap: 18 }}>

        {tab === "overview" && (<>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 14 }}>
            <Kpi label="Current inflow" value={`${last.inflow} m³/s`} sub={`${last.date} · ${seasonOf(last.month)} season`} />
            <Kpi label={`Forecast · ${nextFc?.date ?? ""}`} value={`${nextFc?.forecast ?? "—"} m³/s`} sub={`80% interval ${nextFc?.lo80}–${nextFc?.hi80} m³/s`} accent={GOLD} />
            <Kpi label="Reservoir storage" value={`${last.storage}%`} sub={res.desc} />
            <Kpi label="Drought risk score" value={`${drought.score}/100`} sub={drought.level} accent={drought.color} />
            <Kpi label="Model confidence" value={`${conf}%`} sub={`${spec.label} · backtest MAPE ${bt.mape}%`} accent={TEAL} />
          </div>

          <section style={card}>
            <PanelTitle icon={<LineIcon size={18} />} title={`${res.name}: inflow history & forecast cone`} sub="Last 36 months observed (teal) vs SARIMA forecast with 95% interval (gold). The cone widens with horizon — uncertainty is honest, not hidden." />
            <ResponsiveContainer width="100%" height={360}>
              <ComposedChart data={combined}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={5} />
                <YAxis tick={{ fontSize: 11 }} label={{ value: "Inflow m³/s", angle: -90, position: "insideLeft", fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area dataKey="hi" name="95% upper" stroke="none" fill="#C98B4A" fillOpacity={0.12} />
                <Area dataKey="lo" name="95% lower" stroke="none" fill="#F7F1E8" fillOpacity={0.9} />
                <Line type="monotone" dataKey="inflow" name="Observed inflow" stroke={TEAL} strokeWidth={2.4} dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="fc" name={`Forecast (${spec.label})`} stroke={GOLD} strokeWidth={2.6} strokeDasharray="6 3" dot={false} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              <button style={btnStyle} onClick={async () => { await saveRun.mutateAsync({ reservoirId: resId, modelSpec: spec.label, horizon, rmse: bt.rmse, mae: bt.mae, mape: bt.mape, droughtScore: drought.score, notes: `Saved from Overview · ${res.name}` }); alert("Forecast run saved to database ✓"); }}><Save size={15} /> Save forecast run</button>
              <button style={ghostBtn} onClick={() => setTab("sarima")}><FlaskConical size={15} /> Open SARIMA Lab</button>
              <button style={ghostBtn} onClick={() => setTab("report")}><FileText size={15} /> Placement report</button>
            </div>
          </section>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 14 }}>
            <div style={card}>
              <PanelTitle icon={<AlertTriangle size={18} />} title="Drought verdict" sub="Explainable composite score" />
              <div style={{ fontSize: 44, ...serif, fontWeight: 800, color: drought.color }}>{drought.score}<span style={{ fontSize: 18, color: "#8A7A63" }}>/100</span></div>
              <div style={{ fontWeight: 800, color: drought.color }}>{drought.level}</div>
              {drought.components.map(c => (
                <div key={c.label} style={{ marginTop: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700 }}><span>{c.label}</span><span>{c.value}/{c.max}</span></div>
                  <div style={{ height: 8, background: "#EDE2CC", borderRadius: 99, marginTop: 4 }}><div style={{ width: `${(c.value / c.max) * 100}%`, height: 8, borderRadius: 99, background: c.label.includes("deficit") ? CLAY : GOLD }} /></div>
                  <div style={{ fontSize: 12, color: "#6B5D4A", marginTop: 3 }}>{c.note}</div>
                </div>
              ))}
            </div>
            <div style={card}>
              <PanelTitle icon={<BookOpen size={18} />} title="Analyst note — read this first" sub="How to use HydroFlow in a placement demo (2 minutes)" />
              <ol style={{ fontSize: 13.5, lineHeight: 1.8, margin: 0, paddingLeft: 18 }}>
                <li><b>Trend &amp; MA tab</b> — smooth the noise, expose the long-run trend.</li>
                <li><b>Seasonal Indices</b> — the ratio-to-moving-average method, step by step.</li>
                <li><b>SARIMA Lab</b> — change the order &amp; horizon; watch MAPE/RMSE from a real backtest.</li>
                <li><b>Drivers</b> — rainfall leads inflow by ~1 month; snowpack by ~2 (Tehri/Bhakra).</li>
                <li><b>Scenarios</b> — shock the monsoon −30% and show the drought consequence live.</li>
              </ol>
              <Note><b>Seasonality is not noise — it is the signal.</b> Inflow repeats its annual rhythm; SARIMA exploits that rhythm instead of fighting it.</Note>
            </div>
          </div>
        </>)}

        {tab === "data" && (<>
          <section style={card}>
            <PanelTitle icon={<Database size={18} />} title="Historical data workspace" sub="120 months · rainfall (mm), snowpack SWE (mm), soil moisture (%), storage (%) and inflow (m³/s). Sample hydrological feed — connector points for IMD, CWC & Open-Meteo documented in the Report tab." />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              {["all", "Winter", "Spring melt", "Monsoon", "Post-monsoon"].map(s => (
                <button key={s} onClick={() => setSeasonFilter(s)} style={{ ...ghostBtn, background: seasonFilter === s ? INK : "transparent", color: seasonFilter === s ? "#F7F1E8" : INK, borderColor: INK }}>{s === "all" ? "All seasons" : s}</button>
              ))}
              <button style={btnStyle} onClick={() => download(`hydroflow-${resId}-filtered.csv`, toCSV(filteredRows))}><Download size={15} /> Download filtered CSV</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginBottom: 14 }}>
              {[
                { icon: <CloudRain size={16} />, l: "Avg rainfall", v: `${(rows.reduce((a, r) => a + r.rainfall, 0) / 120).toFixed(0)} mm/mo` },
                { icon: <Snowflake size={16} />, l: "Peak snowpack", v: `${Math.max(...rows.map(r => r.snowpack)).toFixed(0)} mm SWE` },
                { icon: <Sprout size={16} />, l: "Soil moisture now", v: `${last.soil}%` },
                { icon: <Droplets size={16} />, l: "Mean inflow", v: `${(rows.reduce((a, r) => a + r.inflow, 0) / 120).toFixed(0)} m³/s` },
              ].map(x => <div key={x.l} style={{ background: "#fff", border: "1px solid #E3D5BE", borderRadius: 12, padding: 12 }}><div style={{ color: GOLD, display: "flex", gap: 6, fontWeight: 800, fontSize: 12, textTransform: "uppercase", letterSpacing: 1 }}>{x.icon}{x.l}</div><div style={{ ...serif, fontSize: 22, fontWeight: 700, marginTop: 4 }}>{x.v}</div></div>)}
            </div>
            <div style={{ overflowX: "auto", maxHeight: 420, overflowY: "auto", border: "1px solid #E3D5BE", borderRadius: 12 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead><tr style={{ background: INK, color: "#F7F1E8", position: "sticky", top: 0 }}>{["Date", "Season", "Inflow m³/s", "Rainfall mm", "Snowpack mm", "Soil %", "Storage %"].map(h => <th key={h} style={{ padding: "9px 10px", textAlign: "left" }}>{h}</th>)}</tr></thead>
                <tbody>{[...filteredRows].reverse().slice(0, 60).map(r => (
                  <tr key={r.idx} style={{ borderTop: "1px solid #EFE4CE", background: r.year === 2019 ? "#FBE9E2" : "#fff" }}>
                    <td style={{ padding: "7px 10px", fontWeight: 700 }}>{r.date}{r.year === 2019 ? " ⚠ drought yr" : ""}</td><td style={{ padding: "7px 10px" }}>{seasonOf(r.month)}</td>
                    <td style={{ padding: "7px 10px" }}>{r.inflow}</td><td style={{ padding: "7px 10px" }}>{r.rainfall}</td><td style={{ padding: "7px 10px" }}>{r.snowpack}</td><td style={{ padding: "7px 10px" }}>{r.soil}</td><td style={{ padding: "7px 10px" }}>{r.storage}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            <p style={{ fontSize: 12.5, color: "#8A7A63", marginTop: 8 }}>Showing latest 60 filtered rows. 2019 is modelled as a drought year (factor 0.72) — use it to demo anomaly detection.</p>
          </section>
        </>)}

        {tab === "trend" && (<TrendTab rows={rows} maWindow={maWindow} setMaWindow={setMaWindow} resName={res.name} />)}

        {tab === "seasonal" && (
          <section style={card}>
            <PanelTitle icon={<CalendarRange size={18} />} title="Seasonal indices — ratio-to-moving-average" sub="The classical decomposition, done properly: ① 2×12 centered moving average removes trend+seasonality ② Ratio = Observed ÷ CMA ③ Average ratios per month ④ Normalize so the 12 indices average exactly 1.00." />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginBottom: 14 }}>
              {seasonal.indices.map((v, m) => (
                <div key={m} style={{ background: v > 1.15 ? "#FBE9E2" : v < 0.75 ? "#EAF2EE" : "#fff", border: "1px solid #E3D5BE", borderRadius: 12, padding: 12, textAlign: "center" }}>
                  <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: "#8A7A63" }}>{MONTH_NAMES[m].toUpperCase()}</div>
                  <div style={{ ...serif, fontSize: 24, fontWeight: 800, color: v > 1.15 ? CLAY : v < 0.75 ? TEAL : INK }}>{v.toFixed(2)}</div>
                  <div style={{ fontSize: 11.5, color: "#6B5D4A" }}>{v > 1 ? `+${((v - 1) * 100).toFixed(0)}% vs avg month` : `${((v - 1) * 100).toFixed(0)}% vs avg month`}</div>
                </div>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={seasonal.indices.map((v, m) => ({ month: MONTH_NAMES[m], index: v }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis domain={[0, 2.6]} tick={{ fontSize: 11 }} /><Tooltip />
                <ReferenceLine y={1} stroke={CLAY} strokeDasharray="5 4" label={{ value: "Average month = 1.00", fontSize: 11, fill: CLAY }} />
                <Bar dataKey="index" name="Seasonal index" radius={[6, 6, 0, 0]}>{seasonal.indices.map((v, m) => <Cell key={m} fill={v > 1.15 ? CLAY : v < 0.75 ? TEAL : GOLD} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
            <div style={{ overflowX: "auto", marginTop: 16 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead><tr style={{ background: INK, color: "#F7F1E8" }}>{["Month", "Observed (avg)", "CMA trend (avg)", "Mean ratio (raw)", "Normalized index", "Interpretation"].map(h => <th key={h} style={{ padding: "8px 9px", textAlign: "left" }}>{h}</th>)}</tr></thead>
                <tbody>{MONTH_NAMES.map((mn, m) => {
                  const obs = rows.filter(r => r.month === m);
                  const avgObs = obs.reduce((a, r) => a + r.inflow, 0) / obs.length;
                  const cmas = obs.map(r => seasonal.cma[r.idx]).filter(Boolean) as number[];
                  const avgCma = cmas.length ? cmas.reduce((a, b) => a + b, 0) / cmas.length : 0;
                  const idx = seasonal.indices[m];
                  return <tr key={m} style={{ borderTop: "1px solid #EFE4CE", background: "#fff" }}>
                    <td style={{ padding: "7px 9px", fontWeight: 800 }}>{mn}</td><td style={{ padding: "7px 9px" }}>{avgObs.toFixed(1)}</td><td style={{ padding: "7px 9px" }}>{avgCma ? avgCma.toFixed(1) : "—"}</td>
                    <td style={{ padding: "7px 9px" }}>{seasonal.rawIndices[m].toFixed(3)}</td>
                    <td style={{ padding: "7px 9px", fontWeight: 800, color: idx > 1.15 ? CLAY : idx < 0.75 ? TEAL : INK }}>{idx.toFixed(3)}</td>
                    <td style={{ padding: "7px 9px" }}>{idx > 1.3 ? "Peak inflow — spillway / turbine priority" : idx > 1.05 ? "Above-average inflow" : idx < 0.6 ? "Lean season — conservation drafting" : idx < 0.85 ? "Below-average inflow" : "Near-average month"}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
            <div style={{ marginTop: 12 }}><Note><b>Formula:</b> Seasonal Index<sub>m</sub> = mean(Observed<sub>m</sub> ÷ CMA<sub>m</sub>) ÷ mean(all 12 raw indices). Deseasonalized inflow = Observed ÷ Index<sub>m</sub> — that series is what the trend &amp; SARIMA layers model.</Note></div>
          </section>
        )}

        {tab === "sarima" && (<>
          <section style={card}>
            <PanelTitle icon={<FlaskConical size={18} />} title="SARIMA forecast lab" sub="Seasonal ARIMA(p,d,q)(P,D,Q)₁₂ on monthly inflow. Backtest = rolling-origin: trained on Jan 2016–Dec 2024, scored on the last 12 months — honest out-of-sample error, not in-sample fit." />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginBottom: 14 }}>
              <div><div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: "#8A7A63" }}>MODEL ORDER</div>
                <select value={specIdx} onChange={e => setSpecIdx(+e.target.value)} style={{ ...selStyle, marginTop: 4 }}>{SARIMA_SPECS.map((s, i) => <option key={i} value={i}>{s.label}</option>)}</select></div>
              <div><div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: "#8A7A63" }}>HORIZON: {horizon} MONTHS</div>
                <input type="range" min={3} max={24} value={horizon} onChange={e => setHorizon(+e.target.value)} style={{ width: 180, accentColor: GOLD, marginTop: 10 }} /></div>
              <button style={btnStyle} onClick={async () => { await saveRun.mutateAsync({ reservoirId: resId, modelSpec: spec.label, horizon, rmse: bt.rmse, mae: bt.mae, mape: bt.mape, droughtScore: drought.score, notes: `Saved from SARIMA Lab · ${res.name}` }); alert("Forecast run saved ✓ — see Report tab history"); }}><Save size={15} /> Save this run</button>
            </div>
            <p style={{ fontSize: 13.5, color: "#6B5D4A", background: "#fff", border: "1px solid #E3D5BE", borderRadius: 10, padding: "10px 14px" }}><b style={{ color: INK }}>{spec.label}</b> — {spec.desc} φ (AR persistence) = {spec.phi}. Forecast = trend extrapolation × seasonal index + φ<sup>h</sup> × last residual, with σ√h confidence widening.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, margin: "12px 0" }}>
              <Kpi label="Backtest RMSE" value={`${bt.rmse}`} sub="m³/s · lower is better" />
              <Kpi label="Backtest MAE" value={`${bt.mae}`} sub="m³/s average error" />
              <Kpi label="Backtest MAPE" value={`${bt.mape}%`} sub="mean abs % error (12-mo holdout)" accent={bt.mape < 12 ? TEAL : bt.mape < 20 ? GOLD : CLAY} />
              <Kpi label="Confidence" value={`${conf}%`} sub="derived from holdout MAPE" accent={TEAL} />
            </div>
            <ResponsiveContainer width="100%" height={340}>
              <ComposedChart data={[...rows.slice(-24).map(r => ({ label: r.date, actual: r.inflow, fc: null as number | null, lo: null as number | null, hi: null as number | null })), ...forecast.map(f => ({ label: f.date, actual: null as number | null, fc: f.forecast, lo: f.lo95, hi: f.hi95 }))]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={4} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend />
                <Area dataKey="hi" name="95% upper" stroke="none" fill="#C98B4A" fillOpacity={0.13} />
                <Area dataKey="lo" name="95% lower" stroke="none" fill="#F7F1E8" fillOpacity={0.92} />
                <Line type="monotone" dataKey="actual" name="Observed" stroke={TEAL} strokeWidth={2.4} dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="fc" name="SARIMA forecast" stroke={GOLD} strokeWidth={2.6} strokeDasharray="6 3" dot={false} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
            <h4 style={{ ...serif, fontSize: 17, margin: "18px 0 8px" }}>Out-of-sample backtest — predicted vs actual (last 12 months)</h4>
            <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead><tr style={{ background: INK, color: "#F7F1E8" }}>{["Month", "Actual", "Predicted", "Error", "|Error| %"].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "left" }}>{h}</th>)}</tr></thead>
              <tbody>{bt.rows.map(r => <tr key={r.date} style={{ borderTop: "1px solid #EFE4CE", background: "#fff" }}><td style={{ padding: "7px 10px", fontWeight: 700 }}>{r.date}</td><td style={{ padding: "7px 10px" }}>{r.actual}</td><td style={{ padding: "7px 10px" }}>{r.predicted}</td><td style={{ padding: "7px 10px", color: r.error > 0 ? CLAY : TEAL, fontWeight: 700 }}>{r.error > 0 ? "+" : ""}{r.error}</td><td style={{ padding: "7px 10px" }}>{(Math.abs(r.error) / r.actual * 100).toFixed(1)}%</td></tr>)}</tbody>
            </table></div>
            <div style={{ marginTop: 12 }}><Note><b>Viva tip:</b> If asked “why SARIMA?” — because monthly inflow is non-stationary with period-12 seasonality. Differencing (d, D) removes trend/seasonal unit roots; AR/MA terms capture short-run memory of anomalies. Always report holdout MAPE, never in-sample R².</Note></div>
          </section>
        </>)}

        {tab === "drivers" && (<DriversTab rows={rows} resId={resId} />)}

        {tab === "drought" && (
          <section style={card}>
            <PanelTitle icon={<Gauge size={18} />} title="Drought risk scoring" sub="Composite of forecast deficit vs the historical 25th-percentile inflow, soil-moisture percentile, and trailing 12-month rainfall deficit. Every point is explained — no black box." />
            <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ textAlign: "center", minWidth: 180 }}>
                <svg width="190" height="115" viewBox="0 0 190 115">
                  <path d="M 15 105 A 80 80 0 0 1 175 105" fill="none" stroke="#EDE2CC" strokeWidth="16" strokeLinecap="round" />
                  <path d="M 15 105 A 80 80 0 0 1 175 105" fill="none" stroke={drought.color} strokeWidth="16" strokeLinecap="round" strokeDasharray={`${(drought.score / 100) * 251} 251`} />
                  <text x="95" y="92" textAnchor="middle" style={{ fontSize: 34, fontWeight: 800, fill: INK, fontFamily: "Fraunces, serif" }}>{drought.score}</text>
                  <text x="95" y="108" textAnchor="middle" style={{ fontSize: 11, fill: "#8A7A63" }}>out of 100</text>
                </svg>
                <div style={{ fontWeight: 800, color: drought.color, fontSize: 16 }}>{drought.level}</div>
              </div>
              <div style={{ flex: 1, minWidth: 280 }}>
                {drought.components.map(c => (
                  <div key={c.label} style={{ marginBottom: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 800 }}><span>{c.label}</span><span style={{ color: drought.color }}>{c.value} / {c.max}</span></div>
                    <div style={{ height: 10, background: "#EDE2CC", borderRadius: 99, marginTop: 5 }}><div style={{ width: `${(c.value / c.max) * 100}%`, height: 10, borderRadius: 99, background: drought.color }} /></div>
                    <div style={{ fontSize: 12.5, color: "#6B5D4A", marginTop: 4 }}>{c.note}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginTop: 8 }}>
              <Kpi label="Historical P25 inflow" value={`${drought.p25} m³/s`} sub="Dry-year threshold (25th percentile)" />
              <Kpi label="Next-6m forecast mean" value={`${drought.forecastMean6} m³/s`} sub={drought.deficitPct > 0 ? `${drought.deficitPct}% BELOW P25 — deficit risk` : `${Math.abs(drought.deficitPct)}% above P25 — buffer OK`} accent={drought.deficitPct > 0 ? CLAY : TEAL} />
              <Kpi label="Soil moisture percentile" value={`${drought.soilPctile}th`} sub="of the 10-year record" />
            </div>
            <div style={{ marginTop: 14 }}><Note><b>Decision rule for operators:</b> Score ≥ 50 → pre-position conservation drafting &amp; notify irrigation offtake. Score ≥ 70 → drought protocol: restrict releases, prioritise drinking water, brief district administration. The score recomputes live when you change reservoir, model, or horizon.</Note></div>
          </section>
        )}

        {tab === "scenarios" && (<>
          <section style={card}>
            <PanelTitle icon={<Sparkles size={18} />} title="Scenario simulator — what-if the monsoon fails?" sub="Shock the drivers and watch inflow + drought risk respond. Drivers decay over the horizon (a failed monsoon hurts most in months 1–6). Save scenarios to compare later." />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16 }}>
              {([["rainfall", "Rainfall shock", CloudRain, -60, 60], ["snowpack", "Snowpack shock", Snowflake, -60, 60], ["soil", "Soil-moisture shock", Sprout, -40, 40]] as const).map(([k, label, Icon, mn, mx]) => (
                <div key={k} style={{ background: "#fff", border: "1px solid #E3D5BE", borderRadius: 12, padding: 14 }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 800, fontSize: 13 }}><Icon size={16} color={GOLD} />{label}</div>
                  <div style={{ ...serif, fontSize: 28, fontWeight: 800, color: (shocks as Record<string, number>)[k] < 0 ? CLAY : TEAL, margin: "6px 0" }}>{(shocks as Record<string, number>)[k] > 0 ? "+" : ""}{(shocks as Record<string, number>)[k]}%</div>
                  <input type="range" min={mn} max={mx} value={(shocks as Record<string, number>)[k]} onChange={e => setShocks(s => ({ ...s, [k]: +e.target.value }))} style={{ width: "100%", accentColor: GOLD }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#8A7A63" }}><span>{mn}%</span><span>0</span><span>+{mx}%</span></div>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginTop: 16 }}>
              <Kpi label="Next-month inflow (scenario)" value={`${scenForecast[0]?.forecast} m³/s`} sub={`vs baseline ${nextFc?.forecast} m³/s`} accent={inflowChange < 0 ? CLAY : TEAL} />
              <Kpi label="Inflow change" value={`${inflowChange > 0 ? "+" : ""}${inflowChange}%`} sub="next month vs baseline SARIMA" accent={inflowChange < 0 ? CLAY : TEAL} />
              <Kpi label="Drought score (scenario)" value={`${scenDrought.score}/100`} sub={`${scenDrought.level} (baseline ${drought.score})`} accent={scenDrought.color} />
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={forecast.map((f, i) => ({ label: f.date, base: f.forecast, scen: scenForecast[i]?.forecast }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend />
                <Line type="monotone" dataKey="base" name="Baseline forecast" stroke={TEAL} strokeWidth={2.4} dot={false} />
                <Line type="monotone" dataKey="scen" name="Scenario forecast" stroke={CLAY} strokeWidth={2.6} strokeDasharray="6 3" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
              <button style={ghostBtn} onClick={() => setShocks({ rainfall: -30, snowpack: -20, soil: -15 })}>Preset: Weak monsoon −30%</button>
              <button style={ghostBtn} onClick={() => setShocks({ rainfall: 25, snowpack: 10, soil: 10 })}>Preset: Wet year +25%</button>
              <button style={ghostBtn} onClick={() => setShocks({ rainfall: 0, snowpack: 0, soil: 0 })}>Reset baseline</button>
              <input value={scenarioName} onChange={e => setScenarioName(e.target.value)} placeholder="Scenario name e.g. 2019-repeat" style={{ ...selStyle, flex: 1, minWidth: 180 }} />
              <button style={btnStyle} onClick={async () => { await saveScen.mutateAsync({ name: scenarioName || `Scenario ${res.name}`, reservoirId: resId, rainfallShock: shocks.rainfall, snowpackShock: shocks.snowpack, soilShock: shocks.soil, resultInflowChange: inflowChange, droughtScore: scenDrought.score }); setScenarioName(""); alert("Scenario saved ✓"); }}><Save size={15} /> Save scenario</button>
            </div>
          </section>
          <section style={card}>
            <PanelTitle icon={<Save size={18} />} title="Saved scenarios" sub="Persisted in the database — reload-safe." />
            {(scenQ.data?.length ?? 0) === 0 ? <p style={{ color: "#8A7A63", fontSize: 13.5 }}>No saved scenarios yet. Shock the drivers above and press “Save scenario”.</p> :
              <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead><tr style={{ background: INK, color: "#F7F1E8" }}>{["Name", "Reservoir", "Rain %", "Snow %", "Soil %", "Inflow Δ", "Drought", ""].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "left" }}>{h}</th>)}</tr></thead>
                <tbody>{scenQ.data!.map(s => <tr key={s.id} style={{ borderTop: "1px solid #EFE4CE", background: "#fff" }}>
                  <td style={{ padding: "7px 10px", fontWeight: 700 }}>{s.name}</td><td style={{ padding: "7px 10px" }}>{s.reservoirId}</td>
                  <td style={{ padding: "7px 10px" }}>{s.rainfallShock}</td><td style={{ padding: "7px 10px" }}>{s.snowpackShock}</td><td style={{ padding: "7px 10px" }}>{s.soilShock}</td>
                  <td style={{ padding: "7px 10px", fontWeight: 800, color: (s.resultInflowChange ?? 0) < 0 ? CLAY : TEAL }}>{s.resultInflowChange != null ? `${s.resultInflowChange}%` : "—"}</td>
                  <td style={{ padding: "7px 10px" }}>{s.droughtScore ?? "—"}</td>
                  <td style={{ padding: "7px 10px" }}><button onClick={() => delScen.mutate({ id: s.id })} style={{ background: "none", border: "none", color: CLAY, cursor: "pointer" }}><Trash2 size={16} /></button></td>
                </tr>)}</tbody></table></div>}
          </section>
        </>)}


        {tab === "arena" && (<ArenaTab rows={rows} indices={seasonal.indices} specIdx={specIdx} setSpecIdx={setSpecIdx} />)}
        {tab === "diagnostics" && (<DiagnosticsTab rows={rows} indices={seasonal.indices} />)}
        {tab === "montecarlo" && (<MonteCarloTab rows={rows} indices={seasonal.indices} spec={spec} horizon={horizon} />)}
        {tab === "spi" && (<SpiTab rows={rows} />)}
        {tab === "energy" && (<EnergyTab rows={rows} forecast={forecast} resId={resId} resName={res.name} />)}
        {tab === "portfolio" && (<PortfolioTab spec={spec} resId={resId} drought={drought} nextFc={nextFc} />)}

        {tab === "report" && (<>
          <section style={card} id="print-report">
            <PanelTitle icon={<FileText size={18} />} title="Placement-ready report" sub="Print or save as PDF (browser print) — methodology, model, results and viva kit in one page." />
            <button style={btnStyle} onClick={() => window.print()}><Printer size={15} /> Print / Save as PDF</button>
            <h3 style={{ ...serif, fontSize: 24, margin: "18px 0 4px" }}>Seasonal Inflow Forecasting &amp; Drought Risk — {res.name}</h3>
            <p style={{ fontSize: 13.5, color: "#6B5D4A" }}>Dataset: 120 months (Jan 2016–Dec 2025) · Inflow (m³/s), rainfall (mm), snowpack SWE (mm), soil moisture (%) · Sample feed modelled on IMD/CWC patterns.</p>
            <h4 style={{ ...serif, fontSize: 18, margin: "16px 0 6px" }}>1 · Methodology</h4>
            <p style={{ fontSize: 14, lineHeight: 1.75 }}>Trend is isolated with a 2×12 centered moving average. Seasonal indices use the <b>ratio-to-moving-average</b> method and are normalized to mean 1.00. The deseasonalized series feeds a <b>SARIMA(p,d,q)(P,D,Q)₁₂</b> model; forecasts re-apply the seasonal index and carry an AR-persistent residual with σ√h confidence intervals. Accuracy is reported from a <b>rolling-origin backtest</b> (train ≤ Dec 2024, test 2025).</p>
            <h4 style={{ ...serif, fontSize: 18, margin: "16px 0 6px" }}>2 · Key results ({res.name})</h4>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
              <Kpi label="Model" value={spec.label} sub={spec.desc} />
              <Kpi label="Backtest MAPE" value={`${bt.mape}%`} sub={`RMSE ${bt.rmse} · MAE ${bt.mae} m³/s`} />
              <Kpi label="Next-month forecast" value={`${nextFc?.forecast} m³/s`} sub={`${nextFc?.date} · 80% CI ${nextFc?.lo80}–${nextFc?.hi80}`} />
              <Kpi label="Drought score" value={`${drought.score}/100`} sub={drought.level} accent={drought.color} />
            </div>
            <h4 style={{ ...serif, fontSize: 18, margin: "16px 0 6px" }}>3 · Seasonal indices (normalized)</h4>
            <p style={{ fontSize: 14 }}>{MONTH_NAMES.map((m, i) => `${m}: ${seasonal.indices[i].toFixed(2)}`).join(" · ")}</p>
            <h4 style={{ ...serif, fontSize: 18, margin: "16px 0 6px" }}>4 · Viva Q&amp;A — be ready</h4>
            <div style={{ display: "grid", gap: 8, fontSize: 14, lineHeight: 1.7 }}>
              {[
                ["Why a 2×12 moving average?", "12 is even, so a single 12-month MA sits between months. Averaging two adjacent 12-month MAs centers it on the actual month — that is the 2×12 CMA used for the ratio method."],
                ["Why normalize seasonal indices?", "Raw ratio averages rarely sum to 12. Dividing each by their mean forces the 12 indices to average exactly 1.00, so deseasonalizing and re-seasonalizing preserves the annual total."],
                ["What do d and D do?", "d = ordinary differencing (removes trend unit root), D = seasonal differencing at lag 12 (removes seasonal unit root). Together they stationarize the series so AR/MA terms are valid."],
                ["How do you validate?", "Rolling-origin backtest: fit on data up to Dec 2024, predict 2025, report RMSE/MAE/MAPE. Never judge a forecast by in-sample fit."],
                ["How is drought risk scored?", "Transparent composite: forecast deficit vs historical P25 inflow (45 pts) + soil-moisture percentile (30 pts) + trailing rainfall deficit (25 pts). Every component is shown with its evidence."],
                ["Limitations & next steps?", "Sample feed; production version ingests IMD rainfall, CWC inflow and satellite snowpack (Sentinel/MODIS) via the Data API hook, then SARIMAX with exogenous rainfall/soil-moisture regressors."],
              ].map(([q, a]) => <div key={q} style={{ background: "#fff", border: "1px solid #E3D5BE", borderRadius: 10, padding: "10px 14px" }}><b>{q}</b><br /><span style={{ color: "#6B5D4A" }}>{a}</span></div>)}
            </div>
            <h4 style={{ ...serif, fontSize: 18, margin: "16px 0 6px" }}>5 · Live-data &amp; scheduling hooks (product roadmap)</h4>
            <p style={{ fontSize: 14, lineHeight: 1.75 }}>Production connectors: <b>IMD</b> district rainfall, <b>CWC</b> reservoir inflow/storage, <b>Open-Meteo</b> forecast rainfall &amp; snow depth — refresh via the scheduled job endpoint (<code>hydro.scheduledRefresh</code>) which already persists run heartbeats. Sellable tiers: Student (sample data, exports), Operator (live feeds, scheduled forecasts, alerts), Utility (multi-reservoir portfolio, API access).</p>
          </section>
          <section style={card}>
            <PanelTitle icon={<Database size={18} />} title="Saved forecast-run history" sub="Every “Save forecast run” across Overview & SARIMA Lab lands here (database-persisted)." />
            {(runsQ.data?.length ?? 0) === 0 ? <p style={{ color: "#8A7A63", fontSize: 13.5 }}>No runs saved yet — go to the SARIMA Lab, tune the model, and press “Save this run”.</p> :
              <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead><tr style={{ background: INK, color: "#F7F1E8" }}>{["When", "Reservoir", "Model", "Horizon", "RMSE", "MAE", "MAPE %", "Drought"].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "left" }}>{h}</th>)}</tr></thead>
                <tbody>{runsQ.data!.map(r => <tr key={r.id} style={{ borderTop: "1px solid #EFE4CE", background: "#fff" }}>
                  <td style={{ padding: "7px 10px" }}>{new Date(r.createdAt).toLocaleString()}</td><td style={{ padding: "7px 10px" }}>{r.reservoirId}</td>
                  <td style={{ padding: "7px 10px", fontWeight: 700 }}>{r.modelSpec}</td><td style={{ padding: "7px 10px" }}>{r.horizon}m</td>
                  <td style={{ padding: "7px 10px" }}>{r.rmse ?? "—"}</td><td style={{ padding: "7px 10px" }}>{r.mae ?? "—"}</td><td style={{ padding: "7px 10px" }}>{r.mape ?? "—"}</td><td style={{ padding: "7px 10px" }}>{r.droughtScore ?? "—"}</td>
                </tr>)}</tbody></table></div>}
          </section>
        </>)}
      </main>

      <footer style={{ background: "#1E1915", color: "#CBB99B", padding: "22px 16px", textAlign: "center", fontSize: 13 }}>
        <div style={{ ...serif, fontSize: 18, color: "#F7F1E8" }}>Hydro<span style={{ color: GOLD }}>Flow</span> — Time-Series Analysis Project</div>
        <p style={{ margin: "6px auto 0", maxWidth: 720 }}>Moving averages · Ratio-to-moving-average seasonal indices · SARIMA forecasting · Drought risk scoring. Built for hydro operators, analysts and placement demos. Sample hydrological data — connect IMD/CWC/Open-Meteo for live feeds.</p>
      </footer>
    </div>
  );
}

// ── Trend tab ───────────────────────────────────────────────────────────────
function TrendTab({ rows, maWindow, setMaWindow, resName }: { rows: MonthRow[]; maWindow: number; setMaWindow: (n: number) => void; resName: string }) {
  const data = useMemo(() => {
    const vals = rows.map(r => r.inflow);
    const sma = simpleMA(vals, maWindow);
    const cma = centeredMA(vals, 12);
    const s12 = simpleMA(vals, 12);
    return rows.map((r, i) => ({ label: r.date, inflow: r.inflow, sma: sma[i], cma: cma[i], ma12: s12[i], resid: cma[i] ? +(r.inflow - (cma[i] as number)).toFixed(1) : null }));
  }, [rows, maWindow]);
  const anomalies = data.filter(d => d.resid !== null && Math.abs(d.resid) > 55);
  return (<>
    <section style={card}>
      <PanelTitle icon={<TrendingUp size={18} />} title="Trend analysis — moving averages" sub="Simple MA smooths noise; the 2×12 centered MA is the trend used by the ratio method. Residual (observed − trend) flags anomalies." />
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1, color: "#8A7A63" }}>SMOOTHING WINDOW</span>
        {[3, 6, 12, 24].map(w => <button key={w} onClick={() => setMaWindow(w)} style={{ ...ghostBtn, background: maWindow === w ? GOLD : "transparent", color: maWindow === w ? "#fff" : INK, borderColor: maWindow === w ? GOLD : "#C9B48C" }}>{w}-month MA</button>)}
      </div>
      <ResponsiveContainer width="100%" height={340}>
        <ComposedChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={7} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend />
          <Line type="monotone" dataKey="inflow" name="Observed inflow" stroke={INK} strokeWidth={1.6} dot={false} />
          <Line type="monotone" dataKey="sma" name={`${maWindow}-mo moving average`} stroke={GOLD} strokeWidth={2.6} dot={false} connectNulls={false} />
          <Line type="monotone" dataKey="cma" name="2×12 centered MA (trend)" stroke={CLAY} strokeWidth={2.2} strokeDasharray="5 3" dot={false} connectNulls={false} />
          {maWindow !== 12 && <Line type="monotone" dataKey="ma12" name="12-mo MA" stroke={TEAL} strokeWidth={1.8} dot={false} connectNulls={false} />}
        </ComposedChart>
      </ResponsiveContainer>
      <div style={{ marginTop: 12 }}><Note><b>Reading the chart:</b> where the gold MA flattens, trend is stable; where it climbs steadily (post-2021 for most reservoirs), the catchment is wetting. The clay dashed 2×12 CMA is the exact trend series the seasonal-index method divides by.</Note></div>
    </section>
    <section style={card}>
      <PanelTitle icon={<AlertTriangle size={18} />} title="Anomaly watchlist" sub="Months where observed inflow deviates from trend by more than 55 m³/s — drought dips and flood spikes." />
      {anomalies.length === 0 ? <p style={{ fontSize: 13.5, color: "#6B5D4A" }}>No extreme anomalies at this threshold for {resName}.</p> :
        <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ background: INK, color: "#F7F1E8" }}>{["Month", "Observed", "Trend (CMA)", "Residual", "Signal"].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "left" }}>{h}</th>)}</tr></thead>
          <tbody>{anomalies.map(d => <tr key={d.label} style={{ borderTop: "1px solid #EFE4CE", background: "#fff" }}>
            <td style={{ padding: "7px 10px", fontWeight: 700 }}>{d.label}</td><td style={{ padding: "7px 10px" }}>{d.inflow}</td><td style={{ padding: "7px 10px" }}>{d.cma}</td>
            <td style={{ padding: "7px 10px", fontWeight: 800, color: (d.resid ?? 0) < 0 ? CLAY : TEAL }}>{d.resid}</td>
            <td style={{ padding: "7px 10px" }}>{(d.resid ?? 0) < 0 ? "⚠ Below-trend — drought stress" : "▲ Above-trend — flood pulse"}</td>
          </tr>)}</tbody></table></div>}
    </section>
  </>);
}

// ── Drivers tab ─────────────────────────────────────────────────────────────
function DriversTab({ rows, resId }: { rows: MonthRow[]; resId: string }) {
  const lags = useMemo(() => ({
    rainfall: lagCorrelation(rows, "rainfall", 3),
    snowpack: lagCorrelation(rows, "snowpack", 3),
    soil: lagCorrelation(rows, "soil", 3),
  }), [rows]);
  const best = (arr: { lag: number; r: number }[]) => arr.reduce((a, b) => (Math.abs(b.r) > Math.abs(a.r) ? b : a), arr[0]);
  const chartData = rows.map(r => ({ label: r.date, inflow: r.inflow, rainfall: r.rainfall, snowpack: r.snowpack, soil: r.soil }));
  return (<>
    <section style={card}>
      <PanelTitle icon={<CloudRain size={18} />} title="Multivariate driver analysis" sub="Pearson correlation between each driver and inflow, at lags 0–3 months. The peak lag is the catchment's response time — the single most useful number for operators." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12, marginBottom: 14 }}>
        {(Object.keys(lags) as ("rainfall" | "snowpack" | "soil")[]).map(k => {
          const b = best(lags[k]);
          const meta = { rainfall: { l: "Rainfall → inflow", icon: <CloudRain size={16} /> }, snowpack: { l: "Snowpack → inflow", icon: <Snowflake size={16} /> }, soil: { l: "Soil moisture → inflow", icon: <Sprout size={16} /> } }[k];
          return <div key={k} style={{ background: "#fff", border: "1px solid #E3D5BE", borderRadius: 12, padding: 14 }}>
            <div style={{ display: "flex", gap: 6, fontWeight: 800, fontSize: 13, color: GOLD }}>{meta.icon}{meta.l}</div>
            <div style={{ ...serif, fontSize: 30, fontWeight: 800, marginTop: 4 }}>r = {b.r.toFixed(2)}</div>
            <div style={{ fontSize: 12.5, color: "#6B5D4A" }}>strongest at lag {b.lag} month{b.lag === 1 ? "" : "s"} · {Math.abs(b.r) > 0.7 ? "strong" : Math.abs(b.r) > 0.45 ? "moderate" : "weak"} relationship</div>
            <div style={{ fontSize: 12.5, marginTop: 8 }}>{lags[k].map(x => <div key={x.lag} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", borderTop: "1px solid #F3EAD3" }}><span>Lag {x.lag}</span><b style={{ color: x.lag === b.lag ? CLAY : INK }}>{x.r.toFixed(3)}{x.lag === b.lag ? " ★" : ""}</b></div>)}</div>
          </div>;
        })}
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={9} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend />
          <Line type="monotone" dataKey="inflow" name="Inflow m³/s" stroke={INK} strokeWidth={2.2} dot={false} />
          <Line type="monotone" dataKey="rainfall" name="Rainfall mm" stroke={TEAL} strokeWidth={1.8} dot={false} />
          <Line type="monotone" dataKey="snowpack" name="Snowpack mm SWE" stroke={GOLD} strokeWidth={1.8} dot={false} />
          <Line type="monotone" dataKey="soil" name="Soil moisture %" stroke={CLAY} strokeWidth={1.8} dot={false} />
        </LineChart>
      </ResponsiveContainer>
      <div style={{ marginTop: 12 }}><Note><b>How to say it in the viva:</b> “{resId === "koyna" ? "Koyna has no snowpack — rainfall at lag 0–1 dominates, which is why monsoon failure hits within weeks." : "Snowpack peaks 2 months before inflow peaks (melt lag), rainfall leads by ~1 month. Soil moisture is the integrator — it converts both into baseflow."}” Next step: SARIMAX with these drivers as exogenous regressors.</Note></div>
    </section>
  </>);
}


// ── Model Arena ─────────────────────────────────────────────────────────────
function ArenaTab({ rows, indices, specIdx, setSpecIdx }: { rows: MonthRow[]; indices: number[]; specIdx: number; setSpecIdx: (n: number) => void }) {
  const models = useMemo(() => modelComparison(rows, indices), [rows, indices]);
  const best = models[0];
  return (<section style={card}>
    <PanelTitle icon={<Trophy size={18} />} title="Model Arena — let the data pick the winner" sub="Every SARIMA order, Holt-Winters ETS and the seasonal-naive benchmark, scored on the same rolling-origin backtest (train ≤ Dec 2024 → test 2025). Ranked by MAPE. Click a row to load that model everywhere." />
    <div style={{ background: "#241F1B", color: "#F3E9D7", borderRadius: 12, padding: "12px 16px", fontSize: 14, marginBottom: 14 }}>🏆 Champion: <b style={{ color: GOLD }}>{best.name}</b> — MAPE {best.mape}% · RMSE {best.rmse} m³/s · AIC {best.aic}. Beating the seasonal-naive benchmark is the minimum bar for claiming skill.</div>
    <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
      <thead><tr style={{ background: INK, color: "#F7F1E8" }}>{["Rank", "Model", "Type", "RMSE", "MAE", "MAPE %", "AIC", "BIC", "Params k", ""].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "left" }}>{h}</th>)}</tr></thead>
      <tbody>{models.map((m, i) => {
        const sIdx = SARIMA_SPECS.findIndex(x => x.label === m.name);
        return <tr key={m.name} onClick={() => sIdx >= 0 && setSpecIdx(sIdx)} style={{ borderTop: "1px solid #EFE4CE", background: i === 0 ? "#FBF3DF" : "#fff", cursor: sIdx >= 0 ? "pointer" : "default", fontWeight: i === 0 ? 700 : 400 }}>
          <td style={{ padding: "8px 10px" }}>{i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</td>
          <td style={{ padding: "8px 10px", fontWeight: 700 }}>{m.name}{sIdx === specIdx ? " ● active" : ""}</td><td style={{ padding: "8px 10px" }}>{m.kind}</td>
          <td style={{ padding: "8px 10px" }}>{m.rmse}</td><td style={{ padding: "8px 10px" }}>{m.mae}</td>
          <td style={{ padding: "8px 10px", fontWeight: 800, color: m.mape < 12 ? TEAL : m.mape < 20 ? GOLD : CLAY }}>{m.mape}%</td>
          <td style={{ padding: "8px 10px" }}>{m.aic}</td><td style={{ padding: "8px 10px" }}>{m.bic}</td><td style={{ padding: "8px 10px" }}>{m.k}</td>
          <td style={{ padding: "8px 10px" }}>{sIdx >= 0 ? <button style={{ ...ghostBtn, padding: "5px 10px" }}>Use model</button> : "—"}</td>
        </tr>;
      })}</tbody></table></div>
    <div style={{ marginTop: 12 }}><Note><b>How to defend this table:</b> AIC/BIC penalize complexity (k·ln n), MAPE is scale-free for comparing reservoirs, and the seasonal-naive benchmark proves the model beats “same month last year” — the classic Box-Jenkins honesty test. Lower AIC/BIC = better trade-off of fit vs complexity.</Note></div>
  </section>);
}

// ── Diagnostics ─────────────────────────────────────────────────────────────
function DiagnosticsTab({ rows, indices }: { rows: MonthRow[]; indices: number[] }) {
  const { res, labels } = useMemo(() => residualsOf(rows, indices), [rows, indices]);
  const ac = useMemo(() => acf(res, 24), [res]);
  const lb = useMemo(() => ljungBox(res, 24), [res]);
  const bound = +(1.96 / Math.sqrt(res.length)).toFixed(3);
  const chart = res.map((v, i) => ({ label: labels[i], resid: +v.toFixed(1) }));
  return (<>
    <section style={card}>
      <PanelTitle icon={<Stethoscope size={18} />} title="Residual diagnostics — is the model done learning?" sub="White-noise residuals mean the model has extracted all signal. Correlated residuals mean structure is being missed — the #1 viva trap." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginBottom: 14 }}>
        <Kpi label="Ljung-Box Q (24 lags)" value={`${lb.Q}`} sub={`χ² critical (95%) ≈ ${lb.crit95} · df=${lb.df}`} />
        <Kpi label="p-value" value={`${lb.p}`} sub={lb.p > 0.05 ? "✓ Fail to reject white noise — residuals OK" : "✗ Residuals still correlated — improve model"} accent={lb.p > 0.05 ? TEAL : CLAY} />
        <Kpi label="Residual σ" value={`${Math.sqrt(res.reduce((a, r) => a + r * r, 0) / res.length).toFixed(1)} m³/s`} sub="drives the forecast cone width" />
        <Kpi label="ACF 95% band" value={`±${bound}`} sub="bars outside = significant" />
      </div>
      <h4 style={{ ...serif, fontSize: 17, margin: "6px 0 8px" }}>Residuals over time (observed − trend×seasonal)</h4>
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 10 }} interval={9} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><ReferenceLine y={0} stroke={CLAY} /><Bar dataKey="resid" name="Residual m³/s">{chart.map((d, i) => <Cell key={i} fill={d.resid < 0 ? CLAY : TEAL} />)}</Bar></ComposedChart>
      </ResponsiveContainer>
      <h4 style={{ ...serif, fontSize: 17, margin: "18px 0 8px" }}>ACF & PACF — read the spikes, choose (p,q)</h4>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={ac}><CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="lag" tick={{ fontSize: 11 }} /><YAxis domain={[-0.6, 0.6]} tick={{ fontSize: 11 }} /><Tooltip /><Legend /><ReferenceLine y={0} stroke={INK} /><ReferenceLine y={bound} stroke={CLAY} strokeDasharray="4 3" /><ReferenceLine y={-bound} stroke={CLAY} strokeDasharray="4 3" /><Bar dataKey="acf" name="ACF" fill={GOLD} radius={[4, 4, 0, 0]} /><Line type="monotone" dataKey="pacf" name="PACF" stroke={CLAY} strokeWidth={2.2} dot={false} /></ComposedChart>
      </ResponsiveContainer>
      <div style={{ marginTop: 12 }}><Note><b>Reading rule:</b> ACF tailing off + PACF cutting off after lag p ⇒ AR(p). PACF tailing + ACF cutting after q ⇒ MA(q). A spike at lag 12 ⇒ seasonal terms (P,Q) needed. Ljung-Box p &gt; 0.05 = residuals pass as white noise.</Note></div>
    </section>
  </>);
}

// ── Monte Carlo ─────────────────────────────────────────────────────────────
function MonteCarloTab({ rows, indices, spec, horizon }: { rows: MonthRow[]; indices: number[]; spec: SarimaSpec; horizon: number }) {
  const mc = useMemo(() => monteCarlo(rows, indices, spec, Math.min(24, Math.max(12, horizon)), 600), [rows, indices, spec, horizon]);
  return (<>
    <section style={card}>
      <PanelTitle icon={<Dices size={18} />} title="Monte Carlo risk simulation — 600 futures" sub="Samples AR-persistent residuals 600 times to turn a single forecast line into a probability distribution. Operators don't need a point estimate — they need P(inflow < dry-year threshold)." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginBottom: 14 }}>
        <Kpi label="P(next-6m mean < P25)" value={`${mc.probBelowP25}%`} sub="probability of a dry-half-year regime" accent={mc.probBelowP25 > 40 ? CLAY : mc.probBelowP25 > 20 ? GOLD : TEAL} />
        <Kpi label="P(next-6m < long-run mean)" value={`${mc.probBelowMean}%`} sub="below-average half-year probability" />
        <Kpi label="Simulations" value="600 paths" sub={`horizon ${mc.horizon} months · ${spec.label}`} />
      </div>
      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart data={mc.bands}><CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="date" tick={{ fontSize: 11 }} interval={3} /><YAxis tick={{ fontSize: 11 }} label={{ value: "Inflow m³/s", angle: -90, position: "insideLeft", fontSize: 12 }} /><Tooltip /><Legend />
          <Area dataKey="p90" name="P90 (wet)" stroke="none" fill="#2A7F6F" fillOpacity={0.15} /><Area dataKey="p10" name="P10 (dry)" stroke="none" fill="#F7F1E8" fillOpacity={0.95} />
          <Area dataKey="p75" name="P75" stroke="none" fill="#C98B4A" fillOpacity={0.18} /><Area dataKey="p25" name="P25" stroke="none" fill="#F7F1E8" fillOpacity={0.9} />
          <Line type="monotone" dataKey="p50" name="Median (P50)" stroke={INK} strokeWidth={2.6} dot={false} /><Line type="monotone" dataKey="mean" name="Mean" stroke={CLAY} strokeWidth={1.8} strokeDasharray="5 3" dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <h4 style={{ ...serif, fontSize: 17, margin: "18px 0 8px" }}>Storage outlook under a fixed release policy (release = 92% of mean inflow)</h4>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={mc.storagePaths}><CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={3} /><YAxis domain={[0, 100]} tick={{ fontSize: 11 }} label={{ value: "Storage %", angle: -90, position: "insideLeft", fontSize: 12 }} /><Tooltip /><Legend />
          <Area dataKey="p90" name="P90 storage" stroke="none" fill="#2A7F6F" fillOpacity={0.16} /><Area dataKey="p10" name="P10 storage" stroke="none" fill="#F7F1E8" fillOpacity={0.95} />
          <Line type="monotone" dataKey="p50" name="Median storage" stroke={GOLD} strokeWidth={2.6} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <div style={{ marginTop: 12 }}><Note><b>Decision use:</b> if P10 storage breaches 25% inside the horizon, pre-agree release cuts now — not when the reservoir is already empty. This fan chart is what a utility's risk committee actually signs off.</Note></div>
    </section>
  </>);
}

// ── SPI ─────────────────────────────────────────────────────────────────────
function SpiTab({ rows }: { rows: MonthRow[] }) {
  const [win, setWin] = useState(6);
  const data = useMemo(() => spiSeries(rows, win).slice(-72), [rows, win]);
  const lastSpi = [...data].reverse().find(d => d.spi !== null)?.spi ?? 0;
  const classify = (v: number) => v <= -2 ? ["Extreme drought", CLAY] : v <= -1.5 ? ["Severe drought", CLAY] : v <= -1 ? ["Moderate drought", GOLD] : v >= 2 ? ["Extremely wet", TEAL] : v >= 1 ? ["Moderately wet", TEAL] : ["Near normal", INK];
  const [cls, col] = classify(lastSpi);
  return (<section style={card}>
    <PanelTitle icon={<Target size={18} />} title="SPI — Standardized Precipitation Index" sub="WMO-standard drought metric: trailing rainfall standardized against the same calendar month's climatology. SPI −1.5 ≈ severe, −2.0 ≈ extreme. Compare windows: SPI-3 = agricultural stress, SPI-12 = hydrological drought." />
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
      {[3, 6, 12].map(w => <button key={w} onClick={() => setWin(w)} style={{ ...ghostBtn, background: win === w ? GOLD : "transparent", color: win === w ? "#fff" : INK, borderColor: win === w ? GOLD : "#C9B48C" }}>SPI-{w} month</button>)}
      <span style={{ fontWeight: 800, color: col as string, fontSize: 15 }}>Current: {lastSpi} — {cls}</span>
    </div>
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart data={data}><CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={7} /><YAxis domain={[-3, 3]} tick={{ fontSize: 11 }} /><Tooltip />
        <ReferenceLine y={-1.5} stroke={CLAY} strokeDasharray="5 3" label={{ value: "Severe −1.5", fontSize: 11, fill: CLAY }} /><ReferenceLine y={-1} stroke={GOLD} strokeDasharray="5 3" /><ReferenceLine y={0} stroke={INK} /><ReferenceLine y={1} stroke={TEAL} strokeDasharray="5 3" /><ReferenceLine y={1.5} stroke={TEAL} strokeDasharray="5 3" label={{ value: "Wet +1.5", fontSize: 11, fill: TEAL }} />
        <Area dataKey="spi" name={`SPI-${win}`} stroke={GOLD} fill="#C98B4A" fillOpacity={0.25} strokeWidth={2.2} connectNulls={false} />
      </ComposedChart>
    </ResponsiveContainer>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10, fontSize: 12.5 }}>
      {[["≥ +2.0 Extremely wet", TEAL], ["+1.5 Wet", TEAL], ["−1.0 Moderate drought", GOLD], ["−1.5 Severe drought", CLAY], ["≤ −2.0 Extreme drought", CLAY]].map(([l, c]) => <span key={l as string} style={{ background: "#fff", border: `1px solid ${c}`, color: c as string, borderRadius: 999, padding: "4px 11px", fontWeight: 700 }}>{l}</span>)}
    </div>
    <div style={{ marginTop: 12 }}><Note><b>Why SPI + SARIMA together?</b> SPI tells you meteorological drought <i>now</i>; SARIMA tells you hydrological consequence <i>next</i>. SPI turning down 2–3 months before inflow sags is your early-warning trigger.</Note></div>
  </section>);
}

// ── Energy & Rule Curve ─────────────────────────────────────────────────────
function EnergyTab({ rows, forecast, resId, resName }: { rows: MonthRow[]; forecast: { date: string; forecast: number }[]; resId: string; resName: string }) {
  const [price, setPrice] = useState(4.5);
  const hist = rows.slice(-12).map(r => ({ label: r.date, mw: powerMW(r.inflow, resId), gwh: energyGWh(r.inflow, resId) }));
  const fcE = forecast.slice(0, 12).map(f => ({ label: f.date, mw: powerMW(f.forecast, resId), gwh: energyGWh(f.forecast, resId), rev: +(energyGWh(f.forecast, resId) * price * 10).toFixed(1) }));
  const rule = rows.slice(-36).map(r => ({ label: r.date, storage: r.storage, guide: r.month >= 5 && r.month <= 8 ? 88 : r.month >= 9 && r.month <= 10 ? 80 : r.month >= 2 && r.month <= 4 ? 62 : 52 }));
  const nextRev = fcE[0] ? fcE[0].rev : 0;
  return (<>
    <section style={card}>
      <PanelTitle icon={<Zap size={18} />} title={`Energy translation — ${resName}`} sub="Inflow → power via P = ρgQHη. A forecast in m³/s becomes a revenue number a CFO can approve." />
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1, color: "#8A7A63" }}>TARIFF ₹/kWh</span>
        <input type="range" min={2} max={9} step={0.25} value={price} onChange={e => setPrice(+e.target.value)} style={{ width: 180, accentColor: GOLD }} />
        <b>₹{price.toFixed(2)}</b><span style={{ color: "#6B5D4A", fontSize: 13 }}>≈ ₹{nextRev} lakh next month at forecast inflow</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12, marginBottom: 14 }}>
        <Kpi label="Current output" value={`${hist[hist.length - 1]?.mw} MW`} sub={`${hist[hist.length - 1]?.gwh} GWh this month`} accent={GOLD} />
        <Kpi label="Next-month forecast" value={`${fcE[0]?.mw} MW`} sub={`${fcE[0]?.gwh} GWh · ₹${nextRev} lakh`} accent={TEAL} />
        <Kpi label="12-mo energy (forecast)" value={`${fcE.reduce((a, x) => a + x.gwh, 0).toFixed(0)} GWh`} sub={`₹${fcE.reduce((a, x) => a + x.rev, 0).toFixed(0)} lakh gross`} />
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={fcE}><CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} /><YAxis tick={{ fontSize: 11 }} label={{ value: "MW", angle: -90, position: "insideLeft", fontSize: 12 }} /><Tooltip /><Legend /><Bar dataKey="mw" name="Forecast MW" fill={GOLD} radius={[6, 6, 0, 0]} /></ComposedChart>
      </ResponsiveContainer>
    </section>
    <section style={card}>
      <PanelTitle icon={<Gauge size={18} />} title="Rule curve — are we inside the safe operating band?" sub="Seasonal guide curve (conservation level by month) vs actual storage. Below the curve in monsoon = flood cushion wasted; below it in summer = supply risk." />
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={rule}><CartesianGrid strokeDasharray="3 3" stroke="#E3D5BE" /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval={5} /><YAxis domain={[0, 100]} tick={{ fontSize: 11 }} label={{ value: "Storage %", angle: -90, position: "insideLeft", fontSize: 12 }} /><Tooltip /><Legend />
          <Line type="monotone" dataKey="storage" name="Actual storage %" stroke={TEAL} strokeWidth={2.6} dot={false} /><Line type="monotone" dataKey="guide" name="Guide curve %" stroke={CLAY} strokeWidth={2.2} strokeDasharray="6 3" dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <div style={{ marginTop: 10 }}><Note><b>Operator read:</b> storage tracking below the clay guide curve into the lean season means draft discipline is needed; hugging 90%+ through monsoon means spill risk — pre-release before the peak.</Note></div>
    </section>
  </>);
}

// ── Portfolio & Alerts ──────────────────────────────────────────────────────
function PortfolioTab({ spec, resId, drought, nextFc }: { spec: SarimaSpec; resId: string; drought: { score: number; level: string; color: string }; nextFc?: { forecast: number; date: string } }) {
  const snap = useMemo(() => allReservoirSnapshot(spec), [spec]);
  const alertsQ = trpc.hydro.listAlerts.useQuery(undefined, { refetchInterval: 8000 });
  const saveAlert = trpc.hydro.saveAlert.useMutation();
  const delAlert = trpc.hydro.deleteAlert.useMutation();
  const [metric, setMetric] = useState("drought_score");
  const [threshold, setThreshold] = useState(50);
  const [condition, setCondition] = useState("above");
  const [channel, setChannel] = useState("dashboard");
  const fired = (alertsQ.data ?? []).filter(a => a.reservoirId === resId && ((a.condition === "above" && a.metric === "drought_score" && drought.score >= a.threshold) || (a.condition === "below" && a.metric === "drought_score" && drought.score <= a.threshold)));
  return (<>
    <section style={card}>
      <PanelTitle icon={<Globe2 size={18} />} title="Multi-reservoir portfolio command" sub="All three HydroFlow catchments at once — the view a utility holding company or state grid actually buys." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 14 }}>
        {snap.map(s => <div key={s.res.id} style={{ background: s.res.id === resId ? "#FBF3DF" : "#fff", border: `2px solid ${s.res.id === resId ? GOLD : "#E3D5BE"}`, borderRadius: 14, padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><b style={{ ...serif, fontSize: 19 }}>{s.res.name}</b><span style={{ fontSize: 11, fontWeight: 800, background: s.drought >= 50 ? CLAY : s.drought >= 32 ? GOLD : TEAL, color: "#fff", borderRadius: 999, padding: "3px 10px" }}>Drought {s.drought}</span></div>
          <div style={{ fontSize: 12.5, color: "#6B5D4A" }}>{s.res.river} · {s.res.state} · {s.res.type}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10, fontSize: 13 }}>
            <div style={{ background: "#F7F1E8", borderRadius: 10, padding: 9 }}><div style={{ color: "#8A7A63", fontSize: 11, fontWeight: 800 }}>INFLOW NOW</div><b style={{ fontSize: 17 }}>{s.last.inflow} m³/s</b></div>
            <div style={{ background: "#F7F1E8", borderRadius: 10, padding: 9 }}><div style={{ color: "#8A7A63", fontSize: 11, fontWeight: 800 }}>NEXT MONTH FC</div><b style={{ fontSize: 17, color: GOLD }}>{s.nextForecast} m³/s</b></div>
            <div style={{ background: "#F7F1E8", borderRadius: 10, padding: 9 }}><div style={{ color: "#8A7A63", fontSize: 11, fontWeight: 800 }}>STORAGE</div><b style={{ fontSize: 17 }}>{s.last.storage}%</b></div>
            <div style={{ background: "#F7F1E8", borderRadius: 10, padding: 9 }}><div style={{ color: "#8A7A63", fontSize: 11, fontWeight: 800 }}>10-YR MEAN</div><b style={{ fontSize: 17 }}>{s.mean} m³/s</b></div>
          </div>
          <div style={{ fontSize: 12.5, marginTop: 8, color: "#6B5D4A" }}>{s.droughtLevel} · soil {s.last.soil}% · rain {s.last.rainfall} mm</div>
        </div>)}
      </div>
      <p style={{ fontSize: 13, color: "#6B5D4A", marginTop: 12 }}>Portfolio insight: a utility should never judge drought from one dam. Tehri (snowmelt) fails slowly; Koyna (monsoon-only) fails within one bad July — diversification across catchment types is itself risk management. Next-month forecast here: <b>{nextFc?.forecast} m³/s ({nextFc?.date})</b> for the selected reservoir.</p>
    </section>

    <section style={card}>
      <PanelTitle icon={<Bell size={18} />} title="Alert rules — monitoring that never sleeps" sub="Threshold rules evaluated against the live drought score. Production tier pushes these to email/SMS/webhook on the schedule." />
      {fired.length > 0 && <div style={{ background: "#FBE9E2", border: `1px solid ${CLAY}`, borderRadius: 12, padding: "10px 14px", fontSize: 13.5, marginBottom: 12 }}>🚨 <b>{fired.length} alert(s) firing now</b> for {resId}: drought score {drought.score} crosses your threshold.</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <div><div style={{ fontSize: 11, fontWeight: 800, color: "#8A7A63" }}>METRIC</div><select value={metric} onChange={e => setMetric(e.target.value)} style={{ ...selStyle, marginTop: 4 }}><option value="drought_score">Drought score</option><option value="storage_pct">Storage %</option><option value="inflow_fc">Forecast inflow</option></select></div>
        <div><div style={{ fontSize: 11, fontWeight: 800, color: "#8A7A63" }}>CONDITION</div><select value={condition} onChange={e => setCondition(e.target.value)} style={{ ...selStyle, marginTop: 4 }}><option value="above">rises above</option><option value="below">falls below</option></select></div>
        <div><div style={{ fontSize: 11, fontWeight: 800, color: "#8A7A63" }}>THRESHOLD</div><input type="number" value={threshold} onChange={e => setThreshold(+e.target.value)} style={{ ...selStyle, marginTop: 4, width: 110 }} /></div>
        <div><div style={{ fontSize: 11, fontWeight: 800, color: "#8A7A63" }}>CHANNEL</div><select value={channel} onChange={e => setChannel(e.target.value)} style={{ ...selStyle, marginTop: 4 }}><option>dashboard</option><option>email</option><option>sms</option><option>webhook</option></select></div>
        <button style={btnStyle} onClick={async () => { await saveAlert.mutateAsync({ reservoirId: resId, metric, threshold, condition, channel }); alert("Alert rule saved ✓"); }}><Bell size={15} /> Create alert</button>
      </div>
      <div style={{ marginTop: 14 }}>
        {(alertsQ.data?.length ?? 0) === 0 ? <p style={{ color: "#8A7A63", fontSize: 13.5 }}>No alert rules yet. Try: “Drought score rises above 50” for the selected reservoir.</p> :
          <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ background: INK, color: "#F7F1E8" }}>{["Reservoir", "Metric", "Rule", "Threshold", "Channel", "Status", ""].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "left" }}>{h}</th>)}</tr></thead>
            <tbody>{alertsQ.data!.map(a => <tr key={a.id} style={{ borderTop: "1px solid #EFE4CE", background: "#fff" }}>
              <td style={{ padding: "7px 10px", fontWeight: 700 }}>{a.reservoirId}</td><td style={{ padding: "7px 10px" }}>{a.metric}</td><td style={{ padding: "7px 10px" }}>{a.condition}</td>
              <td style={{ padding: "7px 10px", fontWeight: 800 }}>{a.threshold}</td><td style={{ padding: "7px 10px" }}>{a.channel}</td>
              <td style={{ padding: "7px 10px" }}>{a.reservoirId === resId && a.metric === "drought_score" && ((a.condition === "above" && drought.score >= a.threshold) || (a.condition === "below" && drought.score <= a.threshold)) ? <span style={{ color: CLAY, fontWeight: 800 }}>🚨 FIRING</span> : <span style={{ color: TEAL, fontWeight: 700 }}>Monitoring</span>}</td>
              <td style={{ padding: "7px 10px" }}><button onClick={() => delAlert.mutate({ id: a.id })} style={{ background: "none", border: "none", color: CLAY, cursor: "pointer" }}><Trash2 size={16} /></button></td>
            </tr>)}</tbody></table></div>}
      </div>
    </section>

    <section style={card}>
      <PanelTitle icon={<Building2 size={18} />} title="For companies — HydroFlow commercial tiers" sub="This is the page to show in a placement interview or a sales meeting. Same engine, three depth levels." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 14 }}>
        {[
          { n: "Student / Campus", p: "Free", feats: ["Sample-data workspace (3 reservoirs)", "MA + seasonal indices + SARIMA Lab", "Backtest metrics & diagnostics", "CSV export & placement report"], hot: false },
          { n: "Operator", p: "₹24,999 /dam/mo", feats: ["Live IMD + CWC + Open-Meteo feeds", "Scheduled monthly forecast refresh", "Drought & storage alert rules (email/SMS)", "Monte Carlo risk + rule-curve ops", "Energy & revenue forecasting"], hot: true },
          { n: "Utility Enterprise", p: "Custom", feats: ["Multi-dam portfolio command", "SARIMAX with rainfall/soil regressors", "API + SCADA/webhook integration", "Audit trail & role-based access", "SLA-backed forecast accuracy reporting"], hot: false },
        ].map(t => <div key={t.n} style={{ background: t.hot ? INK : "#fff", color: t.hot ? "#F7F1E8" : INK, border: `2px solid ${t.hot ? GOLD : "#E3D5BE"}`, borderRadius: 16, padding: 18 }}>
          {t.hot && <div style={{ fontSize: 11, fontWeight: 800, color: GOLD, letterSpacing: 1 }}>MOST COMPANIES START HERE</div>}
          <div style={{ ...serif, fontSize: 21, fontWeight: 800, marginTop: 4 }}>{t.n}</div>
          <div style={{ ...serif, fontSize: 26, fontWeight: 800, color: GOLD, margin: "6px 0" }}>{t.p}</div>
          <ul style={{ fontSize: 13.5, lineHeight: 1.9, margin: 0, paddingLeft: 18 }}>{t.feats.map(f => <li key={f}>{f}</li>)}</ul>
        </div>)}
      </div>
      <div style={{ marginTop: 14 }}><Note><b>ROI in one line for the meeting:</b> a 5% better inflow forecast on a 2,600 MW plant is worth crores in avoided spill + peak-price energy — HydroFlow pays for itself the first time it prevents one unnecessary spill or one dry-season shortfall.</Note></div>
    </section>
  </>);
}

