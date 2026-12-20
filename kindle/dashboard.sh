#!/bin/sh
# Kindle Paperwhite 4 (5.18.1 / hdnext) E-Ink Weather Dashboard Client
# Location on Kindle: /mnt/us/dashboard/dashboard.sh

set -u
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/var/local/kmc/bin:/mnt/us/libkh/bin:${PATH:-}"

DASH_DIR="/mnt/us/dashboard"
CFG_FILE="${DASH_DIR}/config.env"
LOG_FILE="${DASH_DIR}/dashboard.log"
PID_FILE="/tmp/kindle-dashboard.pid"
IMG_FILE="/tmp/dashboard.png"
FBINK="/mnt/us/libkh/bin/fbink"
STOP_FILE="${DASH_DIR}/STOP"

log() {
  printf "[%s] %s\n" "$(date '+%Y-%m-%d %H:%M:%S')" "$1" >> "$LOG_FILE"
}

# Rotate log if > 200 KB
if [ -f "$LOG_FILE" ] && [ "$(wc -c < "$LOG_FILE")" -gt 204800 ]; then
  tail -n 200 "$LOG_FILE" > "${LOG_FILE}.tmp" && mv "${LOG_FILE}.tmp" "$LOG_FILE"
fi

if [ ! -f "$CFG_FILE" ]; then
  "$FBINK" -c -m -y 5 "Missing /mnt/us/dashboard/config.env"
  exit 1
fi

# shellcheck disable=SC1090
. "$CFG_FILE"

REFRESH_INTERVAL="${REFRESH_INTERVAL:-1800}"
NIGHT_START="${NIGHT_START:-2330}"
NIGHT_END="${NIGHT_END:-0630}"
MODE="${MODE:-deepsleep}"

stop_kindle_ui() {
  log "Stopping Kindle UI services for exclusive framebuffer control..."
  lipc-set-prop com.lab126.powerd preventScreenSaver 1 >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.powerd flIntensity 0 >/dev/null 2>&1 || true
  for svc in lab126_gui framework statusbar pillow; do
    initctl stop "$svc" >/dev/null 2>&1 || stop "$svc" >/dev/null 2>&1 || true
  done
  sleep 2
}

start_kindle_ui() {
  log "Restoring Kindle UI services..."
  lipc-set-prop com.lab126.powerd preventScreenSaver 0 >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.cmd wirelessEnable 1 >/dev/null 2>&1 || true
  for svc in framework lab126_gui statusbar; do
    initctl start "$svc" >/dev/null 2>&1 || start "$svc" >/dev/null 2>&1 || true
  done
}

get_battery() {
  if command -v gasgauge-info >/dev/null 2>&1; then
    BAT="$(gasgauge-info -s 2>/dev/null | tr -dc '0-9')"
    if [ -n "$BAT" ]; then
      echo "$BAT"
      return
    fi
  fi
  for p in /sys/class/power_supply/*/capacity; do
    if [ -f "$p" ]; then
      tr -dc '0-9' < "$p"
      return
    fi
  done
  echo ""
}

ensure_wifi() {
  lipc-set-prop com.lab126.cmd wirelessEnable 1 >/dev/null 2>&1 || true
  i=0
  while [ "$i" -lt 30 ]; do
    if ip route 2>/dev/null | grep -q '^default'; then
      # Give DNS / DHCP a brief moment to settle after wake
      sleep 2
      return 0
    fi
    sleep 1
    i=$((i + 1))
  done
  return 1
}

disable_wifi() {
  lipc-set-prop com.lab126.cmd wirelessEnable 0 >/dev/null 2>&1 || true
}

build_url() {
  BAT="$(get_battery)"
  TS="$(date +%s)"
  SEP="?"
  case "$DASHBOARD_URL" in
    *\?*) SEP="&" ;;
  esac
  URL="${DASHBOARD_URL}${SEP}t=${TS}"
  SEP="&"
  if [ -n "$BAT" ]; then
    URL="${URL}${SEP}bat=${BAT}"
  fi
  if [ -n "${CITY:-}" ]; then
    URL="${URL}${SEP}city=${CITY}"
  fi
  if [ -n "${LAT:-}" ] && [ -n "${LON:-}" ]; then
    URL="${URL}${SEP}lat=${LAT}&lon=${LON}"
  fi
  if [ -n "${TOKEN:-}" ]; then
    URL="${URL}${SEP}token=${TOKEN}"
  fi
  echo "$URL"
}

draw_image() {
  # Full flashing clear + full flashing draw eliminates all e-ink ghosting
  "$FBINK" -c -f >/dev/null 2>&1 || true
  sleep 1
  "$FBINK" -c -f -g "file=${IMG_FILE},w=1072,h=1448" >/dev/null 2>&1
}

render_once() {
  log "Waking Wi-Fi..."
  if ! ensure_wifi; then
    log "ERROR: Wi-Fi did not connect within 30s"
    return 1
  fi

  URL="$(build_url)"
  log "Fetching dashboard PNG..."
  if curl -fsSL --connect-timeout 15 --max-time 30 "$URL" -o "${IMG_FILE}.new"; then
    mv "${IMG_FILE}.new" "$IMG_FILE"
    draw_image
    log "Rendered OK (bat=$(get_battery)%)"
    return 0
  else
    rm -f "${IMG_FILE}.new"
    log "ERROR: curl failed for $DASHBOARD_URL"
    return 1
  fi
}

compute_sleep_seconds() {
  HHMM="$(date '+%H%M' | sed 's/^0*//')"
  [ -z "$HHMM" ] && HHMM=0
  NS="$(echo "$NIGHT_START" | sed 's/^0*//')"
  NE="$(echo "$NIGHT_END" | sed 's/^0*//')"

  if [ "$HHMM" -ge "$NS" ] || [ "$HHMM" -lt "$NE" ]; then
    NOW_H="$(date '+%H' | sed 's/^0*//')"; [ -z "$NOW_H" ] && NOW_H=0
    NOW_M="$(date '+%M' | sed 's/^0*//')"; [ -z "$NOW_M" ] && NOW_M=0
    END_H=$((NE / 100))
    END_M=$((NE % 100))
    NOW_MIN=$((NOW_H * 60 + NOW_M))
    END_MIN=$((END_H * 60 + END_M))
    DIFF_MIN=$((END_MIN - NOW_MIN))
    if [ "$DIFF_MIN" -le 0 ]; then
      DIFF_MIN=$((DIFF_MIN + 1440))
    fi
    echo $((DIFF_MIN * 60))
  else
    echo "$REFRESH_INTERVAL"
  fi
}

