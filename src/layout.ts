import {
  renderBatteryIcon,
  renderDropIcon,
  renderMoonSmallIcon,
  renderSunSmallIcon,
  renderWeatherIcon,
} from "./icons";
import { classifyUv, type WeatherDashboardData } from "./weather";

export const CANVAS_WIDTH = 1072;
export const CANVAS_HEIGHT = 1448;
export const LANDSCAPE_WIDTH = 1448;
export const LANDSCAPE_HEIGHT = 1072;

const FONT = "'Noto Sans TC', sans-serif";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderHourlyChart(data: WeatherDashboardData): string {
  // Chart container: x 48..1024 (w=976), y 525..805 (h=280)
  const x0 = 48;
  const w = 976;
  const plotLeft = x0 + 24;
  const plotRight = x0 + w - 24;
  const plotW = plotRight - plotLeft;
  const chartTop = 592;
  const chartBottom = 758;
  const chartH = chartBottom - chartTop;

  const pts = data.hourly;
  if (pts.length === 0) return "";

  const temps = pts.map((p) => p.temp);
  const minT = Math.min(...temps) - 1;
  const maxT = Math.max(...temps) + 2;
  const spanT = Math.max(4, maxT - minT);

  const stepX = plotW / Math.max(1, pts.length - 1);
  const dense = pts.length > 10;
  const barW = dense ? Math.max(18, Math.floor(stepX * 0.54)) : Math.min(54, Math.floor(stepX * 0.46));

  // Split chart vertically so rain bars (bottom 52%) and temp curve (upper 48%) never collide
  const rainMaxH = Math.round(chartH * 0.48);
  const tempTop = chartTop + 14;
  const tempBottom = chartTop + Math.round(chartH * 0.44);
  const tempBandH = Math.max(36, tempBottom - tempTop);

  // Subtle horizontal guide lines
  const guides = [0.5, 1.0]
    .map((f) => {
      const y = (chartBottom - rainMaxH * f).toFixed(1);
      return `<line x1="${plotLeft}" y1="${y}" x2="${plotRight}" y2="${y}" stroke="#E2E2E2" stroke-width="1.5" stroke-dasharray="5,6"/>`;
    })
    .join("");

  // Rain probability bars (lower band, never colliding with temp labels)
  const bars = pts
    .map((p, i) => {
      const cx = plotLeft + i * stepX;
      const barH = Math.round((p.rainProb / 100) * rainMaxH);
      if (barH <= 1) return "";
      const bx = (cx - barW / 2).toFixed(1);
      const by = (chartBottom - barH).toFixed(1);
      const fill = p.rainProb >= 60 ? "#8C8C8C" : p.rainProb >= 30 ? "#BDBDBD" : "#DCDCDC";
      const showRainLabel = dense
        ? p.rainProb >= 20 && (i === 0 || i === pts.length - 1 || i % 3 === 0 || (p.rainProb >= 60 && i % 2 === 0))
        : p.rainProb > 0;
      const label = showRainLabel
        ? `<text x="${cx.toFixed(1)}" y="${(chartBottom - barH - 6).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="${dense ? 17 : 19}" font-weight="700" fill="#333333">${p.rainProb}%</text>`
        : "";
      return (
        `<rect x="${bx}" y="${by}" width="${barW}" height="${barH}" rx="3" fill="${fill}"/>` +
        `<line x1="${bx}" y1="${by}" x2="${(Number(bx) + barW).toFixed(1)}" y2="${by}" stroke="#000" stroke-width="2.5"/>` +
        label
      );
    })
    .join("");

  // Temperature curve polyline (upper band)
  const coords = pts.map((p, i) => {
    const cx = plotLeft + i * stepX;
    const norm = (p.temp - minT) / spanT;
    const cy = tempBottom - norm * tempBandH;
    return { cx, cy, p, i };
  });

  const polylinePts = coords.map((c) => `${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(" ");

  const dotsAndLabels = coords
    .map(({ cx, cy, p, i }) => {
      const showTempLabel = !dense || i === 0 || i === pts.length - 1 || i % 3 === 0;
      const showTimeLabel = !dense || i === 0 || i === pts.length - 1 || (i % 3 === 0 && i < pts.length - 2);
      const dot = showTempLabel
        ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="#fff" stroke="#000" stroke-width="3.5"/>`
        : `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3" fill="#000"/>`;
      const tempText = showTempLabel
        ? `<text x="${cx.toFixed(1)}" y="${(cy - 14).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="22" font-weight="700" fill="#000">${p.temp}°</text>`
        : "";
      const timeText = showTimeLabel
        ? `<text x="${cx.toFixed(1)}" y="${chartBottom + 32}" text-anchor="middle" font-family="${FONT}" font-size="21" font-weight="700" fill="#333333">${p.timeLabel}</text>`
        : "";
      return dot + tempText + timeText;
    })
    .join("");

  return `
    <g>
      <text x="${x0}" y="556" font-family="${FONT}" font-size="26" font-weight="700" fill="#000">${esc(data.chartTitle)}</text>
      <g transform="translate(${x0 + w - 290}, 536)">
        <line x1="0" y1="12" x2="26" y2="12" stroke="#000" stroke-width="4"/>
        <circle cx="13" cy="12" r="4.5" fill="#fff" stroke="#000" stroke-width="2.5"/>
        <text x="36" y="19" font-family="${FONT}" font-size="20" font-weight="400" fill="#333">氣溫 (°C)</text>
        <rect x="150" y="3" width="22" height="17" rx="2" fill="#B8B8B8" stroke="#000" stroke-width="1.5"/>
        <text x="182" y="19" font-family="${FONT}" font-size="20" font-weight="400" fill="#333">降雨機率 (%)</text>
      </g>
      ${guides}
      ${bars}
      <line x1="${plotLeft - 8}" y1="${chartBottom}" x2="${plotRight + 8}" y2="${chartBottom}" stroke="#000" stroke-width="2.5"/>
      <polyline points="${polylinePts}" fill="none" stroke="#000" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${dotsAndLabels}
    </g>
  `;
}

