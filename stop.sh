#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_DIR="$ROOT_DIR/.pids"

echo "Stopping TeamFlow services..."

stop_managed_process() {
  local name="$1"
  local pid_file="$2"

  if [ ! -f "$pid_file" ]; then
    echo "  $name is not running (no PID file)."
    return 0
  fi

  local pid
  pid="$(cat "$pid_file" 2>/dev/null || true)"
  if [ -z "$pid" ]; then
    rm -f "$pid_file"
    echo "  $name PID file was empty; cleaned up."
    return 0
  fi

  if ! kill -0 "$pid" 2>/dev/null; then
    rm -f "$pid_file"
    echo "  $name (PID $pid) is already stopped."
    return 0
  fi

  echo "  Stopping $name (PID $pid)..."

  if [[ "$(uname -s 2>/dev/null || echo '')" =~ MINGW|MSYS|CYGWIN ]]; then
    local winpid=""
    if [ -r "/proc/$pid/winpid" ]; then
      winpid="$(cat "/proc/$pid/winpid" 2>/dev/null || true)"
    fi
    if [ -n "$winpid" ] && command -v taskkill >/dev/null 2>&1; then
      taskkill //PID "$winpid" //T >/dev/null 2>&1 || kill -TERM "$pid" 2>/dev/null || true
    else
      kill -TERM "$pid" 2>/dev/null || true
    fi
  else
    local pgid
    pgid="$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ' || true)"
    if [ -n "$pgid" ] && [ "$pgid" = "$pid" ]; then
      kill -TERM -- "-$pgid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    else
      kill -TERM "$pid" 2>/dev/null || true
    fi
  fi

  # Wait up to 10 seconds for graceful shutdown
  local waited=0
  while [ "$waited" -lt 10 ]; do
    if ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$pid_file"
      echo "  $name stopped gracefully."
      return 0
    fi
    sleep 1
    waited=$((waited + 1))
  done

  # Force kill only if graceful shutdown timed out
  echo "  $name did not stop gracefully; sending forced termination..."
  if [[ "$(uname -s 2>/dev/null || echo '')" =~ MINGW|MSYS|CYGWIN ]]; then
    local winpid=""
    if [ -r "/proc/$pid/winpid" ]; then
      winpid="$(cat "/proc/$pid/winpid" 2>/dev/null || true)"
    fi
    if [ -n "$winpid" ] && command -v taskkill >/dev/null 2>&1; then
      taskkill //PID "$winpid" //T //F >/dev/null 2>&1 || kill -KILL "$pid" 2>/dev/null || true
    else
      kill -KILL "$pid" 2>/dev/null || true
    fi
  else
    local pgid
    pgid="$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ' || true)"
    if [ -n "$pgid" ] && [ "$pgid" = "$pid" ]; then
      kill -KILL -- "-$pgid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
    else
      kill -KILL "$pid" 2>/dev/null || true
    fi
  fi

  rm -f "$pid_file"
  echo "  $name stopped."
}

stop_managed_process "FastAPI backend" "$PID_DIR/backend.pid"
stop_managed_process "Next.js frontend" "$PID_DIR/frontend.pid"

echo "TeamFlow shutdown complete."
