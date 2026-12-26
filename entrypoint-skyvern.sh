#!/usr/bin/env bash
set -euo pipefail

export PORT="${PORT:-8000}"
export BROWSER_TYPE="${BROWSER_TYPE:-chromium-headless}"
export BROWSER_STREAMING_MODE="${BROWSER_STREAMING_MODE:-cdp}"

mkdir -p \
  "${ARTIFACT_STORAGE_PATH:-/data/artifacts}" \
  "${VIDEO_PATH:-/data/videos}" \
  "${HAR_PATH:-/data/har}" \
  "${LOG_PATH:-/data/log}" \
  "${DOWNLOAD_PATH:-/data/downloads}" \
  "${BROWSER_SESSION_BASE_PATH:-/data/browser_sessions}" \
  "${LOCAL_CREDENTIAL_VAULT_PATH:-/data/credential_vault}"

if [[ "${DATABASE_STRING:-}" == postgres* ]]; then
  echo "[entrypoint] PostgreSQL detected; running Alembic migrations..."
  for attempt in 1 2 3; do
    if alembic upgrade head; then
      break
    fi
    if [[ "$attempt" -eq 3 ]]; then
      echo "[entrypoint] Alembic migration failed after 3 attempts" >&2
      exit 1
    fi
    echo "[entrypoint] Database not ready yet, retrying migration in 5s (attempt ${attempt}/3)..."
    sleep 5
  done
fi

echo "[entrypoint] Starting WebIntentOS backend on port ${PORT}..."
exec skyvern run server