function renderAqiAndMetrics(data: WeatherDashboardData): string {
  // Region: y 828..1026
  const x0 = 48;
  const aqiW = 576;
  const rightX = x0 + aqiW + 24;
  const rightW = 976 - aqiW - 24; // 376

  // AQI scale bar: 0..200 mapped cleanly
  const barX = x0 + 28;
  const barY = 944;
  const barW = aqiW - 56;
  const clampedAqi = Math.max(0, Math.min(200, data.aqi));
  const markerX = barX + (clampedAqi / 200) * barW;

  const badgeInverted = data.aqi > 100;
  const badgeFill = badgeInverted ? "#000" : "#EFEFEF";
  const badgeText = badgeInverted ? "#fff" : "#000";

  return `
    <g>
      <!-- Left: Air Quality Card -->
      <rect x="${x0}" y="826" width="${aqiW}" height="196" rx="14" fill="#fff" stroke="#000" stroke-width="2.5"/>
      <text x="${x0 + 28}" y="864" font-family="${FONT}" font-size="22" font-weight="700" fill="#444">空氣品質指標 (US AQI)</text>

      <text x="${x0 + 28}" y="924" font-family="${FONT}" font-size="56" font-weight="700" fill="#000">${data.aqi}</text>
      <rect x="${x0 + 148}" y="886" width="124" height="40" rx="8" fill="${badgeFill}" stroke="#000" stroke-width="2"/>
      <text x="${x0 + 210}" y="914" text-anchor="middle" font-family="${FONT}" font-size="24" font-weight="700" fill="${badgeText}">${esc(data.aqiLabel)}</text>

      <!-- PM2.5 / PM10 / O3 summary -->
      <text x="${x0 + aqiW - 28}" y="896" text-anchor="end" font-family="${FONT}" font-size="20" font-weight="700" fill="#000">PM2.5  ${data.pm25} μg/m³</text>
      <text x="${x0 + aqiW - 28}" y="924" text-anchor="end" font-family="${FONT}" font-size="19" font-weight="400" fill="#444">PM10 ${data.pm10} · O3 ${data.ozone}</text>

      <!-- Segmented monochrome AQI scale bar -->
      <rect x="${barX}" y="${barY}" width="${(barW * 0.25 - 3).toFixed(1)}" height="14" rx="3" fill="#F2F2F2" stroke="#000" stroke-width="1.5"/>
      <rect x="${(barX + barW * 0.25 + 1).toFixed(1)}" y="${barY}" width="${(barW * 0.25 - 4).toFixed(1)}" height="14" rx="3" fill="#CCCCCC" stroke="#000" stroke-width="1.5"/>
      <rect x="${(barX + barW * 0.5 + 1).toFixed(1)}" y="${barY}" width="${(barW * 0.25 - 4).toFixed(1)}" height="14" rx="3" fill="#888888" stroke="#000" stroke-width="1.5"/>
      <rect x="${(barX + barW * 0.75 + 1).toFixed(1)}" y="${barY}" width="${(barW * 0.25 - 1).toFixed(1)}" height="14" rx="3" fill="#222222" stroke="#000" stroke-width="1.5"/>
      <!-- Marker triangle -->
      <polygon points="${markerX.toFixed(1)},${barY + 18} ${(markerX - 9).toFixed(1)},${barY + 32} ${(markerX + 9).toFixed(1)},${barY + 32}" fill="#000"/>
      <text x="${barX}" y="${barY + 54}" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">0 良好</text>
      <text x="${(barX + barW * 0.25).toFixed(1)}" y="${barY + 54}" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">50 普通</text>
      <text x="${(barX + barW * 0.5).toFixed(1)}" y="${barY + 54}" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">100 敏感</text>
      <text x="${barX + barW}" y="${barY + 54}" text-anchor="end" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">200+</text>

      <!-- Right: Key Environment Metrics -->
      <rect x="${rightX}" y="826" width="${rightW}" height="196" rx="14" fill="#fff" stroke="#000" stroke-width="2.5"/>

      <!-- Row 1: Humidity & Wind -->
      <text x="${rightX + 26}" y="862" font-family="${FONT}" font-size="20" font-weight="700" fill="#555">相對濕度</text>
      <text x="${rightX + 26}" y="906" font-family="${FONT}" font-size="38" font-weight="700" fill="#000">${data.humidity}%</text>

      <line x1="${rightX + rightW / 2}" y1="844" x2="${rightX + rightW / 2}" y2="914" stroke="#CCCCCC" stroke-width="1.5"/>

      <text x="${rightX + rightW / 2 + 22}" y="862" font-family="${FONT}" font-size="20" font-weight="700" fill="#555">風速</text>
      <text x="${rightX + rightW / 2 + 22}" y="906" font-family="${FONT}" font-size="34" font-weight="700" fill="#000">${data.windKmh}<tspan font-size="19" font-weight="400">  km/h</tspan></text>

      <line x1="${rightX + 20}" y1="928" x2="${rightX + rightW - 20}" y2="928" stroke="#CCCCCC" stroke-width="1.5"/>

      <!-- Row 2: UV Index -->
      <text x="${rightX + 26}" y="964" font-family="${FONT}" font-size="20" font-weight="700" fill="#555">今日最大紫外線</text>
      <text x="${rightX + 26}" y="1004" font-family="${FONT}" font-size="34" font-weight="700" fill="#000">UV ${data.uvMax.toFixed(1)}</text>
      <text x="${rightX + rightW - 26}" y="1000" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="700" fill="#222">${classifyUv(data.uvMax)}</text>
    </g>
  `;
}

