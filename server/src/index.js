import express from "express";
import cors from "cors";
import { env, countries, defaultKeywords, scheduleQatar } from "./config.js";
import { getDb, read, save } from "./firebase.js";
import { runScheduledScan } from "./runner.js";

const app = express();
app.use(cors({
  origin: env.clientOrigin === "*" ? true : env.clientOrigin.split(",").map(x => x.trim()),
  methods: ["GET", "POST", "PUT", "OPTIONS"],
  allowedHeaders: ["Content-Type", "x-admin-token"]
}));
app.use(express.json({ limit: "1mb" }));

function requireAdmin(req, res, next) {
  if (!env.adminToken || req.header("x-admin-token") !== env.adminToken) {
    return res.status(401).json({ error: "Unauthorized: configure and provide x-admin-token" });
  }
  next();
}

app.get("/api/health", async (_req, res) => {
  try {
    getDb();
    res.json({ ok: true, service: "zyefton-seo-monitor", timestamp: new Date().toISOString() });
  } catch (error) {
    res.status(503).json({ ok: false, error: error.message });
  }
});

app.get("/api/config", async (_req, res) => {
  const stored = await read("config", {});
  res.json({
    targetUrl: env.targetUrl,
    countries,
    keywords: stored.keywords || defaultKeywords,
    serpDepth: env.serpDepth,
    scheduleQatar,
    timezone: "Asia/Qatar"
  });
});

app.put("/api/config", requireAdmin, async (req, res) => {
  const { keywords } = req.body || {};
  if (keywords && (!Array.isArray(keywords) || keywords.length > 50 || keywords.some(k => typeof k !== "string" || !k.trim()))) {
    return res.status(400).json({ error: "keywords must be an array of non-empty strings (maximum 50)" });
  }
  await save("config", { keywords: keywords?.map(k => k.trim()) || defaultKeywords, updatedAt: new Date().toISOString() });
  res.json({ ok: true });
});

app.get("/api/overview", async (_req, res) => {
  const [latest, sitemap, page, gsc, lastExecution] = await Promise.all([
    read("serpRuns", {}), read("sitemapChecks/latest"), read("pageInspections/homepageLatest"),
    read("searchConsole/latest"), read("scheduler/lastExecution")
  ]);
  const rows = Object.values(latest).flatMap(day => Object.values(day || {})).slice(-100);
  res.json({
    targetUrl: env.targetUrl,
    countryCount: countries.length,
    keywords: defaultKeywords,
    latestSerp: rows.slice(-15).reverse(),
    sitemap, page, searchConsole: gsc, lastExecution
  });
});

app.get("/api/history", async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days || 14)));
  const all = await read("executions", {});
  const keys = Object.keys(all || {}).sort().slice(-days);
  res.json(keys.flatMap(key => Object.values(all[key] || {})).reverse());
});

app.get("/api/serp/latest", async (_req, res) => res.json(await read("serpRuns", {})));
app.get("/api/sitemap/latest", async (_req, res) => res.json(await read("sitemapChecks/latest")));
app.get("/api/inspection/latest", async (_req, res) => res.json({
  homepage: await read("pageInspections/homepageLatest"),
  googleIndex: await read("pageInspections/googleIndexLatest")
}));

app.post("/api/run", requireAdmin, async (_req, res) => {
  try {
    const report = await runScheduledScan({ manual: true });
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(env.port, () => {
  console.log(`Zyefton SEO Monitor API listening on ${env.port}`);
});
