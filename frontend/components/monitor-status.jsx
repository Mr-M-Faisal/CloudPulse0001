import { Badge } from "./ui/badge.jsx";
export function MonitorStatus({ paused, status }) {
  if (paused) return <Badge variant="secondary">Paused</Badge>;
  if (status === "down") return <Badge variant="destructive">Down</Badge>;
  if (status === "up")
    return <Badge className="border-transparent bg-chart-2/15 text-chart-2">Up</Badge>;
  return (
    <Badge variant="outline" className="text-warning-foreground">
      Pending checks
    </Badge>
  );
}
