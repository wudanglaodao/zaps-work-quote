import { locales } from "./i18n/config";

export const canonicalHost = "tools.loeme.com";

export const redirectHosts = new Set([
  "zaps.work",
  "www.zaps.work",
  "quote.loeme.com",
  "www.quote.loeme.com",
  "www.tools.loeme.com",
]);

const localizedToolsPath = new RegExp(`^/(${locales.join("|")})/tools(?:(/.*))?$`);
const legacyEnglishPath = /^\/en(?:(\/.*))?$/;

function rewrittenPath(pathname: string): string | null {
  if (pathname === "/tools-sitemap.xml") {
    return "/calculators-sitemap.xml";
  }

  if (pathname === "/tools" || pathname.startsWith("/tools/")) {
    return pathname.replace(/^\/tools/, "/calculators");
  }

  const toolsMatch = pathname.match(localizedToolsPath);
  if (toolsMatch) {
    const [, locale, suffix = ""] = toolsMatch;
    return locale === "en" ? `/calculators${suffix}` : `/${locale}/calculators${suffix}`;
  }

  // Legacy /en/... URLs redirect permanently to unprefixed English routes,
  // except /en/daily/[date] which is handled explicitly with 410/404.
  if (pathname !== "/en/daily" && !pathname.startsWith("/en/daily/")) {
    const englishMatch = pathname.match(legacyEnglishPath);
    if (englishMatch) {
      const suffix = englishMatch[1];
      return suffix || "/";
    }
  }

  return null;
}

export type RedirectResolution = {
  location: string;
  status: 301;
};

/**
 * Resolves canonical host and legacy path redirects in a single 301 hop.
 */
export function resolveLegacyRedirect(url: URL): RedirectResolution | null {
  const destinationPath = rewrittenPath(url.pathname);
  const hostname = url.hostname.toLowerCase();

  if (redirectHosts.has(hostname)) {
    const location = new URL(
      `${destinationPath || url.pathname}${url.search}`,
      `https://${canonicalHost}`,
    ).toString();
    return { location, status: 301 };
  }

  if (!destinationPath) return null;

  const destination = new URL(url.toString());
  destination.pathname = destinationPath;
  return { location: destination.toString(), status: 301 };
}
