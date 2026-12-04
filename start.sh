#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
PID_DIR="$ROOT_DIR/.pids"
LOG_DIR="$ROOT_DIR/logs"

mkdir -p "$PID_DIR" "$LOG_DIR"

echo "=================================================="
echo "  TeamFlow - Project and Team Operations Platform"
echo "=================================================="

# 1. Check required software
for cmd in node npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] Required software '$cmd' is not installed or not in PATH."
    exit 1
  fi
done

if [ -x "$BACKEND_DIR/.venv/bin/python" ]; then
  PYTHON_BIN="$BACKEND_DIR/.venv/bin/python"
elif [ -x "$BACKEND_DIR/.venv/Scripts/python.exe" ]; then
  PYTHON_BIN="$BACKEND_DIR/.venv/Scripts/python.exe"
elif command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="$(command -v python3)"
elif command -v python >/dev/null 2>&1; then
  PYTHON_BIN="$(command -v python)"
else
  echo "[ERROR] Python 3 is required but was not found."
  exit 1
fi

# 2. Check configuration (.env)
if [ ! -f "$ROOT_DIR/.env" ]; then
  echo "[ERROR] Missing $ROOT_DIR/.env file."
  echo "Copy .env.example to .env and configure your PostgreSQL and SECRET_KEY values:"
  echo "  cp .env.example .env"
  exit 1
fi

# Load .env safely (handles spaces in values even without quotes)
while IFS= read -r line || [ -n "$line" ]; do
  line="${line%$'\r'}"
  case "$line" in
    ''|\#*) continue ;;
  esac
  key="${line%%=*}"
  val="${line#*=}"
  val="${val%\"}"
  val="${val#\"}"
  val="${val%\'}"
  val="${val#\'}"
  export "$key=$val"
done < "$ROOT_DIR/.env"

REQUIRED_VARS=(
  "DATABASE_URL"
  "SECRET_KEY"
  "ACCESS_TOKEN_EXPIRE_MINUTES"
  "FRONTEND_ORIGIN"
  "NEXT_PUBLIC_API_URL"
  "BACKEND_PORT"
  "FRONTEND_PORT"
  "SEED_ADMIN_EMAIL"
  "SEED_ADMIN_PASSWORD"
)

for var_name in "${REQUIRED_VARS[@]}"; do
  if [ -z "${!var_name:-}" ]; then
    echo "[ERROR] Environment variable '$var_name' is missing or empty in .env."
    exit 1
  fi
done

# 3. Check if services are already running
is_pid_running() {
  local pid_file="$1"
  if [ -f "$pid_file" ]; then
    local pid
    pid="$(cat "$pid_file" 2>/dev/null || true)"
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  fi
  return 1
}

if is_pid_running "$PID_DIR/backend.pid" || is_pid_running "$PID_DIR/frontend.pid"; then
  echo "[WARN] TeamFlow appears to already be running."
  echo "Run ./stop.sh first if you want to restart the services."
  exit 0
fi

rm -f "$PID_DIR/backend.pid" "$PID_DIR/frontend.pid"

# 4. Check PostgreSQL connection
echo "[1/5] Checking PostgreSQL connection..."
"$PYTHON_BIN" - <<'PYEOF'
import os
import sys
from sqlalchemy import create_engine, text

url = os.environ["DATABASE_URL"]
try:
    engine = create_engine(url, pool_pre_ping=True)
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    engine.dispose()
except Exception as exc:
    print(f"[ERROR] Unable to connect to PostgreSQL: {exc}", file=sys.stderr)
    sys.exit(1)
PYEOF
echo "      PostgreSQL connection OK."

# 5. Run Alembic migrations & seed admin user
echo "[2/5] Running database migrations and admin seed..."
(
  cd "$BACKEND_DIR"
  "$PYTHON_BIN" -m alembic upgrade head
  "$PYTHON_BIN" -m app.database.seed
)

# 6. Ensure frontend dependencies & production build exist
echo "[3/5] Preparing Next.js frontend..."
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "      Installing frontend dependencies with npm ci..."
  (cd "$FRONTEND_DIR" && npm ci)
fi

if [ ! -d "$FRONTEND_DIR/.next" ]; then
  echo "      Building Next.js production bundle..."
  (cd "$FRONTEND_DIR" && npm run build)
fi

# 7. Start FastAPI backend in background
echo "[4/5] Starting FastAPI backend on port $BACKEND_PORT..."
(
  cd "$BACKEND_DIR"
  if command -v setsid >/dev/null 2>&1; then
    setsid "$PYTHON_BIN" -m uvicorn app.main:app --host 0.0.0.0 --port "$BACKEND_PORT" \
      > "$LOG_DIR/backend.log" 2>&1 < /dev/null &
  else
    nohup "$PYTHON_BIN" -m uvicorn app.main:app --host 0.0.0.0 --port "$BACKEND_PORT" \
      > "$LOG_DIR/backend.log" 2>&1 < /dev/null &
  fi
  echo $! > "$PID_DIR/backend.pid"
)

# 8. Start Next.js frontend in background
echo "[5/5] Starting Next.js frontend on port $FRONTEND_PORT..."
(
  cd "$FRONTEND_DIR"
  if command -v setsid >/dev/null 2>&1; then
    setsid npm run start -- -p "$FRONTEND_PORT" \
      > "$LOG_DIR/frontend.log" 2>&1 < /dev/null &
  else
    nohup npm run start -- -p "$FRONTEND_PORT" \
      > "$LOG_DIR/frontend.log" 2>&1 < /dev/null &
  fi
  echo $! > "$PID_DIR/frontend.pid"
)

# 9. Verify health endpoints
wait_for_http() {
  local url="$1"
  local label="$2"
  local retries=30
  local i=1
  while [ "$i" -le "$retries" ]; do
    if "$PYTHON_BIN" -c "import urllib.request; urllib.request.urlopen('$url', timeout=2)" >/dev/null 2>&1; then
      echo "      $label is healthy ($url)."
      return 0
    fi
    sleep 1
    i=$((i + 1))
  done
  echo "[ERROR] $label failed health check at $url. Check logs in $LOG_DIR."
  return 1
}

if ! wait_for_http "http://127.0.0.1:$BACKEND_PORT/health" "FastAPI backend"; then
  "$ROOT_DIR/stop.sh" || true
  exit 1
fi

if ! wait_for_http "http://127.0.0.1:$FRONTEND_PORT" "Next.js frontend"; then
  "$ROOT_DIR/stop.sh" || true
  exit 1
fi

echo ""
echo "=================================================="
echo "  TeamFlow is running!"
echo "  Frontend URL : http://localhost:$FRONTEND_PORT"
echo "  Backend API  : http://localhost:$BACKEND_PORT/api/v1"
echo "  Swagger Docs : http://localhost:$BACKEND_PORT/docs"
echo "  Admin Email  : $SEED_ADMIN_EMAIL"
echo "  Backend Log  : $LOG_DIR/backend.log"
echo "  Frontend Log : $LOG_DIR/frontend.log"
echo "  Stop Command : ./stop.sh"
echo "=================================================="

