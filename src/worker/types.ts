import type { D1DatabaseLike } from "../lib/cloudflare/d1";

export type AssetsFetcher = {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
};

export type WorkerEnv = {
  ASSETS: AssetsFetcher;
  DB?: D1DatabaseLike;
  ANALYTICS_IP_HASH_SECRET?: string;
};

export type WorkerRequest = Request & {
  cf?: {
    country?: string;
    region?: string;
  };
};
