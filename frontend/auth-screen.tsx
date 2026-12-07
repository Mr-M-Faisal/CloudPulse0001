import { useState, type FormEvent } from "react";
import { Activity, LoaderCircle, Mail } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useRouter } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

type AuthMode = "sign-in" | "sign-up";

export function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const router = useRouter();

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName.trim() },
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (!data.session) {
          setMode("sign-in");
          setNotice("Check your email to confirm your account before signing in.");
          return;
        }

        await router.invalidate();
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError("That email and password combination could not be verified.");
        return;
      }

      await router.invalidate();
    } catch {
      setError("We couldn’t complete that request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSocialSignIn(provider: "google" | "lovable") {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });

      if (result.error) {
        setError("That sign-in option could not be started. Please try again.");
        return;
      }

      if (result.redirected) return;
      await router.invalidate();
    } catch {
      setError("That sign-in option could not be started. Please try again.");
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
        <p className="hidden text-xs text-muted-foreground lg:block">A calm view of what’s up, what’s changed, and what needs attention.</p>
      </section>

      <section className="order-1 flex items-center justify-center px-5 py-5 sm:px-10 sm:py-8 lg:order-2 lg:px-12 lg:py-10">
        <div className="w-full max-w-md">
          <p className="mb-2 text-sm font-medium text-muted-foreground">Workspace access</p>
          <h2 className="text-3xl font-semibold">{isSignUp ? "Create your account" : "Welcome back"}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {isSignUp ? "Start a workspace for the websites and APIs you care about." : "Sign in to open your monitoring workspace."}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-2 rounded-md bg-muted p-1">
            <Button
              type="button"
              variant={isSignUp ? "ghost" : "secondary"}
              aria-pressed={!isSignUp}
              onClick={() => {
                setMode("sign-in");
                setError("");
                setNotice("");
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
                setNotice("");
              }}
              className="h-9"
            >
              Create account
            </Button>
          </div>

          <div className="mt-5 grid gap-3 min-[560px]:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void handleSocialSignIn("google")}
              className="h-11 w-full gap-3 bg-background font-medium"
            >
              <GoogleMark />
              Continue with Google
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void handleSocialSignIn("lovable")}
              className="h-11 w-full gap-3 bg-background font-medium"
            >
              <LovableMark className="size-[18px]" />
              Continue with Lovable
            </Button>
          </div>

          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs font-medium uppercase text-muted-foreground">or use email</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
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
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={busy}
              />
            </div>

            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            {notice ? <p role="status" className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success-foreground">{notice}</p> : null}

            <Button type="submit" disabled={busy} className="h-11 w-full gap-2">
              {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
              {isSignUp ? "Create account" : "Sign in with email"}
            </Button>
          </form>

          <p className="mt-5 hidden text-center text-xs leading-5 text-muted-foreground sm:block">
            By continuing, you agree to use CloudPulse responsibly and only monitor services you’re authorized to check.
          </p>
        </div>
      </section>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="size-[18px] shrink-0" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}