function renderFiveDayForecast(data: WeatherDashboardData): string {
  // Region: y 1054..1366
  const x0 = 48;
  const w = 976;
  const startY = 1094;
  const rowH = 54;

  const allMin = Math.min(...data.daily.map((d) => d.tempMin));
  const allMax = Math.max(...data.daily.map((d) => d.tempMax));
  const span = Math.max(4, allMax - allMin);

  const barX = x0 + 670;
  const barW = 220;

  const rows = data.daily
    .map((d, i) => {
      const y = startY + i * rowH;
      const cy = y + 32;
      const leftPct = (d.tempMin - allMin) / span;
      const rightPct = (d.tempMax - allMin) / span;
      const segX = barX + leftPct * barW;
      const segW = Math.max(18, (rightPct - leftPct) * barW);

      const divider =
        i > 0
          ? `<line x1="${x0}" y1="${y}" x2="${x0 + w}" y2="${y}" stroke="#E0E0E0" stroke-width="1.5"/>`
          : "";

      return `
        ${divider}
        <text x="${x0 + 4}" y="${cy}" font-family="${FONT}" font-size="25" font-weight="700" fill="#000">${esc(d.dayLabel)}</text>
        <text x="${x0 + 82}" y="${cy}" font-family="${FONT}" font-size="22" font-weight="400" fill="#555">${esc(d.dateLabel)}</text>
        ${renderWeatherIcon(d.icon, x0 + 186, y + 6, 42)}
        <text x="${x0 + 244}" y="${cy}" font-family="${FONT}" font-size="23" font-weight="400" fill="#222">${esc(d.condition)}</text>
        ${renderDropIcon(x0 + 422, y + 14, 22, d.rainProb >= 40)}
        <text x="${x0 + 452}" y="${cy}" font-family="${FONT}" font-size="23" font-weight="${d.rainProb >= 40 ? "700" : "400"}" fill="${d.rainProb >= 40 ? "#000" : "#555"}">${d.rainProb}%</text>
        <text x="${barX - 18}" y="${cy}" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="400" fill="#444">${d.tempMin}°</text>
        <rect x="${barX}" y="${y + 20}" width="${barW}" height="12" rx="6" fill="#E8E8E8"/>
        <rect x="${segX.toFixed(1)}" y="${y + 20}" width="${segW.toFixed(1)}" height="12" rx="6" fill="#000"/>
        <text x="${barX + barW + 18}" y="${cy}" font-family="${FONT}" font-size="25" font-weight="700" fill="#000">${d.tempMax}°</text>
      `;
    })
    .join("");

  return `
    <g>
      <text x="${x0}" y="1076" font-family="${FONT}" font-size="26" font-weight="700" fill="#000">未來 5 日預報</text>
      ${rows}
    </g>
  `;
}

