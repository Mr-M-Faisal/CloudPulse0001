export function requireSameOrigin(request) {
  const appUrl = process.env["BETTER_AUTH_URL"];
  if (!appUrl) throw new Response("Authentication is unavailable.", { status: 503 });
  if (request.headers.get("origin") !== new URL(appUrl).origin) {
    throw new Response("A same-origin request is required.", { status: 403 });
  }
}
export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw new Response("Send a valid JSON body.", { status: 400 });
  }
}
