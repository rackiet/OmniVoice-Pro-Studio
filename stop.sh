#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$SCRIPT_DIR/logs/omnivoice.pid"
VENV_PYTHON="$SCRIPT_DIR/.venv/bin/python"

PIDS=()

if [ -f "$PID_FILE" ]; then
    RECORDED_PID="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [ -n "$RECORDED_PID" ] && kill -0 "$RECORDED_PID" 2>/dev/null; then
        CMD_LINE="$(ps -p "$RECORDED_PID" -o args= 2>/dev/null || true)"
        if printf '%s' "$CMD_LINE" | grep -Eq 'omnivoice\.cli\.(demo|infer)'; then
            PIDS+=("$RECORDED_PID")
        fi
    fi
fi

if command -v pgrep >/dev/null 2>&1; then
    while IFS= read -r pid; do
        [ -z "$pid" ] && continue
        ALREADY=0
        if [ "${#PIDS[@]}" -gt 0 ]; then
            for existing in "${PIDS[@]}"; do
                if [ "$existing" = "$pid" ]; then
                    ALREADY=1
                    break
                fi
            done
        fi
        if [ "$ALREADY" -eq 0 ]; then
            PIDS+=("$pid")
        fi
    done < <(pgrep -f "$VENV_PYTHON.*-m omnivoice\.cli\.(demo|infer)" 2>/dev/null || true)
fi

if [ "${#PIDS[@]}" -eq 0 ]; then
    rm -f "$PID_FILE"
    echo "OmniVoice Studio is not currently running from this directory."
    exit 0
fi

for pid in "${PIDS[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
        kill -TERM "$pid" 2>/dev/null || true
    fi
done

for _ in 1 2 3 4 5; do
    STILL_RUNNING=0
    for pid in "${PIDS[@]}"; do
        if kill -0 "$pid" 2>/dev/null; then
            STILL_RUNNING=1
            break
        fi
    done
    [ "$STILL_RUNNING" -eq 0 ] && break
    sleep 1
done

for pid in "${PIDS[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
        kill -KILL "$pid" 2>/dev/null || true
    fi
done

rm -f "$PID_FILE"
echo "OmniVoice Studio stopped. Models, voice profiles, and generated audio are preserved."
