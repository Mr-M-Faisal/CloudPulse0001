import { isIP } from "node:net";
import { MongoClient } from "mongodb";
import { trustedProxyList } from "../lib/client-ip.js";
import { smtpConfigured } from "../notifications/mail.server.js";
export function releaseConfigIssues(requireEmail) {
  const issues = [];
  const url = URL.parse(process.env["BETTER_AUTH_URL"]?.trim() ?? "");
  if (
    !url ||
    url.protocol !== "https:" ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.hostname.includes(".") ||
    url.hostname.endsWith(".localhost") ||
    isIP(url.hostname)
  ) {
    issues.push("BETTER_AUTH_URL must be the public HTTPS origin.");
  }
  if ((process.env["BETTER_AUTH_SECRET"]?.trim().length ?? 0) < 32) {
    issues.push("BETTER_AUTH_SECRET must contain at least 32 characters.");
  }
  try {
    const client = new MongoClient(process.env["MONGODB_URI"]?.trim() ?? "");
    const options = client.options;
    if (!options.tls || options.rejectUnauthorized === false || options.checkServerIdentity) {
      issues.push("MONGODB_URI must use TLS with certificate and hostname validation.");
    }
  } catch {
    issues.push("MONGODB_URI must contain a valid MongoDB connection string.");
  }
  if (process.env["NODE_TLS_REJECT_UNAUTHORIZED"]?.trim() === "0") {
    issues.push("TLS certificate validation must be enabled.");
  }
  const proxyCidrs = process.env["CLOUDPULSE_TRUSTED_PROXY_CIDRS"];
  if (proxyCidrs?.trim() && !trustedProxyList(proxyCidrs)) {
    issues.push("CLOUDPULSE_TRUSTED_PROXY_CIDRS must list valid IPv4 or IPv6 subnets.");
  }
  const emailStarted = ["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASSWORD"].some((name) =>
    process.env[name]?.trim(),
  );
  if ((requireEmail || emailStarted) && !smtpConfigured()) {
    issues.push("SMTP settings are missing or incomplete.");
  }
  return issues;
}
