import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { loadDynamicFonts } from "./fonts";
import { CANVAS_WIDTH, renderDashboardSvg } from "./layout";
import { fetchWeatherDashboard } from "./weather";

const require = createRequire(import.meta.url);

async function main() {
  const cwaCounty = process.env.CWA_COUNTY || "新北市";
  const cwaTown = process.env.CWA_TOWN || "板橋區";
  const cwaStationId = process.env.CWA_STATION_ID || undefined;
  const cwaApiKey = process.env.CWA_API_KEY || undefined;
  const city = process.env.CITY_NAME || (cwaApiKey ? `${cwaCounty} ${cwaTown}` : cwaCounty);
  const latitude = Number(process.env.LATITUDE || "25.0120");
  const longitude = Number(process.env.LONGITUDE || "121.4657");
  const timeZone = process.env.TIMEZONE || "Asia/Taipei";
  const outDir = path.resolve(process.env.OUT_DIR || "dist");

  const startedAt = Date.now();
  const wasmPath = require.resolve("@resvg/resvg-wasm/index_bg.wasm");
  const [wasmBytes, weatherData] = await Promise.all([
    readFile(wasmPath),
    fetchWeatherDashboard({
      city,
      latitude,
      longitude,
      timeZone,
      cwaApiKey,
      cwaCounty,
      cwaTown,
      cwaStationId,
    }),
  ]);

  const svg = renderDashboardSvg(weatherData, { batteryPercent: null });
  const [fontBuffers] = await Promise.all([loadDynamicFonts(svg), initWasm(wasmBytes)]);

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: CANVAS_WIDTH },
    font: {
      fontBuffers,
      loadSystemFonts: false,
      defaultFontFamily: "Noto Sans TC",
    },
  });
  const pngData = resvg.render().asPng();

  await mkdir(outDir, { recursive: true });
  await Promise.all([
    writeFile(path.join(outDir, "dashboard.png"), pngData),
    writeFile(path.join(outDir, "preview.svg"), svg, "utf-8"),
    writeFile(
      path.join(outDir, "meta.json"),
      JSON.stringify(
        {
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
        null,
        2
      ),
      "utf-8"
    ),
    writeFile(path.join(outDir, "index.html"), renderPreviewHtml(weatherData), "utf-8"),
    writeFile(path.join(outDir, ".nojekyll"), "", "utf-8"),
  ]);

  console.log(
    JSON.stringify({
      event: "static_build_complete",
      outDir,
      city: weatherData.city,
      temp: weatherData.currentTemp,
      aqi: weatherData.aqi,
      pngBytes: pngData.byteLength,
      durationMs: Date.now() - startedAt,
    })
  );
}

function renderPreviewHtml(data: {
  city: string;
  dateText: string;
  weekdayText: string;
  updatedAt: string;
  currentTemp: number;
  condition: string;
  aqi: number;
  aqiLabel: string;
}): string {
  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="refresh" content="1800" />
  <title>${data.city} Kindle 天氣看板</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 18px;
      padding: 24px 16px;
      background: #f2f2ef;
      color: #181818;
      font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", "PingFang TC", sans-serif;
    }
    .bezel {
      background: #1a1a1a;
      padding: 22px 22px 34px;
      border-radius: 26px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.12);
      max-width: 440px;
      width: 100%;
    }
    .screen {
      background: #fff;
      border-radius: 6px;
      overflow: hidden;
      border: 1px solid #333;
    }
    .screen img {
      display: block;
      width: 100%;
      height: auto;
    }
    .brand {
      margin-top: 14px;
      text-align: center;
      color: #777;
      font-size: 13px;
      letter-spacing: 3px;
      text-transform: uppercase;
    }
    .meta {
      font-size: 13px;
      color: #555;
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .meta a {
      color: #111;
      font-weight: 600;
      text-decoration: none;
      border-bottom: 1px solid #999;
    }
  </style>
</head>
<body>
  <div class="bezel">
    <div class="screen">
      <img src="./dashboard.png" alt="${data.city} 天氣與空氣品質看板 (${data.dateText} ${data.updatedAt})" />
    </div>
    <div class="brand">kindle</div>
  </div>
  <div class="meta">
    <span>${data.city} · ${data.currentTemp}° ${data.condition} · AQI ${data.aqi} (${data.aqiLabel})</span>
    <span>更新：${data.dateText} ${data.updatedAt}</span>
    <a href="./dashboard.png">原始 PNG (1072×1448)</a>
    <a href="./preview.svg">SVG</a>
    <a href="./meta.json">JSON</a>
  </div>
</body>
</html>`;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
