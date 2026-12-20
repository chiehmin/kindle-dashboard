export type WeatherIconKind =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "heavy_rain"
  | "storm";

export interface HourlyPoint {
  timeLabel: string; // e.g. "21:00"
  hour: number;
  temp: number;
  rainProb: number;
  icon: WeatherIconKind;
}

export interface DailyForecast {
  dateLabel: string; // e.g. "12/21"
  dayLabel: string; // e.g. "今天", "週一"
  icon: WeatherIconKind;
  condition: string;
  rainProb: number;
  tempMin: number;
  tempMax: number;
}

export interface WeatherDashboardData {
  sourceLabel: string; // e.g. "中央氣象署 CWA · AQI Open-Meteo"
  chartTitle: string; // e.g. "未來 24 小時降雨機率與氣溫（逐 3 小時）"
  city: string;
  dateText: string; // e.g. "2026.12.20"
  weekdayText: string; // e.g. "週日"
  updatedAt: string; // e.g. "21:35"
  sunrise: string; // e.g. "06:33"
  sunset: string; // e.g. "17:09"
  currentTemp: number;
  apparentTemp: number;
  todayMax: number;
  todayMin: number;
  humidity: number;
  windKmh: number;
  uvMax: number;
  condition: string;
  icon: WeatherIconKind;
  maxRainNext12h: number;
  adviceText: string;
  adviceUrgent: boolean;
  hourly: HourlyPoint[];
  aqi: number;
  aqiLabel: string;
  pm25: number;
  pm10: number;
  ozone: number;
  daily: DailyForecast[];
}

// Official CWA F-D0047 dataset IDs [3-day 3-hour, 1-week 12-hour]
const CWA_COUNTY_DATASETS: Record<string, { forecast3d: string; forecast7d: string; defaultStation: string }> = {
  宜蘭縣: { forecast3d: "F-D0047-001", forecast7d: "F-D0047-003", defaultStation: "467080" },
  桃園市: { forecast3d: "F-D0047-005", forecast7d: "F-D0047-007", defaultStation: "467050" },
  新竹縣: { forecast3d: "F-D0047-009", forecast7d: "F-D0047-011", defaultStation: "467571" },
  苗栗縣: { forecast3d: "F-D0047-013", forecast7d: "F-D0047-015", defaultStation: "467280" },
  彰化縣: { forecast3d: "F-D0047-017", forecast7d: "F-D0047-019", defaultStation: "467270" },
  南投縣: { forecast3d: "F-D0047-021", forecast7d: "F-D0047-023", defaultStation: "467650" },
  雲林縣: { forecast3d: "F-D0047-025", forecast7d: "F-D0047-027", defaultStation: "467270" },
  嘉義縣: { forecast3d: "F-D0047-029", forecast7d: "F-D0047-031", defaultStation: "467480" },
  屏東縣: { forecast3d: "F-D0047-033", forecast7d: "F-D0047-035", defaultStation: "467590" },
  臺東縣: { forecast3d: "F-D0047-037", forecast7d: "F-D0047-039", defaultStation: "467660" },
  台東縣: { forecast3d: "F-D0047-037", forecast7d: "F-D0047-039", defaultStation: "467660" },
  花蓮縣: { forecast3d: "F-D0047-041", forecast7d: "F-D0047-043", defaultStation: "466990" },
  澎湖縣: { forecast3d: "F-D0047-045", forecast7d: "F-D0047-047", defaultStation: "467350" },
  基隆市: { forecast3d: "F-D0047-049", forecast7d: "F-D0047-051", defaultStation: "466940" },
  新竹市: { forecast3d: "F-D0047-053", forecast7d: "F-D0047-055", defaultStation: "467571" },
  嘉義市: { forecast3d: "F-D0047-057", forecast7d: "F-D0047-059", defaultStation: "467480" },
  臺北市: { forecast3d: "F-D0047-061", forecast7d: "F-D0047-063", defaultStation: "466920" },
  台北市: { forecast3d: "F-D0047-061", forecast7d: "F-D0047-063", defaultStation: "466920" },
  高雄市: { forecast3d: "F-D0047-065", forecast7d: "F-D0047-067", defaultStation: "467441" },
  新北市: { forecast3d: "F-D0047-069", forecast7d: "F-D0047-071", defaultStation: "466881" },
  臺中市: { forecast3d: "F-D0047-073", forecast7d: "F-D0047-075", defaultStation: "467490" },
  台中市: { forecast3d: "F-D0047-073", forecast7d: "F-D0047-075", defaultStation: "467490" },
  臺南市: { forecast3d: "F-D0047-077", forecast7d: "F-D0047-079", defaultStation: "467410" },
  台南市: { forecast3d: "F-D0047-077", forecast7d: "F-D0047-079", defaultStation: "467410" },
  連江縣: { forecast3d: "F-D0047-081", forecast7d: "F-D0047-083", defaultStation: "467990" },
  金門縣: { forecast3d: "F-D0047-085", forecast7d: "F-D0047-087", defaultStation: "467110" },
};

