#!/bin/sh
# Kindle Paperwhite 4 (5.18.1 / hdnext) E-Ink Weather Dashboard Client (v1.3.0)
# Location on Kindle: /mnt/us/dashboard/dashboard.sh
#
# Verified fixes from PW4 5.18.1 logs:
#   - Uses /dev/rtc1 (PW4 wake-enabled RTC; /dev/rtc0 is NOT enabled for wakeup events).
#   - Uses touchScreenSaverTimeout=86400 instead of preventScreenSaver=1 so idle timeout never
#     triggers while the physical Power button ALWAYS fires goingToScreenSaver immediately!
#   - Isolates UI with blank webview + pillow disable + SIGSTOP awesome (KOReader pattern).
#   - Single Power press (or PC USB) exits immediately and restores awesome + pillow + statusbar + Home.
#   - Safe atomic OTA self-update on each wake cycle (checks version.txt, verifies tar + sh -n, hot-reexecs).
#   - Real-time Cloudflare Worker primary renderer with static GitHub Pages fallback & 5-min error retry.

set -u
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/var/local/kmc/bin:/mnt/us/libkh/bin:${PATH:-}"

CURRENT_VER="1.3.0"
ORIG_CMD="${1:-once}"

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

if [ -f "$LOG_FILE" ] && [ "$(wc -c < "$LOG_FILE")" -gt 204800 ]; then
  tail -n 200 "$LOG_FILE" > "${LOG_FILE}.tmp" && mv "${LOG_FILE}.tmp" "$LOG_FILE"
fi

if [ ! -f "$CFG_FILE" ]; then
  "$FBINK" -c -m -y 5 "Missing /mnt/us/dashboard/config.env"
  exit 1
fi

# shellcheck disable=SC1090
. "$CFG_FILE"

WORKER_BASE_URL="https://kindle-dashboard.chiehmin18.workers.dev"
FALLBACK_BASE_URL="https://cmwang.dev/kindle-dashboard"

# Auto-upgrade legacy static GitHub Pages URL in existing config.env to real-time Cloudflare Worker
if [ "${DISABLE_WORKER_MIGRATION:-0}" != "1" ]; then
  case "${DASHBOARD_URL:-}" in
    ""|http://cmwang.dev/kindle-dashboard/dashboard.png|https://cmwang.dev/kindle-dashboard/dashboard.png)
      DASHBOARD_URL="${WORKER_BASE_URL}/dashboard.png"
      ;;
  esac
fi

REFRESH_INTERVAL="${REFRESH_INTERVAL:-7200}"
RETRY_INTERVAL="${RETRY_INTERVAL:-300}"
NIGHT_START="${NIGHT_START:-2230}"
NIGHT_END="${NIGHT_END:-0615}"
MODE="${MODE:-deepsleep}"
ORIENTATION="${ORIENTATION:-portrait}"
AUTO_UPDATE="${AUTO_UPDATE:-1}"
UPDATE_BASE_URL="${UPDATE_BASE_URL:-https://cmwang.dev/kindle-dashboard}"

enter_dashboard_ui() {
  log "Isolating UI (webview + disable pillow + pause awesome)..."
  # Keep preventScreenSaver=0 so physical Power button ALWAYS triggers goingToScreenSaver,
  # while pushing idle screensaver timeout out to 24h (86400s).
  lipc-set-prop -i com.lab126.powerd preventScreenSaver 0 >/dev/null 2>&1 || true
  lipc-set-prop -i com.lab126.powerd touchScreenSaverTimeout 86400 >/dev/null 2>&1 || true
  lipc-set-prop -i com.lab126.powerd flIntensity 0 >/dev/null 2>&1 || true

  # Park Kindle Home behind an empty static webview so Home/Store never receives taps
  lipc-set-prop com.lab126.appmgrd start "app://com.lab126.webview/?url=about:blank" >/dev/null 2>&1 || true
  i=0
  while [ "$i" -lt 8 ]; do
    [ "$(lipc-get-prop com.lab126.appmgrd activeApp 2>/dev/null)" = "com.lab126.webview" ] && break
    sleep 1
    i=$((i + 1))
  done
  sleep 1

  # Disable pillow (blocks swipe-down quick actions drawer, statusbar & clock redraws)
  lipc-set-prop com.lab126.pillow disableEnablePillow disable >/dev/null 2>&1 || true
  sleep 1

  # Pause awesome WM (KOReader pattern on FW >= 5.12.4; prevents all window redraws)
  killall -STOP awesome >/dev/null 2>&1 || true
}

