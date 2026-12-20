#!/bin/sh
# Name: Weather Dashboard (Stop)
# Author: Kindle Dashboard
# DontUseFBInk

if [ "${1:-}" != "--detached" ]; then
  if command -v setsid >/dev/null 2>&1; then
    setsid sh /mnt/us/documents/StopWeatherDashboard.sh --detached >/dev/null 2>&1 </dev/null &
  else
    nohup sh /mnt/us/documents/StopWeatherDashboard.sh --detached >/dev/null 2>&1 </dev/null &
  fi
  exit 0
fi

sleep 2
sh /mnt/us/dashboard/dashboard.sh stop
/usr/bin/xrefresh -d :0.0 >/dev/null 2>&1 || true
