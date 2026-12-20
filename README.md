# Kindle Paperwhite 4 E-Ink Weather & AQI Dashboard

Auto-updating `1072×1448` (300 PPI) monochrome E-Ink weather, rain probability, and AQI dashboard built for a jailbroken Kindle Paperwhite 4 (`hdnext` / `fbink` / `rtcwake`).

## Live Preview & PNG Endpoint (GitHub Pages)

- **Web Preview**: `https://cmwang.dev/kindle-dashboard/`
- **Kindle Direct PNG (`1072×1448`)**: `https://cmwang.dev/kindle-dashboard/dashboard.png`
- Automatically refreshed every **30 minutes** during Taiwan daytime (`06:00–23:30 UTC+8`) via GitHub Actions (`.github/workflows/deploy.yml`).

## Customize Location

Set repository variables in **Settings → Secrets and variables → Actions → Variables**:
- `CITY_NAME` (default: `新北市`)
- `LATITUDE` (default: `25.0120`)
- `LONGITUDE` (default: `121.4657`)
- `TIMEZONE` (default: `Asia/Taipei`)

## Local Build & Preview

```bash
npm install
npm run build:static
# Outputs dist/dashboard.png, dist/preview.svg, dist/index.html, dist/meta.json
```

(Also supports dynamic Cloudflare Workers rendering via `npm run dev` / `npm run deploy`.)

## Install on Jailbroken Kindle Paperwhite 4 (`hdnext` / `KPM`)

### Option A — Over-the-Air via KPM (No Computer / No USB Needed!)
Type these commands in your Kindle home screen search bar (while connected to Wi-Fi):
1. `;kpm add-repo https://cmwang.dev/kindle-dashboard/kpm.json`
2. `;kpm install weather`
3. `;kpm launch weather` (or tap **Weather Dashboard** in your Kindle Library!)

### Option B — Manual USB Copy
1. Copy `kindle/dashboard.sh` and `kindle/config.env.example` (renamed to `config.env`) into `/Volumes/Kindle/dashboard/`.
2. Copy `kindle/WeatherRefreshOnce.sh`, `kindle/WeatherDashboardAuto.sh`, and `kindle/StopWeatherDashboard.sh` into `/Volumes/Kindle/documents/`.
3. Safely eject Kindle and tap **Weather Dashboard (Refresh Once)** in the Kindle library to test!
4. Tap **Weather Dashboard (Auto Loop)** for automatic 30-minute daytime refresh + overnight deep sleep.