exit_dashboard_ui() {
  log "Restoring Kindle Home + status bar..."
  rm -f "$PID_FILE"
  killall lipc-wait-event 2>/dev/null || true

  # Resume WM first so it handles subsequent pillow & appmgrd layout hints properly
  killall -CONT awesome >/dev/null 2>&1 || true
  sleep 1

  # Re-enable pillow & status bar BEFORE launching booklet.home
  lipc-set-prop com.lab126.pillow disableEnablePillow enable >/dev/null 2>&1 || true
  start statusbar >/dev/null 2>&1 || true
  sleep 1
  lipc-set-prop com.lab126.pillow interrogatePillow '{"pillowId": "default_status_bar", "function": "nativeBridge.showMe();"}' >/dev/null 2>&1 || true

  # Restore normal power/Wi-Fi and wake out of screensaver triggered by Power press
  lipc-set-prop -i com.lab126.powerd touchScreenSaverTimeout 600 >/dev/null 2>&1 || true
  lipc-set-prop -i com.lab126.powerd preventScreenSaver 0 >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.cmd wirelessEnable 1 >/dev/null 2>&1 || true
  lipc-set-prop -i com.lab126.powerd wakeUp 1 >/dev/null 2>&1 || true
  sleep 1
  lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.home" >/dev/null 2>&1 || true
  sleep 1
  lipc-set-prop -i com.lab126.powerd wakeUp 1 >/dev/null 2>&1 || true
  /usr/bin/xrefresh -d :0.0 >/dev/null 2>&1 || true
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
  lipc-set-prop com.lab126.wifid enable 1 >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.cmd ensureConnection "" >/dev/null 2>&1 || true
  i=0
  while [ "$i" -lt 45 ]; do
    if ip route 2>/dev/null | grep -q '^default'; then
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
  BASE_URL="$DASHBOARD_URL"
  if [ "$ORIENTATION" = "landscape" ]; then
    if [ -n "${DASHBOARD_LANDSCAPE_URL:-}" ]; then
      BASE_URL="$DASHBOARD_LANDSCAPE_URL"
    else
      case "$DASHBOARD_URL" in
        */dashboard.png)
          BASE_URL="${DASHBOARD_URL%/dashboard.png}/dashboard-landscape-kindle.png"
          ;;
        *)
          BASE_URL="$DASHBOARD_URL"
          ;;
      esac
    fi
  fi

  SEP="?"
  case "$BASE_URL" in
    *\?*) SEP="&" ;;
  esac
  URL="${BASE_URL}${SEP}t=${TS}"
  SEP="&"
  if [ "$ORIENTATION" = "landscape" ]; then
    case "$BASE_URL" in
      *dashboard-landscape-kindle.png*) ;;
      *) URL="${URL}${SEP}orientation=landscape&rotate=1" ;;
    esac
  fi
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
  "$FBINK" -c -f >/dev/null 2>&1 || true
  sleep 1
  "$FBINK" -c -f -g "file=${IMG_FILE},w=1072,h=1448" >/dev/null 2>&1
}

check_self_update() {
  [ "$AUTO_UPDATE" = "1" ] || return 0
  [ "${KDASH_OTA_TRIED:-0}" = "1" ] && return 0

  TS="$(date +%s)"
  REMOTE_VER="$(curl -fsSL --connect-timeout 8 --max-time 10 "${UPDATE_BASE_URL}/version.txt?t=${TS}" 2>/dev/null | tr -d '\r\n ' || true)"
  if ! printf '%s\n' "$REMOTE_VER" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$'; then
    return 0
  fi

  if [ "$REMOTE_VER" = "$CURRENT_VER" ]; then
    return 0
  fi

  log "OTA update available: v${CURRENT_VER} -> v${REMOTE_VER}; downloading..."
  OTA_PKG="/tmp/kdash_ota.kpkg"
  OTA_DIR="/tmp/kdash_ota_stage"
  rm -rf "$OTA_PKG" "$OTA_DIR"
  mkdir -p "$OTA_DIR"

  if ! curl -fsSL --connect-timeout 10 --max-time 25 "${UPDATE_BASE_URL}/kpm/weather_${REMOTE_VER}_kindleany.kpkg?t=${TS}" -o "$OTA_PKG"; then
    log "OTA WARN: download failed for v${REMOTE_VER}; staying on v${CURRENT_VER}"
    rm -rf "$OTA_PKG" "$OTA_DIR"
    return 0
  fi

  if ! tar -xzf "$OTA_PKG" -C "$OTA_DIR" 2>/dev/null || [ ! -s "${OTA_DIR}/dashboard.sh" ] || [ ! -s "${OTA_DIR}/install.sh" ]; then
    log "OTA WARN: invalid kpkg archive for v${REMOTE_VER}; aborting update"
    rm -rf "$OTA_PKG" "$OTA_DIR"
    return 0
  fi

  # Syntax preflight BEFORE replacing live files (prevents bricking the loop)
  if ! sh -n "${OTA_DIR}/dashboard.sh" 2>/dev/null || ! sh -n "${OTA_DIR}/install.sh" 2>/dev/null; then
    log "OTA WARN: shell syntax check failed for v${REMOTE_VER}; aborting update"
    rm -rf "$OTA_PKG" "$OTA_DIR"
    return 0
  fi

  if (cd "$OTA_DIR" && sh ./install.sh >> "$LOG_FILE" 2>&1); then
    rm -rf "$OTA_PKG" "$OTA_DIR"
    log "OTA updated to v${REMOTE_VER}! Hot-relaunching (${ORIG_CMD})..."
    trap - EXIT INT TERM
    KDASH_UI_READY=1 KDASH_OTA_TRIED=1 exec sh "${DASH_DIR}/dashboard.sh" "$ORIG_CMD"
  else
    log "OTA WARN: install.sh failed for v${REMOTE_VER}; staying on v${CURRENT_VER}"
    rm -rf "$OTA_PKG" "$OTA_DIR"
    return 0
  fi
}

