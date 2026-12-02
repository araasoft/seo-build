# Zyefton SEO Monitor

A React + Vite dashboard and Node.js API for:
- Country-targeted Google SERP checks through SerpApi
- Tracking whether `zyefton.com` appears in the top 10 organic results
- Technical page inspection and sitemap validation
- Google Search Console country/query/page analytics
- Firebase Realtime Database history
- Ten Railway Cron executions per day

## Important measurement notes

- SERP position is an observed organic result from SerpApi at the requested country/language settings. It is not a guaranteed universal ranking; Google results vary by location, language, device and time.
- This application does **not** simulate a person clicking a Google result. When the target appears, the backend performs a direct HTTP page inspection. This avoids generating artificial search traffic or misleading click metrics.
- Search Console performance data is delayed and is not a live rank tracker. It is stored separately from SERP observations.
- The 10 daily scheduled executions rotate through the 15 country/keyword combinations. Each day the 15 combinations are covered once: five runs process two combinations and five runs process one. This controls SerpApi usage to approximately 15 searches/day rather than 150.
- Railway cron schedules use UTC. The configured times below correspond to 06:00, 08:00, 10:00, 12:00, 14:00, 16:00, 18:00, 20:00, 22:00 and 00:00 Asia/Qatar.

## Requirements

- Node.js 20+
- Firebase Realtime Database project and service account
- SerpApi API key
- Google Search Console property access for `https://zyefton.com/`
- Google service account JSON with Search Console API enabled and the service account added as a user of the Search Console property

## Local setup

1. Copy `server/.env.example` to `server/.env`.
2. Copy `client/.env.example` to `client/.env` and set `VITE_API_URL` for production.
3. Fill in the backend secrets and Firebase database URL.
4. Install dependencies from the project root:

   ```bash
   npm install
   ```

5. Start API and dashboard:

   ```bash
   npm run dev
   ```

5. Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

The API runs on `http://localhost:3000`.

## Environment variables

See `server/.env.example`. Do not commit service account JSON or API keys.

`FIREBASE_SERVICE_ACCOUNT_JSON` and `GOOGLE_SERVICE_ACCOUNT_JSON` accept the full service-account JSON as a single-line JSON string. You may use the same service account for both if it has Firebase Admin permissions and has been granted access to the Search Console property.

`ADMIN_API_TOKEN` protects manual scan/configuration endpoints. Set a long random value.

## Railway deployment

Create two Railway services from this repository:

### 1. API service

- Root directory: repository root
- Build command: `npm install`
- Start command: `npm run start`
- Set all required variables from `server/.env.example`
- Set `CLIENT_ORIGIN` to the deployed dashboard URL (or `*` during initial testing; tighten it afterwards)

### 2. Cron service

- Use the same repository and environment variables.
- Start command: `npm run scan`
- Configure the Railway Cron Schedule to:

  ```cron
  0 3,5,7,9,11,13,15,17,19,21 * * *
  ```

Railway cron schedules are UTC. The schedule above maps to the Qatar times documented above. Railway cron services must finish and exit; this project closes Firebase connections after each run.

If Railway does not permit a shared environment group, copy the same variables to the cron service.

## Google Search Console setup

1. In Google Cloud Console, enable the **Google Search Console API**.
2. Create a service account and download its JSON key.
3. Add the service account email as a user of the `https://zyefton.com/` Search Console property (or the matching Domain property).
4. Set `GSC_SITE_URL` to the exact property identifier:
   - URL-prefix property: `https://zyefton.com/`
   - Domain property: `sc-domain:zyefton.com`
5. The service account needs read access. The app queries the last seven complete days excluding the most recent two days because Search Console data can be delayed.

URL Inspection API access is attempted separately. If the API rejects the property or quota, the error is recorded without stopping the SERP and sitemap checks.

## SerpApi usage

The default configuration runs 15 country/keyword combinations daily (3 keywords × 5 countries), spread over 10 executions. Each request asks for the first 10 Google organic results. SerpApi billing/plan limits apply; monitor your account usage.

Country settings:
- Qatar: `gl=qa`, `google.com`, `hl=en`
- Sri Lanka: `gl=lk`, `google.lk`, `hl=en`
- United States: `gl=us`, `google.com`, `hl=en`
- United Kingdom: `gl=uk`, `google.co.uk`, `hl=en`
- UAE: `gl=ae`, `google.ae`, `hl=en`

These are country-localized searches, not VPN sessions or IP rotation.

## API endpoints

- `GET /api/health`
- `GET /api/overview`
- `GET /api/history?days=14`
- `GET /api/config`
- `PUT /api/config` (requires `x-admin-token`)
- `POST /api/run` (requires `x-admin-token`)
- `GET /api/serp/latest`
- `GET /api/sitemap/latest`
- `GET /api/inspection/latest`

## Data paths

- `seo-monitor/config`
- `seo-monitor/serpRuns`
- `seo-monitor/rankings`
- `seo-monitor/pageInspections`
- `seo-monitor/sitemapChecks`
- `seo-monitor/searchConsole`
- `seo-monitor/executions`
- `seo-monitor/scheduler`

## Notes

The initial dashboard is intentionally lightweight and mobile-friendly. Before production use, configure Firebase database rules, rotate keys if exposed, use HTTPS, and restrict API CORS to the dashboard origin.
# seo-build
