import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { loadDynamicFonts } from "./fonts";
import {
  CANVAS_WIDTH,
  LANDSCAPE_WIDTH,
  renderDashboardSvg,
  renderLandscapeDashboardSvg,
} from "./layout";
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

  const portraitSvg = renderDashboardSvg(weatherData, { batteryPercent: null });
  const landscapeSvg = renderLandscapeDashboardSvg(weatherData, {
    batteryPercent: null,
    rotateForKindle: false,
  });
  const landscapeKindleSvg = renderLandscapeDashboardSvg(weatherData, {
    batteryPercent: null,
    rotateForKindle: true,
  });

  // Load subsetted Noto Sans TC once covering all glyphs across both portrait & landscape layouts
  const [fontBuffers] = await Promise.all([
    loadDynamicFonts(portraitSvg + landscapeSvg),
    initWasm(wasmBytes),
  ]);

  const fontOpts = {
    fontBuffers,
    loadSystemFonts: false,
    defaultFontFamily: "Noto Sans TC",
  };

  const portraitPng = new Resvg(portraitSvg, {
    fitTo: { mode: "width", value: CANVAS_WIDTH },
    font: fontOpts,
  })
    .render()
    .asPng();

  const landscapePng = new Resvg(landscapeSvg, {
    fitTo: { mode: "width", value: LANDSCAPE_WIDTH },
    font: fontOpts,
  })
    .render()
    .asPng();

  const landscapeKindlePng = new Resvg(landscapeKindleSvg, {
    fitTo: { mode: "width", value: CANVAS_WIDTH },
    font: fontOpts,
  })
    .render()
    .asPng();

  await mkdir(outDir, { recursive: true });
  await Promise.all([
    writeFile(path.join(outDir, "dashboard.png"), portraitPng),
    writeFile(path.join(outDir, "dashboard-landscape.png"), landscapePng),
    writeFile(path.join(outDir, "dashboard-landscape-kindle.png"), landscapeKindlePng),
    writeFile(path.join(outDir, "preview.svg"), portraitSvg, "utf-8"),
    writeFile(path.join(outDir, "preview-landscape.svg"), landscapeSvg, "utf-8"),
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
      portraitBytes: portraitPng.byteLength,
      landscapeBytes: landscapePng.byteLength,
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
  <meta http-equiv="refresh" content="3600" />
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
    .tabs {
      display: inline-flex;
      background: #e4e3de;
      padding: 4px;
      border-radius: 12px;
      gap: 4px;
    }
    .tabs button {
      border: 0;
      background: transparent;
      padding: 8px 18px;
      border-radius: 9px;
      font-size: 14px;
      font-weight: 600;
      color: #444;
      cursor: pointer;
    }
    .tabs button.active {
      background: #181818;
      color: #fff;
    }
    .bezel {
      background: #1a1a1a;
      padding: 22px 22px 34px;
      border-radius: 26px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.12);
      max-width: 440px;
      width: 100%;
      transition: max-width 0.2s ease;
    }
    .bezel.landscape {
      max-width: 680px;
      padding: 22px 34px 22px 22px;
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .screen {
      background: #fff;
      border-radius: 6px;
      overflow: hidden;
      border: 1px solid #333;
      flex: 1;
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
    .bezel.landscape .brand {
      margin-top: 0;
      writing-mode: vertical-rl;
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
  <div class="tabs">
    <button id="btn-p" class="active" onclick="setMode('portrait')">直式 Portrait</button>
    <button id="btn-l" onclick="setMode('landscape')">橫式 Landscape</button>
  </div>
  <div id="bezel" class="bezel">
    <div class="screen">
      <img id="preview-img" src="./dashboard.png" alt="${data.city} 天氣與空氣品質看板 (${data.dateText} ${data.updatedAt})" />
    </div>
    <div class="brand">kindle</div>
  </div>
  <div class="meta">
    <span>${data.city} · ${data.currentTemp}° ${data.condition} · AQI ${data.aqi} (${data.aqiLabel})</span>
    <span>更新：${data.dateText} ${data.updatedAt}</span>
    <a href="./dashboard.png">直式 PNG</a>
    <a href="./dashboard-landscape.png">橫式 PNG</a>
    <a href="./meta.json">JSON</a>
  </div>
  <script>
    function setMode(mode) {
      const bezel = document.getElementById('bezel');
      const img = document.getElementById('preview-img');
      const bp = document.getElementById('btn-p');
      const bl = document.getElementById('btn-l');
      if (mode === 'landscape') {
        bezel.classList.add('landscape');
        img.src = './dashboard-landscape.png';
        bl.classList.add('active');
        bp.classList.remove('active');
      } else {
        bezel.classList.remove('landscape');
        img.src = './dashboard.png';
        bp.classList.add('active');
        bl.classList.remove('active');
      }
    }
  </script>
</body>
</html>`;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