build_fallback_url() {
  TS="$(date +%s)"
  if [ "$ORIENTATION" = "landscape" ]; then
    echo "${FALLBACK_BASE_URL}/dashboard-landscape-kindle.png?t=${TS}"
  else
    echo "${FALLBACK_BASE_URL}/dashboard.png?t=${TS}"
  fi
}

render_once() {
  log "Waking Wi-Fi..."
  if ! ensure_wifi; then
    log "ERROR: Wi-Fi did not connect within 45s"
    return 1
  fi

  check_self_update

  URL="$(build_url)"
  log "Fetching dashboard PNG (${URL%%?*})..."
  if curl -fsSL --connect-timeout 15 --max-time 35 "$URL" -o "${IMG_FILE}.new" && [ -s "${IMG_FILE}.new" ]; then
    mv "${IMG_FILE}.new" "$IMG_FILE"
    draw_image
    log "Rendered OK (v${CURRENT_VER}, orient=${ORIENTATION}, bat=$(get_battery)%)"
    return 0
  fi

  rm -f "${IMG_FILE}.new"
  log "WARN: primary fetch failed; trying static fallback..."
  FB_URL="$(build_fallback_url)"
  if curl -fsSL --connect-timeout 15 --max-time 30 "$FB_URL" -o "${IMG_FILE}.new" && [ -s "${IMG_FILE}.new" ]; then
    mv "${IMG_FILE}.new" "$IMG_FILE"
    draw_image
    log "Rendered OK via fallback (v${CURRENT_VER}, orient=${ORIENTATION}, bat=$(get_battery)%)"
    return 0
  else
    rm -f "${IMG_FILE}.new"
    log "ERROR: both primary and fallback curl failed"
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
  # PW4 uses /dev/rtc1 for wakeup events (/dev/rtc0 is NOT enabled for wakeup)
  for r in rtc1 rtc0; do
    if [ -e "/dev/${r}" ] && [ -e "/sys/class/rtc/${r}/wakealarm" ]; then
      echo "/dev/${r}"
      return
    fi
  done
  echo ""
}

# Sleep while watching for ANY single Power press or PC USB connection -> immediate exit to Home (return 1)
sleep_with_exit_watch() {
  SECS="$1"
  EXIT_FLAG="/tmp/kdash_exit_now"
  rm -f "$EXIT_FLAG"
  (
    lipc-wait-event -m com.lab126.powerd "*" 2>/dev/null | while read -r line; do
      case "$line" in
        goingToScreenSaver*|outOfScreenSaver*|usbConfigured*)
          log "Exit trigger received: $line"
          touch "$EXIT_FLAG"
          break
          ;;
      esac
    done
  ) &
  WATCH_PID=$!

  WAITED=0
  while [ "$WAITED" -lt "$SECS" ]; do
    if [ -f "$EXIT_FLAG" ] || [ -f "$STOP_FILE" ]; then
      kill "$WATCH_PID" 2>/dev/null || true
      killall lipc-wait-event 2>/dev/null || true
      rm -f "$EXIT_FLAG"
      return 1
    fi
    sleep 1
    WAITED=$((WAITED + 1))
  done

  kill "$WATCH_PID" 2>/dev/null || true
  killall lipc-wait-event 2>/dev/null || true
  return 0
}

