const defaultSecurityHeaders = {
  "Content-Security-Policy":
    "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};
export function isCrossOriginApiRequest(request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (
    !url.pathname.startsWith("/api/") ||
    origin === null ||
    ["GET", "HEAD"].includes(request.method)
  )
    return false;
  const configured = process.env["BETTER_AUTH_URL"];
  const appOrigin =
    configured && URL.canParse(configured) ? new URL(configured).origin : url.origin;
  return origin !== appOrigin;
}
export function withSecurityHeaders(request, response) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(defaultSecurityHeaders)) headers.set(name, value);
  if (
    request.url.startsWith("https:") ||
    process.env["BETTER_AUTH_URL"]?.trim().startsWith("https://")
  ) {
    headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  if (response.status === 429) {
    headers.set("Cache-Control", "no-store");
    const retry = headers.get("X-Retry-After");
    if (retry && !headers.has("Retry-After")) headers.set("Retry-After", retry);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
