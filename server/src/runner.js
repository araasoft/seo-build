import { countries, defaultKeywords, scheduleQatar } from "./config.js";
import { push, read, save } from "./firebase.js";
import { searchGoogle } from "./serp.js";
import { inspectPage, validateSitemap } from "./inspect.js";
import { fetchSearchConsoleData, inspectGoogleIndex } from "./gsc.js";
import { env } from "./config.js";

function qatarDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Qatar",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.map(p => [p.type, p.value]));
}

function getRunSlot(date = new Date()) {
  const p = qatarDateParts(date);
  const hhmm = `${p.hour}:${p.minute}`;
  const hour = Number(p.hour);
  const slotHour = scheduleQatar.findIndex(time => Number(time.slice(0, 2)) === hour);
  return { date: `${p.year}-${p.month}-${p.day}`, slot: slotHour >= 0 ? slotHour : 0, hhmm };
}

export async function runScheduledScan({ manual = false } = {}) {
  const startedAt = new Date().toISOString();
  const { date, slot, hhmm } = getRunSlot();
  const queue = countries.flatMap(country =>
    defaultKeywords.map(keyword => ({ country, keyword }))
  );

  // Ten runs cover 15 country/keyword pairs: first five slots take two, remaining slots take one.
  const startIndex = slot < 5 ? slot * 2 : 10 + (slot - 5);
  const count = slot < 5 ? 2 : 1;
  const selected = manual ? queue : queue.slice(startIndex, startIndex + count);
  const executionId = `${date}-${String(slot + 1).padStart(2, "0")}-${Date.now()}`;
  const report = {
    executionId, date, slot: slot + 1, scheduledQatarTime: scheduleQatar[slot],
    actualQatarTime: hhmm, manual, startedAt, status: "running",
    plannedChecks: selected.length, serpResults: [], errors: []
  };

  try {
    for (const item of selected) {
      try {
        const result = await searchGoogle(item);
        report.serpResults.push(result);
        await push(`serpRuns/${date}`, { ...result, executionId });
        const keywordKey = item.keyword.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        await save(`rankings/${item.country.code}/${keywordKey}/${date}`, { ...result, executionId });
        if (result.found && result.resultUrl) {
          try {
            const inspection = await inspectPage(result.resultUrl);
            await push(`pageInspections/${date}`, { ...inspection, executionId, countryCode: item.country.code, keyword: item.keyword });
          } catch (error) {
            report.errors.push({ stage: "pageInspection", message: error.message, keyword: item.keyword, country: item.country.code });
          }
        }
      } catch (error) {
        report.errors.push({ stage: "serp", message: error.message, keyword: item.keyword, country: item.country.code });
      }
    }

    // One technical validation and one Search Console refresh per daily slot 1.
    if (slot === 0 || manual) {
      try {
        const sitemap = await validateSitemap(env.targetUrl);
        report.sitemap = sitemap;
        await save(`sitemapChecks/latest`, sitemap);
        await push(`sitemapChecks/history`, sitemap);
      } catch (error) {
        report.errors.push({ stage: "sitemap", message: error.message });
      }

      try {
        const page = await inspectPage(env.targetUrl);
        report.homepageInspection = page;
        await save(`pageInspections/homepageLatest`, page);
      } catch (error) {
        report.errors.push({ stage: "homepageInspection", message: error.message });
      }

      try {
        const index = await inspectGoogleIndex(env.targetUrl);
        report.googleIndexInspection = index;
        await save(`pageInspections/googleIndexLatest`, index);
      } catch (error) {
        report.errors.push({ stage: "googleIndexInspection", message: error.message });
      }

      try {
        const gsc = await fetchSearchConsoleData();
        report.searchConsole = gsc;
        await save(`searchConsole/latest`, gsc);
      } catch (error) {
        report.errors.push({ stage: "searchConsole", message: error.message });
      }
    }

    report.status = report.errors.length ? "completed_with_warnings" : "completed";
  } catch (error) {
    report.status = "failed";
    report.errors.push({ stage: "runner", message: error.message });
  }

  report.finishedAt = new Date().toISOString();
  await push(`executions/${date}`, report);
  await save("scheduler/lastExecution", report);
  return report;
}
