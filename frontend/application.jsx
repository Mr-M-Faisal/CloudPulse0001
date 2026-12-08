import { Activity } from "lucide-react";
import { AuthScreen } from "./features/auth/auth-screen.jsx";
import { useAuthState } from "./features/auth/auth-provider.jsx";
import { CloudPulseDashboard } from "./features/dashboard/dashboard.jsx";
export function CloudPulseApp() {
  return <AccountAwareWorkspace />;
}
function AccountAwareWorkspace() {
  const { ready, user } = useAuthState();
  if (!ready) {
    return (
      <main
        className="flex min-h-screen items-center justify-center bg-background"
        aria-label="Loading CloudPulse"
      >
        <div className="flex items-center gap-3 text-muted-foreground">
          <Activity aria-hidden="true" className="size-5 animate-pulse text-primary" />
          <span className="text-sm font-medium">Opening your workspace…</span>
        </div>
      </main>
    );
  }
  if (!user) return <AuthScreen />;
  return <CloudPulseDashboard user={user} />;
}
