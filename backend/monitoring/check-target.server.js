import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP } from "node:net";
import { defaultMonitorTimeout } from "./monitor-schema.js";
const nonPublicIpv4 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
])
  nonPublicIpv4.addSubnet(network, prefix);
const globalIpv6 = new BlockList();
globalIpv6.addSubnet("2000::", 3, "ipv6");
const specialIpv6 = new BlockList();
for (const [network, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
])
  specialIpv6.addSubnet(network, prefix, "ipv6");
export function isPublicCheckAddress(address) {
  const family = isIP(address);
  if (family === 4) return !nonPublicIpv4.check(address);
  return family === 6 && globalIpv6.check(address, "ipv6") && !specialIpv6.check(address, "ipv6");
}
export function parseCheckTarget(value) {
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) {
    throw new Error(
      "Use a public HTTP or HTTPS address on its standard port, without credentials.",
    );
  }
  return url;
}
function lookupWithDeadline(hostname, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    void lookup(hostname, { all: true })
      .then(resolve, reject)
      .finally(() => {
        signal.removeEventListener("abort", abort);
      });
  });
}
async function resolvePublicTarget(host, signal) {
  const hostname = host.replace(/^\[|\]$/g, "");
  const records = isIP(hostname)
    ? [{ address: hostname }]
    : await lookupWithDeadline(hostname, signal);
  if (records.length === 0 || records.some(({ address }) => !isPublicCheckAddress(address))) {
    return null;
  }
  return records[0]?.address ?? null;
}
function requestStatus(url, address, signal) {
  const secure = url.protocol === "https:";
  const request = secure ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const connection = request(
      {
        hostname: address,
        port: secure ? 443 : 80,
        path: url.pathname + url.search,
        method: "GET",
        headers: { Host: url.host, "User-Agent": "CloudPulse/1.0" },
        ...(secure && !isIP(url.hostname.replace(/^\[|\]$/g, ""))
          ? { servername: url.hostname }
          : {}),
        agent: false,
        signal,
      },
      (response) => {
        resolve(response.statusCode ?? 0);
        response.destroy();
      },
    );
    connection.once("error", reject);
    connection.end();
  });
}
export async function checkTarget(value, timeoutSeconds = defaultMonitorTimeout) {
  const checkedAt = new Date();
  const start = performance.now();
  const result = (ok, statusCode, reason) => ({
    checkedAt,
    responseMs: Math.round(performance.now() - start),
    ok,
    statusCode,
    reason,
  });
  let url;
  try {
    url = parseCheckTarget(value);
  } catch {
    return result(false, null, "Unsupported target");
  }
  const controller = new AbortController();
  const { signal } = controller;
  const timer = setTimeout(() => controller.abort(), timeoutSeconds * 1_000);
  try {
    let address;
    try {
      address = await resolvePublicTarget(url.hostname, signal);
    } catch {
      return result(false, null, signal.aborted ? "Check timed out" : "DNS lookup failed");
    }
    if (signal.aborted) return result(false, null, "Check timed out");
    if (!address) return result(false, null, "Target is not a public address");
    try {
      const statusCode = await requestStatus(url, address, signal);
      const ok = statusCode >= 200 && statusCode < 400;
      return result(ok, statusCode, ok ? null : "HTTP " + statusCode);
    } catch {
      return result(false, null, signal.aborted ? "Check timed out" : "Connection failed");
    }
  } finally {
    clearTimeout(timer);
  }
}