export function decodeWmoCode(code: number): { label: string; icon: WeatherIconKind } {
  if (code === 0) return { label: "晴朗無雲", icon: "clear" };
  if (code === 1) return { label: "大致晴朗", icon: "clear" };
  if (code === 2) return { label: "晴時多雲", icon: "partly_cloudy" };
  if (code === 3) return { label: "陰天多雲", icon: "cloudy" };
  if (code === 45 || code === 48) return { label: "有霧薄霧", icon: "fog" };
  if (code >= 51 && code <= 57) return { label: "毛毛細雨", icon: "drizzle" };
  if (code === 61 || code === 80) return { label: "短暫小雨", icon: "rain" };
  if (code === 63 || code === 81) return { label: "中度陣雨", icon: "rain" };
  if (code === 65 || code === 82 || code === 66 || code === 67) {
    return { label: "強降雨", icon: "heavy_rain" };
  }
  if (code >= 95) return { label: "雷陣雨", icon: "storm" };
  return { label: "多雲", icon: "cloudy" };
}

export function decodeCwaWeatherCode(codeStr: string | undefined, label: string): WeatherIconKind {
  const code = Number(codeStr);
  if (code === 1) return "clear";
  if (code >= 2 && code <= 4) return "partly_cloudy";
  if (code >= 5 && code <= 7) return "cloudy";
  if ((code >= 8 && code <= 10) || code === 19 || code === 20 || code === 29 || code === 30) {
    return "rain";
  }
  if ((code >= 11 && code <= 14) || code === 31 || code === 32 || code === 38 || code === 39) {
    return "heavy_rain";
  }
  if ((code >= 15 && code <= 18) || code === 21 || code === 22 || (code >= 33 && code <= 36) || code === 41) {
    return "storm";
  }
  if (code >= 24 && code <= 28) return "fog";

  // Fallback by Chinese text
  if (label.includes("雷")) return "storm";
  if (label.includes("大雨") || label.includes("豪雨")) return "heavy_rain";
  if (label.includes("雨")) return "rain";
  if (label.includes("霧")) return "fog";
  if (label.includes("晴") && label.includes("雲")) return "partly_cloudy";
  if (label.includes("晴")) return "clear";
  return "cloudy";
}

function shortenCondition(raw: string): string {
  const s = raw.trim();
  if (s.length <= 6) return s;
  // Compact verbose CWA labels cleanly for 5-day table
  return s
    .replace("陰時多雲", "陰多雲")
    .replace("多雲時陰", "多雲陰")
    .replace("晴時多雲", "晴多雲")
    .replace("多雲時晴", "多雲晴")
    .replace("短暫陣雨", "陣雨")
    .replace("短暫雨", "短雨")
    .replace("局部短暫", "局部")
    .slice(0, 7);
}

export function classifyAqi(aqi: number): string {
  if (aqi <= 50) return "良好";
  if (aqi <= 100) return "普通";
  if (aqi <= 150) return "敏感警示";
  if (aqi <= 200) return "不健康";
  return "極不健康";
}

export function classifyUv(uv: number): string {
  if (uv < 3) return "低量級";
  if (uv < 6) return "中量級";
  if (uv < 8) return "高量級";
  if (uv < 11) return "過量級";
  return "危險級";
}

