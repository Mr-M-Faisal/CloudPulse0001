import { lookup } from "node:dns/promises";
import { BlockList } from "node:net";

const blockedNetworks = new BlockList();
const blockedIpv4: Array<[string, number]> = [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4]];
const blockedIpv6: Array<[string, number]> = [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["2001:db8::", 32]];
for (const [network, prefix] of blockedIpv4) blockedNetworks.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of blockedIpv6) blockedNetworks.addSubnet(network, prefix, "ipv6");

export class UnsafeTargetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeTargetError";
  }
}

export function isBlockedAddress(address: string, family: number): boolean {
  return blockedNetworks.check(address, family === 6 ? "ipv6" : "ipv4");
}

export async function resolveSafeAddress(hostname: string): Promise<{ address: string; family: number }> {
  const normalized = hostname.toLowerCase();
  if (normalized === "localhost" || normalized.endsWith(".localhost") || normalized.endsWith(".local")) {
    throw new UnsafeTargetError("Local network hostnames cannot be monitored.");
  }

  const addresses = await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address, family }) => isBlockedAddress(address, family))) {
    throw new UnsafeTargetError("The target resolves to a blocked network address.");
  }
  return addresses[0];
}

export async function assertSafeMonitorUrl(value: string): Promise<URL> {
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeTargetError("Only HTTP and HTTPS targets are allowed.");
  if (url.username || url.password) throw new UnsafeTargetError("Monitor URLs cannot include credentials.");
  await resolveSafeAddress(url.hostname);
  return url;
}