export function renderDashboardSvg(
  data: WeatherDashboardData,
  options?: { batteryPercent?: number | null }
): string {
  const x0 = 48;
  const w = 976;

  const pillFill = data.adviceUrgent ? "#000000" : "#F0F0F0";
  const pillText = data.adviceUrgent ? "#FFFFFF" : "#000000";

  const bat = options?.batteryPercent;
  const batterySection =
    bat !== null && bat !== undefined && Number.isFinite(bat)
      ? `${renderBatteryIcon(x0 + w - 98, 1396, bat)}<text x="${x0 + w}" y="1411" text-anchor="end" font-family="${FONT}" font-size="21" font-weight="700" fill="#000">${Math.round(bat)}%</text>`
      : `<text x="${x0 + w}" y="1411" text-anchor="end" font-family="${FONT}" font-size="20" font-weight="400" fill="#555">Kindle Paperwhite · 300 PPI</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" viewBox="0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}">
  <rect width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" fill="#FFFFFF"/>

  <!-- HEADER -->
  <text x="${x0}" y="96" font-family="${FONT}" font-size="44" font-weight="700" fill="#000">${esc(data.dateText)}  ${esc(data.weekdayText)}</text>

  <!-- City pill -->
  <rect x="${x0}" y="114" width="${Math.max(112, data.city.length * 28 + 36)}" height="38" rx="8" fill="#000"/>
  <text x="${x0 + Math.max(112, data.city.length * 28 + 36) / 2}" y="141" text-anchor="middle" font-family="${FONT}" font-size="24" font-weight="700" fill="#fff">${esc(data.city)}</text>

  <!-- Sunrise / Sunset & Update Time -->
  <g transform="translate(${x0 + w}, 0)">
    <text x="0" y="92" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="700" fill="#333">${esc(data.updatedAt)} 更新</text>
    ${renderSunSmallIcon(-238, 120, 22)}
    <text x="-208" y="139" font-family="${FONT}" font-size="22" font-weight="400" fill="#333">${esc(data.sunrise)}</text>
    ${renderMoonSmallIcon(-114, 120, 22)}
    <text x="-84" y="139" font-family="${FONT}" font-size="22" font-weight="400" fill="#333">${esc(data.sunset)}</text>
  </g>

  <line x1="${x0}" y1="170" x2="${x0 + w}" y2="170" stroke="#000" stroke-width="4"/>

  <!-- HERO CURRENT WEATHER -->
  <text x="${x0 - 6}" y="382" font-family="${FONT}" font-size="214" font-weight="700" letter-spacing="-6" fill="#000">${data.currentTemp}°</text>

  <!-- High / Low / Feels-like under temp -->
  <text x="${x0 + 4}" y="424" font-family="${FONT}" font-size="28" font-weight="700" fill="#000">最高 ${data.todayMax}°  /  最低 ${data.todayMin}°</text>
  <text x="${x0 + 308}" y="424" font-family="${FONT}" font-size="26" font-weight="400" fill="#444">體感 ${data.apparentTemp}°</text>

  <!-- Right Hero Icon + Condition -->
  ${renderWeatherIcon(data.icon, x0 + w - 246, 198, 186)}
  <text x="${x0 + w - 153}" y="424" text-anchor="middle" font-family="${FONT}" font-size="36" font-weight="700" fill="#000">${esc(data.condition)}</text>

  <!-- Advice Banner Pill -->
  <rect x="${x0}" y="452" width="${w}" height="52" rx="12" fill="${pillFill}" stroke="#000" stroke-width="2.5"/>
  <text x="${x0 + w / 2}" y="487" text-anchor="middle" font-family="${FONT}" font-size="25" font-weight="700" fill="${pillText}">${esc(data.adviceText)}</text>

  <!-- 18-HOUR RAIN & TEMP CHART -->
  ${renderHourlyChart(data)}

  <!-- AIR QUALITY & METRICS -->
  ${renderAqiAndMetrics(data)}

  <!-- 5-DAY FORECAST -->
  ${renderFiveDayForecast(data)}

  <!-- FOOTER -->
  <line x1="${x0}" y1="1380" x2="${x0 + w}" y2="1380" stroke="#000" stroke-width="2"/>
  <text x="${x0}" y="1411" font-family="${FONT}" font-size="20" font-weight="400" fill="#444">${esc(data.sourceLabel)}</text>
  ${batterySection}
</svg>`;
}

