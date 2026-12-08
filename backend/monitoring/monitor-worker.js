import { setTimeout as delay } from "node:timers/promises";
import { createMonitorRunner } from "./monitor-runner.server.js";
import { closeMongoClient, getMongoDatabase } from "../db/mongodb.server.js";
const controller = new AbortController();
process.once("SIGINT", () => controller.abort());
process.once("SIGTERM", () => controller.abort());
const runOnce = process.argv.includes("--once");
async function run() {
  const db = await getMongoDatabase();
  const runCycle = await createMonitorRunner(db);
  if (!runOnce) console.log("CloudPulse monitoring worker is ready.");
  do {
    await runCycle(controller.signal);
    if (!runOnce && !controller.signal.aborted) {
      await delay(10_000, undefined, { signal: controller.signal });
    }
  } while (!runOnce && !controller.signal.aborted);
}
try {
  await run();
} catch (error) {
  if (!controller.signal.aborted) {
    console.error(
      "The monitoring worker could not complete its run.",
      error instanceof Error ? error.name : "",
    );
    process.exitCode = 1;
  }
} finally {
  await closeMongoClient();
}
