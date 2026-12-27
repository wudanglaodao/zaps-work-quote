import { checkD1Analytics, isD1Configured } from "../lib/cloudflare/d1";
import { canonicalHost, resolveLegacyRedirect } from "../lib/redirects";
import { handleAnalyticsEvent } from "./events";
import type { WorkerEnv, WorkerRequest } from "./types";

const legacyDailyPath = /^\/en\/daily\/(\d{4}-\d{2}-\d{2})\/?$/;

const securityHeaders: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "X-Frame-Options": "SAMEORIGIN",
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(securityHeaders)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleHealth(env: WorkerEnv): Promise<Response> {
  if (!isD1Configured(env.DB)) {
    return withSecurityHeaders(
      Response.json({
        status: "ok",
        service: canonicalHost,
        analytics: "not_configured",
        time: new Date().toISOString(),
      }),
    );
  }

  let analytics = "ready";
  try {
    await checkD1Analytics(env.DB);
  } catch {
    analytics = "migration_required";
  }

  return withSecurityHeaders(
    Response.json({
      status: "ok",
      service: canonicalHost,
      analytics,
      time: new Date().toISOString(),
    }),
  );
}

function handleLegacyDaily(pathname: string): Response {
  if (legacyDailyPath.test(pathname)) {
    return new Response("This legacy daily page has been permanently removed.", {
      status: 410,
      headers: {
        ...securityHeaders,
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  return new Response("Not found", {
    status: 404,
    headers: {
      ...securityHeaders,
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function serveNotFound(request: Request, url: URL, env: WorkerEnv): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Not found", {
      status: 404,
      headers: {
        ...securityHeaders,
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex",
      },
    });
  }

  const notFoundUrl = new URL("/404.html", url.origin);
  const notFoundAsset = await env.ASSETS.fetch(new Request(notFoundUrl.toString(), { method: request.method }));
  const headers = new Headers(notFoundAsset.headers);
  for (const [key, value] of Object.entries(securityHeaders)) {
    headers.set(key, value);
  }
  headers.set("Cache-Control", "private, no-cache, no-store, max-age=0, must-revalidate");
  headers.set("X-Robots-Tag", "noindex");

  return new Response(notFoundAsset.body, {
    status: 404,
    headers,
  });
}

const worker = {
  async fetch(request: WorkerRequest, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    const redirect = resolveLegacyRedirect(url);
    if (redirect) {
      return new Response(null, {
        status: redirect.status,
        headers: {
          ...securityHeaders,
          Location: redirect.location,
        },
      });
    }

    if (url.pathname === "/api/health") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return withSecurityHeaders(new Response("Method Not Allowed", { status: 405 }));
      }
      return handleHealth(env);
    }

    if (url.pathname === "/api/events") {
      if (request.method !== "POST") {
        return withSecurityHeaders(new Response("Method Not Allowed", { status: 405 }));
      }
      return withSecurityHeaders(await handleAnalyticsEvent(request, env));
    }

    if (url.pathname === "/en/daily" || url.pathname.startsWith("/en/daily/")) {
      return handleLegacyDaily(url.pathname);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) {
      return assetResponse;
    }

    return serveNotFound(request, url, env);
  },
};

export default worker;
