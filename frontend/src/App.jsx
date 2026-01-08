import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  Tooltip,
} from "recharts";

function clampHex(hex) {
  if (!hex) return "#7c3aed";
  const h = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(h)) return h;
  return "#7c3aed";
}
function fmtPct(x) {
  if (x === null || x === undefined || Number.isNaN(Number(x))) return "—";
  return `${(Number(x) * 100).toFixed(2)}%`;
}
function fmtNum(x) {
  if (x === null || x === undefined || Number.isNaN(Number(x))) return "—";
  return Number(x).toFixed(2);
}

function GlassCard({ title, right, children }) {
  return (
    <div className="card">
      <div className="cardHeader">
        <div className="cardTitle">{title}</div>
        {right ? <div className="cardRight">{right}</div> : null}
      </div>
      <div className="cardBody">{children}</div>
    </div>
  );
}

function ThemeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3a9 9 0 1 0 0 18c1.7 0 2.5-.9 2.5-2 0-1-.7-1.6-1.4-2.2-.6-.5-1.1-1-.9-1.8.2-.9 1.1-1.2 2.2-1.2h2.2A4.4 4.4 0 0 0 21 9.2C19.7 5.6 16.2 3 12 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M7.8 10.2h.01" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M10.5 7.8h.01" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M14.2 8.6h.01" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M15.8 12h.01" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

/** Glass tooltip for Recharts */
function GlassTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0]?.payload;
  const date = p?.date ?? label ?? "";
  const close = p?.close;

  return (
    <div className="glassTooltip">
      <div className="gtTitle">{String(date)}</div>
      <div className="gtRow">
        <span className="gtKey">Close</span>
        <span className="gtVal">{Number.isFinite(Number(close)) ? fmtNum(close) : "—"}</span>
      </div>
    </div>
  );
}

