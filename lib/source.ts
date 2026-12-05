// Helpers for links pasted by the user.

const KNOWN_SOURCES: Record<string, string> = {
  "depop.com": "Depop",
  "etsy.com": "Etsy",
  "vinted.com": "Vinted",
  "vestiairecollective.com": "Vestiaire",
  "1stdibs.com": "1stDibs",
  "instagram.com": "Instagram",
  "zara.com": "Zara",
};

/** Turns what the user typed into a URL, or null if it doesn't look like a link. */
export function parseUrl(input: string): URL | null {
  let value = input.trim();
  if (!value || /\s/.test(value)) return null;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return null;
    if (!url.hostname.includes(".")) return null;
    return url;
  } catch {
    return null;
  }
}

const TRACKING = /^(utm_|fbclid|gclid|igshid|ref$|ref_)/i;

/** One stable form of a link, so the same product isn't saved twice. */
export function normalizeUrl(url: URL): string {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");
  const params = [...url.searchParams.entries()]
    .filter(([key]) => !TRACKING.test(key))
    .sort(([a], [b]) => a.localeCompare(b));
  const search = params.length ? `?${new URLSearchParams(params).toString()}` : "";
  return `${host}${path}${search}`;
}

/** Friendly site name, e.g. "Depop", from a link. */
export function sourceFromUrl(url: URL): string {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  for (const [domain, name] of Object.entries(KNOWN_SOURCES)) {
    if (host === domain || host.endsWith(`.${domain}`)) return name;
  }
  // vinted.co.uk, vinted.fr, etc.
  if (/(^|\.)vinted\./.test(host)) return "Vinted";
  const parts = host.split(".");
  return parts.length > 1 ? parts[parts.length - 2] : host;
}

export function formatPrice(price: number | null, currency: string | null): string {
  if (price === null || price === undefined) return "";
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: currency || "USD",
    }).format(price);
  } catch {
    return String(price);
  }
}
