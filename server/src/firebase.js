import admin from "firebase-admin";
import { env } from "./config.js";

let db = null;

function parseServiceAccount(raw, label) {
  if (!raw) throw new Error(`${label} is not configured`);
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`${label} must be valid JSON`);
  }
}

export function getDb() {
  if (db) return db;
  if (!env.firebaseDatabaseUrl) throw new Error("FIREBASE_DATABASE_URL is missing");

  const serviceAccount = parseServiceAccount(
    env.firebaseServiceAccountJson,
    "FIREBASE_SERVICE_ACCOUNT_JSON"
  );

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      databaseURL: env.firebaseDatabaseUrl
    });
  }
  db = admin.database();
  return db;
}

export async function save(path, value) {
  await getDb().ref(`seo-monitor/${path}`).set(value);
}

export async function push(path, value) {
  const ref = getDb().ref(`seo-monitor/${path}`).push();
  await ref.set(value);
  return ref.key;
}

export async function read(path, fallback = null) {
  const snap = await getDb().ref(`seo-monitor/${path}`).get();
  return snap.exists() ? snap.val() : fallback;
}

export async function closeDb() {
  if (admin.apps.length) {
    await Promise.all(admin.apps.map(app => app.delete()));
  }
  db = null;
}
