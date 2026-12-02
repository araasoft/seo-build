import { runScheduledScan } from "./runner.js";
import { closeDb } from "./firebase.js";

try {
  const result = await runScheduledScan();
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.status === "failed" ? 1 : 0;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await closeDb().catch(() => {});
}
