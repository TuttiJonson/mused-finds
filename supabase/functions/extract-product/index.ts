// Edge Function: reads a product page and saves its main photo to the user's private storage.
// Called from the browser with the user's login. Anonymous calls are rejected.
import { createClient } from "npm:@supabase/supabase-js@2";
import { isBlockedHostname, isPrivateIp } from "./net.ts";
import { extractProduct } from "./parse.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_HTML_BYTES = 1_500_000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const IMAGE_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

/** Throws unless the address is a public http(s) site. */
async function assertPublic(u: URL) {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("blocked protocol");
  if (isBlockedHostname(u.hostname)) throw new Error("blocked host");
  const addresses: string[] = [];
  for (const type of ["A", "AAAA"] as const) {
    try {
      addresses.push(...(await Deno.resolveDns(u.hostname, type)));
    } catch {
      // no records of this type
    }
  }
  if (addresses.some(isPrivateIp)) throw new Error("blocked address");
}

/** fetch() that follows redirects by hand, re-checking every hop is a public site. */
async function safeFetch(start: string, headers: Record<string, string>) {
  let current = new URL(start);
  for (let hop = 0; hop <= 5; hop++) {
    await assertPublic(current);
    const res = await fetch(current, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get("location");
      if (!location) throw new Error("bad redirect");
      await res.body?.cancel();
      current = new URL(location, current);
      continue;
    }
    return { res, finalUrl: current };
  }
  throw new Error("too many redirects");
}

async function readLimited(res: Response, maxBytes: number, truncate: boolean): Promise<Uint8Array> {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      if (truncate) {
        chunks.push(value.slice(0, value.length - (total - maxBytes)));
        await reader.cancel();
        break;
      }
      await reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, reason: "bad_request" }, 405);

  // Who is calling? Reject anyone who isn't signed in.
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: auth } = await supabase.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ ok: false, reason: "unauthorized" }, 401);

  let target: URL;
  try {
    const body = await req.json();
    target = new URL(String(body?.url ?? ""));
    if (target.protocol !== "http:" && target.protocol !== "https:") throw new Error();
  } catch {
    return json({ ok: false, reason: "bad_url" }, 400);
  }

  // 1. Read the page.
  let html: string;
  let finalUrl: URL;
  try {
    const { res, finalUrl: fu } = await safeFetch(target.toString(), {
      "User-Agent": BROWSER_UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
    });
    finalUrl = fu;
    if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 503) {
      await res.body?.cancel();
      return json({ ok: false, reason: "blocked" });
    }
    if (res.status === 404 || res.status === 410) {
      await res.body?.cancel();
      return json({ ok: false, reason: "not_found" });
    }
    if (!res.ok) {
      await res.body?.cancel();
      return json({ ok: false, reason: "unreachable" });
    }
    if (!(res.headers.get("content-type") ?? "").includes("html")) {
      await res.body?.cancel();
      return json({ ok: false, reason: "unreadable" });
    }
    html = new TextDecoder().decode(await readLimited(res, MAX_HTML_BYTES, true));
  } catch {
    return json({ ok: false, reason: "unreachable" });
  }

  const found = extractProduct(html, finalUrl.toString());
  if (!found.name && !found.imageUrl) return json({ ok: false, reason: "unreadable" });

  // 2. Download the main photo and keep our own copy in the user's private folder.
  let imagePath: string | undefined;
  if (found.imageUrl) {
    try {
      const { res } = await safeFetch(found.imageUrl, {
        "User-Agent": BROWSER_UA,
        Accept: "image/avif,image/webp,image/*",
        Referer: `${finalUrl.origin}/`,
      });
      const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      const ext = IMAGE_EXT[type];
      if (res.ok && ext) {
        const bytes = await readLimited(res, MAX_IMAGE_BYTES, false);
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from("product-images")
          .upload(path, bytes, { contentType: type });
        if (!error) imagePath = path;
      } else {
        await res.body?.cancel();
      }
    } catch {
      // the name and price are still useful without the photo
    }
  }

  return json({
    ok: true,
    name: found.name ?? null,
    price: found.price ?? null,
    currency: found.currency ?? null,
    image_path: imagePath ?? null,
  });
});
