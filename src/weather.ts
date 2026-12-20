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
  timeLabel: string; // e.g. "17:00"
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
  city: string;
  dateText: string; // e.g. "2026.12.20"
  weekdayText: string; // e.g. "週日"
  updatedAt: string; // e.g. "16:15"
  sunrise: string; // e.g. "06:36"
  sunset: string; // e.g. "17:10"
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
  weekdayText: string;
  updatedAt: string;
  isoHourPrefix: string;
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
  return {
    dateText: `${parts.year}.${parts.month}.${parts.day}`,
    weekdayText: weekdayMap[parts.weekday] ?? "今日",
    updatedAt: `${hour}:${parts.minute}`,
    isoHourPrefix: `${parts.year}-${parts.month}-${parts.day}T${hour}:00`,
  };
}

function dayLabelFromIso(isoDate: string, idx: number): { dateLabel: string; dayLabel: string } {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const wd = WEEKDAYS_ZH[dt.getUTCDay()];
  const dateLabel = `${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}`;
  if (idx === 0) return { dateLabel, dayLabel: "今天" };
  if (idx === 1) return { dateLabel, dayLabel: "明天" };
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
    return { text: `早晚偏涼 (${todayMin}°–${todayMax}°) · 外出記得加件外套`, urgent: false };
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

export async function fetchWeatherDashboard(params: {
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
    const t = forecast.hourly.time[i]; // "2026-12-20T17:00"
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
    const { dateLabel, dayLabel } = dayLabelFromIso(iso, idx);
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
