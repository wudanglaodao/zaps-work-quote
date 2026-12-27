import { describe, expect, it } from "vitest";
import { resolveLegacyRedirect } from "./lib/redirects";

describe("domain and legacy-path redirects", () => {
  it("permanently sends zaps.work and quote.loeme.com requests to tools.loeme.com and keeps their path and query", () => {
    const redirect = resolveLegacyRedirect(new URL("https://zaps.work/calculators/window-cleaning-quote?currency=JPY"));

    expect(redirect).toEqual({
      status: 301,
      location: "https://tools.loeme.com/calculators/window-cleaning-quote?currency=JPY",
    });
  });

  it("keeps the former tools path redirect on the new domain", () => {
    const redirect = resolveLegacyRedirect(new URL("https://tools.loeme.com/zh-hans/tools/laser-cutting-cost-calculator"));

    expect(redirect).toEqual({
      status: 301,
      location: "https://tools.loeme.com/zh-hans/calculators/laser-cutting-cost-calculator",
    });
  });

  it("sends legacy-domain tools URLs directly to their final calculator URL", () => {
    const redirect = resolveLegacyRedirect(new URL("https://quote.loeme.com/tools/3d-print-cost-calculator"));

    expect(redirect).toEqual({
      status: 301,
      location: "https://tools.loeme.com/calculators/3d-print-cost-calculator",
    });
  });

  it("sends the www host to the canonical tools.loeme.com host", () => {
    const redirect = resolveLegacyRedirect(new URL("https://www.tools.loeme.com/guides?source=bookmark"));

    expect(redirect).toEqual({
      status: 301,
      location: "https://tools.loeme.com/guides?source=bookmark",
    });
  });

  it("redirects legacy /en routes to unprefixed canonical URLs except /en/daily", () => {
    expect(resolveLegacyRedirect(new URL("https://tools.loeme.com/en"))).toEqual({
      status: 301,
      location: "https://tools.loeme.com/",
    });
    expect(resolveLegacyRedirect(new URL("https://tools.loeme.com/en/calculators/roofing-quote-calculator"))).toEqual({
      status: 301,
      location: "https://tools.loeme.com/calculators/roofing-quote-calculator",
    });
    expect(resolveLegacyRedirect(new URL("https://tools.loeme.com/en/daily/2026-07-01"))).toBeNull();
  });

  it("does not redirect canonical tools.loeme.com routes", () => {
    expect(resolveLegacyRedirect(new URL("https://tools.loeme.com/"))).toBeNull();
    expect(resolveLegacyRedirect(new URL("https://tools.loeme.com/calculators/3d-print-cost-calculator"))).toBeNull();
  });
});
