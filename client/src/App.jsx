import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, Search, Globe2, MousePointerClick, FileCheck2, RefreshCw,
  ExternalLink, AlertTriangle, CheckCircle2, Clock3, Settings, BarChart3,
  ListChecks, ShieldCheck
} from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000";

function Stat({ label, value, icon: Icon, hint }) {
  return <div className="stat card">
    <div className="stat-top"><span>{label}</span><Icon size={18}/></div>
    <strong>{value ?? "—"}</strong>
    {hint && <small>{hint}</small>}
  </div>;
}

function statusPill(ok, yes = "Healthy", no = "Needs attention") {
  return <span className={`pill ${ok ? "good" : "warn"}`}>{ok ? yes : no}</span>;
}

export default function App() {
  const [overview, setOverview] = useState(null);
  const [config, setConfig] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState(sessionStorage.getItem("seoAdminToken") || "");
  const [showSettings, setShowSettings] = useState(false);

  async function get(path) {
    const res = await fetch(`${API}${path}`);
    if (!res.ok) throw new Error(`API ${res.status}`);
    return res.json();
  }

  async function refresh() {
    setError("");
    try {
      const [o, c, h] = await Promise.all([get("/api/overview"), get("/api/config"), get("/api/history?days=14")]);
      setOverview(o); setConfig(c); setHistory(h);
    } catch (e) {
      setError(`${e.message}. Check that the Node.js API is running and VITE_API_URL is correct.`);
    } finally { setLoading(false); }
  }

  useEffect(() => { refresh(); const id = setInterval(refresh, 60000); return () => clearInterval(id); }, []);

  async function runNow() {
    if (!token) { setShowSettings(true); setError("Enter ADMIN_API_TOKEN in settings to start a manual scan."); return; }
    setRunning(true); setError("");
    try {
      const res = await fetch(`${API}/api/run`, { method: "POST", headers: { "x-admin-token": token } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `API ${res.status}`);
      await refresh();
    } catch (e) { setError(e.message); }
    finally { setRunning(false); }
  }

  const latest = overview?.latestSerp || [];
  const foundCount = latest.filter(x => x.found).length;
  const countries = config?.countries || [];
  const chartData = useMemo(() => history.slice().reverse().map((item, i) => ({
    run: `#${i + 1}`, errors: item.errors?.length || 0,
    checks: item.plannedChecks || 0
  })), [history]);

  function saveToken(value) {
    setToken(value);
    sessionStorage.setItem("seoAdminToken", value);
  }

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">Z</div><div><b>Zyefton</b><small>SEO Monitor</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <a className="nav active"><Activity size={17}/> Overview</a>
      <a className="nav"><Search size={17}/> SERP Rankings</a>
      <a className="nav"><Globe2 size={17}/> Countries</a>
      <a className="nav"><FileCheck2 size={17}/> Technical SEO</a>
      <a className="nav"><BarChart3 size={17}/> Search Console</a>
      <div className="sidebar-bottom"><ShieldCheck size={17}/> Private SEO workspace</div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">SEO PERFORMANCE / OVERVIEW</div><h1>Search visibility</h1></div>
        <div className="actions">
          <button className="btn ghost" onClick={() => setShowSettings(v => !v)}><Settings size={16}/> Settings</button>
          <button className="btn primary" onClick={runNow} disabled={running}><RefreshCw size={16} className={running ? "spin" : ""}/>{running ? "Running..." : "Run scan"}</button>
        </div>
      </header>

      {error && <div className="alert"><AlertTriangle size={17}/>{error}</div>}

      {showSettings && <section className="card settings">
        <div className="section-head"><div><h2>Admin settings</h2><p>Token is stored only in this browser session.</p></div></div>
        <label>Admin API token</label>
        <input type="password" value={token} onChange={e => saveToken(e.target.value)} placeholder="Enter ADMIN_API_TOKEN"/>
        <p className="muted">Set this value in the backend environment as ADMIN_API_TOKEN.</p>
      </section>}

      <section className="welcome">
        <div><span className="live-dot"></span> Monitoring target <b>zyefton.com</b><p>Google organic results · Top 10 · Five countries</p></div>
        <a href="https://zyefton.com/" target="_blank" rel="noreferrer">Open website <ExternalLink size={14}/></a>
      </section>

      <section className="stats-grid">
        <Stat label="Countries monitored" value={countries.length || 5} icon={Globe2} hint="QA · LK · US · UK · AE"/>
        <Stat label="Keywords tracked" value={config?.keywords?.length || 3} icon={Search} hint="Top 10 organic results"/>
        <Stat label="Target found (latest)" value={`${foundCount}/${latest.length || 0}`} icon={CheckCircle2} hint="Latest stored SERP checks"/>
        <Stat label="Daily executions" value="10" icon={Clock3} hint="Asia/Qatar schedule"/>
      </section>

      <div className="content-grid">
        <section className="card">
          <div className="section-head"><div><h2>Latest Google rankings</h2><p>Observed organic position by country and keyword</p></div><span className="tag">SERP API</span></div>
          {loading ? <div className="empty">Loading ranking data...</div> : latest.length ? <div className="table-wrap"><table>
            <thead><tr><th>Keyword</th><th>Country</th><th>Position</th><th>Result URL</th><th>Status</th></tr></thead>
            <tbody>{latest.map((r, i) => <tr key={`${r.keyword}-${r.countryCode}-${i}`}>
              <td className="keyword">{r.keyword}</td><td>{r.countryName || r.countryCode?.toUpperCase()}</td>
              <td>{r.position ? <b className="rank">#{r.position}</b> : "Not in top 10"}</td>
              <td>{r.resultUrl ? <a className="url" href={r.resultUrl} target="_blank" rel="noreferrer">{new URL(r.resultUrl).pathname || "/"}</a> : "—"}</td>
              <td>{statusPill(r.found, "Found", "Not found")}</td>
            </tr>)}</tbody>
          </table></div> : <div className="empty"><Search size={24}/><b>No SERP results yet</b><span>Configure your API keys and run the first scan.</span></div>}
        </section>

        <section className="card country-card">
          <div className="section-head"><div><h2>Country coverage</h2><p>Search localization settings</p></div></div>
          {countries.map(c => <div className="country-row" key={c.code}><span className="flag">{c.code.toUpperCase()}</span><div><b>{c.name}</b><small>Google · {c.googleDomain}</small></div><span className="country-code">{c.code.toUpperCase()}</span></div>)}
        </section>
      </div>

      <div className="content-grid lower">
        <section className="card">
          <div className="section-head"><div><h2>Execution activity</h2><p>Recent scheduled scan history</p></div><ListChecks size={18}/></div>
          {chartData.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="run"/><YAxis allowDecimals={false}/><Tooltip/><Line type="monotone" dataKey="checks" name="SERP checks" stroke="#6258e8" strokeWidth={2} dot={false}/><Line type="monotone" dataKey="errors" name="Errors" stroke="#e58b38" strokeWidth={2} dot={false}/></LineChart>
          </ResponsiveContainer></div> : <div className="empty">Execution history will appear after the first run.</div>}
        </section>
        <section className="card technical">
          <div className="section-head"><div><h2>Technical SEO</h2><p>Latest website validation</p></div><FileCheck2 size={18}/></div>
          <div className="check-row"><div><b>Homepage HTTP</b><small>{overview?.page?.finalUrl || "Waiting for scan"}</small></div>{statusPill(Boolean(overview?.page?.ok), overview?.page?.status ? `HTTP ${overview.page.status}` : "Pending")}</div>
          <div className="check-row"><div><b>Canonical URL</b><small>{overview?.page?.canonical || "Not checked"}</small></div>{statusPill(Boolean(overview?.page?.canonical), "Found", "Missing")}</div>
          <div className="check-row"><div><b>Sitemap XML</b><small>{overview?.sitemap?.totalUrls != null ? `${overview.sitemap.totalUrls} URLs discovered` : "Not checked"}</small></div>{statusPill(Boolean(overview?.sitemap && !overview.sitemap.errors?.length), "Valid", "Pending / errors")}</div>
          <div className="check-row"><div><b>Target in sitemap</b><small>Homepage URL membership</small></div>{statusPill(Boolean(overview?.sitemap?.targetIncluded), "Included", "Not confirmed")}</div>
          <div className="check-row"><div><b>Google index inspection</b><small>Search Console URL Inspection API</small></div>{statusPill(Boolean(overview?.lastExecution?.googleIndexInspection?.data), "Response received", "Pending")}</div>
        </section>
      </div>

      <section className="card keyword-card">
        <div className="section-head"><div><h2>Tracked keywords</h2><p>Initial monitoring set</p></div><span className="tag">3 keywords</span></div>
        <div className="keyword-chips">{(config?.keywords || ["software company", "web development company", "custom software development"]).map(k => <span key={k}><Search size={13}/>{k}</span>)}</div>
      </section>

      <footer>© {new Date().getFullYear()} Zyefton SEO Monitor <span>· Data refreshes every 60 seconds</span></footer>
    </main>
  </div>;
}
