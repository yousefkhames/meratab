#!/bin/sh
# Serve the folder, run the real-browser click-through, stop the server.
cd "$(dirname "$0")/.." || exit 1
python3 -m http.server 8731 >/dev/null 2>&1 &
P=$!; sleep 1
node tests/e2e.mjs http://localhost:8731/ "${1:-/tmp/shots}"; R=$?
kill $P; exit $R
