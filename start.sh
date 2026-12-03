#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

export PYTHONUTF8=1
export PYTHONUNBUFFERED=1

HOST="${OMNIVOICE_HOST:-127.0.0.1}"
PORT="${OMNIVOICE_PORT:-7860}"
LANG_CHOICE="${OMNIVOICE_LANG:-Auto}"
LOG_DIR="$SCRIPT_DIR/logs"
PID_FILE="$LOG_DIR/omnivoice.pid"
VENV_PYTHON="$SCRIPT_DIR/.venv/bin/python"
CHECK_SCRIPT="$SCRIPT_DIR/scripts/check_hardware.py"

mkdir -p "$LOG_DIR"

if [ -f "$PID_FILE" ]; then
    EXISTING_PID="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [ -n "$EXISTING_PID" ] && kill -0 "$EXISTING_PID" 2>/dev/null; then
        EXISTING_CMD="$(ps -p "$EXISTING_PID" -o args= 2>/dev/null || true)"
        if printf '%s' "$EXISTING_CMD" | grep -Eq 'omnivoice\.cli\.(demo|infer)'; then
            echo "OmniVoice Studio is already running (PID $EXISTING_PID). Run ./stop.sh before starting a new session."
            exit 0
        fi
    fi
    rm -f "$PID_FILE"
fi

if command -v lsof >/dev/null 2>&1; then
    if lsof -iTCP:"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "Error: Port $PORT is already in use. Close the active service or set OMNIVOICE_PORT." >&2
        exit 1
    fi
fi

echo "=== OmniVoice Studio v1.0.0 (by rackiet) ==="
echo "Studio URL: http://$HOST:$PORT"
echo ""

if [ "${OMNIVOICE_SKIP_SYNC:-0}" = "1" ] && [ -x "$VENV_PYTHON" ]; then
    echo "[1/3] Using existing .venv environment (OMNIVOICE_SKIP_SYNC=1)..."
elif command -v uv >/dev/null 2>&1; then
    echo "[1/3] Syncing Python 3.11 environment via uv..."
    uv sync --python 3.11
elif [ -x "$VENV_PYTHON" ]; then
    echo "[1/3] Using existing .venv Python environment..."
else
    SYS_PYTHON=""
    if command -v python3 >/dev/null 2>&1; then
        SYS_PYTHON="python3"
    elif command -v python >/dev/null 2>&1; then
        SYS_PYTHON="python"
    else
        echo "Error: Python 3.10+ or uv is required. Install Python 3 or https://astral.sh/uv and try again." >&2
        exit 1
    fi
    echo "[1/3] Creating .venv and installing dependencies with $SYS_PYTHON..."
    "$SYS_PYTHON" -m venv "$SCRIPT_DIR/.venv"
    "$VENV_PYTHON" -m pip install --upgrade pip
    "$VENV_PYTHON" -m pip install -e . fastapi uvicorn python-multipart
fi

echo "[2/3] Detecting compute hardware (CUDA / ROCm / XPU / MPS / CPU)..."
"$VENV_PYTHON" "$CHECK_SCRIPT"

if [ "${OMNIVOICE_DRY_RUN:-0}" = "1" ]; then
    echo "[Dry Run] Environment and hardware checks passed (OMNIVOICE_DRY_RUN=1)."
    exit 0
fi

echo "[3/3] Launching OmniVoice Studio..."
echo "Initial language: $LANG_CHOICE (set OMNIVOICE_LANG=id/en/ja/... to customize)"
echo "To stop: run ./stop.sh or press Ctrl+C."
echo ""

CHILD_PID=""
cleanup() {
    if [ -n "$CHILD_PID" ] && kill -0 "$CHILD_PID" 2>/dev/null; then
        kill -TERM "$CHILD_PID" 2>/dev/null || true
        wait "$CHILD_PID" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
}
trap cleanup EXIT INT TERM

"$VENV_PYTHON" -m omnivoice.cli.demo \
    --ip "$HOST" \
    --port "$PORT" \
    --no-asr \
    --language "$LANG_CHOICE" \
    --inbrowser \
    "$@" &
CHILD_PID=$!
echo "$CHILD_PID" > "$PID_FILE"

EXIT_CODE=0
wait "$CHILD_PID" || EXIT_CODE=$?
CHILD_PID=""
rm -f "$PID_FILE"

if [ "$EXIT_CODE" -ne 0 ] && [ "$EXIT_CODE" -ne 130 ] && [ "$EXIT_CODE" -ne 143 ]; then
    echo "OmniVoice Studio exited with code $EXIT_CODE." >&2
    exit "$EXIT_CODE"
fi
echo "OmniVoice Studio stopped."