# Returns 0 to continue loop, 1 to exit immediately to Kindle Home
suspend_for() {
  SECS="$1"
  RTC_DEV="$(find_wake_rtc)"
  if [ "$MODE" = "deepsleep" ] && command -v rtcwake >/dev/null 2>&1 && [ -n "$RTC_DEV" ]; then
    disable_wifi
    sync
    sleep 3
    log "Entering hardware deep sleep via rtcwake -d ${RTC_DEV} for ${SECS}s"
    BEFORE="$(date +%s)"
    rtcwake -d "$RTC_DEV" -m mem -s "$SECS" >> "$LOG_FILE" 2>&1 || true
    AFTER="$(date +%s)"
    ELAPSED=$((AFTER - BEFORE))
    log "Woke up after ${ELAPSED}s (target=${SECS}s)"

    # USB power blocked mem suspend (<5s) -> wait with single-press Power / USB exit watch
    if [ "$ELAPSED" -lt 5 ]; then
      log "Suspend blocked (likely USB power); sleeping ${SECS}s (Power once = Home)"
      sleep_with_exit_watch "$SECS"
      return $?
    fi

    # Woke up early (user pressed Power once or plugged USB) -> exit straight to Kindle Home!
    if [ "$ELAPSED" -lt $((SECS - 15)) ]; then
      log "Early wake (${ELAPSED}s < ${SECS}s) -> exiting to Kindle Home"
      sleep 1
      return 1
    fi

    # Scheduled RTC alarm fired on time -> continue loop & refresh!
    sleep 3
    return 0
  else
    log "Sleeping ${SECS}s (mode=${MODE}, rtc=${RTC_DEV:-none})"
    sleep_with_exit_watch "$SECS"
    return $?
  fi
}

case "${1:-once}" in
  once|--once|once-landscape|--once-landscape)
    case "${1:-once}" in
      *landscape*) ORIENTATION="landscape" ;;
    esac
    trap exit_dashboard_ui EXIT INT TERM
    if [ "${KDASH_UI_READY:-0}" != "1" ]; then
      enter_dashboard_ui
    fi
    render_once || true
    sleep_with_exit_watch 86400
    ;;

  stop|--stop)
    touch "$STOP_FILE"
    if [ -f "$PID_FILE" ]; then
      OLD_PID="$(cat "$PID_FILE")"
      [ "$OLD_PID" != "$$" ] && kill "$OLD_PID" 2>/dev/null || true
    fi
    exit_dashboard_ui
    ;;

  loop|--loop|loop-landscape|--loop-landscape)
    case "${1:-loop}" in
      *landscape*) ORIENTATION="landscape" ;;
    esac
    rm -f "$STOP_FILE"
    if [ "${KDASH_UI_READY:-0}" != "1" ] && [ -f "$PID_FILE" ]; then
      OLD_PID="$(cat "$PID_FILE")"
      [ "$OLD_PID" != "$$" ] && kill "$OLD_PID" 2>/dev/null || true
    fi
    echo $$ > "$PID_FILE"
    trap exit_dashboard_ui EXIT INT TERM

    if [ "${KDASH_UI_READY:-0}" != "1" ]; then
      log "Starting dashboard loop v${CURRENT_VER} (orient=${ORIENTATION}, mode=${MODE}, interval=${REFRESH_INTERVAL}s)"
      enter_dashboard_ui
    else
      log "Resumed dashboard loop v${CURRENT_VER} after OTA (orient=${ORIENTATION})"
    fi

    FAIL_STREAK=0
    while [ ! -f "$STOP_FILE" ]; do
      if render_once; then
        FAIL_STREAK=0
        SLEEP_SECS="$(compute_sleep_seconds)"
      else
        FAIL_STREAK=$((FAIL_STREAK + 1))
        if [ "$FAIL_STREAK" -le 3 ]; then
          SLEEP_SECS="$RETRY_INTERVAL"
          log "Scheduling fast retry #${FAIL_STREAK} in ${SLEEP_SECS}s"
        else
          SLEEP_SECS="$(compute_sleep_seconds)"
          log "Fast retry limit reached (${FAIL_STREAK}); sleeping normal ${SLEEP_SECS}s"
        fi
      fi
      KDASH_OTA_TRIED=0
      if ! suspend_for "$SLEEP_SECS"; then
        break
      fi
    done
    ;;
esac
