// Reads product details out of a web page's HTML. Pure functions, no network.

export type Extracted = {
  name?: string;
  price?: number;
  currency?: string;
  imageUrl?: string;
};

const NAMED: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

export function decodeEntities(s: string): string {
  return s.replace(/&(?:(amp|quot|apos|lt|gt|nbsp)|#(\d+)|#x([0-9a-f]+));/gi, (m, named, dec, hex) => {
    if (named) return NAMED[named.toLowerCase()] ?? m;
    const code = dec ? parseInt(dec, 10) : parseInt(hex, 16);
    try {
      return String.fromCodePoint(code);
    } catch {
      return m;
    }
  });
}

function parseAttrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  return out;
}

/** Every <meta> tag as key -> content (first one wins). Keys are lowercased property/name/itemprop. */
export function collectMeta(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const attrs = parseAttrs(m[0]);
    const key = (attrs.property || attrs.name || attrs.itemprop || "").toLowerCase();
    const content = attrs.content?.trim();
    if (key && content && !(key in out)) out[key] = content;
  }
  return out;
}

export function parsePrice(raw: unknown): number | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? raw : undefined;
  if (typeof raw !== "string") return undefined;
  let s = raw.replace(/[^\d.,]/g, "");
  if (!s) return undefined;
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    // the later separator is the decimal point
    s = lastDot > lastComma ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
  } else if (lastComma >= 0) {
    s = /,\d{2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

type Json = Record<string, unknown>;

function asArray<T>(v: T | T[] | undefined | null): T[] {
  return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];
}

function findProducts(node: unknown, found: Json[] = []): Json[] {
  if (Array.isArray(node)) node.forEach((n) => findProducts(n, found));
  else if (node && typeof node === "object") {
    const obj = node as Json;
    const types = asArray(obj["@type"] as string | string[]).map((t) => String(t).toLowerCase());
    if (types.includes("product") || types.includes("productgroup")) found.push(obj);
    if (obj["@graph"]) findProducts(obj["@graph"], found);
  }
  return found;
}

function imageFrom(v: unknown): string | undefined {
  for (const item of asArray(v as unknown)) {
    if (typeof item === "string" && item) return item;
    if (item && typeof item === "object") {
      const o = item as Json;
      const u = o.url ?? o.contentUrl;
      if (typeof u === "string" && u) return u;
    }
  }
  return undefined;
}

function fromJsonLd(html: string): Extracted {
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    const product = findProducts(data)[0];
    if (!product) continue;

    const out: Extracted = {};
    if (typeof product.name === "string") out.name = decodeEntities(product.name);
    out.imageUrl = imageFrom(product.image);

    for (const offer of asArray(product.offers as Json | Json[])) {
      if (!offer || typeof offer !== "object") continue;
      const spec = asArray(offer.priceSpecification as Json | Json[])[0] ?? {};
      const price = parsePrice(offer.price ?? offer.lowPrice ?? spec.price);
      if (price !== undefined) {
        out.price = price;
        const cur = offer.priceCurrency ?? spec.priceCurrency;
        if (typeof cur === "string") out.currency = cur.toUpperCase();
        break;
      }
    }
    return out;
  }
  return {};
}

/** Best guess at the product name, price, currency and main image. */
export function extractProduct(html: string, baseUrl: string): Extracted {
  const ld = fromJsonLd(html);
  const meta = collectMeta(html);

  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const name =
    ld.name ||
    meta["og:title"] ||
    meta["twitter:title"] ||
    (titleTag ? decodeEntities(titleTag.replace(/\s+/g, " ").trim()) : undefined);

  const price =
    ld.price ??
    parsePrice(meta["product:price:amount"] ?? meta["og:price:amount"] ?? meta["twitter:data1"]);
  const currencyRaw =
    ld.currency ?? meta["product:price:currency"] ?? meta["og:price:currency"] ?? undefined;
  const currency = currencyRaw && /^[A-Za-z]{3}$/.test(currencyRaw) ? currencyRaw.toUpperCase() : undefined;

  const imageRaw = ld.imageUrl || meta["og:image:secure_url"] || meta["og:image"] || meta["twitter:image"];
  let imageUrl: string | undefined;
  if (imageRaw) {
    try {
      imageUrl = new URL(imageRaw, baseUrl).toString();
    } catch {
      imageUrl = undefined;
    }
  }

  return {
    name: name ? name.slice(0, 200) : undefined,
    price,
    currency: price === undefined ? undefined : currency,
    imageUrl,
  };
}
