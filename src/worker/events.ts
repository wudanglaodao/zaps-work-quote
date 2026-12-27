import { hashIpAddress } from "../lib/analytics/ip";
import { analyticsEventSchema } from "../lib/analytics/schema";
import { insertAnalyticsEvent, isD1Configured } from "../lib/cloudflare/d1";
import type { WorkerEnv, WorkerRequest } from "./types";

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status });
}

function requestContext(request: WorkerRequest) {
  const cf = request.cf;
  const countryCode = (request.headers.get("cf-ipcountry") || String(cf?.country ?? "")).trim().toUpperCase();
  const regionCode = String(cf?.region ?? "").trim().toUpperCase();
  const clientIp = request.headers.get("cf-connecting-ip")?.trim() || null;

  return {
    countryCode: /^[A-Z]{2}$/.test(countryCode) ? countryCode : null,
    regionCode: /^[A-Z0-9-]{1,8}$/.test(regionCode) ? regionCode : null,
    clientIp: clientIp && clientIp.length <= 64 ? clientIp : null,
  };
}

/**
 * Handles privacy-safe aggregate quote analytics events backed by Cloudflare D1.
 */
export async function handleAnalyticsEvent(request: WorkerRequest, env: WorkerEnv): Promise<Response> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4096) return jsonError("Payload too large", 413);

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonError("Invalid JSON", 400);
  }

  const parsed = analyticsEventSchema.safeParse(json);
  if (!parsed.success) return jsonError("Invalid event", 400);
  if (!isD1Configured(env.DB)) return jsonError("Analytics unavailable", 503);

  const event = parsed.data;
  const context = requestContext(request);
  const ipHash = await hashIpAddress(context.clientIp, env.ANALYTICS_IP_HASH_SECRET?.trim() || null);

  const formulaVersion =
    event.toolSlug === "pressure-washing-quote"
      ? "pressure-washing-v1"
      : event.toolSlug === "laser-cutting-cost-calculator"
        ? "laser-cutting-v1"
        : "3d-print-v1";

  try {
    await insertAnalyticsEvent(
      {
        eventType: event.eventType,
        toolSlug: event.toolSlug,
        toolVersion: "1.0.0",
        formulaVersion,
        locale: event.locale,
        currency: event.currency,
        timeZone: event.timeZone ?? null,
        countryCode: context.countryCode,
        regionCode: context.regionCode,
        ipHash,
        itemCount: event.metrics.itemCount,
        totalCost: event.metrics.totalCost,
        quoteTotal: event.metrics.quoteTotal,
        margin: event.metrics.margin,
        quoteSnapshot: event.quoteSnapshot ?? null,
      },
      env.DB,
    );
  } catch (error) {
    console.error("analytics insert failed", error instanceof Error ? error.message : "unknown error");
    return jsonError("Event unavailable", 503);
  }

  return new Response(null, { status: 204 });
}
