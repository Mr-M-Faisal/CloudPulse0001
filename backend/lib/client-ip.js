import { BlockList, isIP } from "node:net";
export function trustedProxyList(value) {
  if (!value?.trim()) return null;
  const list = new BlockList();
  for (const entry of value.split(",")) {
    const match = /^([^/%]+)\/(\d{1,3})$/.exec(entry.trim());
    const address = match?.[1] ?? "";
    const bits = Number(match?.[2]);
    const version = isIP(address);
    if (!version || bits < 1 || bits > (version === 4 ? 32 : 128)) return null;
    list.addSubnet(address, bits, version === 4 ? "ipv4" : "ipv6");
  }
  return list;
}
export function authClientAddress(peer, forwarded) {
  if (!peer) return undefined;
  const version = isIP(peer);
  if (!version) return undefined;
  if (!forwarded) return peer;
  const proxies = trustedProxyList(process.env["CLOUDPULSE_TRUSTED_PROXY_CIDRS"]);
  if (!proxies?.check(peer, version === 4 ? "ipv4" : "ipv6")) return peer;
  // A single trusted proxy in append mode adds the address it observed last.
  const address = forwarded.slice(forwarded.lastIndexOf(",") + 1).trim();
  return isIP(address) ? address : peer;
}