/** Custom dropdown (replaces native <select> to avoid white menu) */
function GlassDropdown({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 160 });

  function openMenu() {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const menuW = Math.max(120, r.width);
    let left = r.left;
    let top = r.bottom + 8;

    const margin = 10;
    left = Math.max(margin, Math.min(left, window.innerWidth - menuW - margin));
    top = Math.max(margin, Math.min(top, window.innerHeight - 220 - margin));

    setPos({ top, left, width: menuW });
    setOpen(true);
  }

  useEffect(() => {
    function onDown(e) {
      if (!open) return;
      const menu = document.getElementById("range-menu");
      if (btnRef.current && btnRef.current.contains(e.target)) return;
      if (menu && menu.contains(e.target)) return;
      setOpen(false);
    }
    function onEsc(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) || options[0];

  return (
    <>
      <button
        ref={btnRef}
        className="rangeBtn"
        onClick={() => (open ? setOpen(false) : openMenu())}
        title="Range"
      >
        <span>{current?.label ?? value}</span>
        <span className={`chev ${open ? "chevUp" : ""}`}>▾</span>
      </button>

      {open && (
        <div
          id="range-menu"
          className="rangeMenu"
          style={{ top: pos.top, left: pos.left, width: pos.width }}
        >
          {options.map((o) => {
            const active = o.value === value;
            return (
              <button
                key={o.value}
                className={`rangeItem ${active ? "rangeItemActive" : ""}`}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function computeAnalysisFromRows(rows) {
  const data = (rows || [])
    .filter((r) => r?.date && r?.close !== null && r?.close !== undefined)
    .map((r) => ({
      date: String(r.date).slice(0, 10),
      close: Number(r.close),
    }))
    .filter((d) => Number.isFinite(d.close));

  if (data.length < 5) {
    return {
      chart: [],
      returns: [],
      drawdown: [],
      rollVol: [],
      summary: { text: "Not enough data returned to analyze.", stats: null },
    };
  }

  const windowMA = (arr, w) =>
    arr.map((_, i) => {
      if (i < w - 1) return null;
      const slice = arr.slice(i - w + 1, i + 1);
      return slice.reduce((s, x) => s + x, 0) / w;
    });

  const closes = data.map((d) => d.close);
  const ma20 = windowMA(closes, 20);
  const ma50 = windowMA(closes, 50);

  const chart = data.map((d, i) => ({
    ...d,
    ma20: ma20[i],
    ma50: ma50[i],
  }));

  const returns = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i].close / data[i - 1].close - 1;
    returns.push({ date: data[i].date, ret: r });
  }

  let cum = 1;
  let peak = 1;
  const drawdown = returns.map((r) => {
    cum *= 1 + r.ret;
    peak = Math.max(peak, cum);
    return { date: r.date, dd: cum / peak - 1 };
  });

  const rollVol = returns.map((_, i) => {
    const w = 20;
    if (i < w - 1) return { date: returns[i].date, vol: null };
    const slice = returns.slice(i - w + 1, i + 1).map((x) => x.ret);
    const mean = slice.reduce((s, x) => s + x, 0) / slice.length;
    const v = slice.reduce((s, x) => s + (x - mean) ** 2, 0) / (slice.length - 1);
    const sd = Math.sqrt(v);
    return { date: returns[i].date, vol: sd * Math.sqrt(252) };
  });

  const first = data[0].close;
  const last = data[data.length - 1].close;
  const totalReturn = last / first - 1;

  const avgRet = returns.reduce((s, r) => s + r.ret, 0) / returns.length;
  const sdRet = (() => {
    const m = avgRet;
    const v =
      returns.reduce((s, r) => s + (r.ret - m) ** 2, 0) / Math.max(returns.length - 1, 1);
    return Math.sqrt(v);
  })();
  const annVol = sdRet * Math.sqrt(252);

  const maxDD = Math.min(...drawdown.map((d) => d.dd ?? 0));
  const high = Math.max(...closes);
  const low = Math.min(...closes);

  const lastMA20 = chart[chart.length - 1].ma20;
  const lastMA50 = chart[chart.length - 1].ma50;
  let trend = "Neutral";
  if (Number.isFinite(lastMA20) && Number.isFinite(lastMA50)) {
    trend = lastMA20 > lastMA50 ? "Bullish (MA20 above MA50)" : "Bearish (MA20 below MA50)";
  }

  const text =
    `Trend: ${trend}\n` +
    `Return (selected range): ${fmtPct(totalReturn)}\n` +
    `Annualized volatility (approx): ${fmtPct(annVol)}\n` +
    `Max drawdown: ${fmtPct(maxDD)}\n` +
    `Range high/low: ${fmtNum(high)} / ${fmtNum(low)}\n`;

  return {
    chart,
    returns,
    drawdown,
    rollVol,
    summary: { text, stats: { totalReturn, annVol, maxDD, high, low } },
  };
}

export default function App() {
  const [dark, setDark] = useState(true);
  const [accent, setAccent] = useState("#7c3aed");

  const [countries, setCountries] = useState([]);
  const [query, setQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(null);

  const [symbol, setSymbol] = useState("SPY");
  const [range, setRange] = useState("1y");

  const [rows, setRows] = useState([]);
  const [metrics, setMetrics] = useState(null);

  const [analysisOpen, setAnalysisOpen] = useState(false);

  const [error, setError] = useState(null);

  const [themeOpen, setThemeOpen] = useState(false);
  const [themePos, setThemePos] = useState({ top: 80, left: 80 });
  const themeBtnRef = useRef(null);

  useEffect(() => {
    const sd = localStorage.getItem("gm_dark");
    const sa = localStorage.getItem("gm_accent");
    const ss = localStorage.getItem("gm_symbol");
    if (sd !== null) setDark(sd === "1");
    if (sa) setAccent(clampHex(sa));
    if (ss) setSymbol(ss);
  }, []);

  useEffect(() => localStorage.setItem("gm_dark", dark ? "1" : "0"), [dark]);
  useEffect(() => {
    const h = clampHex(accent);
    setAccent(h);
    localStorage.setItem("gm_accent", h);
  }, [accent]);
  useEffect(() => localStorage.setItem("gm_symbol", symbol), [symbol]);

  const { start, end } = useMemo(() => {
    const now = new Date();
    const end = now.toISOString().slice(0, 10);
    const d = new Date(now);
    if (range === "1m") d.setMonth(d.getMonth() - 1);
    if (range === "6m") d.setMonth(d.getMonth() - 6);
    if (range === "1y") d.setFullYear(d.getFullYear() - 1);
    if (range === "5y") d.setFullYear(d.getFullYear() - 5);
    const start = d.toISOString().slice(0, 10);
    return { start, end };
  }, [range]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter((c) => {
      const s = `${c.country ?? ""} ${c.code ?? ""} ${c.proxy ?? ""}`.toLowerCase();
      return s.includes(q);
    });
  }, [countries, query]);

  async function safeFetchJson(where, url) {
    try {
      setError(null);
      const res = await fetch(url);
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`${where} failed (${res.status}) ${text ? `— ${text}` : ""}`);
      }
      return await res.json();
    } catch (e) {
      setError({ where, url, message: String(e?.message || e) });
      throw e;
    }
  }

  async function loadCountries() {
    try {
      const j = await safeFetchJson("Countries", "/api/countries");
      setCountries(j.countries || []);
      if (!selectedCountry && j.countries?.length) setSelectedCountry(j.countries[0]);
    } catch {
      setCountries([]);
    }
  }

  async function loadPricesAndMetrics(sym) {
    setRows([]);
    setMetrics(null);

    try {
      const pj = await safeFetchJson(
        "Prices",
        `/api/prices?symbol=${encodeURIComponent(sym)}&start=${start}&end=${end}`
      );
      setRows(pj.rows || []);
    } catch {}

    try {
      const mj = await safeFetchJson(
        "Metrics",
        `/api/metrics?symbol=${encodeURIComponent(sym)}&start=${start}&end=${end}`
      );
      setMetrics(mj.metrics || null);
    } catch {}
  }

  useEffect(() => {
    loadCountries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!symbol) return;
    loadPricesAndMetrics(symbol);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, start, end]);

  const analysis = useMemo(() => computeAnalysisFromRows(rows), [rows]);

  function chooseCountry(c) {
    setSelectedCountry(c);
    if (c?.proxy) setSymbol(c.proxy);
  }

  function chooseTicker(t) {
    setSymbol(t);
    setAnalysisOpen(true);
  }

  function openThemePopover() {
    const btn = themeBtnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();

    const popW = 240;
    const popH = 160;
    const margin = 10;

    let left = r.right - popW;
    let top = r.bottom + 10;

    left = Math.max(margin, Math.min(left, window.innerWidth - popW - margin));
    top = Math.max(margin, Math.min(top, window.innerHeight - popH - margin));

    setThemePos({ top, left });
    setThemeOpen(true);
  }

  useEffect(() => {
    function onDocDown(e) {
      if (!themeOpen) return;
      const btn = themeBtnRef.current;
      const pop = document.getElementById("theme-popover");
      if (btn && btn.contains(e.target)) return;
      if (pop && pop.contains(e.target)) return;
      setThemeOpen(false);
    }
    function onEsc(e) {
      if (e.key === "Escape") setThemeOpen(false);
    }
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [themeOpen]);

  const rootStyle = {
    "--accent": accent,
    "--bg1": dark ? "#05070c" : "#f6f7fb",
    "--bg2": dark ? "#0b1020" : "#ffffff",
    "--text": dark ? "rgba(255,255,255,0.92)" : "#111827",
    "--muted": dark ? "rgba(255,255,255,0.65)" : "#6b7280",
    "--card": dark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.65)",
    "--cardBorder": dark ? "rgba(255,255,255,0.12)" : "rgba(17,24,39,0.10)",
    "--shadow": dark ? "0 16px 60px rgba(0,0,0,0.45)" : "0 16px 50px rgba(2,6,23,0.10)",
    "--green": "rgba(34,197,94,0.72)",
    "--greenBorder": "rgba(34,197,94,0.55)",
  };

  const popular = selectedCountry?.popular || [];

  return (
    <div style={rootStyle} className="root">
      <style>{css}</style>
      <div className="bg" />

      {error && (
        <div className="errorBanner">
          <div className="errorTitle">
            {error.where}: {error.message}
          </div>
          <div className="errorUrl">{error.url}</div>
        </div>
      )}

      <div className="topBar">
        <div className="topRow">
          <div className="brand">
            <div className="brandTitle">Global Markets</div>
            <div className="brandSub">
              Country: <b>{selectedCountry?.country || "—"}</b> • Symbol: <b>{symbol}</b> • {start} → {end}
            </div>
          </div>

          <div className="topRightActions">
            {/* Custom dropdown replaces native select */}
            <GlassDropdown
              value={range}
              options={[
                { value: "1m", label: "1M" },
                { value: "6m", label: "6M" },
                { value: "1y", label: "1Y" },
                { value: "5y", label: "5Y" },
              ]}
              onChange={setRange}
            />

            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="btn btnAnalysis"
              onClick={() => setAnalysisOpen(true)}
            >
              Analysis
            </motion.button>

            <button className="chip" onClick={() => setDark((d) => !d)}>
              {dark ? "Dark" : "Light"}
            </button>

            <button
              ref={themeBtnRef}
              className="iconBtn"
              title="Theme"
              onClick={() => (themeOpen ? setThemeOpen(false) : openThemePopover())}
            >
              <ThemeIcon />
            </button>
          </div>
        </div>

        <div className="symbolRow">
          <div className="symbolBox">
            <input
              className="symbolInput"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.trim())}
              placeholder="Type any symbol (e.g., AAPL, RELIANCE.NS, 7203.T)"
            />
          </div>
        </div>
      </div>

      {themeOpen && (
        <div
          id="theme-popover"
          className="themePopoverFixed"
          style={{ top: themePos.top, left: themePos.left }}
        >
          <div className="themeRow">
            <div className="themeLabel">Accent</div>
            <input
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              className="colorPicker"
              title="Accent color"
            />
          </div>

          <div className="themeSwatches">
            {["#7c3aed", "#22c55e", "#06b6d4", "#f97316", "#ef4444", "#eab308"].map((c) => (
              <button
                key={c}
                className="swatch"
                style={{ background: c }}
                onClick={() => setAccent(c)}
                title={c}
              />
            ))}
          </div>

          <div className="themeHint">Press ESC or click outside to close.</div>
        </div>
      )}

      <div className="layout">
        <div className="sidebar">
          <div className="sidebarTop">
            <input
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country / code / proxy"
            />
          </div>

          <div className="list">
            {filteredCountries.map((c) => {
              const active = c.code === selectedCountry?.code;
              return (
                <motion.button
                  key={`${c.code}-${c.proxy}`}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  className={`row ${active ? "rowActive" : ""}`}
                  onClick={() => chooseCountry(c)}
                >
                  <div className="rowTitle">{c.country}</div>
                  <div className="rowSub">
                    {c.code} • proxy: {c.proxy}
                  </div>
                </motion.button>
              );
            })}
          </div>

          <div className="divider" />

          <div className="sectionTitle">Popular stocks in {selectedCountry?.country}</div>
          {popular.length === 0 ? (
            <div className="empty">No popular list configured for this country.</div>
          ) : (
            <div className="chipsWrap">
              {popular.map((t) => (
                <button key={t} className="chip" onClick={() => chooseTicker(t)}>
                  {t}
                </button>
              ))}
              <button className="chip chipSoft" onClick={() => chooseTicker(selectedCountry?.proxy)}>
                Use proxy ({selectedCountry?.proxy})
              </button>
            </div>
          )}
        </div>

        <div className="content">
          <GlassCard title={`${symbol} Price`} right={<span className="muted">{analysis.chart.length} points</span>}>
            <div className="chartWrap">
              {analysis.chart.length === 0 ? (
                <div className="muted">No chart data returned.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analysis.chart}>
                    <CartesianGrid opacity={0.12} />
                    <XAxis dataKey="date" hide />
                    <YAxis domain={["auto", "auto"]} />
                    <Tooltip content={<GlassTooltip />} />
                    <Line type="monotone" dataKey="close" dot={false} stroke="var(--accent)" strokeWidth={2.4} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </GlassCard>

          <GlassCard title="Key Metrics">
            {!metrics || Object.keys(metrics).length === 0 ? (
              <div className="muted">No metrics returned.</div>
            ) : (
              <div className="grid4">
                <div className="kpi">
                  <div className="kpiLabel">CAGR</div>
                  <div className="kpiValue">{fmtPct(metrics.cagr)}</div>
                </div>
                <div className="kpi">
                  <div className="kpiLabel">Volatility</div>
                  <div className="kpiValue">{fmtPct(metrics.volatility)}</div>
                </div>
                <div className="kpi">
                  <div className="kpiLabel">Max Drawdown</div>
                  <div className="kpiValue">{fmtPct(metrics.max_drawdown)}</div>
                </div>
                <div className="kpi">
                  <div className="kpiLabel">Last Close</div>
                  <div className="kpiValue">{fmtNum(metrics.last_close)}</div>
                </div>
              </div>
            )}
          </GlassCard>
        </div>
      </div>

      {analysisOpen && (
        <div className="drawerOverlay" onClick={() => setAnalysisOpen(false)}>
          <motion.div
            className="drawer"
            initial={{ x: 30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawerHeader">
              <div>
                <div className="drawerTitle">Analysis: {symbol}</div>
                <div className="drawerSub">
                  {start} → {end}
                </div>
              </div>
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="btn"
                onClick={() => setAnalysisOpen(false)}
              >
                Close
              </motion.button>
            </div>

            <div className="drawerSection">
              <div className="sectionTitle">Summary</div>
              <div className="muted" style={{ whiteSpace: "pre-line", lineHeight: 1.6 }}>
                {analysis.summary.text}
              </div>
            </div>

            <div className="drawerSection">
              <div className="sectionTitle">Price + Moving Averages (20/50)</div>
              <div className="chartWrapTall">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analysis.chart}>
                    <CartesianGrid opacity={0.12} />
                    <XAxis dataKey="date" hide />
                    <YAxis domain={["auto", "auto"]} />
                    <Tooltip content={<GlassTooltip />} />
                    <Line type="monotone" dataKey="close" dot={false} stroke="var(--accent)" strokeWidth={2.4} />
                    <Line type="monotone" dataKey="ma20" dot={false} stroke="rgba(59,130,246,0.9)" strokeWidth={1.6} />
                    <Line type="monotone" dataKey="ma50" dot={false} stroke="rgba(16,185,129,0.9)" strokeWidth={1.6} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="drawerSection">
              <div className="sectionTitle">Daily Returns (last 120)</div>
              <div className="chartWrapTall">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analysis.returns.slice(-120)}>
                    <CartesianGrid opacity={0.12} />
                    <XAxis dataKey="date" hide />
                    <YAxis tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const v = payload[0]?.value;
                        return (
                          <div className="glassTooltip">
                            <div className="gtTitle">{String(label || "")}</div>
                            <div className="gtRow">
                              <span className="gtKey">Return</span>
                              <span className="gtVal">{fmtPct(v)}</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="ret" fill="var(--accent)" opacity={0.55} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="drawerSection">
              <div className="sectionTitle">Drawdown</div>
              <div className="chartWrapTall">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analysis.drawdown}>
                    <CartesianGrid opacity={0.12} />
                    <XAxis dataKey="date" hide />
                    <YAxis tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const v = payload[0]?.value;
                        return (
                          <div className="glassTooltip">
                            <div className="gtTitle">{String(label || "")}</div>
                            <div className="gtRow">
                              <span className="gtKey">Drawdown</span>
                              <span className="gtVal">{fmtPct(v)}</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Line type="monotone" dataKey="dd" dot={false} stroke="rgba(239,68,68,0.9)" strokeWidth={2.0} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="drawerSection">
              <div className="sectionTitle">Rolling Volatility (20d, annualized)</div>
              <div className="chartWrapTall">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analysis.rollVol}>
                    <CartesianGrid opacity={0.12} />
                    <XAxis dataKey="date" hide />
                    <YAxis tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const v = payload[0]?.value;
                        return (
                          <div className="glassTooltip">
                            <div className="gtTitle">{String(label || "")}</div>
                            <div className="gtRow">
                              <span className="gtKey">Vol</span>
                              <span className="gtVal">{fmtPct(v)}</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Line type="monotone" dataKey="vol" dot={false} stroke="rgba(253,230,138,0.95)" strokeWidth={2.0} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

const css = `
.root{ position:relative; height:100vh; width:100vw; overflow:hidden; color:var(--text); font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial; }
.bg{
  position:absolute; inset:-40px;
  background:
    radial-gradient(900px 500px at 20% 10%, color-mix(in srgb, var(--accent) 35%, transparent), transparent 60%),
    radial-gradient(800px 450px at 80% 20%, rgba(59,130,246,0.20), transparent 60%),
    radial-gradient(900px 600px at 40% 90%, rgba(16,185,129,0.18), transparent 60%),
    linear-gradient(180deg, var(--bg1), var(--bg2));
  filter:saturate(1.05); z-index:0;
}
.topBar{
  position:relative;
  z-index:30;
  display:flex;
  flex-direction:column;
  gap:10px;
  padding:12px 16px;
  border-bottom:1px solid var(--cardBorder);
  background: color-mix(in srgb, var(--card) 65%, transparent);
  backdrop-filter: blur(10px);
}
.topRow{ display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.brandTitle{ font-weight:900; }
.brandSub{ font-size:12px; color:var(--muted); margin-top:2px; }
.topRightActions{ display:flex; align-items:center; justify-content:flex-end; gap:10px; flex-wrap:wrap; }

/* Custom range dropdown */
.rangeBtn{
  height:36px;
  min-width:72px;
  padding:0 12px;
  border-radius:999px;
  border:1px solid var(--cardBorder);
  background: rgba(255,255,255,0.06);
  color:var(--text);
  display:flex; align-items:center; justify-content:space-between; gap:10px;
  cursor:pointer; font-weight:900; font-size:12px;
}
.chev{ transition: transform .16s ease; opacity:.9; }
.chevUp{ transform: rotate(180deg); }

.rangeMenu{
  position:fixed;
  z-index:9999;
  border-radius:16px;
  padding:8px;
  border:1px solid var(--cardBorder);
  background: linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.04));
  backdrop-filter: blur(16px);
  box-shadow: var(--shadow);
}
.rangeItem{
  width:100%;
  text-align:left;
  padding:10px 12px;
  border-radius:12px;
  border:1px solid transparent;
  background: transparent;
  color: var(--text);
  cursor:pointer;
  font-weight:900;
}
.rangeItem:hover{
  background: color-mix(in srgb, var(--accent) 18%, rgba(255,255,255,0.06));
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
}
.rangeItemActive{
  background: color-mix(in srgb, var(--accent) 22%, rgba(255,255,255,0.06));
  border: 1px solid color-mix(in srgb, var(--accent) 38%, transparent);
}

.btn{
  border-radius:12px; padding:10px 12px;
  font-weight:900; font-size:13px; cursor:pointer;
  border:1px solid var(--cardBorder);
  background: color-mix(in srgb, var(--card) 65%, transparent);
  color:var(--text); box-shadow: var(--shadow);
}
.btnAnalysis{
  background: rgba(34,197,94,0.72);
  border: 1px solid rgba(34,197,94,0.55);
  color: rgba(8, 26, 14, 0.92);
}
.chip{
  border-radius:999px; padding:8px 10px;
  border:1px solid var(--cardBorder);
  background: rgba(255,255,255,0.06);
  color:var(--text); cursor:pointer; font-weight:900; font-size:12px;
}
.iconBtn{
  width:40px; height:36px;
  border-radius:12px;
  border:1px solid var(--cardBorder);
  background: rgba(255,255,255,0.06);
  color: var(--text);
  display:flex; align-items:center; justify-content:center;
  cursor:pointer;
}
.iconBtn:hover{ background: rgba(255,255,255,0.10); }

.symbolRow{ display:flex; justify-content:center; }
.symbolBox{ width: min(520px, 92vw); }
.symbolInput{
  width:100%;
  border-radius:999px;
  padding:10px 14px;
  border:1px solid var(--cardBorder);
  background: rgba(255,255,255,0.06);
  color:var(--text);
  outline:none;
}

/* Theme popover */
.themePopoverFixed{
  position:fixed;
  z-index:9999;
  width:240px;
  border-radius:14px;
  border:1px solid var(--cardBorder);
  background: color-mix(in srgb, var(--card) 88%, transparent);
  backdrop-filter: blur(14px);
  box-shadow: var(--shadow);
  padding:10px;
}
.themeRow{ display:flex; align-items:center; justify-content:space-between; gap:10px; }
.themeLabel{ font-size:12px; color: var(--muted); font-weight:900; }
.colorPicker{ width:44px; height:34px; border:none; background:transparent; cursor:pointer; }
.themeSwatches{ display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
.swatch{ width:26px; height:26px; border-radius:999px; border:1px solid rgba(255,255,255,0.20); cursor:pointer; }
.themeHint{ margin-top:10px; font-size:11px; color: var(--muted); }

/* Recharts glass tooltip */
.glassTooltip{
  min-width: 170px;
  border-radius: 14px;
  padding: 10px 12px;
  border: 1px solid rgba(255,255,255,0.14);
  background: linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.04));
  backdrop-filter: blur(16px);
  box-shadow: 0 18px 65px rgba(0,0,0,0.45);
}
.gtTitle{ font-weight:950; font-size:12px; color: rgba(255,255,255,0.92); margin-bottom: 6px; }
.gtRow{ display:flex; justify-content:space-between; gap:12px; font-size:12px; }
.gtKey{ color: rgba(255,255,255,0.65); font-weight:800; }
.gtVal{ color: rgba(255,255,255,0.92); font-weight:950; }

.errorBanner{
  position:relative; z-index:10; margin:10px 16px 0 16px;
  border-radius:14px; border:1px solid rgba(239,68,68,0.25);
  background: rgba(239,68,68,0.10);
  padding:10px 12px; backdrop-filter: blur(10px);
}
.errorTitle{ font-weight:900; font-size:13px; color: rgba(254,202,202,0.95); }
.errorUrl{ font-size:12px; margin-top:2px; color: rgba(254,202,202,0.85); }

.layout{
  position:relative; z-index:2;
  display:grid; grid-template-columns:360px 1fr;
  gap:14px; height: calc(100vh - 112px);
  padding:14px 16px 16px 16px; min-height:0;
}
.sidebar{
  min-height:0; border-radius:18px; border:1px solid var(--cardBorder);
  background: color-mix(in srgb, var(--card) 70%, transparent);
  backdrop-filter: blur(12px); box-shadow: var(--shadow);
  padding:12px; display:flex; flex-direction:column;
}
.sidebarTop{ display:flex; gap:10px; }
.input{
  flex:1; background: rgba(255,255,255,0.06);
  border:1px solid var(--cardBorder);
  border-radius:14px; padding:10px 12px;
  outline:none; color:var(--text);
}
.list{ min-height:0; overflow:auto; display:grid; gap:8px; padding-right:4px; }
.row{
  text-align:left; border-radius:16px;
  border:1px solid var(--cardBorder);
  background: rgba(255,255,255,0.05);
  padding:12px 12px; cursor:pointer; color:var(--text);
}
.rowActive{
  background: color-mix(in srgb, var(--accent) 18%, rgba(255,255,255,0.06));
  border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
}
.rowTitle{ font-weight:900; font-size:13px; }
.rowSub{ margin-top:2px; font-size:12px; color:var(--muted); }
.divider{ height:1px; background: rgba(255,255,255,0.10); margin: 10px 0; }
.sectionTitle{ font-weight:900; margin: 6px 0 10px 2px; }
.empty{ font-size:13px; color:var(--muted); padding: 6px 2px; }
.chipsWrap{ display:flex; flex-wrap:wrap; gap:8px; }
.chipSoft{
  background: color-mix(in srgb, var(--accent) 14%, rgba(255,255,255,0.06));
  border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
}

.content{ min-height:0; overflow:auto; display:grid; gap:14px; padding-right:4px; }
.card{
  border-radius:18px; border:1px solid var(--cardBorder);
  background: color-mix(in srgb, var(--card) 72%, transparent);
  backdrop-filter: blur(14px); box-shadow: var(--shadow);
}
.cardHeader{ display:flex; justify-content:space-between; align-items:baseline; padding:12px 14px 0 14px; }
.cardTitle{ font-weight:900; }
.cardRight{ font-size:12px; color:var(--muted); }
.cardBody{ padding:12px 14px 14px 14px; }
.muted{ color:var(--muted); font-size:13px; }

.chartWrap{
  height: 360px; border-radius:14px;
  border:1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.02);
  overflow:hidden;
}
.chartWrapTall{
  height: 320px; border-radius:14px;
  border:1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.02);
  overflow:hidden;
}
.grid4{ display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap:12px; }
.kpi{
  border-radius:14px; border:1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.04);
  padding:12px;
}
.kpiLabel{ font-size:12px; color:var(--muted); }
.kpiValue{ margin-top:4px; font-size:16px; font-weight:950; }

.drawerOverlay{
  position:fixed; inset:0; z-index:50;
  background: rgba(0,0,0,0.45);
  display:flex; justify-content:flex-end;
}
.drawer{
  width: min(760px, 100vw);
  height:100%;
  background: color-mix(in srgb, var(--card) 85%, transparent);
  backdrop-filter: blur(18px);
  border-left:1px solid var(--cardBorder);
  box-shadow: var(--shadow);
  padding:14px; overflow:auto;
}
.drawerHeader{
  display:flex; align-items:flex-start; justify-content:space-between;
  gap:10px; padding-bottom:10px; border-bottom:1px solid var(--cardBorder);
}
.drawerTitle{ font-weight:950; font-size:16px; }
.drawerSub{ margin-top:2px; font-size:12px; color:var(--muted); }
.drawerSection{ margin-top:14px; }

@media (max-width: 980px){
  .layout{ grid-template-columns: 1fr; height: auto; }
  .sidebar{ height: 520px; }
  .grid4{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .topRow{ flex-direction:column; align-items:stretch; }
  .topRightActions{ justify-content:flex-start; }
}
`;
