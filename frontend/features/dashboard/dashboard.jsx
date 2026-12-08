import { useState } from "react";
import {
  Activity,
  Bell,
  ChartNoAxesCombined,
  CircleAlert,
  CircleCheck,
  Cloud,
  Globe,
  LayoutDashboard,
  LogOut,
  Pause,
  Pencil,
  Play,
  Plus,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import {
  defaultFailureThreshold,
  defaultMonitorInterval,
  defaultMonitorTimeout,
  maxFailureThreshold,
  maxMonitorTimeout,
  minFailureThreshold,
  minMonitorTimeout,
  monitorInputSchema,
  monitorIntervals,
} from "../../../backend/monitoring/monitor-schema.js";
import { Badge } from "../../components/ui/badge.jsx";
import { Button } from "../../components/ui/button.jsx";
import { Input } from "../../components/ui/input.jsx";
import { Label } from "../../components/ui/label.jsx";
import { MonitorStatus } from "../../components/monitor-status.jsx";
import { TrendChart } from "../../components/trend-chart.jsx";
import { StatusPagesManager } from "../../components/status-pages-manager.jsx";
import { NotificationSettingsPanel } from "../../components/notification-settings.jsx";
import {
  createMonitor,
  deleteMonitor,
  listMonitors,
  monitorOverview,
  setMonitorPaused,
  setMonitorPublic,
  updateMonitor,
} from "../../../backend/monitoring/monitors.functions.js";
import { authClient } from "../../lib/auth-client.js";
const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "monitors", label: "Monitors", icon: Globe },
  { id: "incidents", label: "Incidents", icon: CircleAlert },
  { id: "status", label: "Status pages", icon: ChartNoAxesCombined },
  { id: "notifications", label: "Notifications", icon: Bell },
];
export function CloudPulseDashboard({ user }) {
  const [view, setView] = useState("overview");
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const router = useRouter();
  const queryKey = ["monitors", user.id];
  const {
    data: monitors = [],
    isError,
    isPending,
  } = useQuery({
    queryKey,
    queryFn: () => listMonitors(),
    refetchInterval: 15_000,
  });
  const {
    data: overview,
    isError: overviewFailed,
    isPending: overviewLoading,
  } = useQuery({
    queryKey: ["monitor-overview", user.id],
    queryFn: () => monitorOverview(),
    refetchInterval: 15_000,
  });
  const save = useMutation({
    mutationFn: ({ id, settings }) =>
      id ? updateMonitor({ data: { ...settings, id } }) : createMonitor({ data: settings }),
    onSuccess: async () => {
      setEditor(null);
      setNotice("Monitor saved.");
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const changeMonitor = useMutation({
    mutationFn: ({ id, paused }) =>
      paused === undefined
        ? deleteMonitor({ data: id })
        : setMonitorPaused({ data: { id, paused } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const publish = useMutation({
    mutationFn: (monitor) =>
      setMonitorPublic({ data: { id: monitor.id, published: !monitor.publicId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  function openEditor(monitor) {
    if (save.isPending) return;
    save.reset();
    setView("monitors");
    setEditor({ monitor });
    setNotice("");
  }
  const monitorActions = {
    edit: openEditor,
    toggle: (monitor) => changeMonitor.mutate({ id: monitor.id, paused: !monitor.paused }),
    remove: (monitor) => {
      if (window.confirm("Remove “" + monitor.name + "” from CloudPulse?")) {
        changeMonitor.mutate({ id: monitor.id });
      }
    },
    disabled: changeMonitor.isPending || save.isPending,
  };
  async function handleSignOut() {
    setNotice("");
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await authClient.signOut();
    if (error) {
      setNotice("Sign out could not be completed. Please try again.");
      return;
    }
    await router.navigate({ to: "/", replace: true });
  }
  function startAddingMonitor() {
    openEditor(null);
  }
  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="hidden min-h-screen flex-col border-r border-border bg-sidebar px-4 py-5 lg:flex">
        <Brand />
        <div className="mb-3 mt-10 px-3 text-xs font-semibold uppercase tracking-normal text-muted-foreground">
          Workspace
        </div>
        <DashboardNavigation view={view} onSelect={setView} />
        <div className="mt-auto rounded-lg border border-border bg-card p-4">
          <div className="mb-3 flex size-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
            <ShieldCheck aria-hidden="true" className="size-5" />
          </div>
          <p className="text-sm font-semibold">Checks are protected</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Monitoring checks block private network targets.
          </p>
        </div>
        <AccountControl user={user} onSignOut={handleSignOut} />
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 sm:px-6 lg:hidden">
          <Brand compact />
          <div className="flex items-center gap-2">
            <AccountControl user={user} onSignOut={handleSignOut} compact />
          </div>
        </header>

        <div className="border-b border-border bg-card px-3 py-2 lg:hidden">
          <DashboardNavigation view={view} onSelect={setView} compact />
        </div>

        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3">
            <div className="flex items-start gap-3">
              <Cloud
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-warning-foreground"
              />
              <div>
                <p className="text-sm font-semibold">Monitoring checks</p>
                <p className="text-sm text-muted-foreground">
                  Saved monitors update while the monitoring worker is running.
                </p>
              </div>
            </div>
          </div>

          {isPending ? <p role="status">Loading monitors…</p> : null}
          {isError ? <p role="alert">Monitors could not be loaded.</p> : null}
          {overviewFailed ? <p role="alert">Check statistics could not be loaded.</p> : null}
          {changeMonitor.isError ? <p role="alert">The monitor could not be changed.</p> : null}

          {notice ? (
            <div
              role="status"
              className="mb-5 rounded-md border border-success/30 bg-success/10 px-4 py-3 text-sm text-success-foreground"
            >
              {notice}
            </div>
          ) : null}

          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-sm font-medium text-muted-foreground">
                Your monitoring workspace
              </p>
              <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
                {view === "overview"
                  ? "Everything, at a glance."
                  : navigation.find((item) => item.id === view)?.label}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                Keep websites and APIs in view, with the important signals easy to spot.
              </p>
            </div>
            <Button onClick={startAddingMonitor} className="h-10 gap-2 px-4">
              <Plus aria-hidden="true" className="size-4" />
              Add monitor
            </Button>
          </div>

          {view === "overview" ? (
            <OverviewView
              monitors={monitors}
              overview={overview}
              overviewLoading={overviewLoading}
              onAdd={startAddingMonitor}
              actions={monitorActions}
            />
          ) : null}
          {view === "monitors" ? (
            <MonitorsView
              monitors={monitors}
              editor={editor}
              canEnableEmail={Boolean(overview?.emailConfigured && user.emailVerified)}
              onSave={(settings) => save.mutate({ id: editor?.monitor?.id, settings })}
              saving={save.isPending}
              saveError={save.isError}
              onCancel={() => setEditor(null)}
              onStartAdd={startAddingMonitor}
              actions={monitorActions}
            />
          ) : null}
          {view === "incidents" ? <IncidentList incidents={overview?.incidents ?? []} /> : null}
          {view === "notifications" ? <NotificationSettingsPanel ownerId={user.id} /> : null}
          {view === "status" ? (
            <>
              <StatusPagesManager ownerId={user.id} monitors={monitors} />
              <IndividualMonitorLinks
                monitors={monitors}
                pending={publish.isPending}
                failed={publish.isError}
                onToggle={(monitor) => {
                  if (
                    monitor.publicId ||
                    window.confirm(
                      "Publish this monitor’s name and status history to anyone with the link?",
                    )
                  ) {
                    publish.mutate(monitor);
                  }
                }}
              />
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Activity aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </div>
      <div>
        <p className="text-lg font-bold leading-5">CloudPulse</p>
        {!compact ? (
          <p className="mt-1 text-xs text-muted-foreground">Service health, made clear</p>
        ) : null}
      </div>
    </div>
  );
}
function AccountControl({ user, onSignOut, compact = false }) {
  const displayName = user.name.trim() || user.email.split("@")[0] || "Account";
  const accountDetail = compact ? displayName : (user.email ?? "Signed in");
  return (
    <div
      className={
        compact
          ? "flex min-w-0 items-center gap-1"
          : "mt-4 flex min-w-0 items-center gap-2 border-t border-border pt-4"
      }
    >
      {!compact ? (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-chart-3/10 text-sm font-semibold text-chart-3">
          {displayName.slice(0, 1).toUpperCase()}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        {!compact ? <p className="truncate text-sm font-semibold">{displayName}</p> : null}
        <p className="truncate text-xs text-muted-foreground">{accountDetail}</p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Sign out"
        title="Sign out"
        onClick={() => void onSignOut()}
        className="shrink-0"
      >
        <LogOut aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}
function DashboardNavigation({ view, onSelect, compact = false }) {
  return (
    <nav
      aria-label="Workspace"
      className={compact ? "flex gap-1 overflow-x-auto" : "flex flex-col gap-1"}
    >
      {navigation.map(({ id, label, icon: Icon }) => (
        <Button
          key={id}
          type="button"
          variant={view === id ? "secondary" : "ghost"}
          aria-current={view === id ? "page" : undefined}
          onClick={() => onSelect(id)}
          className={compact ? "h-10 shrink-0 gap-2 px-3" : "h-11 w-full justify-start gap-3 px-3"}
        >
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </Button>
      ))}
    </nav>
  );
}
function formatUptime(value) {
  return value == null ? "—" : value.toFixed(2) + "%";
}
function OverviewView({ monitors, overview, overviewLoading, onAdd, actions }) {
  return (
    <div className="space-y-6">
      <section aria-label="Monitoring summary" className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <MetricTile
          icon={Globe}
          label="Monitors"
          value={overview ? String(overview.monitorTotals?.total ?? monitors.length) : "—"}
          detail={(overview?.monitorTotals?.pending ?? 0) + " awaiting checks"}
          tone="green"
        />
        <MetricTile
          icon={CircleCheck}
          label="Online"
          value={overview?.monitorTotals ? String(overview.monitorTotals.online) : "—"}
          detail="Checks are passing"
          tone="green"
        />
        <MetricTile
          icon={CircleAlert}
          label="Offline"
          value={overview?.monitorTotals ? String(overview.monitorTotals.offline) : "—"}
          detail="Confirmed outages"
          tone="coral"
        />
        <MetricTile
          icon={Pause}
          label="Paused"
          value={overview?.monitorTotals ? String(overview.monitorTotals.paused) : "—"}
          detail="Checks suspended"
          tone="amber"
        />
        <MetricTile
          icon={CircleAlert}
          label="Open incidents"
          value={overview ? String(overview.openIncidents) : "—"}
          detail="Across your monitors"
          tone="coral"
        />
        <MetricTile
          icon={ChartNoAxesCombined}
          label="24-hour uptime"
          value={formatUptime(overview?.uptimeByWindow?.last24Hours)}
          detail="Successful checks"
          tone="amber"
        />
        <MetricTile
          icon={ChartNoAxesCombined}
          label="7-day uptime"
          value={formatUptime(overview?.uptimeByWindow?.last7Days)}
          detail="Successful checks"
          tone="amber"
        />
        <MetricTile
          icon={ChartNoAxesCombined}
          label="30-day uptime"
          value={formatUptime(overview?.uptimeByWindow?.last30Days)}
          detail="Successful checks"
          tone="amber"
        />
        <MetricTile
          icon={Activity}
          label="Average response"
          value={overview?.responseMs == null ? "—" : overview.responseMs + " ms"}
          detail="Last 24 hours"
          tone="blue"
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-2" aria-label="Monitoring charts">
        {overviewLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading chart data…
          </p>
        ) : (
          <>
            <TrendChart kind="response" points={overview?.responseTrend ?? []} />
            <TrendChart kind="uptime" points={overview?.uptimeTrend ?? []} />
          </>
        )}
      </section>

      <section>
        <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Recent incidents</h2>
              <p className="mt-1 text-sm text-muted-foreground">Service interruptions</p>
            </div>
            <div className="flex size-9 items-center justify-center rounded-md bg-chart-4/20 text-warning-foreground">
              <Bell aria-hidden="true" className="size-4" />
            </div>
          </div>
          <IncidentList incidents={overview?.incidents.slice(0, 3) ?? []} />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold">Monitors</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Websites and APIs in your workspace
            </p>
          </div>
          <Button type="button" variant="outline" onClick={onAdd} className="gap-2">
            <Plus aria-hidden="true" className="size-4" />
            Add monitor
          </Button>
        </div>
        <MonitorList monitors={monitors} onAdd={onAdd} actions={actions} />
      </section>
    </div>
  );
}
function MetricTile({ icon: Icon, label, value, detail, tone }) {
  const toneClass = {
    green: "bg-chart-2/10 text-chart-2",
    coral: "bg-chart-5/10 text-chart-5",
    amber: "bg-chart-4/25 text-warning-foreground",
    blue: "bg-chart-3/10 text-chart-3",
  }[tone];
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <div className={`flex size-9 shrink-0 items-center justify-center rounded-md ${toneClass}`}>
          <Icon aria-hidden="true" className="size-4" />
        </div>
      </div>
      <p className="text-2xl font-semibold leading-none tabular-nums sm:text-3xl">{value}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{detail}</p>
    </div>
  );
}
function MonitorsView({
  monitors,
  editor,
  canEnableEmail,
  saving,
  saveError,
  onSave,
  onCancel,
  onStartAdd,
  actions,
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-lg font-semibold">Your monitors</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add the websites and APIs you want to keep an eye on.
          </p>
        </div>
        {!editor ? (
          <Button type="button" onClick={onStartAdd} className="gap-2">
            <Plus aria-hidden="true" className="size-4" />
            Add monitor
          </Button>
        ) : null}
      </div>

      {editor ? (
        <MonitorForm
          key={editor.monitor?.id ?? "new"}
          monitor={editor.monitor}
          canEnableEmail={canEnableEmail}
          onAdd={onSave}
          onCancel={onCancel}
          saving={saving}
          saveError={saveError}
        />
      ) : null}
      <MonitorList monitors={monitors} onAdd={onStartAdd} actions={actions} />
    </section>
  );
}
function MonitorForm({ monitor, canEnableEmail, saving, saveError, onAdd, onCancel }) {
  const [emailAlerts, setEmailAlerts] = useState(monitor?.emailAlerts ?? false);
  const [name, setName] = useState(monitor?.name ?? "");
  const [url, setUrl] = useState(monitor?.url ?? "");
  const [intervalMinutes, setIntervalMinutes] = useState(
    monitor?.intervalMinutes ?? defaultMonitorInterval,
  );
  const [timeoutSeconds, setTimeoutSeconds] = useState(
    monitor?.timeoutSeconds ?? defaultMonitorTimeout,
  );
  const [failureThreshold, setFailureThreshold] = useState(
    monitor?.failureThreshold ?? defaultFailureThreshold,
  );
  const [error, setError] = useState("");
  function handleSubmit(event) {
    event.preventDefault();
    const result = monitorInputSchema.safeParse({
      name,
      url,
      intervalMinutes,
      timeoutSeconds,
      failureThreshold,
      emailAlerts,
    });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Check the monitor details and try again.");
      return;
    }
    setError("");
    onAdd(result.data);
  }
  return (
    <form onSubmit={handleSubmit} className="border-b border-border bg-muted/35 p-5 sm:p-6">
      <h3 className="mb-4 font-semibold">{monitor ? "Edit monitor" : "Add monitor"}</h3>
      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="monitor-name">Monitor name</Label>
          <Input
            id="monitor-name"
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Main website"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="monitor-url">Website or API address</Label>
          <Input
            id="monitor-url"
            type="url"
            inputMode="url"
            autoComplete="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="monitor-interval">Check interval</Label>
          <select
            id="monitor-interval"
            value={intervalMinutes}
            onChange={(event) => setIntervalMinutes(Number(event.target.value))}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {monitorIntervals.map((interval) => (
              <option key={interval} value={interval}>
                {interval === 1 ? "Every minute" : "Every " + interval + " minutes"}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="monitor-timeout">Request timeout (seconds)</Label>
          <Input
            id="monitor-timeout"
            type="number"
            value={timeoutSeconds || ""}
            min={minMonitorTimeout}
            max={maxMonitorTimeout}
            step={1}
            required
            onChange={(event) => setTimeoutSeconds(Number(event.target.value))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="monitor-failure-threshold">Consecutive failures before an outage</Label>
          <Input
            id="monitor-failure-threshold"
            type="number"
            value={failureThreshold || ""}
            min={minFailureThreshold}
            max={maxFailureThreshold}
            step={1}
            required
            onChange={(event) => setFailureThreshold(Number(event.target.value))}
          />
        </div>
      </div>
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={emailAlerts}
          disabled={!canEnableEmail && !emailAlerts}
          onChange={(event) => setEmailAlerts(event.target.checked)}
        />
        Email me about outages and recoveries
      </label>
      {!canEnableEmail && !emailAlerts ? (
        <p className="mb-4 text-xs text-muted-foreground">
          Requires an SMTP provider and a verified email.
        </p>
      ) : null}
      {error || saveError ? (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error || "The monitor could not be saved."}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={saving} className="gap-2">
          <Plus aria-hidden="true" className="size-4" />
          {saving ? "Saving…" : "Save monitor"}
        </Button>
        <Button type="button" variant="ghost" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
function MonitorList({ monitors, onAdd, actions }) {
  if (monitors.length === 0) {
    return (
      <div className="flex flex-col items-center px-5 py-12 text-center sm:px-6">
        <div className="mb-4 flex size-12 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
          <Server aria-hidden="true" className="size-5" />
        </div>
        <h3 className="text-base font-semibold">No monitors added</h3>
        <p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
          Add a website or API address to start setting up your monitoring list.
        </p>
        <Button type="button" variant="outline" onClick={onAdd} className="mt-5 gap-2">
          <Plus aria-hidden="true" className="size-4" />
          Add your first monitor
        </Button>
      </div>
    );
  }
  return (
    <div className="divide-y divide-border">
      {monitors.map((monitor) => (
        <div key={monitor.id} className="flex min-w-0 items-center gap-3 px-5 py-4 sm:px-6">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-chart-2/10 text-chart-2">
            <Globe aria-hidden="true" className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <Link
              to="/monitors/$id"
              params={{ id: monitor.id }}
              preload={false}
              className="block truncate text-sm font-semibold hover:underline"
            >
              {monitor.name}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {monitor.hostname} · {monitor.intervalMinutes} min · {monitor.timeoutSeconds}s timeout
            </p>
            {monitor.lastCheck ? (
              <p className="truncate text-xs text-muted-foreground">
                {monitor.lastCheck.reason ?? monitor.lastCheck.responseMs + " ms"}
                {" · "}
                {new Date(monitor.lastCheck.checkedAt).toLocaleString()}
              </p>
            ) : null}
          </div>
          <MonitorStatus paused={monitor.paused} status={monitor.status} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={actions.disabled}
            aria-label={"Edit " + monitor.name}
            title="Edit monitor"
            onClick={() => actions.edit(monitor)}
          >
            <Pencil aria-hidden="true" className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={actions.disabled}
            aria-label={(monitor.paused ? "Resume " : "Pause ") + monitor.name}
            title={monitor.paused ? "Resume monitor" : "Pause monitor"}
            onClick={() => actions.toggle(monitor)}
          >
            {monitor.paused ? (
              <Play aria-hidden="true" className="size-4" />
            ) : (
              <Pause aria-hidden="true" className="size-4" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={actions.disabled}
            aria-label={`Remove ${monitor.name}`}
            title="Remove monitor"
            onClick={() => actions.remove(monitor)}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
function formatIncidentDuration(durationMs) {
  const seconds = Math.floor(durationMs / 1_000);
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return seconds + "s";
  if (minutes < 60) return minutes + "m " + (seconds % 60) + "s";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + "h " + (minutes % 60) + "m";
  return Math.floor(hours / 24) + "d " + (hours % 24) + "h";
}
function IncidentList({ incidents }) {
  if (incidents.length === 0) {
    return (
      <EmptyView
        icon={CircleCheck}
        title="No incidents"
        description="Confirmed outages appear here."
      />
    );
  }
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {incidents.map((incident) => (
        <li key={incident.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{incident.name ?? "Deleted monitor"}</p>
            <p className="text-xs text-muted-foreground">
              Opened {new Date(incident.openedAt).toLocaleString()}
            </p>
            {incident.closedAt ? (
              <p className="text-xs text-muted-foreground">
                Resolved {new Date(incident.closedAt).toLocaleString()}
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Duration {formatIncidentDuration(incident.durationMs)}
            </p>
          </div>
          <Badge variant={incident.closedAt ? "secondary" : "destructive"}>
            {incident.closedAt ? "Resolved" : "Open"}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
function IndividualMonitorLinks({ monitors, pending, failed, onToggle }) {
  if (monitors.length === 0) {
    return (
      <EmptyView
        icon={ChartNoAxesCombined}
        title="No monitors"
        description="Add a monitor to publish its status."
      />
    );
  }
  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <h2 className="mb-1 text-lg font-semibold">Individual monitor links</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Share a status link for a single monitor.
      </p>
      {failed ? <p role="alert">The publication setting could not be updated.</p> : null}
      <ul className="divide-y divide-border">
        {monitors.map((monitor) => (
          <li key={monitor.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <p className="text-sm font-semibold">{monitor.name}</p>
              {monitor.publicId ? (
                <a className="text-sm text-primary underline" href={"/status/" + monitor.publicId}>
                  Open public status page
                </a>
              ) : null}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => onToggle(monitor)}
            >
              {monitor.publicId ? "Unpublish" : "Publish"}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
function EmptyView({ icon: Icon, title, description }) {
  return (
    <section className="flex min-h-72 flex-col items-center justify-center rounded-lg border border-border bg-card px-6 py-12 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
        <Icon aria-hidden="true" className="size-5" />
      </div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
    </section>
  );
}
