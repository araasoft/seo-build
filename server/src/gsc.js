import { google } from "googleapis";
import { env, countries, defaultKeywords } from "./config.js";

function serviceAccount() {
  if (!env.googleServiceAccountJson) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not configured");
  return JSON.parse(env.googleServiceAccountJson);
}

async function getAuth() {
  const credentials = serviceAccount();
  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ["https://www.googleapis.com/auth/webmasters.readonly"]
  });
  await auth.authorize();
  return auth;
}

function dateString(date) {
  return date.toISOString().slice(0, 10);
}

export async function fetchSearchConsoleData() {
  if (!env.gscEnabled) return { skipped: true, reason: "GSC_ENABLED=false" };

  const auth = await getAuth();
  const webmasters = google.webmasters({ version: "v3", auth });
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 3);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 6);

  const startDate = dateString(start);
  const endDate = dateString(end);
  const results = [];

  for (const country of countries) {
    const countryIso3 = ({ qa: "QAT", lk: "LKA", us: "USA", uk: "GBR", ae: "ARE" })[country.code];
    for (const keyword of defaultKeywords) {
      const response = await webmasters.searchanalytics.query({
        siteUrl: env.gscSiteUrl,
        requestBody: {
          startDate,
          endDate,
          dimensions: ["country", "query", "page"],
          dimensionFilterGroups: [{
            filters: [
              { dimension: "country", operator: "equals", expression: countryIso3 },
              { dimension: "query", operator: "equals", expression: keyword }
            ]
          }],
          rowLimit: 25,
          aggregationType: "auto"
        }
      });

      results.push({
        countryCode: country.code,
        countryName: country.name,
        keyword,
        startDate,
        endDate,
        rows: (response.data.rows || []).map(row => ({
          keys: row.keys,
          clicks: row.clicks || 0,
          impressions: row.impressions || 0,
          ctr: row.ctr || 0,
          position: row.position || 0
        }))
      });
    }
  }
  return { startDate, endDate, results, fetchedAt: new Date().toISOString() };
}

export async function inspectGoogleIndex(url) {
  if (!env.urlInspectionEnabled) return { skipped: true, reason: "URL_INSPECTION_ENABLED=false" };
  const credentials = serviceAccount();
  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ["https://www.googleapis.com/auth/webmasters"]
  });
  await auth.authorize();
  const client = await auth.getAccessToken();
  const response = await fetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    method: "POST",
    headers: {
      authorization: `Bearer ${client.token}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      inspectionUrl: url,
      siteUrl: env.gscSiteUrl,
      languageCode: "en-US"
    }),
    signal: AbortSignal.timeout(25000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || `URL Inspection HTTP ${response.status}`);
  return { inspectedAt: new Date().toISOString(), data };
}
