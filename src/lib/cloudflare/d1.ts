export type D1Parameter = string | number | null;

export type D1PreparedStatement = {
  bind(...params: D1Parameter[]): D1PreparedStatement;
  all<T = unknown>(): Promise<{ results?: T[] }>;
  run(): Promise<{ success?: boolean }>;
};

export type D1DatabaseLike = {
  prepare(sql: string): D1PreparedStatement;
};

export type AnalyticsEventRow = {
  eventType: string;
  toolSlug: string;
  toolVersion: string;
  formulaVersion: string;
  locale: string;
  currency: string;
  timeZone: string | null;
  countryCode: string | null;
  regionCode: string | null;
  ipHash?: string | null;
  itemCount: number;
  totalCost: number;
  quoteTotal: number;
  margin: number;
  quoteSnapshot: unknown | null;
};

export function isD1Configured(db?: D1DatabaseLike | null): db is D1DatabaseLike {
  return Boolean(db);
}

function prepare(db: D1DatabaseLike | null | undefined, sql: string, params: D1Parameter[]) {
  if (!db) throw new Error("Cloudflare D1 binding DB is not configured");
  const statement = db.prepare(sql);
  return params.length ? statement.bind(...params) : statement;
}

export async function queryD1<T = unknown>(
  db: D1DatabaseLike | null | undefined,
  sql: string,
  params: D1Parameter[] = [],
) {
  const result = await prepare(db, sql, params).all<T>();
  return result.results ?? [];
}

export async function insertAnalyticsEvent(
  row: AnalyticsEventRow,
  db?: D1DatabaseLike | null,
) {
  const result = await prepare(
    db,
    `insert into analytics_events (
      event_type, tool_slug, tool_version, formula_version, locale, currency,
      time_zone, country_code, region_code, ip_hash, item_count, total_cost, quote_total,
      margin, quote_snapshot
    ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.eventType, row.toolSlug, row.toolVersion, row.formulaVersion, row.locale, row.currency,
      row.timeZone, row.countryCode, row.regionCode, row.ipHash ?? null, row.itemCount, row.totalCost, row.quoteTotal,
      row.margin, row.quoteSnapshot ? JSON.stringify(row.quoteSnapshot) : null,
    ],
  ).run();
  if (result.success === false) throw new Error("Cloudflare D1 insert failed");
}

export async function checkD1Analytics(db?: D1DatabaseLike | null) {
  await queryD1(db, "select id from analytics_events limit 1");
}
