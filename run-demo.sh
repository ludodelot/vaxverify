#!/bin/bash
# Start everything for the demo: Ollama models warm, Java reader on :8080, web app on :8791.
# Ctrl-C stops what this script started. Patient data stays local; with voice enabled, only fixed
# approved phrases are sent to ElevenLabs.
#
#   ./run-demo.sh                  # normal
#   BOOKLET_PY=/path/to/python ./run-demo.sh
#   APP_PORT=8000 ./run-demo.sh
set -uo pipefail
cd "$(dirname "$0")"

# Read only voice credentials from .env; never evaluate arbitrary shell contents.
. tools/demo_env.sh
load_demo_voice_env ".env"

APP_PORT="${APP_PORT:-8791}"
JAVA_PORT="${JAVA_PORT:-8080}"
# booklet reading: gemma4:26b-a4b (read all 15 rows of the hardest tri-fold booklet; 12b missed 6). Free questions: gemma4:12b.
READ_MODEL="${BOOKLET_JAVA_MODEL:-gemma4:26b-a4b}"
ASK_MODEL="${STEP1_MODEL:-gemma4:12b}"
# Use the same loopback Ollama endpoint for CLI calls, health probes, and model clients.
OLLAMA_URL="${OLLAMA_HOST_URL:-${OLLAMA_HOST:-http://127.0.0.1:11434}}"
[[ "$OLLAMA_URL" == *"://"* ]] || OLLAMA_URL="http://$OLLAMA_URL"
OLLAMA_URL="${OLLAMA_URL%/}"
export OLLAMA_HOST="$OLLAMA_URL" OLLAMA_HOST_URL="$OLLAMA_URL"
# chromadb needs Python <= 3.13. Set up a local Python 3.12 environment on first run.
if [ -n "${BOOKLET_PY:-}" ]; then
  [ -x "$BOOKLET_PY" ] || { echo "BOOKLET_PY is not executable: $BOOKLET_PY"; exit 1; }
  PY="$BOOKLET_PY"
elif [ -x ".venv/bin/python" ]; then
  PY=".venv/bin/python"
elif [ -x "$HOME/Dev/booklet-venv/bin/python" ]; then
  PY="$HOME/Dev/booklet-venv/bin/python"
else
  command -v uv >/dev/null 2>&1 || { echo "Install uv first: https://docs.astral.sh/uv/getting-started/installation/"; exit 1; }
  uv python install 3.12 || { echo "Could not install Python 3.12 with uv"; exit 1; }
  uv venv --python 3.12 .venv || { echo "Could not create the .venv environment"; exit 1; }
  PY=".venv/bin/python"
fi
# Absolute path: the source index is built after `cd model`, where ".venv/bin/python" no longer exists.
PY="$(cd "$(dirname "$PY")" && pwd)/$(basename "$PY")"

command -v uv >/dev/null 2>&1 || { echo "Install uv first: https://docs.astral.sh/uv/getting-started/installation/"; exit 1; }
case "$READ_MODEL" in
  *26b*|*27b*|*30b*|*32b*|*35b*)
    RAM_GB=$(( $(sysctl -n hw.memsize 2>/dev/null || echo 0) / 1073741824 ))
    if [ "$RAM_GB" -gt 0 ] && [ "$RAM_GB" -lt 32 ]; then
      echo "Warning: $READ_MODEL needs about 20 GB of free memory and this machine has ${RAM_GB} GB. Reading may stall."
      echo "         Use a smaller reader: BOOKLET_JAVA_MODEL=gemma4:12b ./run-demo.sh"
    fi ;;
esac
printf '\033[1m%s\033[0m\n' "Checking Python dependencies…"
uv pip install --python "$PY" -r requirements.txt || { echo "Could not install Python requirements"; exit 1; }

# Fail closed before any Ollama network request, including metadata and model warmup calls.
if ! "$PY" -c 'import sys; sys.path.insert(0, "model"); from local_only import check_local_ollama; [check_local_ollama(m) for m in sys.argv[1:]]' "$READ_MODEL" "$ASK_MODEL" bge-m3; then
  echo "OLLAMA_HOST must point to localhost or a loopback IP; nothing may leave the device."
  exit 1
fi

say() { printf '\033[1m%s\033[0m\n' "$*"; }
port_busy() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }
PIDS=()
cleanup() { for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null; done; }
trap cleanup EXIT INT TERM

