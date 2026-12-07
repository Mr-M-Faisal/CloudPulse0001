import "dotenv/config";
import mongoose from "mongoose";
import { connectDatabase } from "../config/database";
import { runDueChecks } from "../services/monitoring.service";

const pollMs = Math.max(1_000, Number(process.env.WORKER_POLL_MS ?? 10_000));
let isRunning = false;
let timer: NodeJS.Timeout | undefined;

async function tick(): Promise<void> {
  if (isRunning) return;
  isRunning = true;
  try {
    const completed = await runDueChecks();
    if (completed) console.log(`Completed ${completed} monitor check(s).`);
  } catch (error) {
    console.error("Monitoring worker tick failed", error);
  } finally {
    isRunning = false;
  }
}

async function stop(signal: string): Promise<void> {
  if (timer) clearInterval(timer);
  await mongoose.disconnect();
  console.log(`Worker stopped (${signal}).`);
  process.exit(0);
}

async function start(): Promise<void> {
  await connectDatabase();
  console.log(`CloudPulse monitoring worker is running (polling every ${pollMs}ms).`);
  timer = setInterval(() => { void tick(); }, pollMs);
  await tick();
}

void start().catch((error: unknown) => { console.error("CloudPulse worker failed to start", error); process.exit(1); });
process.on("SIGINT", () => { void stop("SIGINT"); });
process.on("SIGTERM", () => { void stop("SIGTERM"); });
