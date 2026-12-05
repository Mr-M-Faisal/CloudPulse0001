import { useState, type FormEvent } from "react";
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
  Plus,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";

import { monitorInputSchema, type MonitorInput } from "../backend/monitor-schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type DashboardView = "overview" | "monitors" | "incidents" | "status";

type DraftMonitor = MonitorInput & {
  id: string;
  hostname: string;
};

const navigation: Array<{ id: DashboardView; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "monitors", label: "Monitors", icon: Globe },
  { id: "incidents", label: "Incidents", icon: Bell },
  { id: "status", label: "Status pages", icon: ChartNoAxesCombined },
];

export function CloudPulseDashboard({ user }: { user: User }) {
  const [view, setView] = useState<DashboardView>("overview");
  const [drafts, setDrafts] = useState<DraftMonitor[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const router = useRouter();

  async function handleSignOut() {
    setNotice("");
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setNotice("Sign out could not be completed. Please try again.");
      return;
    }
    await router.navigate({ to: "/", replace: true });
  }

  function startAddingMonitor() {
    setView("monitors");
    setShowForm(true);
    setNotice("");
  }

  function addDraft(monitor: MonitorInput) {
    const parsedUrl = new URL(monitor.url);
    setDrafts((current) => [
      {
        ...monitor,
        id: crypto.randomUUID(),
        hostname: parsedUrl.hostname,
      },
      ...current,
    ]);
    setShowForm(false);
    setNotice(`“${monitor.name}” was added as a draft. Live checks are not running yet.`);
  }

  function removeDraft(id: string) {
    setDrafts((current) => current.filter((monitor) => monitor.id !== id));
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
            Private network targets will be blocked before live monitoring begins.
          </p>
        </div>
        <div className="mt-4 flex items-center gap-2 px-3 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-warning" />
          Setup in progress
        </div>
        <AccountControl user={user} onSignOut={handleSignOut} />
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 sm:px-6 lg:hidden">
          <Brand compact />
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="border-warning/40 bg-warning/15 text-warning-foreground">
              Preview
            </Badge>
            <AccountControl user={user} onSignOut={handleSignOut} compact />
          </div>
        </header>

        <div className="border-b border-border bg-card px-3 py-2 lg:hidden">
          <DashboardNavigation view={view} onSelect={setView} compact />
        </div>

        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3">
            <div className="flex items-start gap-3">
              <Cloud aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning-foreground" />
              <div>
                <p className="text-sm font-semibold">Preview workspace</p>
                <p className="text-sm text-muted-foreground">
                  Drafts stay in this session. Live checks are not running yet.
                </p>
              </div>
            </div>
            <Badge variant="outline" className="border-warning/40 bg-background text-warning-foreground">
              Setup in progress
            </Badge>
          </div>

          {notice ? (
            <div role="status" className="mb-5 rounded-md border border-success/30 bg-success/10 px-4 py-3 text-sm text-success-foreground">
              {notice}
            </div>
          ) : null}

          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-sm font-medium text-muted-foreground">Your monitoring workspace</p>
              <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
                {view === "overview" ? "Everything, at a glance." : navigation.find((item) => item.id === view)?.label}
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
            <OverviewView drafts={drafts} onAdd={startAddingMonitor} onRemove={removeDraft} />
          ) : null}
          {view === "monitors" ? (
            <MonitorsView
              drafts={drafts}
              showForm={showForm}
              onAdd={addDraft}
              onCancel={() => setShowForm(false)}
              onStartAdd={() => setShowForm(true)}
              onRemove={removeDraft}
            />
          ) : null}
          {view === "incidents" ? (
            <EmptyView
              icon={CircleCheck}
              title="No incidents to show"
              description="Incident history will appear here after live checks are connected."
            />
          ) : null}
          {view === "status" ? (
            <EmptyView
              icon={ChartNoAxesCombined}
              title="No status pages yet"
              description="Public status pages can be created after your services are being monitored."
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Activity aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </div>
      <div>
        <p className="text-lg font-bold leading-5">CloudPulse</p>
        {!compact ? <p className="mt-1 text-xs text-muted-foreground">Service health, made clear</p> : null}
      </div>
    </div>
  );
}

