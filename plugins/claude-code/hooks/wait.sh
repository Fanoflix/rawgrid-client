#!/bin/sh
chat_pid="${CLAUDE_PID:-$PPID}"
first_port="${RAWGRID_FIRST_PORT:-47821}"
last_port="${RAWGRID_LAST_PORT:-47850}"
scans_left="${1:-3}"

command -v curl >/dev/null 2>&1 || exit 0

while [ "$scans_left" -gt 0 ] && kill -0 "$chat_pid" 2>/dev/null; do
  port="$first_port"
  while [ "$port" -le "$last_port" ]; do
    if ! curl -s -m 2 "http://127.0.0.1:$port/hello" 2>/dev/null | grep -q "rawgrid client-mcp"; then
      port=$((port + 1))
      continue
    fi
    reply=$(curl -s -H "x-rawgrid-hook: 1" -w '\n%{http_code}' "http://127.0.0.1:$port/wait?pid=$chat_pid" 2>/dev/null)
    case "$reply" in
      *"
200")
        printf '%s\n' "${reply%?200}" >&2
        exit 2
        ;;
      *"
204") exit 0 ;;
    esac
    port=$((port + 1))
  done
  scans_left=$((scans_left - 1))
  sleep 2
done
exit 0
