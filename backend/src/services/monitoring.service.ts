import http from "node:http";
import https from "node:https";
import { CheckResult } from "../models/check-result.model";
import { Monitor, type MonitorDocument } from "../models/monitor.model";
import { recordConfirmedDowntime, resolveActiveIncident } from "./incident.service";
import { assertSafeMonitorUrl, resolveSafeAddress, UnsafeTargetError } from "./ssrf.service";

type CheckOutcome = { status: "UP" | "DOWN"; statusCode: number | null; responseTimeMs: number | null; errorCode: string | null; errorMessage: string | null };

class MonitoringRequestError extends Error {
  constructor(public readonly code: string, message: string) { super(message); }
}

function failureThreshold(): number { return Math.max(1, Number(process.env.MONITOR_FAILURE_THRESHOLD ?? 3)); }

function nextCheckDate(intervalSeconds: number): Date { return new Date(Date.now() + intervalSeconds * 1_000); }

function safeLookup(hostname: string, _options: unknown, callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void): void {
  resolveSafeAddress(hostname).then(({ address, family }) => callback(null, address, family)).catch((error: unknown) => {
    const requestError = Object.assign(error instanceof Error ? error : new Error("DNS lookup failed."), { code: "UNSAFE_TARGET" }) as NodeJS.ErrnoException;
    callback(requestError, "", 0);
  });
}

async function requestOnce(url: URL, timeoutMs: number): Promise<{ statusCode: number; responseTimeMs: number; location: string | undefined }> {
  await assertSafeMonitorUrl(url.toString());
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const startedAt = Date.now();
    const request = client.request(url, { method: "GET", headers: { "user-agent": "CloudPulse/0.1" }, lookup: safeLookup as never, agent: false }, (response) => {
      response.resume();
      response.once("end", () => resolve({ statusCode: response.statusCode ?? 0, responseTimeMs: Date.now() - startedAt, location: typeof response.headers.location === "string" ? response.headers.location : undefined }));
    });
    request.setTimeout(timeoutMs, () => request.destroy(new MonitoringRequestError("TIMEOUT", "The request timed out.")));
    request.once("error", (error: NodeJS.ErrnoException) => reject(error));
    request.end();
  });
}

export async function checkMonitorUrl(value: string, timeoutMs: number): Promise<CheckOutcome> {
  try {
    let url = await assertSafeMonitorUrl(value);
    for (let redirects = 0; redirects <= 3; redirects += 1) {
      const response = await requestOnce(url, timeoutMs);
      if (response.statusCode >= 300 && response.statusCode < 400) {
        if (redirects === 3) throw new MonitoringRequestError("TOO_MANY_REDIRECTS", "The target exceeded the redirect limit.");
        if (!response.location) throw new MonitoringRequestError("INVALID_REDIRECT", "The redirect response did not include a destination.");
        url = await assertSafeMonitorUrl(new URL(response.location, url).toString());
        continue;
      }
      return { status: response.statusCode >= 200 && response.statusCode < 400 ? "UP" : "DOWN", statusCode: response.statusCode, responseTimeMs: response.responseTimeMs, errorCode: null, errorMessage: response.statusCode >= 400 ? `HTTP ${response.statusCode}` : null };
    }
    throw new MonitoringRequestError("TOO_MANY_REDIRECTS", "The target exceeded the redirect limit.");
  } catch (error) {
    const known = error as NodeJS.ErrnoException;
    return { status: "DOWN", statusCode: null, responseTimeMs: null, errorCode: error instanceof UnsafeTargetError ? "UNSAFE_TARGET" : known.code ?? "REQUEST_ERROR", errorMessage: error instanceof Error ? error.message.slice(0, 500) : "The monitor request failed." };
  }
}

export function nextStatus(previousStatus: string, previousFailures: number, outcome: CheckOutcome): { latestStatus: "PENDING" | "UP" | "DOWN"; consecutiveFailureCount: number } {
  if (outcome.status === "UP") return { latestStatus: "UP", consecutiveFailureCount: 0 };
  const consecutiveFailureCount = previousFailures + 1;
  return { latestStatus: consecutiveFailureCount >= failureThreshold() ? "DOWN" : previousStatus === "UP" ? "UP" : "PENDING", consecutiveFailureCount };
}

async function claimDueMonitor(): Promise<MonitorDocument | null> {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 60_000);
  return Monitor.findOneAndUpdate(
    { isPaused: false, nextCheckAt: { $lte: now }, $or: [{ checkLeaseUntil: null }, { checkLeaseUntil: { $lte: now } }] },
    { $set: { checkLeaseUntil: leaseUntil } },
    { new: true, sort: { nextCheckAt: 1 } },
  ) as Promise<MonitorDocument | null>;
}

async function processMonitor(monitor: MonitorDocument): Promise<void> {
  const outcome = await checkMonitorUrl(monitor.url, monitor.timeoutMs);
  const checkedAt = new Date();
  await CheckResult.create({ monitor: monitor._id, checkedAt, ...outcome });
  const state = nextStatus(monitor.latestStatus, monitor.consecutiveFailureCount, outcome);
  if (state.latestStatus === "DOWN") await recordConfirmedDowntime(monitor, checkedAt, outcome.errorMessage);
  if (outcome.status === "UP") await resolveActiveIncident(monitor, checkedAt);
  await Monitor.updateOne(
    { _id: monitor._id, isPaused: false },
    { $set: { ...state, latestResponseTimeMs: outcome.responseTimeMs, lastCheckedAt: checkedAt, lastError: outcome.errorMessage, nextCheckAt: nextCheckDate(monitor.checkIntervalSeconds), checkLeaseUntil: null } },
  );
}

export async function runDueChecks(batchSize = Math.max(1, Number(process.env.WORKER_BATCH_SIZE ?? 25))): Promise<number> {
  let completed = 0;
  while (completed < batchSize) {
    const monitor = await claimDueMonitor();
    if (!monitor) break;
    try { await processMonitor(monitor); } catch (error) { console.error(`Monitor ${monitor._id.toString()} failed to process`, error); await Monitor.updateOne({ _id: monitor._id }, { $set: { checkLeaseUntil: null, nextCheckAt: nextCheckDate(monitor.checkIntervalSeconds) } }); }
    completed += 1;
  }
  return completed;
}
