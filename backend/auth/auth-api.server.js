import { handleAuthHttp } from "./auth.server.js";
const operations = {
  register: "/api/auth/sign-up/email",
  login: "/api/auth/sign-in/email",
  logout: "/api/auth/sign-out",
  me: "/api/auth/get-session",
};
function responseHeaders(upstream) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  for (const cookie of upstream?.headers.getSetCookie() ?? []) headers.append("Set-Cookie", cookie);
  for (const name of ["Retry-After", "X-Retry-After"]) {
    const value = upstream?.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}
export async function versionedAuthResponse(request, operation, clientAddress) {
  const url = new URL(request.url);
  url.pathname = operations[operation];
  url.search = "";
  let upstream;
  try {
    upstream = await handleAuthHttp(new Request(url, request), clientAddress);
  } catch (error) {
    if (!(error instanceof Response)) {
      console.error(
        "Versioned authentication failed.",
        error instanceof Error ? error.name : "Error",
      );
      return Response.json(
        { message: "Authentication is unavailable." },
        { status: 500, headers: responseHeaders() },
      );
    }
    upstream = error;
  }
  const headers = responseHeaders(upstream);
  const payload = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    const error =
      upstream.status >= 500
        ? { message: "Authentication is unavailable." }
        : { code: payload?.code, message: payload?.message ?? "Authentication request failed." };
    return Response.json(error, { status: upstream.status, headers });
  }
  if (operation === "logout") return Response.json({ success: true }, { headers });
  if (!payload?.user) {
    const status = operation === "me" ? 401 : 502;
    return Response.json(
      { message: status === 401 ? "Sign in to continue." : "Authentication returned no user." },
      { status, headers },
    );
  }
  const { id, name, email, emailVerified, image } = payload.user;
  return Response.json(
    { user: { id, name, email, emailVerified, image: image ?? null } },
    { status: operation === "register" ? 201 : 200, headers },
  );
}
