#!/bin/sh
# Kindle Paperwhite 4 (5.18.1 / hdnext) E-Ink Weather Dashboard Client (v1.0.7)
# Location on Kindle: /mnt/us/dashboard/dashboard.sh
#
# UI isolation (KOReader 2026 pattern on FW >= 5.12.4):
#   1. Parks Kindle Home behind blank static webview (zero Store/Library buttons).
#   2. Disables pillow (blocks top swipe-down Quick Actions drawer & statusbar).
#   3. SIGSTOPs awesome WM (freezes all X11 window redraws without triggering pmond).
#   4. On exit: SIGCONT awesome + re-enable pillow + return to booklet.home in <1s (NO reboot!).
#
# Controls while running:
#   - Every 2h (RTC alarm): wakes automatically, fetches latest CWA PNG, redraws, sleeps.
#   - Press Power once: wakes -> 4s prompt -> wait 4s to refresh weather immediately.
#   - Press Power again within 4s (or plug into PC USB): returns to Kindle Home in <1s.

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

if [ -f "$LOG_FILE" ] && [ "$(wc -c < "$LOG_FILE")" -gt 204800 ]; then
  tail -n 200 "$LOG_FILE" > "${LOG_FILE}.tmp" && mv "${LOG_FILE}.tmp" "$LOG_FILE"
fi

if [ ! -f "$CFG_FILE" ]; then
  "$FBINK" -c -m -y 5 "Missing /mnt/us/dashboard/config.env"
  exit 1
fi

# shellcheck disable=SC1090
. "$CFG_FILE"

REFRESH_INTERVAL="${REFRESH_INTERVAL:-7200}"
NIGHT_START="${NIGHT_START:-2230}"
NIGHT_END="${NIGHT_END:-0615}"
MODE="${MODE:-deepsleep}"

enter_dashboard_ui() {
  log "Isolating UI (webview + disable pillow + pause awesome)..."
  lipc-set-prop com.lab126.powerd preventScreenSaver 1 >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.powerd flIntensity 0 >/dev/null 2>&1 || true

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
  # Do NOT stop the statusbar upstart job — KOReader only disables pillow + pauses awesome
  # so the top bar layout geometry restores cleanly on exit.
  lipc-set-prop com.lab126.pillow disableEnablePillow disable >/dev/null 2>&1 || true
  sleep 1

  # Pause awesome WM (KOReader pattern on FW >= 5.12.4; prevents all window redraws)
  killall -STOP awesome >/dev/null 2>&1 || true
}

exit_dashboard_ui() {
  log "Restoring Kindle UI (resume awesome + enable pillow + booklet.home)..."
  rm -f "$PID_FILE"
  killall -CONT awesome >/dev/null 2>&1 || true
  sleep 1
  lipc-set-prop com.lab126.pillow disableEnablePillow enable >/dev/null 2>&1 || true
  start statusbar >/dev/null 2>&1 || true
  sleep 1
  lipc-set-prop com.lab126.pillow interrogatePillow '{"pillowId": "default_status_bar", "function": "nativeBridge.showMe();"}' >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.powerd preventScreenSaver 0 >/dev/null 2>&1 || true
  lipc-set-prop -i com.lab126.powerd wakeUp 1 >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.cmd wirelessEnable 1 >/dev/null 2>&1 || true
  lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.home" >/dev/null 2>&1 || true
  sleep 1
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
  "$FBINK" -c -f >/dev/null 2>&1 || true
  sleep 1
  "$FBINK" -c -f -g "file=${IMG_FILE},w=1072,h=1448" >/dev/null 2>&1
}

render_once() {
  log "Waking Wi-Fi..."
  if ! ensure_wifi; then
    log "ERROR: Wi-Fi did not connect within 45s"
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

# Wait 5s on manual wake: press Power again (goingToScreenSaver OR outOfScreenSaver!) or plug USB => return 0 (exit to Home); otherwise return 1 (refresh now)
check_exit_gesture() {
  EVT_FLAG="/tmp/kdash_exit_evt"
  rm -f "$EVT_FLAG"

  # Let the 1st Power press event finish settling before listening for the 2nd press
  sleep 1
  "$FBINK" -y -2 -m -p -h "Power again = Home | Wait 5s = Refresh" >/dev/null 2>&1 || true

  (
    lipc-wait-event -m com.lab126.powerd "*" 2>/dev/null | while read -r line; do
      log "powerd event during prompt: $line"
      case "$line" in
        goingToScreenSaver*|outOfScreenSaver*|suspending*|usbConfigured*)
          touch "$EVT_FLAG"
          break
          ;;
      esac
    done
  ) &
  WATCH_PID=$!

  i=0
  while [ "$i" -lt 5 ]; do
    if [ -f "$EVT_FLAG" ] || [ -f "$STOP_FILE" ]; then
      break
    fi
    sleep 1
    i=$((i + 1))
  done

  kill "$WATCH_PID" 2>/dev/null || true
  killall lipc-wait-event 2>/dev/null || true

  if [ -f "$EVT_FLAG" ] || [ -f "$STOP_FILE" ]; then
    rm -f "$EVT_FLAG"
    return 0
  fi

  # Make sure device is out of screensaver before refreshing
  lipc-set-prop -i com.lab126.powerd wakeUp 1 >/dev/null 2>&1 || true
  return 1
}

