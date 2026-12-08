import { randomUUID } from "node:crypto";

const minuteMs = 60_000;
const minuteStart = () => Math.floor(Date.now() / minuteMs) * minuteMs;

/**
 * Call track(response) once, before running each Node HTTP handler.
 * Only finished responses are counted. HTTP 5xx responses count as errors.
 */
export function createTrafficReporter({
  endpoint,
  token,
  onError = (error) => console.error(error.message),
}) {
  const address = new URL(endpoint);
  if (
    address.protocol !== "https:" &&
    !(
      address.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(address.hostname)
    )
  ) {
    throw new Error("Use HTTPS for CloudPulse traffic reports outside localhost.");
  }
  if (!token) throw new Error("CloudPulse traffic key is required.");

  const reporterId = randomUUID();
  const pending = new Map();
  let inFlight;

  function count(start) {
    if (!pending.has(start)) pending.set(start, { requests: 0, errors: 0 });
    return pending.get(start);
  }
  count(minuteStart());

  async function sendCompleted() {
    const end = minuteStart();
    count(end);
    for (const [minute, totals] of pending) {
      if (minute >= end) continue;
      if (minute < end - 60 * minuteMs) {
        pending.delete(minute);
        continue;
      }
      const response = await fetch(address, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ reporterId, minute: new Date(minute).toISOString(), ...totals }),
        signal: AbortSignal.timeout(5000),
        redirect: "error",
      });
      if (response.ok) pending.delete(minute);
      else {
        // A bad or conflicting report is permanent. Keep retrying temporary delivery failures.
        if (response.status === 400 || response.status === 409) pending.delete(minute);
        throw new Error("CloudPulse traffic report returned HTTP " + response.status + ".");
      }
    }
  }

  function flush() {
    inFlight ??= sendCompleted().finally(() => {
      inFlight = undefined;
    });
    return inFlight;
  }

  const timer = setInterval(() => {
    void flush().catch(onError);
  }, 5_000);
  timer.unref();

  return {
    track(response) {
      response.once("finish", () => {
        const totals = count(minuteStart());
        totals.requests++;
        if (response.statusCode >= 500 && response.statusCode <= 599) totals.errors++;
      });
    },
    flush,
    async stop() {
      clearInterval(timer);
      await flush();
    },
  };
}