function AccountControl({
  user,
  onSignOut,
  compact = false,
}: {
  user: User;
  onSignOut: () => void;
  compact?: boolean;
}) {
  const rawDisplayName = user.user_metadata["display_name"];
  const displayName =
    typeof rawDisplayName === "string" && rawDisplayName.trim().length > 0
      ? rawDisplayName.trim()
      : user.email?.split("@")[0] ?? "Account";
  const accountDetail = compact ? displayName : user.email ?? "Signed in";

  return (
    <div className={compact ? "flex min-w-0 items-center gap-1" : "mt-4 flex min-w-0 items-center gap-2 border-t border-border pt-4"}>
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

function DashboardNavigation({
  view,
  onSelect,
  compact = false,
}: {
  view: DashboardView;
  onSelect: (nextView: DashboardView) => void;
  compact?: boolean;
}) {
  return (
    <nav aria-label="Workspace" className={compact ? "flex gap-1 overflow-x-auto" : "flex flex-col gap-1"}>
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

function OverviewView({
  drafts,
  onAdd,
  onRemove,
}: {
  drafts: DraftMonitor[];
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="space-y-6">
      <section aria-label="Monitoring summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricTile icon={Globe} label="Monitors" value="0" detail="No live checks yet" tone="green" />
        <MetricTile icon={CircleAlert} label="Open incidents" value="0" detail="Nothing to resolve" tone="coral" />
        <MetricTile icon={ChartNoAxesCombined} label="30-day uptime" value="—" detail="Waiting for first check" tone="amber" />
        <MetricTile icon={Activity} label="Average response" value="—" detail="Waiting for first check" tone="blue" />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)]">
        <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Response time</h2>
              <p className="mt-1 text-sm text-muted-foreground">Recent check history</p>
            </div>
            <Badge variant="outline" className="shrink-0">Last 24 hours</Badge>
          </div>
          <div className="flex min-h-44 flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/40 px-4 text-center">
            <div className="mb-3 flex size-11 items-center justify-center rounded-md bg-chart-2/10 text-chart-2">
              <Activity aria-hidden="true" className="size-5" />
            </div>
            <p className="text-sm font-medium">Your first response-time reading will appear here</p>
            <p className="mt-1 text-xs text-muted-foreground">Add a monitor to start building a history.</p>
          </div>
        </div>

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
          <div className="flex min-h-44 flex-col items-center justify-center rounded-md bg-muted/40 px-4 text-center">
            <CircleCheck aria-hidden="true" className="mb-3 size-7 text-success" />
            <p className="text-sm font-medium">No incidents to show</p>
            <p className="mt-1 text-xs text-muted-foreground">Your incident timeline starts with your first live check.</p>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold">Monitors</h2>
            <p className="mt-1 text-sm text-muted-foreground">Websites and APIs in your workspace</p>
          </div>
          <Button type="button" variant="outline" onClick={onAdd} className="gap-2">
            <Plus aria-hidden="true" className="size-4" />
            Add monitor
          </Button>
        </div>
        <MonitorList drafts={drafts} onAdd={onAdd} onRemove={onRemove} />
      </section>
    </div>
  );
}

function MetricTile({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  tone: "green" | "coral" | "amber" | "blue";
}) {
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
  drafts,
  showForm,
  onAdd,
  onCancel,
  onStartAdd,
  onRemove,
}: {
  drafts: DraftMonitor[];
  showForm: boolean;
  onAdd: (monitor: MonitorInput) => void;
  onCancel: () => void;
  onStartAdd: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-lg font-semibold">Your monitors</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add the websites and APIs you want to keep an eye on.</p>
        </div>
        {!showForm ? (
          <Button type="button" onClick={onStartAdd} className="gap-2">
            <Plus aria-hidden="true" className="size-4" />
            Add monitor
          </Button>
        ) : null}
      </div>

      {showForm ? <MonitorForm onAdd={onAdd} onCancel={onCancel} /> : null}
      <MonitorList drafts={drafts} onAdd={onStartAdd} onRemove={onRemove} />
    </section>
  );
}

function MonitorForm({
  onAdd,
  onCancel,
}: {
  onAdd: (monitor: MonitorInput) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = monitorInputSchema.safeParse({ name, url });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Check the monitor details and try again.");
      return;
    }
    onAdd(result.data);
  }

  return (
    <form onSubmit={handleSubmit} className="border-b border-border bg-muted/35 p-5 sm:p-6">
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
      </div>
      {error ? <p role="alert" className="mb-4 text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="gap-2">
          <Plus aria-hidden="true" className="size-4" />
          Save draft
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

function MonitorList({
  drafts,
  onAdd,
  onRemove,
}: {
  drafts: DraftMonitor[];
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  if (drafts.length === 0) {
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
      {drafts.map((monitor) => (
        <div key={monitor.id} className="flex min-w-0 items-center gap-3 px-5 py-4 sm:px-6">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-chart-2/10 text-chart-2">
            <Globe aria-hidden="true" className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{monitor.name}</p>
            <p className="truncate text-xs text-muted-foreground">{monitor.hostname}</p>
          </div>
          <Badge variant="outline" className="shrink-0 border-warning/40 bg-warning/15 text-warning-foreground">
            Draft
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${monitor.name} draft`}
            title="Remove draft"
            onClick={() => onRemove(monitor.id)}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function EmptyView({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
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