# Interruptible sleep when USB power prevents hardware mem suspend
sleep_with_power_watch() {
  SECS="$1"
  EVT_FLAG="/tmp/kdash_exit_evt"
  USB_FLAG="/tmp/kdash_usb_evt"
  rm -f "$EVT_FLAG" "$USB_FLAG"
  (
    lipc-wait-event -m com.lab126.powerd "*" 2>/dev/null | while read -r line; do
      case "$line" in
        usbConfigured*)
          touch "$USB_FLAG"
          break
          ;;
        goingToScreenSaver*|outOfScreenSaver*)
          touch "$EVT_FLAG"
          break
          ;;
      esac
    done
  ) &
  WATCH_PID=$!
  WAITED=0
  while [ "$WAITED" -lt "$SECS" ]; do
    if [ -f "$USB_FLAG" ] || [ -f "$STOP_FILE" ]; then
      kill "$WATCH_PID" 2>/dev/null || true
      killall lipc-wait-event 2>/dev/null || true
      rm -f "$USB_FLAG" "$EVT_FLAG"
      return 1
    fi
    if [ -f "$EVT_FLAG" ]; then
      kill "$WATCH_PID" 2>/dev/null || true
      killall lipc-wait-event 2>/dev/null || true
      rm -f "$EVT_FLAG"
      if check_exit_gesture; then
        return 1
      fi
      return 0
    fi
    sleep 2
    WAITED=$((WAITED + 2))
  done
  kill "$WATCH_PID" 2>/dev/null || true
  killall lipc-wait-event 2>/dev/null || true
  return 0
}

# Returns 0 to continue loop, 1 to exit to Kindle Home
suspend_for() {
  SECS="$1"
  if [ "$MODE" = "deepsleep" ] && command -v rtcwake >/dev/null 2>&1; then
    # Turning Wi-Fi off releases the wlan_wake kernel wakelock so rtcwake -m mem succeeds
    disable_wifi
    sync
    sleep 3
    log "Entering hardware deep sleep via rtcwake for ${SECS}s"
    BEFORE="$(date +%s)"
    rtcwake -m mem -s "$SECS" >> "$LOG_FILE" 2>&1 || true
    AFTER="$(date +%s)"
    ELAPSED=$((AFTER - BEFORE))
    log "Woke up after ${ELAPSED}s (target=${SECS}s)"

    # USB power blocked mem suspend (<5s) -> interruptible sleep with Power/USB watch
    if [ "$ELAPSED" -lt 5 ]; then
      log "Suspend blocked (likely USB power); sleeping ${SECS}s with Power-button watch"
      sleep_with_power_watch "$SECS"
      return $?
    fi

    # Woke up early (manual Power press or USB plug-in) vs scheduled RTC alarm
    if [ "$ELAPSED" -lt $((SECS - 15)) ]; then
      log "Manual wake detected (${ELAPSED}s < ${SECS}s)"
      if check_exit_gesture; then
        log "Exit gesture confirmed -> returning to Kindle Home"
        return 1
      fi
      log "No second press -> performing manual refresh"
      return 0
    fi

    sleep 3
    return 0
  else
    log "Sleeping ${SECS}s (mode=${MODE})"
    sleep_with_power_watch "$SECS"
    return $?
  fi
}

case "${1:-once}" in
  once|--once)
    trap exit_dashboard_ui EXIT INT TERM
    enter_dashboard_ui
    render_once || true
    lipc-wait-event -m com.lab126.powerd "*" 2>/dev/null | while read -r line; do
      case "$line" in
        goingToScreenSaver*|outOfScreenSaver*|usbConfigured*)
          break
          ;;
      esac
    done
    ;;

  stop|--stop)
    touch "$STOP_FILE"
    if [ -f "$PID_FILE" ]; then
      OLD_PID="$(cat "$PID_FILE")"
      kill "$OLD_PID" 2>/dev/null || true
    fi
    exit_dashboard_ui
    ;;

  loop|--loop)
    rm -f "$STOP_FILE"
    if [ -f "$PID_FILE" ]; then
      kill "$(cat "$PID_FILE")" 2>/dev/null || true
    fi
    echo $$ > "$PID_FILE"
    trap exit_dashboard_ui EXIT INT TERM

    log "Starting dashboard loop v1.0.7 (mode=${MODE}, interval=${REFRESH_INTERVAL}s)"
    enter_dashboard_ui

    while [ ! -f "$STOP_FILE" ]; do
      render_once || true
      SLEEP_SECS="$(compute_sleep_seconds)"
      if ! suspend_for "$SLEEP_SECS"; then
        break
      fi
    done
    ;;
esac
