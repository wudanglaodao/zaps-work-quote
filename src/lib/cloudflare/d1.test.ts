import { describe, expect, it, vi } from "vitest";
import { insertAnalyticsEvent, isD1Configured } from "./d1";

describe("Cloudflare D1 analytics client", () => {
  it("uses the Worker D1 binding and parameterized SQL", async () => {
    const run = vi.fn().mockResolvedValue({ success: true });
    const bind = vi.fn().mockReturnValue({ run });
    const prepare = vi.fn().mockReturnValue({ bind });

    await insertAnalyticsEvent(
      {
        eventType: "pdf_exported",
        toolSlug: "3d-print-cost-calculator",
        toolVersion: "1.0.0",
        formulaVersion: "3d-print-v1",
        locale: "en",
        currency: "USD",
        timeZone: "Asia/Shanghai",
        countryCode: "CN",
        regionCode: "SH",
        ipHash: "a".repeat(64),
        itemCount: 1,
        totalCost: 10,
        quoteTotal: 15,
        margin: 0.33,
        quoteSnapshot: { kind: "3d-print" },
      },
      { prepare },
    );

    expect(prepare).toHaveBeenCalledWith(expect.stringContaining("insert into analytics_events"));
    expect(bind).toHaveBeenCalledWith(
      "pdf_exported", "3d-print-cost-calculator", "1.0.0", "3d-print-v1", "en", "USD",
      "Asia/Shanghai", "CN", "SH", "a".repeat(64), 1, 10, 15, 0.33, '{"kind":"3d-print"}',
    );
    expect(run).toHaveBeenCalledOnce();
  });

  it("reports the binding as unavailable when missing", () => {
    expect(isD1Configured(undefined)).toBe(false);
    expect(isD1Configured(null)).toBe(false);
  });
});