find_wake_rtc() {
  for r in rtc1 rtc0; do
    if [ -w "/sys/class/rtc/${r}/wakealarm" ] && [ -e "/dev/${r}" ]; then
      echo "$r"
      return
    fi
  done
  echo ""
}

suspend_for() {
  SECS="$1"
  RTC_NAME="$(find_wake_rtc)"
  if [ "$MODE" = "deepsleep" ] && [ -n "$RTC_NAME" ]; then
    disable_wifi
    sync
    sleep 3
    log "Entering hardware deep sleep via /dev/${RTC_NAME} for ${SECS}s"
    BEFORE="$(date +%s)"
    if command -v rtcwake >/dev/null 2>&1; then
      rtcwake -d "/dev/${RTC_NAME}" -m no -s "$SECS" >/dev/null 2>&1 || true
    else
      echo 0 > "/sys/class/rtc/${RTC_NAME}/wakealarm" 2>/dev/null || true
      echo $((BEFORE + SECS)) > "/sys/class/rtc/${RTC_NAME}/wakealarm" 2>/dev/null || true
    fi
    echo mem > /sys/power/state 2>/dev/null || true
    AFTER="$(date +%s)"
    ELAPSED=$((AFTER - BEFORE))
    log "Woke up after ${ELAPSED}s"
    # If USB power or kernel blocked mem suspend (returned < 5s), avoid busy loop
    if [ "$ELAPSED" -lt 5 ]; then
      log "Suspend blocked (likely USB power); falling back to sleep ${SECS}s"
      sleep "$SECS"
    else
      sleep 3
    fi
  else
    log "Sleeping ${SECS}s (mode=${MODE})"
    sleep "$SECS"
  fi
}

cleanup() {
  log "Exiting dashboard mode"
  rm -f "$PID_FILE"
  start_kindle_ui
}

case "${1:-once}" in
  once|--once)
    stop_kindle_ui
    render_once
    ;;

  stop|--stop)
    touch "$STOP_FILE"
    if [ -f "$PID_FILE" ]; then
      OLD_PID="$(cat "$PID_FILE")"
      kill "$OLD_PID" 2>/dev/null || true
    fi
    cleanup
    ;;

  loop|--loop)
    rm -f "$STOP_FILE"
    if [ -f "$PID_FILE" ]; then
      kill "$(cat "$PID_FILE")" 2>/dev/null || true
    fi
    echo $$ > "$PID_FILE"
    trap cleanup EXIT INT TERM

    log "Starting dedicated dashboard loop (mode=${MODE}, interval=${REFRESH_INTERVAL}s)"
    stop_kindle_ui

    while [ ! -f "$STOP_FILE" ]; do
      render_once || true
      SLEEP_SECS="$(compute_sleep_seconds)"
      suspend_for "$SLEEP_SECS"
    done
    ;;
esac
