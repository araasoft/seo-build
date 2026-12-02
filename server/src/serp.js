import { env, countries, defaultKeywords } from "./config.js";

const endpoint = "https://serpapi.com/search.json";

function normalizeHost(value) {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export async function searchGoogle({ keyword, country }) {
  if (!env.serpApiKey) throw new Error("SERPAPI_KEY is not configured");

  const params = new URLSearchParams({
    engine: "google",
    q: keyword,
    api_key: env.serpApiKey,
    gl: country.code,
    hl: country.language,
    google_domain: country.googleDomain,
    num: String(env.serpDepth),
    device: "desktop"
  });

  const response = await fetch(`${endpoint}?${params}`, {
    signal: AbortSignal.timeout(45000)
  });

  const data = await response.json();
  if (!response.ok || data.error) {
    throw new Error(data.error || `SerpApi returned HTTP ${response.status}`);
  }

  const organic = (data.organic_results || []).slice(0, env.serpDepth);
  const targetHost = normalizeHost(env.targetUrl);

  const targetResult = organic.find(result => {
    const resultHost = normalizeHost(result.link || "");
    return resultHost === targetHost || resultHost.endsWith(`.${targetHost}`);
  });

  return {
    keyword,
    countryCode: country.code,
    countryName: country.name,
    searchedAt: new Date().toISOString(),
    searchMetadata: {
      googleUrl: data.search_metadata?.google_url || null,
      totalTimeTaken: data.search_metadata?.total_time_taken || null,
      location: data.search_parameters?.location_requested || null
    },
    found: Boolean(targetResult),
    position: targetResult?.position ?? null,
    resultUrl: targetResult?.link || null,
    resultTitle: targetResult?.title || null,
    resultSnippet: targetResult?.snippet || null,
    organicResults: organic.map(item => ({
      position: item.position,
      title: item.title,
      link: item.link,
      displayedLink: item.displayed_link || null
    }))
  };
}

export function buildDailyQueue() {
  return countries.flatMap(country =>
    defaultKeywords.map(keyword => ({ country, keyword }))
  );
}
