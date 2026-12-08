import { useState } from "react";
import { Activity, LoaderCircle, Mail } from "lucide-react";
import { Button } from "../../components/ui/button.jsx";
import { Input } from "../../components/ui/input.jsx";
import { Label } from "../../components/ui/label.jsx";
import { authClient } from "../../lib/auth-client.js";
export function AuthScreen() {
  const [mode, setMode] = useState("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function handleEmailSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const credentials = { email: email.trim(), password };
      const result =
        mode === "sign-up"
          ? await authClient.signUp.email({ ...credentials, name: displayName.trim() })
          : await authClient.signIn.email(credentials);
      if (result.error?.status === 429) {
        setError("Too many requests. Wait a moment and try again.");
      } else if (result.error?.status === 503) {
        setError("Authentication is temporarily unavailable.");
      } else if (result.error) {
        setError(result.error.message ?? "Sign-in could not be completed.");
      }
    } catch {
      setError("We couldn’t complete that request. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const isSignUp = mode === "sign-up";
  return (
    <main className="flex min-h-screen flex-col bg-background lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(400px,0.95fr)]">
      <section className="order-2 flex min-h-0 flex-col justify-between bg-sidebar px-6 py-6 sm:px-10 sm:py-8 lg:order-1 lg:min-h-screen lg:px-14 lg:py-12">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Activity aria-hidden="true" className="size-5" strokeWidth={2.5} />
          </div>
          <span className="text-xl font-bold">CloudPulse</span>
        </div>
        <div className="max-w-xl py-10 lg:py-16">
          <p className="mb-4 text-sm font-semibold text-primary">WEBSITE &amp; API MONITORING</p>
          <h1 className="max-w-lg text-4xl font-semibold leading-tight sm:text-5xl">
            Clear signals for the services you rely on.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
            Bring availability, response times, and incidents together in one friendly workspace.
          </p>
          <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
            <div className="rounded-md border border-border/70 bg-background/80 p-3">
              <span className="mb-3 flex size-8 items-center justify-center rounded-md bg-chart-2/10 text-chart-2">
                <Activity aria-hidden="true" className="size-4" />
              </span>
              <p className="text-xs font-medium">Availability</p>
            </div>
            <div className="rounded-md border border-border/70 bg-background/80 p-3">
              <span className="mb-3 flex size-8 items-center justify-center rounded-md bg-chart-3/10 text-chart-3">
                <Mail aria-hidden="true" className="size-4" />
              </span>
              <p className="text-xs font-medium">Response time</p>
            </div>
            <div className="rounded-md border border-border/70 bg-background/80 p-3">
              <span className="mb-3 flex size-8 items-center justify-center rounded-md bg-chart-5/10 text-chart-5">
                <Activity aria-hidden="true" className="size-4" />
              </span>
              <p className="text-xs font-medium">Incidents</p>
            </div>
          </div>
        </div>
        <p className="hidden text-xs text-muted-foreground lg:block">
          A calm view of what’s up, what’s changed, and what needs attention.
        </p>
      </section>

      <section className="order-1 flex items-center justify-center px-5 py-5 sm:px-10 sm:py-8 lg:order-2 lg:px-12 lg:py-10">
        <div className="w-full max-w-md">
          <p className="mb-2 text-sm font-medium text-muted-foreground">Workspace access</p>
          <h2 className="text-3xl font-semibold">
            {isSignUp ? "Create your account" : "Welcome back"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {isSignUp
              ? "Start a workspace for the websites and APIs you care about."
              : "Sign in to open your monitoring workspace."}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-2 rounded-md bg-muted p-1">
            <Button
              type="button"
              variant={isSignUp ? "ghost" : "secondary"}
              aria-pressed={!isSignUp}
              onClick={() => {
                setMode("sign-in");
                setError("");
              }}
              className="h-9"
            >
              Sign in
            </Button>
            <Button
              type="button"
              variant={isSignUp ? "secondary" : "ghost"}
              aria-pressed={isSignUp}
              onClick={() => {
                setMode("sign-up");
                setError("");
              }}
              className="h-9"
            >
              Create account
            </Button>
          </div>

          <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
            {isSignUp ? (
              <div className="space-y-2">
                <Label htmlFor="display-name">Display name</Label>
                <Input
                  id="display-name"
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Your name"
                  required
                  disabled={busy}
                />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                disabled={busy}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={isSignUp ? "new-password" : "current-password"}
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={busy}
              />
            </div>

            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}

            <Button type="submit" disabled={busy} className="h-11 w-full gap-2">
              {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
              {isSignUp ? "Create account" : "Sign in with email"}
            </Button>
          </form>

          <p className="mt-5 hidden text-center text-xs leading-5 text-muted-foreground sm:block">
            By continuing, you agree to use CloudPulse responsibly and only monitor services you’re
            authorized to check.
          </p>
        </div>
      </section>
    </main>
  );
}
