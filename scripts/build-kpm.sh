#!/bin/sh
set -eu

OUT_DIR="${OUT_DIR:-dist}"
BASE_URL="${KPM_BASE_URL:-https://cmwang.dev/kindle-dashboard}"
PKG_VER="1.3.0"
PKG_FILE="weather_${PKG_VER}_kindleany.kpkg"

DASH_VER="$(sed -n 's/^CURRENT_VER="\([^"]*\)"/\1/p' kindle/dashboard.sh | head -n 1)"
if [ "$DASH_VER" != "$PKG_VER" ]; then
  echo "ERROR: kindle/dashboard.sh CURRENT_VER (${DASH_VER}) != build-kpm.sh PKG_VER (${PKG_VER})" >&2
  exit 1
fi

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

cat <<'EOF' > "$STAGE/manifest.json"
{
  "manifest_version": 2,
  "id": "weather",
  "name": "Weather Dashboard",
  "author": "chiehmin",
  "description": "1072x1448 / 1448x1072 Taiwan Weather & AQI E-Ink Dashboard",
  "version": [1, 3, 0],
  "dependencies": [],
  "supported_platforms": null
}
EOF

cp kindle/dashboard.sh "$STAGE/dashboard.sh"
cp kindle/config.env.example "$STAGE/config.env.default"
cp kindle/WeatherRefreshOnce.sh "$STAGE/WeatherRefreshOnce.sh"
cp kindle/WeatherDashboardAuto.sh "$STAGE/WeatherDashboardAuto.sh"
cp kindle/WeatherDashboardLandscape.sh "$STAGE/WeatherDashboardLandscape.sh"
cp kindle/StopWeatherDashboard.sh "$STAGE/StopWeatherDashboard.sh"

cat <<'EOF' > "$STAGE/install.sh"
#!/bin/sh
set -e

mkdir -p /mnt/us/dashboard /mnt/us/documents
cp -f ./dashboard.sh /mnt/us/dashboard/dashboard.sh
chmod +x /mnt/us/dashboard/dashboard.sh

if [ ! -f /mnt/us/dashboard/config.env ]; then
  cp -f ./config.env.default /mnt/us/dashboard/config.env
fi

cp -f ./WeatherRefreshOnce.sh /mnt/us/documents/WeatherRefreshOnce.sh
cp -f ./WeatherDashboardAuto.sh /mnt/us/documents/WeatherDashboardAuto.sh
cp -f ./WeatherDashboardLandscape.sh /mnt/us/documents/WeatherDashboardLandscape.sh
cp -f ./StopWeatherDashboard.sh /mnt/us/documents/StopWeatherDashboard.sh
chmod +x /mnt/us/documents/WeatherRefreshOnce.sh /mnt/us/documents/WeatherDashboardAuto.sh /mnt/us/documents/WeatherDashboardLandscape.sh /mnt/us/documents/StopWeatherDashboard.sh

echo "Weather Dashboard installed! Run ';kpm launch weather' or open it from Library."
EOF

cat <<'EOF' > "$STAGE/launch.sh"
#!/bin/sh
sh /mnt/us/dashboard/dashboard.sh once
EOF

cat <<'EOF' > "$STAGE/uninstall.sh"
#!/bin/sh
if [ "${1:-}" != "upgrade" ]; then
  sh /mnt/us/dashboard/dashboard.sh stop 2>/dev/null || true
  rm -f /mnt/us/documents/WeatherRefreshOnce.sh
  rm -f /mnt/us/documents/WeatherDashboardAuto.sh
  rm -f /mnt/us/documents/WeatherDashboardLandscape.sh
  rm -f /mnt/us/documents/StopWeatherDashboard.sh
fi
EOF

chmod +x "$STAGE/install.sh" "$STAGE/launch.sh" "$STAGE/uninstall.sh" "$STAGE/dashboard.sh"

mkdir -p "$OUT_DIR/kpm"
ABS_OUT="$(cd "$OUT_DIR" && pwd)"
(
  cd "$STAGE"
  COPYFILE_DISABLE=1 tar -czf "$ABS_OUT/kpm/$PKG_FILE" \
    manifest.json \
    install.sh \
    launch.sh \
    uninstall.sh \
    dashboard.sh \
    config.env.default \
    WeatherRefreshOnce.sh \
    WeatherDashboardAuto.sh \
    WeatherDashboardLandscape.sh \
    StopWeatherDashboard.sh
)

cat <<EOF > "$OUT_DIR/kpm.json"
{
  "manifest_version": 2,
  "id": "cmwang-kindle-dashboard",
  "name": "CMWang Kindle Dashboard",
  "description": "Personal E-Ink Weather & AQI Dashboard for Kindle Paperwhite",
  "packages": {
    "weather": {
      "name": "Weather Dashboard",
      "author": "chiehmin",
      "description": "1072x1448 / 1448x1072 Taiwan Weather & AQI E-Ink Dashboard",
      "artifacts": [
        {
          "url": "${BASE_URL}/kpm/${PKG_FILE}",
          "version": [1, 3, 0],
          "dependencies": [],
          "supported_platforms": null
        }
      ]
    }
  }
}
EOF

cat <<EOF > "$OUT_DIR/i.sh"
#!/bin/sh
set -e
BASE="${BASE_URL}"
TMP="/tmp/kdash_install.kpkg"
curl -fsSL "\${BASE}/kpm/${PKG_FILE}" -o "\$TMP"
DIR="/tmp/kdash_pkg"
rm -rf "\$DIR" && mkdir -p "\$DIR"
tar -xzf "\$TMP" -C "\$DIR"
(cd "\$DIR" && sh ./install.sh)
rm -rf "\$DIR" "\$TMP"
echo ""
echo "Updated to v${PKG_VER}! Type 'exit' then tap Weather Dashboard in Library."
EOF

printf '%s\n' "$PKG_VER" > "$OUT_DIR/version.txt"

echo "Built KPM repo: $OUT_DIR/version.txt + $OUT_DIR/kpm.json + $OUT_DIR/kpm/$PKG_FILE + $OUT_DIR/i.sh"
