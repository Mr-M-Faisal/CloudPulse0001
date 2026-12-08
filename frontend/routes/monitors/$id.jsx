import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { monitorDetail } from "../../../backend/monitoring/monitors.functions.js";
import { MonitorTraffic } from "../../components/monitor-traffic.jsx";
import { MonitorStatus } from "../../components/monitor-status.jsx";
import { TrendChart } from "../../components/trend-chart.jsx";
import { Badge } from "../../components/ui/badge.jsx";
export const Route = createFileRoute("/monitors/$id")({
  gcTime: 0,
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ params }) => {
      const id = z.uuid().safeParse(params.id);
      if (!id.success) throw notFound();
      const detail = await monitorDetail({ data: id.data });
      if (detail.kind === "unauthenticated") throw redirect({ to: "/" });
      if (detail.kind === "missing") throw notFound();
      return detail;
    },
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? loaderData.monitor.name + " · CloudPulse" : "Monitor · CloudPulse" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MonitorDetailPage,
});
function MonitorDetailPage() {
  const { monitor, analytics, history } = Route.useLoaderData();
  const metrics = [
    { label: "24-hour uptime", value: analytics.uptimeByWindow.last24Hours },
    { label: "7-day uptime", value: analytics.uptimeByWindow.last7Days },
    { label: "30-day uptime", value: analytics.uptimeByWindow.last30Days },
  ];
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Back to dashboard
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold">{monitor.name}</h1>
          <p className="mt-1 break-all text-sm text-muted-foreground">{monitor.url}</p>
        </div>
        <MonitorStatus paused={monitor.paused} status={monitor.status} />
      </header>
      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-5 sm:grid-cols-3">
        {metrics.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {value === null ? "—" : value.toFixed(2) + "%"}
            </dd>
          </div>
        ))}
        <div>
          <dt className="text-sm text-muted-foreground">Check interval</dt>
          <dd>{monitor.intervalMinutes} min</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Request timeout</dt>
          <dd>{monitor.timeoutSeconds}s</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Failures to confirm outage</dt>
          <dd>{monitor.failureThreshold}</dd>
        </div>
      </dl>

      <section className="grid gap-5 lg:grid-cols-2" aria-label="Monitor charts">
        <TrendChart kind="response" points={analytics.responseTrend} />
        <TrendChart kind="uptime" points={analytics.uptimeTrend} />
      </section>

      <MonitorTraffic key={monitor.id} monitorId={monitor.id} />

      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="mb-3 text-lg font-semibold">Recent checks</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No checks have run yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.map((check) => {
              const timestamp = new Date(check.checkedAt).toISOString();
              return (
                <li
                  key={check.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                >
                  <time dateTime={timestamp}>{timestamp.slice(0, 16).replace("T", " ")} UTC</time>
                  <span className="text-muted-foreground">
                    {check.reason ?? "HTTP " + check.statusCode + " · " + check.responseMs + " ms"}
                  </span>
                  <Badge variant={check.ok ? "secondary" : "destructive"}>
                    {check.ok ? "Passed" : "Failed"}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