function renderLandscapeChart(data: WeatherDashboardData): string {
  // Right column top: x 640..1404 (w=764), y 160..515
  const x0 = 640;
  const w = 764;
  const plotLeft = x0 + 24;
  const plotRight = x0 + w - 24;
  const plotW = plotRight - plotLeft;
  const chartTop = 228;
  const chartBottom = 468;
  const chartH = chartBottom - chartTop;

  const pts = data.hourly;
  if (pts.length === 0) return "";

  const temps = pts.map((p) => p.temp);
  const minT = Math.min(...temps) - 1;
  const maxT = Math.max(...temps) + 2;
  const spanT = Math.max(4, maxT - minT);

  const stepX = plotW / Math.max(1, pts.length - 1);
  const dense = pts.length > 10;
  const barW = dense ? Math.max(16, Math.floor(stepX * 0.52)) : Math.min(44, Math.floor(stepX * 0.46));

  const rainMaxH = Math.round(chartH * 0.45);
  const tempTop = chartTop + 16;
  const tempBottom = chartTop + Math.round(chartH * 0.44);
  const tempBandH = Math.max(32, tempBottom - tempTop);

  const guides = [0.5, 1.0]
    .map((f) => {
      const y = (chartBottom - rainMaxH * f).toFixed(1);
      return `<line x1="${plotLeft}" y1="${y}" x2="${plotRight}" y2="${y}" stroke="#E2E2E2" stroke-width="1.5" stroke-dasharray="5,6"/>`;
    })
    .join("");

  const bars = pts
    .map((p, i) => {
      const cx = plotLeft + i * stepX;
      const barH = Math.round((p.rainProb / 100) * rainMaxH);
      if (barH <= 1) return "";
      const bx = (cx - barW / 2).toFixed(1);
      const by = (chartBottom - barH).toFixed(1);
      const fill = p.rainProb >= 60 ? "#8C8C8C" : p.rainProb >= 30 ? "#BDBDBD" : "#DCDCDC";
      const showRainLabel = dense
        ? p.rainProb >= 20 && (i === 0 || i === pts.length - 1 || i % 3 === 0)
        : p.rainProb > 0;
      const label = showRainLabel
        ? `<text x="${cx.toFixed(1)}" y="${(chartBottom - barH - 6).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="17" font-weight="700" fill="#333333">${p.rainProb}%</text>`
        : "";
      return (
        `<rect x="${bx}" y="${by}" width="${barW}" height="${barH}" rx="3" fill="${fill}"/>` +
        `<line x1="${bx}" y1="${by}" x2="${(Number(bx) + barW).toFixed(1)}" y2="${by}" stroke="#000" stroke-width="2.5"/>` +
        label
      );
    })
    .join("");

  const coords = pts.map((p, i) => {
    const cx = plotLeft + i * stepX;
    const norm = (p.temp - minT) / spanT;
    const cy = tempBottom - norm * tempBandH;
    return { cx, cy, p, i };
  });

  const polylinePts = coords.map((c) => `${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(" ");

  const dotsAndLabels = coords
    .map(({ cx, cy, p, i }) => {
      const showTemp = !dense || i === 0 || i === pts.length - 1 || i % 3 === 0;
      const showTime = !dense || i === 0 || i === pts.length - 1 || (i % 3 === 0 && i < pts.length - 2);
      const dot = showTemp
        ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="#fff" stroke="#000" stroke-width="3.5"/>`
        : `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3" fill="#000"/>`;
      const tempText = showTemp
        ? `<text x="${cx.toFixed(1)}" y="${(cy - 14).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="21" font-weight="700" fill="#000">${p.temp}°</text>`
        : "";
      const timeText = showTime
        ? `<text x="${cx.toFixed(1)}" y="${chartBottom + 30}" text-anchor="middle" font-family="${FONT}" font-size="19" font-weight="700" fill="#333333">${p.timeLabel}</text>`
        : "";
      return dot + tempText + timeText;
    })
    .join("");

  return `
    <g>
      <text x="${x0}" y="192" font-family="${FONT}" font-size="25" font-weight="700" fill="#000">${esc(data.chartTitle)}</text>
      <g transform="translate(${x0 + w - 266}, 172)">
        <line x1="0" y1="12" x2="24" y2="12" stroke="#000" stroke-width="4"/>
        <circle cx="12" cy="12" r="4" fill="#fff" stroke="#000" stroke-width="2.5"/>
        <text x="32" y="18" font-family="${FONT}" font-size="18" font-weight="400" fill="#333">氣溫</text>
        <rect x="108" y="3" width="20" height="16" rx="2" fill="#B8B8B8" stroke="#000" stroke-width="1.5"/>
        <text x="136" y="18" font-family="${FONT}" font-size="18" font-weight="400" fill="#333">降雨機率 (%)</text>
      </g>
      ${guides}
      ${bars}
      <line x1="${plotLeft - 8}" y1="${chartBottom}" x2="${plotRight + 8}" y2="${chartBottom}" stroke="#000" stroke-width="2.5"/>
      <polyline points="${polylinePts}" fill="none" stroke="#000" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${dotsAndLabels}
    </g>
  `;
}

