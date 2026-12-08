import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { parseArgs } from "node:util";

const aws = promisify(execFile);
const minuteMs = 60_000;

function reportingId(appId, monitorPath) {
  const bytes = createHash("sha256")
    .update(appId + "\n" + monitorPath)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function pairMetrics(requests, errors, from, until) {
  const errorByMinute = new Map(errors.map((point) => [Date.parse(point.Timestamp), point.Sum]));
  return requests
    .flatMap((point) => {
      const minute = Date.parse(point.Timestamp);
      const count = point.Sum;
      const errorCount = errorByMinute.get(minute);
      if (
        minute % minuteMs !== 0 ||
        minute < from ||
        minute >= until ||
        !Number.isSafeInteger(count) ||
        !Number.isSafeInteger(errorCount) ||
        errorCount < 0 ||
        count < errorCount ||
        count > 100_000_000
      )
        return [];
      return [{ minute: new Date(minute).toISOString(), requests: count, errors: errorCount }];
    })
    .sort((a, b) => a.minute.localeCompare(b.minute));
}

export function csvMetrics(csv) {
  const text = csv.replace(/^\uFEFF/, "").trim();
  const [header, ...rows] = text.split(/\r?\n/);
  if (header?.toLowerCase().replace(/[\s"]/g, "") !== "timestamp,requests,5xxerrors") {
    throw new Error("The CSV header must be timestamp,Requests,5xxErrors.");
  }
  const requests = [];
  const errors = [];
  const minutes = new Set();
  for (const row of rows) {
    if (!row.trim()) continue;
    const columns = row.split(",").map((value) => value.trim().replace(/^"(.*)"$/, "$1"));
    const [Timestamp, count, errorCount] = columns;
    const minute = Date.parse(Timestamp);
    if (columns.length !== 3 || !Number.isFinite(minute) || minutes.has(minute)) {
      throw new Error("The CSV must include a unique ISO UTC timestamp on each row.");
    }
    minutes.add(minute);
    if (count !== "") requests.push({ Timestamp, Sum: Number(count) });
    if (errorCount !== "") errors.push({ Timestamp, Sum: Number(errorCount) });
  }
  return [requests, errors];
}

async function cloudWatchMetric(metric, appId, region, from, until) {
  const env = { ...process.env };
  delete env.CLOUDPULSE_TRAFFIC_KEY;
  const { stdout } = await aws(
    "aws",
    [
      "cloudwatch",
      "get-metric-statistics",
      "--namespace",
      "AWS/AmplifyHosting",
      "--metric-name",
      metric,
      "--dimensions",
      "Name=App,Value=" + appId,
      "--region",
      region,
      "--statistics",
      "Sum",
      "--period",
      "60",
      "--start-time",
      new Date(from).toISOString(),
      "--end-time",
      new Date(until).toISOString(),
      "--output",
      "json",
      "--no-cli-pager",
    ],
    { env, timeout: 25_000, windowsHide: true },
  );
  const parsed = JSON.parse(stdout);
  if (!Array.isArray(parsed.Datapoints))
    throw new Error("CloudWatch returned an unexpected metric response.");
  return parsed.Datapoints;
}

async function main() {
  const { values } = parseArgs({
    options: { csv: { type: "string" }, watch: { type: "boolean" } },
  });
  if (values.csv && values.watch) throw new Error("Use a CSV for a one-time import.");
  const appId = process.env.AMPLIFY_APP_ID?.trim();
  const key = process.env.CLOUDPULSE_TRAFFIC_KEY?.trim();
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION;
  const url = URL.parse(process.env.CLOUDPULSE_TRAFFIC_ENDPOINT ?? "");
  if (!appId || !/^[a-z0-9]+$/.test(appId))
    throw new Error("Set AMPLIFY_APP_ID to the Amplify app ID.");
  if (!values.csv && !region) throw new Error("Set AWS_REGION to SmartSafar’s Amplify region.");
  if (!key || !/^[A-Za-z0-9_-]{43}$/.test(key))
    throw new Error("Create a traffic key on the SmartSafar monitor first.");
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password ||
    !/^\/api\/v1\/monitors\/[a-f0-9-]+\/traffic$/i.test(url.pathname)
  ) {
    throw new Error("Set CLOUDPULSE_TRAFFIC_ENDPOINT to the local monitor’s traffic URL.");
  }

  const reporterId = reportingId(appId, url.pathname);
  const published = new Set();

  async function cycle() {
    const end = Math.floor(Date.now() / minuteMs) * minuteMs;
    const from = end - 60 * minuteMs;
    // Give CloudWatch time to publish both sums before submitting an immutable minute.
    const until = values.csv ? end : end - 5 * minuteMs;
    const series = values.csv
      ? csvMetrics(await readFile(values.csv, "utf8"))
      : await Promise.all(
          ["Requests", "5xxErrors"].map((metric) =>
            cloudWatchMetric(metric, appId, region, from, until),
          ),
        );
    const reports = pairMetrics(...series, from, until);
    const available = new Set(reports.map(({ minute }) => minute));
    for (const minute of published) if (!available.has(minute)) published.delete(minute);

    for (const report of reports) {
      if (published.has(report.minute)) continue;
      const response = await fetch(url, {
        method: "POST",
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ reporterId, ...report }),
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (response.status === 409) {
        console.error("CloudPulse already stored different counts for " + report.minute + ".");
        if (!values.watch) process.exitCode = 1;
        continue;
      }
      if (!response.ok)
        throw new Error("CloudPulse rejected a traffic report (HTTP " + response.status + ").");
      published.add(report.minute);
    }
    if (!reports.length) {
      console.log(
        "No completed minutes had both request and 5xx counts. CloudPulse was not given estimated traffic.",
      );
    } else {
      console.log(published.size + " reported minute(s) confirmed by local CloudPulse.");
    }
  }

  do {
    try {
      await cycle();
    } catch (error) {
      // Child-process errors can include diagnostics from the credential provider.
      if (error.code === "ENOENT" && !values.csv)
        console.error(
          "AWS CLI was not found. Install it and sign in with a read-only profile, or import a CSV.",
        );
      else if ("stderr" in error)
        console.error(
          "CloudWatch query failed. Check the AWS CLI sign-in, region, and metric permissions.",
        );
      else console.error(error.message);
      if (!values.watch) process.exitCode = 1;
    }
    if (values.watch) await new Promise((resolve) => setTimeout(resolve, minuteMs));
  } while (values.watch);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
