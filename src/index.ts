import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import { loadDynamicFonts } from "./fonts";
import {
  CANVAS_WIDTH,
  LANDSCAPE_WIDTH,
  renderDashboardSvg,
  renderLandscapeDashboardSvg,
} from "./layout";
import { fetchWeatherDashboard } from "./weather";

let wasmInitPromise: Promise<void> | null = null;

function ensureWasmInitialized(): Promise<void> {
  if (!wasmInitPromise) {
    wasmInitPromise = initWasm(resvgWasm);
  }
  return wasmInitPromise;
}

async function verifyOptionalToken(request: Request, expectedToken?: string): Promise<boolean> {
  if (!expectedToken) return true;
  const url = new URL(request.url);
  const authHeader = request.headers.get("Authorization");
  const candidate =
    url.searchParams.get("token") ??
    (authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : "");
  if (!candidate) return false;

  const enc = new TextEncoder();
  const a = await crypto.subtle.digest("SHA-256", enc.encode(candidate));
  const b = await crypto.subtle.digest("SHA-256", enc.encode(expectedToken));
  const va = new Uint8Array(a);
  const vb = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < va.length; i++) {
    diff |= va[i] ^ vb[i];
  }
  return diff === 0;
}

function parseQueryConfig(url: URL, env: Env): {
  city: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  batteryPercent: number | null;
} {
  const city = (url.searchParams.get("city") || env.CITY_NAME || "新北市").slice(0, 20);
  const latRaw = Number(url.searchParams.get("lat") ?? env.LATITUDE ?? 25.012);
  const lonRaw = Number(url.searchParams.get("lon") ?? env.LONGITUDE ?? 121.4657);
  const latitude = Number.isFinite(latRaw) && Math.abs(latRaw) <= 90 ? latRaw : 25.012;
  const longitude = Number.isFinite(lonRaw) && Math.abs(lonRaw) <= 180 ? lonRaw : 121.4657;
  const timeZone = env.TIMEZONE || "Asia/Taipei";
  const batParam = url.searchParams.get("bat");
  const batNum = batParam !== null ? Number(batParam) : NaN;
  const batteryPercent = Number.isFinite(batNum) ? Math.max(0, Math.min(100, batNum)) : null;

  return { city, latitude, longitude, timeZone, batteryPercent };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: "kindle-dashboard" });
    }

    const tokenSecret = (env as Env & { DASHBOARD_TOKEN?: string }).DASHBOARD_TOKEN;
    if (!(await verifyOptionalToken(request, tokenSecret))) {
      return new Response("Unauthorized", { status: 401 });
    }

    if (url.pathname !== "/" && url.pathname !== "/dashboard.png" && url.pathname !== "/preview.svg") {
      return new Response("Not Found", { status: 404 });
    }

    const cfg = parseQueryConfig(url, env);
    const isSvg = url.pathname === "/preview.svg";
    const isLandscape = url.searchParams.get("orientation") === "landscape";
    const rotateForKindle = url.searchParams.get("rotate") === "1";

    // Edge-cache PNG responses for 10 minutes unless ?nocache=1 is passed
    const useCache = !isSvg && url.searchParams.get("nocache") !== "1";
    const cache = caches.default;
    const cacheKey = new Request(
      `https://kindle-dashboard-cache.internal/v2/dashboard.png?city=${encodeURIComponent(cfg.city)}&lat=${cfg.latitude.toFixed(4)}&lon=${cfg.longitude.toFixed(4)}&bat=${cfg.batteryPercent ?? ""}&o=${isLandscape ? "l" : "p"}&r=${rotateForKindle ? "1" : "0"}`
    );

    if (useCache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const startedAt = Date.now();
    try {
      const weatherData = await fetchWeatherDashboard({
        city: cfg.city,
        latitude: cfg.latitude,
        longitude: cfg.longitude,
        timeZone: cfg.timeZone,
      });
      const svg = isLandscape
        ? renderLandscapeDashboardSvg(weatherData, {
            batteryPercent: cfg.batteryPercent,
            rotateForKindle,
          })
        : renderDashboardSvg(weatherData, { batteryPercent: cfg.batteryPercent });

      if (isSvg) {
        return new Response(svg, {
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }

      const [fontBuffers] = await Promise.all([loadDynamicFonts(svg), ensureWasmInitialized()]);

      const renderWidth = isLandscape && !rotateForKindle ? LANDSCAPE_WIDTH : CANVAS_WIDTH;
      const resvg = new Resvg(svg, {
        fitTo: { mode: "width", value: renderWidth },
        font: {
          fontBuffers,
          loadSystemFonts: false,
          defaultFontFamily: "Noto Sans TC",
        },
      });
      const pngData = resvg.render().asPng();

      console.log(
        JSON.stringify({
          event: "dashboard_rendered",
          city: cfg.city,
          aqi: weatherData.aqi,
          temp: weatherData.currentTemp,
          pngBytes: pngData.byteLength,
          durationMs: Date.now() - startedAt,
        })
      );

      const response = new Response(pngData, {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=600",
        },
      });

      if (useCache) {
        ctx.waitUntil(cache.put(cacheKey, response.clone()));
      }

      return response;
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "dashboard_error",
          message: err instanceof Error ? err.message : String(err),
        })
      );
      return Response.json(
        { error: "Failed to render dashboard", detail: err instanceof Error ? err.message : String(err) },
        { status: 500 }
      );
    }
  },
} satisfies ExportedHandler<Env>;
