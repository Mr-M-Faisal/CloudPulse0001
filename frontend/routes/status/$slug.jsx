import { createFileRoute, notFound } from "@tanstack/react-router";
import { Activity, CircleAlert, CircleCheck } from "lucide-react";
import { publicStatusSlug } from "../../../backend/status-pages/status-page-schema.js";
import { publicStatusPage } from "../../../backend/status-pages/status-pages.functions.js";
import { Badge } from "../../components/ui/badge.jsx";
export const Route = createFileRoute("/status/$slug")({
  loader: async ({ params }) => {
    const slug = publicStatusSlug.safeParse(params.slug);
    if (!slug.success) throw notFound();
    const page = await publicStatusPage({ data: slug.data });
    if (!page) throw notFound();
    return page;
  },
  headers: () => ({ "Cache-Control": "no-store" }),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? loaderData.name + " | Status" : "Status page" }],
  }),
  component: PublicStatusPage,
});
const labels = {
  up: "Operational",
  down: "Outage confirmed",
  pending: "Waiting for checks",
  paused: "Monitoring paused",
};
function timestamp(date) {
  return new Date(date).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}
function PublicStatusPage() {
  const { name, services, incidents } = Route.useLoaderData();
  const outage = services.some(({ status }) => status === "down");
  const operational = services.length > 0 && services.every(({ status }) => status === "up");
  const summary = outage
    ? "Service disruption"
    : operational
      ? "All services operational"
      : "See current service status";
  const Icon = outage ? CircleAlert : operational ? CircleCheck : Activity;
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-8 sm:py-20">
      <header className="mb-8">
        <p className="mb-2 text-sm font-medium text-muted-foreground">Service status</p>
        <h1 className="break-words text-4xl font-semibold">{name}</h1>
      </header>
      <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-5 py-4">
        <Icon
          aria-hidden="true"
          className={
            outage
              ? "text-destructive"
              : operational
                ? "text-success-foreground"
                : "text-muted-foreground"
          }
        />
        <p className="font-semibold">{summary}</p>
      </div>

      <section className="mt-9" aria-labelledby="services-heading">
        <h2 id="services-heading" className="mb-3 text-xl font-semibold">
          Services
        </h2>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {services.length ? (
            <ul className="divide-y divide-border">
              {services.map(({ name, status, days }, index) => (
                <li key={index} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words font-semibold">{name}</h3>
                    <Badge variant={status === "down" ? "destructive" : "secondary"}>
                      {labels[status]}
                    </Badge>
                  </div>
                  <details className="mt-3 text-sm text-muted-foreground">
                    <summary className="cursor-pointer">Uptime over the last 7 days (UTC)</summary>
                    {days.length ? (
                      <dl className="mt-2 divide-y divide-border">
                        {days.map(({ date, uptime }) => (
                          <div key={date} className="flex justify-between gap-2 py-1.5">
                            <dt>
                              <time dateTime={date}>{date}</time>
                            </dt>
                            <dd>{uptime.toFixed(2) + "%"}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="mt-2">No checks recorded in this period.</p>
                    )}
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-muted-foreground">There are no services on this page.</p>
          )}
        </div>
      </section>

      <section className="mt-9" aria-labelledby="incident-heading">
        <h2 id="incident-heading" className="mb-3 text-xl font-semibold">
          Recent incidents
        </h2>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {incidents.length ? (
            <ul className="divide-y divide-border">
              {incidents.map(({ service, openedAt, closedAt }, index) => (
                <li key={index} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words font-semibold">{service}</h3>
                    <Badge variant={closedAt ? "secondary" : "destructive"}>
                      {closedAt ? "Resolved" : "Ongoing"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Started <time dateTime={openedAt}>{timestamp(openedAt)}</time>
                  </p>
                  {closedAt ? (
                    <p className="text-sm text-muted-foreground">
                      Resolved <time dateTime={closedAt}>{timestamp(closedAt)}</time>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-5 text-sm text-muted-foreground">No recent incidents.</p>
          )}
        </div>
      </section>
    </main>
  );
}
