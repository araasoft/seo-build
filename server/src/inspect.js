import * as cheerio from "cheerio";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { env } from "./config.js";

const fetchOptions = {
  headers: { "user-agent": "ZyeftonSEOMonitor/1.0 (+https://zyefton.com/)" },
  redirect: "follow",
  signal: AbortSignal.timeout(25000)
};

async function fetchText(url) {
  const response = await fetch(url, fetchOptions);
  const body = await response.text();
  return { response, body };
}

function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

export async function inspectPage(url) {
  const parsed = new URL(url);
  const targetHost = env.targetHostname.replace(/^www\./, "");
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== targetHost && !host.endsWith(`.${targetHost}`)) {
    throw new Error("Refusing to inspect a URL outside the configured target domain");
  }

  const { response, body } = await fetchText(url);
  const $ = cheerio.load(body);
  const canonical = $('link[rel="canonical"]').attr("href") || null;
  const robotsMeta = $('meta[name="robots"]').attr("content") || null;
  const googlebotMeta = $('meta[name="googlebot"]').attr("content") || null;

  return {
    requestedUrl: url,
    finalUrl: response.url,
    status: response.status,
    ok: response.ok,
    contentType: response.headers.get("content-type"),
    title: $("title").first().text().trim() || null,
    metaDescription: $('meta[name="description"]').attr("content") || null,
    canonical: canonical ? new URL(canonical, response.url).href : null,
    robotsMeta,
    googlebotMeta,
    xRobotsTag: response.headers.get("x-robots-tag"),
    h1: $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean).slice(0, 5),
    checkedAt: new Date().toISOString()
  };
}

export async function validateSitemap(targetUrl = env.targetUrl) {
  const origin = new URL(targetUrl).origin;
  const robotsUrl = `${origin}/robots.txt`;
  const candidates = new Set([`${origin}/sitemap.xml`]);
  let robotsStatus = null;
  let robotsText = "";

  try {
    const robots = await fetchText(robotsUrl);
    robotsStatus = robots.response.status;
    robotsText = robots.body;
    for (const line of robotsText.split(/\r?\n/)) {
      const match = line.match(/^\s*Sitemap:\s*(\S+)/i);
      if (match) candidates.add(match[1].trim());
    }
  } catch (error) {
    robotsText = `ERROR: ${error.message}`;
  }

  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
  const visited = new Set();
  const urls = new Set();
  const errors = [];
  const sitemapDetails = [];

  async function readSitemap(sitemapUrl, depth = 0) {
    if (visited.has(sitemapUrl) || depth > 2 || visited.size >= 25) return;
    visited.add(sitemapUrl);

    try {
      const { response, body } = await fetchText(sitemapUrl);
      sitemapDetails.push({ url: sitemapUrl, status: response.status });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const validation = XMLValidator.validate(body);
      if (validation !== true) throw new Error(validation.err?.msg || "Invalid XML");

      const xml = parser.parse(body);
      if (xml.sitemapindex) {
        for (const item of asArray(xml.sitemapindex.sitemap)) {
          if (item.loc) await readSitemap(item.loc, depth + 1);
        }
      } else if (xml.urlset) {
        for (const item of asArray(xml.urlset.url)) {
          if (item.loc) urls.add(item.loc);
        }
      } else {
        throw new Error("XML is valid but is not a sitemapindex or urlset");
      }
    } catch (error) {
      errors.push({ url: sitemapUrl, message: error.message });
    }
  }

  for (const candidate of candidates) await readSitemap(candidate);

  const normalizedTarget = new URL(targetUrl).href.replace(/\/$/, "");
  const normalizedUrls = [...urls].map(url => {
    try { return new URL(url).href.replace(/\/$/, ""); } catch { return url; }
  });

  return {
    checkedAt: new Date().toISOString(),
    robotsUrl,
    robotsStatus,
    robotsDeclaresSitemap: /(^|\n)\s*Sitemap:/i.test(robotsText),
    sitemapCandidates: [...candidates],
    sitemapDetails,
    totalUrls: urls.size,
    targetUrl: normalizedTarget,
    targetIncluded: normalizedUrls.includes(normalizedTarget),
    errors
  };
}
