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

type WorkerEnv = Env & {
  CWA_API_KEY?: string;
  DASHBOARD_TOKEN?: string;
};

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

function parseQueryConfig(url: URL, env: WorkerEnv): {
  city: string;
  cwaCounty: string;
  cwaTown: string;
  cwaStationId: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  batteryPercent: number | null;
} {
  const cwaCounty = (url.searchParams.get("county") || env.CWA_COUNTY || "新北市").slice(0, 12);
  const cwaTown = (url.searchParams.get("town") || env.CWA_TOWN || "板橋區").slice(0, 12);
  const cwaStationId = (url.searchParams.get("station") || env.CWA_STATION_ID || "").slice(0, 12);
  const city = (url.searchParams.get("city") || env.CITY_NAME || `${cwaCounty} ${cwaTown}`).slice(0, 24);
  const latRaw = Number(url.searchParams.get("lat") ?? env.LATITUDE ?? 25.012);
  const lonRaw = Number(url.searchParams.get("lon") ?? env.LONGITUDE ?? 121.4657);
  const latitude = Number.isFinite(latRaw) && Math.abs(latRaw) <= 90 ? latRaw : 25.012;
  const longitude = Number.isFinite(lonRaw) && Math.abs(lonRaw) <= 180 ? lonRaw : 121.4657;
  const timeZone = env.TIMEZONE || "Asia/Taipei";
  const batParam = url.searchParams.get("bat");
  const batNum = batParam !== null ? Number(batParam) : NaN;
  const batteryPercent = Number.isFinite(batNum) ? Math.max(0, Math.min(100, batNum)) : null;

  return { city, cwaCounty, cwaTown, cwaStationId, latitude, longitude, timeZone, batteryPercent };
}

function renderIndexHtml(origin: string): string {
  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Kindle E-Ink 天氣看板（即時算圖）</title>
  <style>
    :root { color-scheme: light; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif; background: #f2f2ee; color: #111; display: flex; flex-direction: column; align-items: center; padding: 28px 16px; }
    .bar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; justify-content: center; margin-bottom: 18px; }
    button { border: 1.5px solid #111; background: #fff; color: #111; padding: 8px 16px; border-radius: 999px; font-size: 14px; font-weight: 600; cursor: pointer; }
    button.active { background: #111; color: #fff; }
    .frame { background: #1a1a1a; padding: 18px; border-radius: 18px; box-shadow: 0 18px 40px rgba(0,0,0,.18); max-width: 94vw; }
    img { display: block; max-width: 100%; max-height: 82vh; background: #fff; border-radius: 4px; }
    .meta { margin-top: 14px; font-size: 13px; color: #555; text-align: center; line-height: 1.7; }
    code { background: #e6e6e0; padding: 2px 6px; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="bar">
    <button id="btnP" class="active" onclick="setMode('portrait')">直式 Portrait (1072×1448)</button>
    <button id="btnL" onclick="setMode('landscape')">橫式 Landscape (1448×1072)</button>
    <button onclick="reloadNow()">立即刷新</button>
  </div>
  <div class="frame"><img id="preview" src="/dashboard.png" alt="Kindle Weather Dashboard" /></div>
  <div class="meta">
    Cloudflare Workers 即時按需算圖 · 資料來源：中央氣象署 CWA + Open-Meteo AQI<br />
    直式：<code>${origin}/dashboard.png</code> · 橫式(Kindle旋轉)：<code>${origin}/dashboard-landscape-kindle.png</code>
  </div>
  <script>
    let mode = 'portrait';
    function setMode(m) {
      mode = m;
      document.getElementById('btnP').classList.toggle('active', m === 'portrait');
      document.getElementById('btnL').classList.toggle('active', m === 'landscape');
      reloadNow();
    }
    function reloadNow() {
      const path = mode === 'landscape' ? '/dashboard-landscape.png' : '/dashboard.png';
      document.getElementById('preview').src = path + '?t=' + Date.now();
    }
  </script>
</body>
</html>`;
}

export default {
  async fetch(request: Request, rawEnv: Env, ctx: ExecutionContext): Promise<Response> {
    const env = rawEnv as WorkerEnv;
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        service: "kindle-dashboard",
        cwaConfigured: Boolean(env.CWA_API_KEY),
      });
    }

    if (!(await verifyOptionalToken(request, env.DASHBOARD_TOKEN))) {
      return new Response("Unauthorized", { status: 401 });
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(renderIndexHtml(url.origin), {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    const validPaths = new Set([
      "/dashboard.png",
      "/dashboard-landscape.png",
      "/dashboard-landscape-kindle.png",
      "/preview.svg",
      "/preview-landscape.svg",
      "/meta.json",
    ]);
    if (!validPaths.has(url.pathname)) {
      return new Response("Not Found", { status: 404 });
    }

    const cfg = parseQueryConfig(url, env);
    const isMeta = url.pathname === "/meta.json";
    const isSvg = url.pathname === "/preview.svg" || url.pathname === "/preview-landscape.svg";
    const isLandscape =
      url.pathname === "/dashboard-landscape.png" ||
      url.pathname === "/dashboard-landscape-kindle.png" ||
      url.pathname === "/preview-landscape.svg" ||
      url.searchParams.get("orientation") === "landscape";
    const rotateForKindle =
      url.pathname === "/dashboard-landscape-kindle.png" ||
      url.searchParams.get("rotate") === "1";

    // Edge-cache PNG responses for 5 minutes unless ?nocache=1 is passed
    const useCache = !isSvg && !isMeta && url.searchParams.get("nocache") !== "1";
    const cache = caches.default;
    const cacheKey = new Request(
      `https://kindle-dashboard-cache.internal/v3/dashboard.png?city=${encodeURIComponent(cfg.city)}&county=${encodeURIComponent(cfg.cwaCounty)}&town=${encodeURIComponent(cfg.cwaTown)}&lat=${cfg.latitude.toFixed(4)}&lon=${cfg.longitude.toFixed(4)}&bat=${cfg.batteryPercent ?? ""}&o=${isLandscape ? "l" : "p"}&r=${rotateForKindle ? "1" : "0"}`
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
        cwaApiKey: env.CWA_API_KEY,
        cwaCounty: cfg.cwaCounty,
        cwaTown: cfg.cwaTown,
        cwaStationId: cfg.cwaStationId,
      });

      if (isMeta) {
        return Response.json(
          {
            sourceLabel: weatherData.sourceLabel,
            city: weatherData.city,
            dateText: weatherData.dateText,
            weekdayText: weatherData.weekdayText,
            updatedAt: weatherData.updatedAt,
            currentTemp: weatherData.currentTemp,
            condition: weatherData.condition,
            aqi: weatherData.aqi,
            aqiLabel: weatherData.aqiLabel,
            maxRainNext12h: weatherData.maxRainNext12h,
          },
          {
            headers: {
              "Cache-Control": "no-store",
            },
          }
        );
      }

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
          source: weatherData.sourceLabel,
          city: weatherData.city,
          orientation: isLandscape ? (rotateForKindle ? "landscape-kindle" : "landscape") : "portrait",
          aqi: weatherData.aqi,
          temp: weatherData.currentTemp,
          updatedAt: weatherData.updatedAt,
          pngBytes: pngData.byteLength,
          durationMs: Date.now() - startedAt,
        })
      );

      const response = new Response(pngData, {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=300",
          "X-Dashboard-Updated-At": weatherData.updatedAt,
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
