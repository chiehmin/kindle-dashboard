import type { WeatherIconKind } from "./weather";

/**
 * Crisp geometric monochrome weather icons designed on a 100x100 viewBox
 * specifically for 300 PPI E-Ink displays.
 */
export function renderWeatherIcon(
  kind: WeatherIconKind,
  x: number,
  y: number,
  size: number
): string {
  const scale = size / 100;
  const body = iconPaths(kind);
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${body}</g>`;
}

function sunGlyph(cx: number, cy: number, r: number, rayInner: number, rayOuter: number, sw: number): string {
  const rays: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const x1 = cx + Math.cos(a) * rayInner;
    const y1 = cy + Math.sin(a) * rayInner;
    const x2 = cx + Math.cos(a) * rayOuter;
    const y2 = cy + Math.sin(a) * rayOuter;
    rays.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#000" stroke-width="${sw}" stroke-linecap="round"/>`
    );
  }
  return `${rays.join("")}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="#000" stroke-width="${sw}"/>`;
}

function cloudPath(fill = "#fff", sw = 5.5): string {
  return `<path d="M26 70 H75 C84 70 90 64 90 56 C90 48 84 42 76 42 C74 30 64 22 52 22 C40 22 31 30 29 41 C20 42 14 49 14 57 C14 64 19 70 26 70 Z" fill="${fill}" stroke="#000" stroke-width="${sw}" stroke-linejoin="round"/>`;
}

function iconPaths(kind: WeatherIconKind): string {
  switch (kind) {
    case "clear":
      return sunGlyph(50, 50, 20, 29, 41, 6);

    case "partly_cloudy":
      return (
        sunGlyph(67, 33, 14, 21, 29, 5) +
        `<g transform="translate(-4, 10) scale(0.92)">${cloudPath("#fff", 5.8)}</g>`
      );

    case "cloudy":
      return (
        `<g transform="translate(12, -4) scale(0.76)">${cloudPath("#E6E6E6", 6.5)}</g>` +
        `<g transform="translate(-4, 10) scale(0.92)">${cloudPath("#fff", 5.8)}</g>`
      );

    case "fog":
      return (
        `<g transform="translate(0, -10) scale(0.88)">${cloudPath("#F0F0F0", 5.8)}</g>` +
        `<line x1="16" y1="68" x2="84" y2="68" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>` +
        `<line x1="24" y1="80" x2="76" y2="80" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>` +
        `<line x1="34" y1="91" x2="66" y2="91" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>`
      );

    case "drizzle":
      return (
        `<g transform="translate(0, -10) scale(0.9)">${cloudPath("#fff", 5.8)}</g>` +
        `<line x1="34" y1="68" x2="30" y2="79" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>` +
        `<line x1="52" y1="68" x2="48" y2="83" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>` +
        `<line x1="70" y1="68" x2="66" y2="79" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>`
      );

    case "rain":
      return (
        `<g transform="translate(0, -10) scale(0.9)">${cloudPath("#EDEDED", 5.8)}</g>` +
        `<line x1="30" y1="67" x2="22" y2="87" stroke="#000" stroke-width="5.8" stroke-linecap="round"/>` +
        `<line x1="50" y1="67" x2="42" y2="91" stroke="#000" stroke-width="5.8" stroke-linecap="round"/>` +
        `<line x1="70" y1="67" x2="62" y2="87" stroke="#000" stroke-width="5.8" stroke-linecap="round"/>`
      );

    case "heavy_rain":
      return (
        `<g transform="translate(0, -10) scale(0.9)">${cloudPath("#D8D8D8", 6)}</g>` +
        `<line x1="25" y1="66" x2="17" y2="90" stroke="#000" stroke-width="6" stroke-linecap="round"/>` +
        `<line x1="42" y1="66" x2="34" y2="92" stroke="#000" stroke-width="6" stroke-linecap="round"/>` +
        `<line x1="59" y1="66" x2="51" y2="90" stroke="#000" stroke-width="6" stroke-linecap="round"/>` +
        `<line x1="76" y1="66" x2="68" y2="92" stroke="#000" stroke-width="6" stroke-linecap="round"/>`
      );

    case "storm":
      return (
        `<g transform="translate(0, -12) scale(0.9)">${cloudPath("#D6D6D6", 6)}</g>` +
        `<polygon points="52,58 38,78 49,78 43,95 66,71 54,71" fill="#000"/>` +
        `<line x1="26" y1="66" x2="20" y2="83" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>` +
        `<line x1="74" y1="66" x2="68" y2="83" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>`
      );
  }
}

export function renderDropIcon(x: number, y: number, size: number, filled: boolean): string {
  const s = size / 24;
  return `<g transform="translate(${x}, ${y}) scale(${s.toFixed(4)})"><path d="M12 2.5 C12 2.5 5 11.2 5 15.5 C5 19.4 8.1 22 12 22 C15.9 22 19 19.4 19 15.5 C19 11.2 12 2.5 12 2.5 Z" fill="${filled ? "#000" : "#fff"}" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/></g>`;
}

export function renderSunSmallIcon(x: number, y: number, size: number): string {
  const s = size / 24;
  return `<g transform="translate(${x}, ${y}) scale(${s.toFixed(4)})">
    <circle cx="12" cy="12" r="4.5" fill="none" stroke="#000" stroke-width="2.2"/>
    <line x1="12" y1="2" x2="12" y2="4.8" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="12" y1="19.2" x2="12" y2="22" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="2" y1="12" x2="4.8" y2="12" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="19.2" y1="12" x2="22" y2="12" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="4.9" y1="4.9" x2="6.9" y2="6.9" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="17.1" y1="17.1" x2="19.1" y2="19.1" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="19.1" y1="4.9" x2="17.1" y2="6.9" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="6.9" y1="17.1" x2="4.9" y2="19.1" stroke="#000" stroke-width="2.2" stroke-linecap="round"/>
  </g>`;
}

export function renderMoonSmallIcon(x: number, y: number, size: number): string {
  const s = size / 24;
  return `<g transform="translate(${x}, ${y}) scale(${s.toFixed(4)})">
    <path d="M19.5 14.5 A7.5 7.5 0 1 1 9.5 4.5 A6 6 0 0 0 19.5 14.5 Z" fill="none" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/>
  </g>`;
}

export function renderBatteryIcon(x: number, y: number, percent: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const fillW = Math.round((clamped / 100) * 26);
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="32" height="16" rx="2.5" fill="#fff" stroke="#000" stroke-width="2"/>
    <rect x="32" y="4.5" width="3.5" height="7" rx="1" fill="#000"/>
    ${fillW > 0 ? `<rect x="3" y="3" width="${fillW}" height="10" rx="1" fill="#000"/>` : ""}
  </g>`;
}
