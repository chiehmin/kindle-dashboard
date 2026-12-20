#!/bin/sh
# Name: Weather Dashboard (Auto Loop)
# Author: Kindle Dashboard
# DontUseFBInk

# Detach so the Kindle Library launcher finishes returning to Home Screen first
if [ "${1:-}" != "--detached" ]; then
  if command -v setsid >/dev/null 2>&1; then
    setsid sh /mnt/us/documents/WeatherDashboardAuto.sh --detached >/dev/null 2>&1 </dev/null &
  else
    nohup sh /mnt/us/documents/WeatherDashboardAuto.sh --detached >/dev/null 2>&1 </dev/null &
  fi
  exit 0
fi

sleep 3
exec sh /mnt/us/dashboard/dashboard.sh loop
