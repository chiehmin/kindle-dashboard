/**
 * Dynamically fetches subsetted TrueType (.ttf) fonts for the exact characters
 * appearing in the rendered SVG using Google Fonts CSS2 `?text=...`.
 * Typically returns ~12-20 KB per weight and caches in Cloudflare Edge Cache.
 */

const TTF_USER_AGENT =
  "Mozilla/5.0 (Linux; U; Android 2.2; en-us) AppleWebKit/533.1 (KHTML, like Gecko) Version/4.0 Mobile Safari/533.1";

export function extractUniqueChars(svg: string): string {
  // Strip tags so we only subset visible text nodes
  const textOnly = svg
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  const chars = new Set<string>();
  for (const ch of textOnly) {
    if (ch.trim().length > 0 || ch === " ") {
      chars.add(ch);
    }
  }
  return Array.from(chars).sort().join("");
}

function getEdgeCache(): Cache | null {
  if (typeof caches !== "undefined" && "default" in caches) {
    return (caches as unknown as { default: Cache }).default;
  }
  return null;
}

async function fetchSubsetTtf(weight: 400 | 700, text: string): Promise<Uint8Array> {
  const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@${weight}&text=${encodeURIComponent(text)}`;
  const cache = getEdgeCache();
  const cacheKey = new Request(`https://kindle-dashboard-font-cache.internal/noto-sans-tc-${weight}?t=${encodeURIComponent(text)}`);

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return new Uint8Array(await cached.arrayBuffer());
    }
  }

  const cssRes = await fetch(cssUrl, {
    headers: { "User-Agent": TTF_USER_AGENT },
  });
  if (!cssRes.ok) {
    throw new Error(`Google Fonts CSS failed (${weight}): HTTP ${cssRes.status}`);
  }
  const css = await cssRes.text();
  const match = css.match(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/);
  if (!match) {
    throw new Error(`No TTF URL found in Google Fonts CSS (${weight})`);
  }

  const fontRes = await fetch(match[1]);
  if (!fontRes.ok) {
    throw new Error(`Google Fonts binary failed (${weight}): HTTP ${fontRes.status}`);
  }
  const buf = new Uint8Array(await fontRes.arrayBuffer());

  // Best-effort edge cache for 24h (Cloudflare Workers only)
  if (cache) {
    try {
      await cache.put(
        cacheKey,
        new Response(buf, {
          headers: {
            "Content-Type": "font/ttf",
            "Cache-Control": "public, max-age=86400",
          },
        })
      );
    } catch {
      // Local dev or cache quota — safe to ignore
    }
  }

  return buf;
}

export async function loadDynamicFonts(svg: string): Promise<Uint8Array[]> {
  const uniqueChars = extractUniqueChars(svg);
  const [regular, bold] = await Promise.all([
    fetchSubsetTtf(400, uniqueChars),
    fetchSubsetTtf(700, uniqueChars),
  ]);
  return [regular, bold];
}