# 1. Ollama + models
curl -s -m 2 "$OLLAMA_URL/api/tags" >/dev/null || { echo "Ollama is not running at $OLLAMA_URL. Start it: ollama serve"; exit 1; }
for m in "$READ_MODEL" "$ASK_MODEL" bge-m3; do
  ollama list | awk '{print $1}' | grep -qx "$m" || ollama list | awk '{print $1}' | grep -qx "$m:latest" \
    || { echo "Model $m missing. Run: ollama pull $m"; exit 1; }
done
say "Warming models (first answer is otherwise slow)…"
for m in "$ASK_MODEL" "$READ_MODEL"; do
  curl -s -m 180 "$OLLAMA_URL/api/generate" -d "{\"model\":\"$m\",\"prompt\":\"ok\",\"keep_alive\":\"60m\",\"options\":{\"num_predict\":1}}" >/dev/null &
done
curl -s -m 60 "$OLLAMA_URL/api/embed" -d '{"model":"bge-m3","input":"Impfung","keep_alive":"60m"}' >/dev/null &
wait

# 2. RAG index
if ! ls model/data/*.pdf >/dev/null 2>&1; then
  echo "Note: no source PDFs in model/data/. The assistant will answer from the rules only."
  echo "      Copy the GSK data pack documents (01_Official_documents/*.pdf) into model/data/ to enable sources."
fi
if ! (cd model && "$PY" rag.py check >/dev/null 2>&1); then
  say "Building the source index…"
  (cd model && "$PY" prepare.py && "$PY" matrix_to_chunks.py && "$PY" rag.py build) || echo "!! RAG build failed: the assistant will answer from rules only"
fi

# 3. Java reader (required: it is the only booklet reader)
JAR=$(ls backend/target/app-*.jar 2>/dev/null | head -1)
JAVA_BIN="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}/bin/java"
if port_busy "$JAVA_PORT"; then
  say "Java reader already running on :$JAVA_PORT"
elif [ -n "$JAR" ] && [ -x "$JAVA_BIN" ]; then
  say "Starting Java reader on :$JAVA_PORT"
  "$JAVA_BIN" -jar "$JAR" --server.port="$JAVA_PORT" --server.address=127.0.0.1 --booklet.model="$READ_MODEL" >/tmp/booklet-java.log 2>&1 &
  PIDS+=($!)
  JAVA_READY=0
  for _ in $(seq 1 60); do
    if curl -s -o /dev/null -m 1 "http://127.0.0.1:$JAVA_PORT/"; then
      JAVA_READY=1
      break
    fi
    perl -e 'select(undef,undef,undef,0.5)'
  done
  if [ "$JAVA_READY" -ne 1 ]; then
    echo "Java reader did not become available within 30 seconds. Check /tmp/booklet-java.log."
    exit 1
  fi
else
  echo "Java reader not built or no Java found. Run: (cd backend && ./mvnw package -DskipTests)"; exit 1
fi

# 4. Web app
port_busy "$APP_PORT" && { echo "Port $APP_PORT is busy. Use APP_PORT=… ./run-demo.sh"; exit 1; }
say "Starting web app on :$APP_PORT"
BOOKLET_JAVA_URL="http://127.0.0.1:$JAVA_PORT/api/booklet" STEP1_MODEL="$ASK_MODEL" \
  "$PY" -m uvicorn app.main:app --host 127.0.0.1 --port "$APP_PORT" &
APP_PID=$!
PIDS+=($APP_PID)
APP_READY=0
for _ in $(seq 1 40); do
  if curl -fsS -o /dev/null -m 1 "http://127.0.0.1:$APP_PORT/api/health"; then
    APP_READY=1
    break
  fi
  perl -e 'select(undef,undef,undef,0.5)'
done
if [ "$APP_READY" -ne 1 ]; then
  echo "Web app did not become healthy within 20 seconds. Check the startup output above."
  exit 1
fi

# Fill the answer cache with typical jury questions in the background (never blocks the start)
if [ "${WARM_CACHE:-1}" = "1" ]; then
  "$PY" tools/warm_cache.py --base "http://127.0.0.1:$APP_PORT" >/tmp/booklet-warm.log 2>&1 &
  PIDS+=($!)
  say "Warming the answer cache in the background (log: /tmp/booklet-warm.log)"
fi

say "Health:"
curl -s "http://127.0.0.1:$APP_PORT/api/health"; echo
open "http://127.0.0.1:$APP_PORT/" 2>/dev/null
say "Ready: http://127.0.0.1:$APP_PORT/   (Ctrl-C to stop)"
wait
