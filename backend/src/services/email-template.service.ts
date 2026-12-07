export type AlertEmail = { subject: string; text: string; html: string };

function escapeHtml(value: string): string { return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character); }

export function downtimeEmail(monitor: { name: string; url: string }, errorMessage: string | null): AlertEmail {
  const reason = errorMessage ?? "The monitor check failed.";
  return { subject: `[CloudPulse] ${monitor.name} is down`, text: `${monitor.name} is down.\nURL: ${monitor.url}\nReason: ${reason}`, html: `<h1>${escapeHtml(monitor.name)} is down</h1><p>CloudPulse detected confirmed downtime.</p><p><strong>URL:</strong> ${escapeHtml(monitor.url)}</p><p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` };
}

export function recoveryEmail(monitor: { name: string; url: string }, durationMs: number | null): AlertEmail {
  const minutes = durationMs === null ? "an unknown duration" : `${Math.max(1, Math.round(durationMs / 60_000))} minute(s)`;
  return { subject: `[CloudPulse] ${monitor.name} recovered`, text: `${monitor.name} recovered after ${minutes}.\nURL: ${monitor.url}`, html: `<h1>${escapeHtml(monitor.name)} recovered</h1><p>The service is responding again after ${escapeHtml(minutes)}.</p><p><strong>URL:</strong> ${escapeHtml(monitor.url)}</p>` };
}
