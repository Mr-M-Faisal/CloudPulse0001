const hourLabel = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});
const dayLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
function pointLabel(startsAt, kind, includeDate = false) {
  const date = new Date(startsAt);
  if (kind === "uptime") return dayLabel.format(date);
  const time = hourLabel.format(date);
  return includeDate ? dayLabel.format(date) + ", " + time : time;
}
function pointValue(value, kind) {
  if (value === null) return "No data";
  if (kind === "throughput") return value.toFixed(2) + " req/s";
  return kind === "uptime" ? value.toFixed(1) + "%" : Math.round(value) + " ms";
}
export function TrendChart({ kind, points }) {
  const isUptime = kind === "uptime";
  const isThroughput = kind === "throughput";
  const title = isUptime ? "Uptime history" : isThroughput ? "Request throughput" : "Response time";
  const hasPoints = points.some(({ value }) => value !== null);
  const peak = Math.max(...points.map(({ value }) => value ?? 0));
  const maximum = isUptime
    ? 100
    : isThroughput
      ? Math.max(0.1, Math.ceil(peak * 10) / 10)
      : Math.ceil(Math.max(100, peak) / 100) * 100;
  const ticks = points.filter((_, index) =>
    [0, Math.floor((points.length - 1) / 2), points.length - 1].includes(index),
  );
  return (
    <figure className="min-w-0 rounded-lg border border-border bg-card p-5 sm:p-6">
      <figcaption>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isUptime
            ? "Daily share of successful checks · 7 days (UTC)"
            : isThroughput
              ? "Requests per second in each reported minute · 60 minutes (UTC)"
              : "Hourly average of successful checks · 24 hours (UTC)"}
        </p>
      </figcaption>

      {hasPoints ? (
        <>
          <div
            aria-hidden="true"
            className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-xs text-muted-foreground"
          >
            <div className="flex h-40 flex-col items-end justify-between tabular-nums">
              <span>{pointValue(maximum, kind)}</span>
              <span>{pointValue(maximum / 2, kind)}</span>
              <span>{pointValue(0, kind)}</span>
            </div>
            <div className="relative h-40 border-b border-t border-border">
              <div className="absolute inset-x-0 top-1/2 border-t border-border" />
              <div
                className={
                  "relative flex h-full items-end px-1 " +
                  (isThroughput ? "gap-px" : "gap-1 sm:gap-2")
                }
              >
                {points.map((point) => (
                  <div key={point.startsAt} className="flex h-full min-w-0 flex-1 items-end">
                    {point.value !== null ? (
                      <div
                        title={
                          pointLabel(point.startsAt, kind, true) +
                          " UTC · " +
                          pointValue(point.value, kind)
                        }
                        style={{ height: (point.value / maximum) * 100 + "%" }}
                        className={
                          "min-h-0.5 w-full rounded-t-sm " +
                          (isUptime ? "bg-primary" : "bg-chart-3")
                        }
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
            <div className="col-start-2 mt-2 flex justify-between gap-1">
              {ticks.map((point) => (
                <span key={point.startsAt}>{pointLabel(point.startsAt, kind)}</span>
              ))}
            </div>
          </div>
          <details className="mt-4 text-xs text-muted-foreground">
            <summary className="w-fit cursor-pointer rounded-sm focus-visible:outline focus-visible:outline-ring">
              View {title.toLowerCase()} data
            </summary>
            <table className="mt-2 w-full table-fixed text-left tabular-nums">
              <thead>
                <tr>
                  <th scope="col">Time (UTC)</th>
                  <th scope="col">{title}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {points.map((point) => (
                  <tr key={point.startsAt}>
                    <td className="py-1">
                      <time dateTime={point.startsAt}>
                        {pointLabel(point.startsAt, kind, true)}
                      </time>
                    </td>
                    <td className="py-1">{pointValue(point.value, kind)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <p className="mt-5 flex min-h-40 items-center justify-center rounded-md border border-dashed border-border px-4 text-center text-sm text-muted-foreground">
          {isUptime
            ? "No checks in this period."
            : isThroughput
              ? "No traffic reports in this period."
              : "No successful checks in this period."}
        </p>
      )}
    </figure>
  );
}