function renderLandscapeFiveDay(data: WeatherDashboardData): string {
  // Right column bottom: x 640..1404 (w=764), y 550..985
  const x0 = 640;
  const w = 764;
  const startY = 594;
  const rowH = 76;

  const allMin = Math.min(...data.daily.map((d) => d.tempMin));
  const allMax = Math.max(...data.daily.map((d) => d.tempMax));
  const span = Math.max(4, allMax - allMin);

  const barX = x0 + 536;
  const barW = 166;

  const rows = data.daily
    .map((d, i) => {
      const y = startY + i * rowH;
      const cy = y + 44;
      const leftPct = (d.tempMin - allMin) / span;
      const rightPct = (d.tempMax - allMin) / span;
      const segX = barX + leftPct * barW;
      const segW = Math.max(16, (rightPct - leftPct) * barW);

      const divider =
        i > 0
          ? `<line x1="${x0}" y1="${y}" x2="${x0 + w}" y2="${y}" stroke="#E0E0E0" stroke-width="1.5"/>`
          : "";

      return `
        ${divider}
        <text x="${x0}" y="${cy}" font-family="${FONT}" font-size="25" font-weight="700" fill="#000">${esc(d.dayLabel)}</text>
        <text x="${x0 + 74}" y="${cy}" font-family="${FONT}" font-size="21" font-weight="400" fill="#555">${esc(d.dateLabel)}</text>
        ${renderWeatherIcon(d.icon, x0 + 156, y + 16, 44)}
        <text x="${x0 + 212}" y="${cy}" font-family="${FONT}" font-size="22" font-weight="400" fill="#222">${esc(d.condition)}</text>
        ${renderDropIcon(x0 + 366, y + 26, 21, d.rainProb >= 40)}
        <text x="${x0 + 394}" y="${cy}" font-family="${FONT}" font-size="22" font-weight="${d.rainProb >= 40 ? "700" : "400"}" fill="${d.rainProb >= 40 ? "#000" : "#555"}">${d.rainProb}%</text>
        <text x="${barX - 16}" y="${cy}" text-anchor="end" font-family="${FONT}" font-size="23" font-weight="400" fill="#444">${d.tempMin}°</text>
        <rect x="${barX}" y="${y + 32}" width="${barW}" height="12" rx="6" fill="#E8E8E8"/>
        <rect x="${segX.toFixed(1)}" y="${y + 32}" width="${segW.toFixed(1)}" height="12" rx="6" fill="#000"/>
        <text x="${barX + barW + 14}" y="${cy}" font-family="${FONT}" font-size="24" font-weight="700" fill="#000">${d.tempMax}°</text>
      `;
    })
    .join("");

  return `
    <g>
      <text x="${x0}" y="576" font-family="${FONT}" font-size="25" font-weight="700" fill="#000">未來 5 日預報</text>
      ${rows}
    </g>
  `;
}