const WEEKDAYS_ZH = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

function getTaipeiNow(timeZone: string): {
  dateText: string;
  isoDate: string;
  weekdayText: string;
  updatedAt: string;
  isoHourPrefix: string;
  nowMs: number;
} {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const hour = parts.hour === "24" ? "00" : parts.hour;
  const weekdayMap: Record<string, string> = {
    Sun: "週日",
    Mon: "週一",
    Tue: "週二",
    Wed: "週三",
    Thu: "週四",
    Fri: "週五",
    Sat: "週六",
  };
  const isoDate = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    dateText: `${parts.year}.${parts.month}.${parts.day}`,
    isoDate,
    weekdayText: weekdayMap[parts.weekday] ?? "今日",
    updatedAt: `${hour}:${parts.minute}`,
    isoHourPrefix: `${isoDate}T${hour}:00`,
    nowMs: now.getTime(),
  };
}

function dayLabelFromIso(isoDate: string, todayIso: string): { dateLabel: string; dayLabel: string } {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const [ty, tm, td] = todayIso.split("-").map(Number);
  const todayDt = new Date(Date.UTC(ty, tm - 1, td, 12, 0, 0));
  const diffDays = Math.round((dt.getTime() - todayDt.getTime()) / 86400000);
  const wd = WEEKDAYS_ZH[dt.getUTCDay()];
  const dateLabel = `${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}`;
  if (diffDays === 0) return { dateLabel, dayLabel: "今天" };
  if (diffDays === 1) return { dateLabel, dayLabel: "明天" };
  return { dateLabel, dayLabel: wd };
}

function buildAdvice(
  maxRainNext12h: number,
  aqi: number,
  currentTemp: number,
  todayMin: number,
  todayMax: number,
  uvMax: number
): { text: string; urgent: boolean } {
  if (aqi > 150) {
    return { text: `空氣品質不佳 (AQI ${aqi}) · 外出建議配戴口罩`, urgent: true };
  }
  if (maxRainNext12h >= 50) {
    return { text: `建議攜帶雨具 · 未來 12 小時降雨機率 ${maxRainNext12h}%`, urgent: true };
  }
  if (aqi > 100) {
    return { text: `空氣品質敏感警示 (AQI ${aqi}) · 敏感族群留意`, urgent: true };
  }
  if (maxRainNext12h >= 30) {
    return { text: `偶有零星降雨 (${maxRainNext12h}%) · 備把折傘更安心`, urgent: false };
  }
  if (todayMin <= 15 || currentTemp <= 16) {
    const rangeLabel = todayMin === todayMax ? `${currentTemp}°` : `${todayMin}°–${todayMax}°`;
    return { text: `早晚偏涼 (${rangeLabel}) · 外出記得加件外套`, urgent: false };
  }
  if (uvMax >= 8) {
    return { text: `紫外線偏強 (UV ${Math.round(uvMax)}) · 注意防曬補水`, urgent: true };
  }
  return { text: `天氣舒適穩定 · 空氣品質${classifyAqi(aqi)}，適合外出`, urgent: false };
}

interface OpenMeteoForecastResp {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    uv_index_max: number[];
    sunrise: string[];
    sunset: string[];
  };
}

interface OpenMeteoAqiResp {
  current: {
    us_aqi: number | null;
    pm2_5: number | null;
    pm10: number | null;
    ozone: number | null;
  };
}

interface CwaTimeSlot {
  DataTime?: string;
  StartTime?: string;
  EndTime?: string;
  ElementValue: Array<Record<string, string>>;
}

interface CwaWeatherElement {
  ElementName: string;
  Time: CwaTimeSlot[];
}

interface CwaForecastResp {
  records: {
    Locations: Array<{
      Location: Array<{
        LocationName: string;
        WeatherElement: CwaWeatherElement[];
      }>;
    }>;
  };
}

interface CwaStationResp {
  records: {
    Station: Array<{
      StationName: string;
      StationId: string;
      WeatherElement: {
        Weather?: string;
        AirTemperature?: string;
        RelativeHumidity?: string;
        WindSpeed?: string;
        UVIndex?: string;
      };
    }>;
  };
}

