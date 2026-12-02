import dotenv from "dotenv";
dotenv.config();

export const countries = [
  { code: "qa", name: "Qatar", googleDomain: "google.com", language: "en" },
  { code: "lk", name: "Sri Lanka", googleDomain: "google.lk", language: "en" },
  { code: "us", name: "United States", googleDomain: "google.com", language: "en" },
  { code: "uk", name: "United Kingdom", googleDomain: "google.co.uk", language: "en" },
  { code: "ae", name: "United Arab Emirates", googleDomain: "google.ae", language: "en" }
];

export const defaultKeywords = [
  "zyefton",
  "zyefton softwares",
  "zyefton pvt ltd",
  "araa softwares",
  "software company",
  "web development company",
  "custom software development"
];

export const scheduleQatar = [
  "06:00", "08:00", "10:00", "12:00", "14:00",
  "16:00", "18:00", "20:00", "22:00", "00:00"
];

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || "development",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  adminToken: process.env.ADMIN_API_TOKEN || "",
  targetUrl: process.env.TARGET_URL || "https://zyefton.com/",
  targetHostname: (process.env.TARGET_HOSTNAME || "zyefton.com").toLowerCase(),
  serpApiKey: process.env.SERPAPI_KEY || "",
  serpDepth: Math.min(10, Math.max(1, Number(process.env.SERP_DEPTH || 10))),
  firebaseDatabaseUrl: process.env.FIREBASE_DATABASE_URL || "",
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "",
  googleServiceAccountJson: process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "",
  gscSiteUrl: process.env.GSC_SITE_URL || "https://zyefton.com/",
  gscEnabled: process.env.GSC_ENABLED !== "false",
  urlInspectionEnabled: process.env.URL_INSPECTION_ENABLED !== "false"
};
