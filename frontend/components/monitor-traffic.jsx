import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { TrendChart } from "./trend-chart.jsx";
import { Button } from "./ui/button.jsx";
import { Input } from "./ui/input.jsx";
async function trafficRequest(path, method) {
  const response = await fetch(path, { method });
  if (!response.ok) throw new Error("Traffic metrics request failed.");
  return response;
}
export function MonitorTraffic({ monitorId }) {
  const path = "/api/v1/monitors/" + monitorId + "/traffic";
  const endpoint =
    typeof window === "undefined" ? path : new URL(path, window.location.origin).href;
  const queryKey = ["monitor-traffic", monitorId];
  const queryClient = useQueryClient();
  const [key, setKey] = useState(null);
  const traffic = useQuery({
    queryKey,
    queryFn: async () => await (await trafficRequest(path, "GET")).json(),
    refetchInterval: 15_000,
  });
  const manageKey = useMutation({
    mutationFn: async (method) => {
      const response = await trafficRequest(path, method);
      return method === "PUT" ? (await response.json()).key : null;
    },
    onSuccess: async (createdKey) => {
      setKey(createdKey);
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const data = traffic.data;
  return (
    <section className="space-y-4" aria-labelledby="service-traffic">
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 id="service-traffic" className="text-lg font-semibold">
          Service traffic
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Reports from your application over the last 60 completed minutes (UTC).
        </p>
        {traffic.isPending ? (
          <p className="mt-3 text-sm" role="status">
            Loading traffic metrics…
          </p>
        ) : null}
        {traffic.isError ? (
          <p className="mt-3 text-sm text-destructive" role="alert">
            Traffic metrics could not be loaded.
          </p>
        ) : null}
        {data ? (
          <>
            <dl className="my-4 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-muted-foreground">Requests per second</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {data.requestsPerSecond?.toFixed(2) ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Server error rate (5xx)</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {data.errorRate === null ? "—" : data.errorRate.toFixed(2) + "%"}
                </dd>
              </div>
            </dl>
            <p className="text-sm text-muted-foreground">
              {data.reportedMinutes} of 60 minutes reported. Requests per second averages the
              reported minutes.
            </p>
            <details className="mt-4 text-sm" open={!data.connected || key ? true : undefined}>
              <summary className="cursor-pointer font-medium">Connect a traffic reporter</summary>
              <div className="mt-3 space-y-3">
                <p className="text-muted-foreground">
                  Send one report per completed minute from your app server. Use the Node.js
                  reporter described in the project README.
                </p>
                <code className="block break-all rounded-md bg-muted px-3 py-2 text-xs">
                  {endpoint}
                </code>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={manageKey.isPending}
                    onClick={() => {
                      if (
                        !data.connected ||
                        window.confirm(
                          "Replace the current traffic key? The old key will stop accepting reports.",
                        )
                      ) {
                        manageKey.mutate("PUT");
                      }
                    }}
                  >
                    {data.connected ? "Replace traffic key" : "Create traffic key"}
                  </Button>
                  {data.connected ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={manageKey.isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Revoke the traffic key? Existing traffic history will remain available.",
                          )
                        )
                          manageKey.mutate("DELETE");
                      }}
                    >
                      Revoke key
                    </Button>
                  ) : null}
                </div>
                {key ? (
                  <div className="space-y-2">
                    <label htmlFor="traffic-key">Traffic key</label>
                    <Input
                      id="traffic-key"
                      readOnly
                      value={key}
                      onFocus={(event) => event.target.select()}
                    />
                    <p className="text-muted-foreground">
                      Save this key in your app server’s environment. It is shown once.
                    </p>
                  </div>
                ) : null}
                {manageKey.isError ? (
                  <p role="alert" className="text-destructive">
                    The traffic key could not be updated.
                  </p>
                ) : null}
              </div>
            </details>
          </>
        ) : null}
      </div>
      {data ? <TrendChart kind="throughput" points={data.points} /> : null}
    </section>
  );
}