function parseValidNumber(val: string | undefined, minValid = -50): number | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed === "-" || trimmed === "X") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < minValid) return null;
  return n;
}

function getElementMap(elements: CwaWeatherElement[]): Map<string, CwaTimeSlot[]> {
  const map = new Map<string, CwaTimeSlot[]>();
  for (const el of elements) {
    map.set(el.ElementName, el.Time ?? []);
  }
  return map;
}

async function fetchAqiAndSun(params: {
  latitude: number;
  longitude: number;
  timeZone: string;
}): Promise<{
  aqi: number;
  pm25: number;
  pm10: number;
  ozone: number;
  sunrise: string;
  sunset: string;
  uvFallback: number;
}> {
  const tz = encodeURIComponent(params.timeZone);
  const aqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${params.latitude}&longitude=${params.longitude}` +
    `&current=us_aqi,pm2_5,pm10,ozone&timezone=${tz}`;
  const sunUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${params.latitude}&longitude=${params.longitude}` +
    `&daily=sunrise,sunset,uv_index_max&timezone=${tz}&forecast_days=1`;

  const [aqiRes, sunRes] = await Promise.all([
    fetch(aqiUrl, { headers: { Accept: "application/json" } }),
    fetch(sunUrl, { headers: { Accept: "application/json" } }),
  ]);

  let aqi = 0;
  let pm25 = 0;
  let pm10 = 0;
  let ozone = 0;
  if (aqiRes.ok) {
    const j = (await aqiRes.json()) as OpenMeteoAqiResp;
    aqi = Math.round(j.current.us_aqi ?? 0);
    pm25 = Number((j.current.pm2_5 ?? 0).toFixed(1));
    pm10 = Number((j.current.pm10 ?? 0).toFixed(1));
    ozone = Math.round(j.current.ozone ?? 0);
  }

  let sunrise = "--:--";
  let sunset = "--:--";
  let uvFallback = 0;
  if (sunRes.ok) {
    const j = (await sunRes.json()) as {
      daily?: { sunrise?: string[]; sunset?: string[]; uv_index_max?: number[] };
    };
    sunrise = j.daily?.sunrise?.[0]?.slice(11, 16) ?? "--:--";
    sunset = j.daily?.sunset?.[0]?.slice(11, 16) ?? "--:--";
    uvFallback = Number((j.daily?.uv_index_max?.[0] ?? 0).toFixed(1));
  }

  return { aqi, pm25, pm10, ozone, sunrise, sunset, uvFallback };
}

