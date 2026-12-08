import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authClient } from "../lib/auth-client.js";
import { Badge } from "./ui/badge.jsx";
import { Button } from "./ui/button.jsx";
const settingsPath = "/api/v1/notifications/settings";
async function loadSettings(emailEnabled) {
  const request =
    emailEnabled === undefined
      ? undefined
      : {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emailEnabled }),
        };
  const response = await fetch(settingsPath, request);
  if (!response.ok) throw new Error("Notification settings could not be saved or loaded.");
  return (await response.json()).settings;
}
export function NotificationSettingsPanel({ ownerId }) {
  const queryClient = useQueryClient();
  const [pendingEmailEnabled, setPendingEmailEnabled] = useState(null);
  const queryKey = ["notification-settings", ownerId];
  const { data, isPending, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => loadSettings(),
  });
  const save = useMutation({
    mutationFn: (enabled) => loadSettings(enabled),
    onSuccess: (settings) => queryClient.setQueryData(queryKey, settings),
    onSettled: () => setPendingEmailEnabled(null),
  });
  const verifyEmail = useMutation({
    mutationFn: async (email) => {
      const result = await authClient.sendVerificationEmail({ email, callbackURL: "/" });
      if (result.error) {
        throw new Error(
          result.error.status === 429
            ? "Too many requests. Wait a moment and try again."
            : "The verification email could not be sent.",
        );
      }
    },
  });
  if (isPending) return <p role="status">Loading notification settings…</p>;
  if (isError || !data)
    return (
      <div>
        <p role="alert">Notification settings could not be loaded.</p>
        <Button className="mt-2" variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  return (
    <section
      className="max-w-2xl rounded-lg border border-border bg-card p-5"
      aria-label="Email notifications"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Delivery email</h2>
          <p className="mt-1 break-all text-sm text-muted-foreground">{data.email}</p>
        </div>
        <Badge variant={data.emailVerified ? "secondary" : "outline"}>
          {data.emailVerified ? "Verified" : "Unverified"}
        </Badge>
      </div>
      {!data.emailConfigured ? (
        <p className="mt-3 text-sm text-muted-foreground">
          An SMTP provider must be configured before CloudPulse can send email.
        </p>
      ) : !data.emailVerified ? (
        <Button
          className="mt-3"
          variant="outline"
          size="sm"
          disabled={verifyEmail.isPending}
          onClick={() => verifyEmail.mutate(data.email)}
        >
          Send verification email
        </Button>
      ) : null}
      {verifyEmail.isSuccess ? (
        <p className="mt-2 text-sm" role="status">
          Verification email requested. Check your inbox.
        </p>
      ) : null}
      {verifyEmail.error ? (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {verifyEmail.error.message}
        </p>
      ) : null}

      <div className="mt-5 border-t border-border pt-5">
        <h2 className="text-lg font-semibold">Outage and recovery emails</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage email delivery for monitors with alerts enabled.
        </p>
        <label className="mt-3 flex w-fit items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={pendingEmailEnabled ?? data.emailEnabled}
            disabled={save.isPending}
            onChange={(event) => {
              const enabled = event.target.checked;
              setPendingEmailEnabled(enabled);
              save.mutate(enabled);
            }}
          />
          Allow monitor email alerts
        </label>
        {save.isSuccess ? (
          <p className="mt-2 text-sm" role="status">
            Email preference saved.
          </p>
        ) : null}
        {save.isError ? (
          <p className="mt-2 text-sm text-destructive" role="alert">
            Email preference could not be saved.
          </p>
        ) : null}
      </div>
    </section>
  );
}
