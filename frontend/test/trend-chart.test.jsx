import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TrendChart } from "../components/trend-chart.jsx";
describe("monitor charts", () => {
  it("shows an empty state when there are no recorded response times", () => {
    const markup = renderToStaticMarkup(
      <TrendChart
        kind="response"
        points={[{ startsAt: "2026-01-01T09:00:00.000Z", value: null }]}
      />,
    );
    expect(markup).toContain("No successful checks in this period.");
    expect(markup).not.toContain("<table");
  });
  it("renders uptime points with an accessible data table and preserves gaps", () => {
    const markup = renderToStaticMarkup(
      <TrendChart
        kind="uptime"
        points={[
          { startsAt: "2026-01-01T00:00:00.000Z", value: 0 },
          { startsAt: "2026-01-02T00:00:00.000Z", value: null },
          { startsAt: "2026-01-03T00:00:00.000Z", value: 75 },
        ]}
      />,
    );
    expect(markup).toContain("View uptime history data");
    expect(markup).toContain("<table");
    expect(markup).toContain("0.0%");
    expect(markup).toContain("75.0%");
    expect(markup).toContain("No data");
  });
});