export function renderLandscapeDashboardSvg(
  data: WeatherDashboardData,
  options?: { batteryPercent?: number | null; rotateForKindle?: boolean }
): string {
  const x0 = 44;
  const fullW = LANDSCAPE_WIDTH - 2 * x0; // 1360
  const leftW = 544; // x 44..588

  const cityPillW = Math.max(120, data.city.length * 26 + 34);
  const pillFill = data.adviceUrgent ? "#000000" : "#F0F0F0";
  const pillText = data.adviceUrgent ? "#FFFFFF" : "#000000";

  // AQI bar geometry inside Left Column Card (x 44..588, y 522..750)
  const barX = x0 + 26;
  const barY = 668;
  const barW = leftW - 52;
  const clampedAqi = Math.max(0, Math.min(200, data.aqi));
  const markerX = barX + (clampedAqi / 200) * barW;
  const badgeInverted = data.aqi > 100;
  const badgeFill = badgeInverted ? "#000" : "#EFEFEF";
  const badgeText = badgeInverted ? "#fff" : "#000";

  const bat = options?.batteryPercent;
  const batterySection =
    bat !== null && bat !== undefined && Number.isFinite(bat)
      ? `${renderBatteryIcon(x0 + fullW - 98, 1022, bat)}<text x="${x0 + fullW}" y="1037" text-anchor="end" font-family="${FONT}" font-size="20" font-weight="700" fill="#000">${Math.round(bat)}%</text>`
      : `<text x="${x0 + fullW}" y="1037" text-anchor="end" font-family="${FONT}" font-size="19" font-weight="400" fill="#555">Kindle Paperwhite · 300 PPI (橫式)</text>`;

  const innerContent = `
  <rect width="${LANDSCAPE_WIDTH}" height="${LANDSCAPE_HEIGHT}" fill="#FFFFFF"/>

  <!-- HEADER BAR -->
  <text x="${x0}" y="88" font-family="${FONT}" font-size="42" font-weight="700" fill="#000">${esc(data.dateText)}  ${esc(data.weekdayText)}</text>
  <rect x="${x0 + 360}" y="52" width="${cityPillW}" height="42" rx="8" fill="#000"/>
  <text x="${x0 + 360 + cityPillW / 2}" y="81" text-anchor="middle" font-family="${FONT}" font-size="24" font-weight="700" fill="#fff">${esc(data.city)}</text>

  <g transform="translate(${x0 + fullW}, 0)">
    ${renderSunSmallIcon(-418, 63, 22)}
    <text x="-388" y="82" font-family="${FONT}" font-size="22" font-weight="400" fill="#333">${esc(data.sunrise)}</text>
    ${renderMoonSmallIcon(-294, 63, 22)}
    <text x="-264" y="82" font-family="${FONT}" font-size="22" font-weight="400" fill="#333">${esc(data.sunset)}</text>
    <text x="0" y="83" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="700" fill="#000">${esc(data.updatedAt)} 更新</text>
  </g>

  <line x1="${x0}" y1="118" x2="${x0 + fullW}" y2="118" stroke="#000" stroke-width="4"/>

  <!-- VERTICAL COLUMN DIVIDER -->
  <line x1="614" y1="146" x2="614" y2="982" stroke="#D8D8D8" stroke-width="2"/>

  <!-- LEFT COLUMN: CURRENT WEATHER HERO -->
  <text x="${x0 - 6}" y="336" font-family="${FONT}" font-size="196" font-weight="700" letter-spacing="-6" fill="#000">${data.currentTemp}°</text>
  ${renderWeatherIcon(data.icon, x0 + leftW - 186, 152, 162)}
  <text x="${x0 + leftW - 105}" y="352" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="700" fill="#000">${esc(data.condition)}</text>

  <text x="${x0 + 2}" y="408" font-family="${FONT}" font-size="26" font-weight="700" fill="#000">最高 ${data.todayMax}°  /  最低 ${data.todayMin}°</text>
  <text x="${x0 + leftW}" y="408" text-anchor="end" font-family="${FONT}" font-size="25" font-weight="400" fill="#444">體感 ${data.apparentTemp}°</text>

  <!-- Advice Pill -->
  <rect x="${x0}" y="434" width="${leftW}" height="52" rx="12" fill="${pillFill}" stroke="#000" stroke-width="2.5"/>
  <text x="${x0 + leftW / 2}" y="468" text-anchor="middle" font-family="${FONT}" font-size="21" font-weight="700" fill="${pillText}">${esc(data.adviceText)}</text>

  <!-- LEFT COLUMN: AIR QUALITY CARD -->
  <rect x="${x0}" y="512" width="${leftW}" height="238" rx="14" fill="#fff" stroke="#000" stroke-width="2.5"/>
  <text x="${x0 + 26}" y="552" font-family="${FONT}" font-size="22" font-weight="700" fill="#444">空氣品質指標 (US AQI)</text>
  <text x="${x0 + 26}" y="628" font-family="${FONT}" font-size="60" font-weight="700" fill="#000">${data.aqi}</text>
  <rect x="${x0 + 138}" y="586" width="120" height="42" rx="8" fill="${badgeFill}" stroke="#000" stroke-width="2"/>
  <text x="${x0 + 198}" y="616" text-anchor="middle" font-family="${FONT}" font-size="24" font-weight="700" fill="${badgeText}">${esc(data.aqiLabel)}</text>

  <text x="${x0 + leftW - 26}" y="600" text-anchor="end" font-family="${FONT}" font-size="20" font-weight="700" fill="#000">PM2.5 ${data.pm25} μg/m³</text>
  <text x="${x0 + leftW - 26}" y="628" text-anchor="end" font-family="${FONT}" font-size="19" font-weight="400" fill="#444">PM10 ${data.pm10} · O3 ${data.ozone}</text>

  <rect x="${barX}" y="${barY}" width="${(barW * 0.25 - 3).toFixed(1)}" height="14" rx="3" fill="#F2F2F2" stroke="#000" stroke-width="1.5"/>
  <rect x="${(barX + barW * 0.25 + 1).toFixed(1)}" y="${barY}" width="${(barW * 0.25 - 4).toFixed(1)}" height="14" rx="3" fill="#CCCCCC" stroke="#000" stroke-width="1.5"/>
  <rect x="${(barX + barW * 0.5 + 1).toFixed(1)}" y="${barY}" width="${(barW * 0.25 - 4).toFixed(1)}" height="14" rx="3" fill="#888888" stroke="#000" stroke-width="1.5"/>
  <rect x="${(barX + barW * 0.75 + 1).toFixed(1)}" y="${barY}" width="${(barW * 0.25 - 1).toFixed(1)}" height="14" rx="3" fill="#222222" stroke="#000" stroke-width="1.5"/>
  <polygon points="${markerX.toFixed(1)},${barY + 18} ${(markerX - 9).toFixed(1)},${barY + 32} ${(markerX + 9).toFixed(1)},${barY + 32}" fill="#000"/>
  <text x="${barX}" y="${barY + 56}" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">0 良好</text>
  <text x="${(barX + barW * 0.25).toFixed(1)}" y="${barY + 56}" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">50 普通</text>
  <text x="${(barX + barW * 0.5).toFixed(1)}" y="${barY + 56}" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">100 敏感</text>
  <text x="${barX + barW}" y="${barY + 56}" text-anchor="end" font-family="${FONT}" font-size="18" font-weight="400" fill="#555">200+</text>

  <!-- LEFT COLUMN: ENVIRONMENT METRICS STRIP -->
  <rect x="${x0}" y="776" width="${leftW}" height="196" rx="14" fill="#fff" stroke="#000" stroke-width="2.5"/>
  <text x="${x0 + 28}" y="814" font-family="${FONT}" font-size="20" font-weight="700" fill="#555">相對濕度</text>
  <text x="${x0 + 28}" y="860" font-family="${FONT}" font-size="40" font-weight="700" fill="#000">${data.humidity}%</text>

  <line x1="${x0 + leftW / 2}" y1="794" x2="${x0 + leftW / 2}" y2="870" stroke="#CCCCCC" stroke-width="1.5"/>

  <text x="${x0 + leftW / 2 + 26}" y="814" font-family="${FONT}" font-size="20" font-weight="700" fill="#555">風速</text>
  <text x="${x0 + leftW / 2 + 26}" y="860" font-family="${FONT}" font-size="36" font-weight="700" fill="#000">${data.windKmh}<tspan font-size="19" font-weight="400">  km/h</tspan></text>

  <line x1="${x0 + 22}" y1="884" x2="${x0 + leftW - 22}" y2="884" stroke="#CCCCCC" stroke-width="1.5"/>

  <text x="${x0 + 28}" y="920" font-family="${FONT}" font-size="20" font-weight="700" fill="#555">今日最大紫外線</text>
  <text x="${x0 + 28}" y="958" font-family="${FONT}" font-size="34" font-weight="700" fill="#000">UV ${data.uvMax.toFixed(1)}</text>
  <text x="${x0 + leftW - 28}" y="954" text-anchor="end" font-family="${FONT}" font-size="24" font-weight="700" fill="#222">${classifyUv(data.uvMax)}</text>

  <!-- RIGHT COLUMN: 24H CHART & 5-DAY FORECAST -->
  ${renderLandscapeChart(data)}
  <line x1="640" y1="534" x2="${x0 + fullW}" y2="534" stroke="#E0E0E0" stroke-width="2"/>
  ${renderLandscapeFiveDay(data)}

  <!-- FOOTER -->
  <line x1="${x0}" y1="1002" x2="${x0 + fullW}" y2="1002" stroke="#000" stroke-width="2"/>
  <text x="${x0}" y="1037" font-family="${FONT}" font-size="19" font-weight="400" fill="#444">${esc(data.sourceLabel)}</text>
  ${batterySection}`;

  if (options?.rotateForKindle) {
    // Rotate 90 deg CCW into native 1072x1448 Kindle portrait framebuffer
    // Matches v3 CAD Landscape orientation (Power button & Micro-USB on RIGHT side!)
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" viewBox="0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}">
  <g transform="translate(0, ${CANVAS_HEIGHT}) rotate(-90)">
    ${innerContent}
  </g>
</svg>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${LANDSCAPE_WIDTH}" height="${LANDSCAPE_HEIGHT}" viewBox="0 0 ${LANDSCAPE_WIDTH} ${LANDSCAPE_HEIGHT}">
  ${innerContent}
</svg>`;
}