async function fetchCwaDashboard(params: {
  cwaApiKey: string;
  county: string;
  town: string;
  stationId?: string;
  cityDisplay: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}): Promise<WeatherDashboardData> {
  const ds = CWA_COUNTY_DATASETS[params.county] ?? CWA_COUNTY_DATASETS["新北市"];
  const stationId = params.stationId || ds.defaultStation;
  const auth = encodeURIComponent(params.cwaApiKey);
  const loc = encodeURIComponent(params.town);

  const url3d = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/${ds.forecast3d}?Authorization=${auth}&LocationName=${loc}`;
  const url7d = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/${ds.forecast7d}?Authorization=${auth}&LocationName=${loc}`;
  const urlObs = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0003-001?Authorization=${auth}&StationId=${encodeURIComponent(stationId)}`;

  const [res3d, res7d, resObs, aux] = await Promise.all([
    fetch(url3d, { headers: { Accept: "application/json" } }),
    fetch(url7d, { headers: { Accept: "application/json" } }),
    fetch(urlObs, { headers: { Accept: "application/json" } }),
    fetchAqiAndSun({
      latitude: params.latitude,
      longitude: params.longitude,
      timeZone: params.timeZone,
    }),
  ]);

  if (!res3d.ok) throw new Error(`CWA 3-day forecast failed: HTTP ${res3d.status}`);
  if (!res7d.ok) throw new Error(`CWA 7-day forecast failed: HTTP ${res7d.status}`);

  const json3d = (await res3d.json()) as CwaForecastResp;
  const json7d = (await res7d.json()) as CwaForecastResp;
  const jsonObs = resObs.ok ? ((await resObs.json()) as CwaStationResp) : null;

  const loc3d = json3d.records?.Locations?.[0]?.Location?.[0];
  const loc7d = json7d.records?.Locations?.[0]?.Location?.[0];
  if (!loc3d || !loc7d) {
    throw new Error(`CWA location not found: ${params.county} ${params.town}`);
  }

  const el3d = getElementMap(loc3d.WeatherElement);
  const el7d = getElementMap(loc7d.WeatherElement);
  const nowMeta = getTaipeiNow(params.timeZone);

  // Build 9 x 3-hour points (24 hours ahead) from CWA F-D0047 3-day forecast
  const tempSlots = el3d.get("溫度") ?? [];
  const apparentSlots = el3d.get("體感溫度") ?? [];
  const humSlots = el3d.get("相對濕度") ?? [];
  const windSlots = el3d.get("風速") ?? [];
  const pop3hSlots = el3d.get("3小時降雨機率") ?? [];
  const wx3hSlots = el3d.get("天氣現象") ?? [];

  const findIntervalValue = (slots: CwaTimeSlot[], targetMs: number): Record<string, string> | null => {
    for (const s of slots) {
      const st = s.StartTime ? Date.parse(s.StartTime) : NaN;
      const en = s.EndTime ? Date.parse(s.EndTime) : NaN;
      if (Number.isFinite(st) && Number.isFinite(en) && targetMs >= st && targetMs < en) {
        return s.ElementValue?.[0] ?? null;
      }
    }
    // Nearest future slot fallback
    for (const s of slots) {
      const st = s.StartTime ? Date.parse(s.StartTime) : NaN;
      if (Number.isFinite(st) && st >= targetMs) return s.ElementValue?.[0] ?? null;
    }
    return slots[0]?.ElementValue?.[0] ?? null;
  };

  // Step by 3 hours across CWA's hourly temperature slots to span a true 24-hour window (9 points)
  let startIdx = tempSlots.findIndex((s) => {
    const t = s.DataTime ? Date.parse(s.DataTime) : 0;
    return t >= nowMeta.nowMs - 45 * 60 * 1000;
  });
  if (startIdx < 0) startIdx = 0;

  // Detect actual slot step in ms (CWA 溫度 is 1h for first 24h, then 3h)
  const hourly: HourlyPoint[] = [];
  let nextTargetMs = Date.parse(tempSlots[startIdx]?.DataTime ?? "");
  for (let i = startIdx; i < tempSlots.length && hourly.length < 9; i++) {
    const slot = tempSlots[i];
    const dtStr = slot.DataTime ?? "";
    const dtMs = Date.parse(dtStr);
    if (!Number.isFinite(dtMs) || dtMs < nextTargetMs - 15 * 60 * 1000) continue;

    const tVal = parseValidNumber(slot.ElementValue?.[0]?.Temperature);
    if (tVal === null || !dtStr) continue;

    const popObj = findIntervalValue(pop3hSlots, dtMs);
    const wxObj = findIntervalValue(wx3hSlots, dtMs);
    const rainProb = Math.round(parseValidNumber(popObj?.ProbabilityOfPrecipitation, 0) ?? 0);
    const wxText = wxObj?.Weather ?? "多雲";
    const wxCode = wxObj?.WeatherCode;

    hourly.push({
      timeLabel: dtStr.slice(11, 16),
      hour: Number(dtStr.slice(11, 13)),
      temp: Math.round(tVal),
      rainProb,
      icon: decodeCwaWeatherCode(wxCode, wxText),
    });
    nextTargetMs = dtMs + 3 * 60 * 60 * 1000;
  }

  // Max rain probability in next 12 hours (4 x 3-hour slots)
  const maxRainNext12h = hourly.slice(0, 4).reduce((m, p) => Math.max(m, p.rainProb), 0);

  // Current station observation (O-A0003-001), gracefully falling back to 3-hour forecast
  const obs = jsonObs?.records?.Station?.[0]?.WeatherElement;
  const obsTemp = parseValidNumber(obs?.AirTemperature);
  const obsHum = parseValidNumber(obs?.RelativeHumidity, 0);
  const obsWindMs = parseValidNumber(obs?.WindSpeed, 0);

  const curSlotTemp = parseValidNumber(tempSlots[startIdx]?.ElementValue?.[0]?.Temperature);
  const curSlotApparent = parseValidNumber(apparentSlots[startIdx]?.ElementValue?.[0]?.ApparentTemperature);
  const curSlotHum = parseValidNumber(humSlots[startIdx]?.ElementValue?.[0]?.RelativeHumidity, 0);
  const curSlotWindMs = parseValidNumber(windSlots[startIdx]?.ElementValue?.[0]?.WindSpeed, 0);
  const curWxObj = findIntervalValue(wx3hSlots, nowMeta.nowMs);

  const currentTemp = Math.round(obsTemp ?? curSlotTemp ?? hourly[0]?.temp ?? 20);
  const apparentTemp = Math.round(curSlotApparent ?? currentTemp);
  const humidity = Math.round(obsHum ?? curSlotHum ?? 70);
  // Convert m/s -> km/h (CWA reports wind speed in m/s)
  const windKmh = Math.round((obsWindMs ?? curSlotWindMs ?? 0) * 3.6);

  const rawCurCondition = curWxObj?.Weather || obs?.Weather || "多雲";
  const condition = rawCurCondition.length > 8 ? shortenCondition(rawCurCondition) : rawCurCondition;
  const icon = decodeCwaWeatherCode(curWxObj?.WeatherCode, rawCurCondition);

  // Build 5-day forecast from CWA 1-week (12-hour periods grouped by date)
  const dailyMap = new Map<
    string,
    {
      min: number;
      max: number;
      rain: number;
      cond: string;
      icon: WeatherIconKind;
      hasDaytime: boolean;
    }
  >();

  const ensureDay = (iso: string) => {
    let entry = dailyMap.get(iso);
    if (!entry) {
      entry = { min: 99, max: -99, rain: 0, cond: "多雲", icon: "cloudy", hasDaytime: false };
      dailyMap.set(iso, entry);
    }
    return entry;
  };

  for (const s of el7d.get("最高溫度") ?? []) {
    const iso = s.StartTime?.slice(0, 10);
    const v = parseValidNumber(s.ElementValue?.[0]?.MaxTemperature);
    if (iso && v !== null) {
      const e = ensureDay(iso);
      e.max = Math.max(e.max, Math.round(v));
    }
  }
  for (const s of el7d.get("最低溫度") ?? []) {
    const iso = s.StartTime?.slice(0, 10);
    const v = parseValidNumber(s.ElementValue?.[0]?.MinTemperature);
    if (iso && v !== null) {
      const e = ensureDay(iso);
      e.min = Math.min(e.min, Math.round(v));
    }
  }
  for (const s of el7d.get("12小時降雨機率") ?? []) {
    const iso = s.StartTime?.slice(0, 10);
    const v = parseValidNumber(s.ElementValue?.[0]?.ProbabilityOfPrecipitation, 0);
    if (iso && v !== null) {
      const e = ensureDay(iso);
      e.rain = Math.max(e.rain, Math.round(v));
    }
  }
  for (const s of el7d.get("天氣現象") ?? []) {
    const iso = s.StartTime?.slice(0, 10);
    const hour = Number(s.StartTime?.slice(11, 13) ?? "0");
    const wx = s.ElementValue?.[0]?.Weather;
    const code = s.ElementValue?.[0]?.WeatherCode;
    if (iso && wx) {
      const e = ensureDay(iso);
      const isDaytime = hour >= 6 && hour < 18;
      if (!e.hasDaytime || isDaytime) {
        e.cond = shortenCondition(wx);
        e.icon = decodeCwaWeatherCode(code, wx);
        if (isDaytime) e.hasDaytime = true;
      }
    }
  }

  // Extract today's UV max from CWA 1-week UVIndex (fallback to Open-Meteo UV)
  let uvMax = aux.uvFallback;
  const uvSlots = el7d.get("紫外線指數") ?? [];
  const todayUvSlot = uvSlots.find((s) => s.StartTime?.slice(0, 10) === nowMeta.isoDate) ?? uvSlots[0];
  const cwaUv = parseValidNumber(todayUvSlot?.ElementValue?.[0]?.UVIndex, 0);
  if (cwaUv !== null) {
    uvMax = cwaUv;
  }

  // Merge current observation/3h forecast extremes into today's entry so today's high/low never looks narrower than currentTemp
  const todayEntry = dailyMap.get(nowMeta.isoDate);
  if (todayEntry) {
    todayEntry.min = Math.min(todayEntry.min, currentTemp);
    todayEntry.max = Math.max(todayEntry.max, currentTemp);
  }

  const daily: DailyForecast[] = Array.from(dailyMap.entries())
    .filter(([iso, v]) => iso >= nowMeta.isoDate && v.min < 90 && v.max > -90)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 5)
    .map(([iso, v]) => {
      const { dateLabel, dayLabel } = dayLabelFromIso(iso, nowMeta.isoDate);
      return {
        dateLabel,
        dayLabel,
        icon: v.icon,
        condition: v.cond,
        rainProb: v.rain,
        tempMin: v.min,
        tempMax: v.max,
      };
    });

  const todayMax = daily[0]?.tempMax ?? Math.max(...hourly.map((h) => h.temp), currentTemp);
  const todayMin = daily[0]?.tempMin ?? Math.min(...hourly.map((h) => h.temp), currentTemp);

  const advice = buildAdvice(maxRainNext12h, aux.aqi, currentTemp, todayMin, todayMax, uvMax);

  return {
    sourceLabel: `中央氣象署 CWA (${params.town}) · AQI Open-Meteo`,
    chartTitle: "未來 24 小時降雨機率與氣溫（逐 3 小時）",
    city: params.cityDisplay,
    dateText: nowMeta.dateText,
    weekdayText: nowMeta.weekdayText,
    updatedAt: nowMeta.updatedAt,
    sunrise: aux.sunrise,
    sunset: aux.sunset,
    currentTemp,
    apparentTemp,
    todayMax,
    todayMin,
    humidity,
    windKmh,
    uvMax,
    condition,
    icon,
    maxRainNext12h,
    adviceText: advice.text,
    adviceUrgent: advice.urgent,
    hourly,
    aqi: aux.aqi,
    aqiLabel: classifyAqi(aux.aqi),
    pm25: aux.pm25,
    pm10: aux.pm10,
    ozone: aux.ozone,
    daily,
  };
}

async function fetchOpenMeteoDashboard(params: {
  city: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}): Promise<WeatherDashboardData> {
  const tz = encodeURIComponent(params.timeZone);
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${params.latitude}&longitude=${params.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m,precipitation_probability,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset` +
    `&timezone=${tz}&forecast_days=5`;

  const aqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${params.latitude}&longitude=${params.longitude}` +
    `&current=us_aqi,pm2_5,pm10,ozone&timezone=${tz}`;

  const [forecastRes, aqiRes] = await Promise.all([
    fetch(forecastUrl, { headers: { Accept: "application/json" } }),
    fetch(aqiUrl, { headers: { Accept: "application/json" } }),
  ]);

  if (!forecastRes.ok) {
    throw new Error(`Open-Meteo forecast failed: HTTP ${forecastRes.status}`);
  }
  if (!aqiRes.ok) {
    throw new Error(`Open-Meteo air-quality failed: HTTP ${aqiRes.status}`);
  }

  const forecast = (await forecastRes.json()) as OpenMeteoForecastResp;
  const aqiJson = (await aqiRes.json()) as OpenMeteoAqiResp;

  const nowMeta = getTaipeiNow(params.timeZone);
  const startIdx = Math.max(
    0,
    forecast.hourly.time.findIndex((t) => t >= nowMeta.isoHourPrefix)
  );

  const hourly: HourlyPoint[] = [];
  for (let i = startIdx; i < Math.min(startIdx + 18, forecast.hourly.time.length); i++) {
    const t = forecast.hourly.time[i];
    const hh = Number(t.slice(11, 13));
    hourly.push({
      timeLabel: t.slice(11, 16),
      hour: hh,
      temp: Math.round(forecast.hourly.temperature_2m[i]),
      rainProb: Math.round(forecast.hourly.precipitation_probability[i] ?? 0),
      icon: decodeWmoCode(forecast.hourly.weather_code[i]).icon,
    });
  }

  const next12h = hourly.slice(0, 12);
  const maxRainNext12h = next12h.reduce((m, p) => Math.max(m, p.rainProb), 0);

  const currentWmo = decodeWmoCode(forecast.current.weather_code);
  const aqi = Math.round(aqiJson.current.us_aqi ?? 0);
  const pm25 = Number((aqiJson.current.pm2_5 ?? 0).toFixed(1));
  const pm10 = Number((aqiJson.current.pm10 ?? 0).toFixed(1));
  const ozone = Math.round(aqiJson.current.ozone ?? 0);

  const todayMax = Math.round(forecast.daily.temperature_2m_max[0]);
  const todayMin = Math.round(forecast.daily.temperature_2m_min[0]);
  const uvMax = Number((forecast.daily.uv_index_max[0] ?? 0).toFixed(1));
  const sunrise = forecast.daily.sunrise[0]?.slice(11, 16) ?? "--:--";
  const sunset = forecast.daily.sunset[0]?.slice(11, 16) ?? "--:--";

  const currentTemp = Math.round(forecast.current.temperature_2m);
  const advice = buildAdvice(maxRainNext12h, aqi, currentTemp, todayMin, todayMax, uvMax);

  const daily: DailyForecast[] = forecast.daily.time.slice(0, 5).map((iso, idx) => {
    const wmo = decodeWmoCode(forecast.daily.weather_code[idx]);
    const { dateLabel, dayLabel } = dayLabelFromIso(iso, nowMeta.isoDate);
    return {
      dateLabel,
      dayLabel,
      icon: wmo.icon,
      condition: wmo.label,
      rainProb: Math.round(forecast.daily.precipitation_probability_max[idx] ?? 0),
      tempMin: Math.round(forecast.daily.temperature_2m_min[idx]),
      tempMax: Math.round(forecast.daily.temperature_2m_max[idx]),
    };
  });

  return {
    sourceLabel: "Open-Meteo · 台灣即時氣象與空氣品質",
    chartTitle: "未來 18 小時降雨機率與氣溫",
    city: params.city,
    dateText: nowMeta.dateText,
    weekdayText: nowMeta.weekdayText,
    updatedAt: nowMeta.updatedAt,
    sunrise,
    sunset,
    currentTemp,
    apparentTemp: Math.round(forecast.current.apparent_temperature),
    todayMax,
    todayMin,
    humidity: Math.round(forecast.current.relative_humidity_2m),
    windKmh: Math.round(forecast.current.wind_speed_10m),
    uvMax,
    condition: currentWmo.label,
    icon: currentWmo.icon,
    maxRainNext12h,
    adviceText: advice.text,
    adviceUrgent: advice.urgent,
    hourly,
    aqi,
    aqiLabel: classifyAqi(aqi),
    pm25,
    pm10,
    ozone,
    daily,
  };
}

export async function fetchWeatherDashboard(params: {
  city: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  cwaApiKey?: string;
  cwaCounty?: string;
  cwaTown?: string;
  cwaStationId?: string;
}): Promise<WeatherDashboardData> {
  if (params.cwaApiKey) {
    const county = params.cwaCounty || "新北市";
    const town = params.cwaTown || "板橋區";
    const cityDisplay = params.city || `${county} ${town}`;
    try {
      return await fetchCwaDashboard({
        cwaApiKey: params.cwaApiKey,
        county,
        town,
        stationId: params.cwaStationId,
        cityDisplay,
        latitude: params.latitude,
        longitude: params.longitude,
        timeZone: params.timeZone,
      });
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "cwa_fetch_failed_fallback_open_meteo",
          message: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }
  return fetchOpenMeteoDashboard(params);
}
