import { describe, expect, it, vi } from "vitest";
import worker from "./index";
import type { WorkerEnv } from "./types";

function createMockEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  return {
    ASSETS: {
      fetch: vi.fn(async (input) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        if (url.endsWith("/404.html")) {
          return new Response("<html>404</html>", {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        }
        return new Response("Not Found", { status: 404 });
      }),
    },
    ...overrides,
  };
}

describe("Cloudflare static worker entry", () => {
  it("redirects legacy hosts and paths with 301", async () => {
    const env = createMockEnv();
    const res = await worker.fetch(new Request("https://zaps.work/tools/3d-print-cost-calculator?currency=EUR"), env);

    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("https://tools.loeme.com/calculators/3d-print-cost-calculator?currency=EUR");
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it("returns 410 for valid legacy daily dates and 404 otherwise", async () => {
    const env = createMockEnv();
    const gone = await worker.fetch(new Request("https://tools.loeme.com/en/daily/2026-07-01"), env);
    expect(gone.status).toBe(410);
    expect(gone.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

    const invalid = await worker.fetch(new Request("https://tools.loeme.com/en/daily/invalid"), env);
    expect(invalid.status).toBe(404);
  });

  it("reports health status with and without D1 binding", async () => {
    const noDbRes = await worker.fetch(new Request("https://tools.loeme.com/api/health"), createMockEnv());
    expect(noDbRes.status).toBe(200);
    expect(await noDbRes.json()).toMatchObject({ status: "ok", service: "tools.loeme.com", analytics: "not_configured" });

    const all = vi.fn().mockResolvedValue({ results: [{ id: 1 }] });
    const prepare = vi.fn().mockReturnValue({ all, bind: vi.fn() });
    const dbRes = await worker.fetch(new Request("https://tools.loeme.com/api/health"), createMockEnv({ DB: { prepare } }));
    expect(dbRes.status).toBe(200);
    expect(await dbRes.json()).toMatchObject({ status: "ok", service: "tools.loeme.com", analytics: "ready" });
  });

  it("serves static 404.html with status 404 for unknown routes", async () => {
    const env = createMockEnv();
    const res = await worker.fetch(new Request("https://tools.loeme.com/non-existent-page"), env);

    expect(res.status).toBe(404);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(await res.text()).toContain("404");
  });

  it("validates analytics events on POST /api/events", async () => {
    const env = createMockEnv();
    const badRes = await worker.fetch(
      new Request("https://tools.loeme.com/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invalid: true }),
      }),
      env,
    );
    expect(badRes.status).toBe(400);

    const getRes = await worker.fetch(new Request("https://tools.loeme.com/api/events"), env);
    expect(getRes.status).toBe(405);
  });
});
