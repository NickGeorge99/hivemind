#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
WORKSPACE="${WORKSPACE_DIR:-$HOME/hivemind/workspace}"

echo ""
echo "🐝 HIVEMIND — Multi-Agent Dev Environment"
echo ""

# Ensure workspace exists
mkdir -p "$WORKSPACE"

# If a PROJECT.md was passed as argument, copy it in
if [ -n "$1" ] && [ -f "$1" ]; then
  cp "$1" "$WORKSPACE/PROJECT.md"
  echo "📋 Copied PROJECT.md to workspace"
fi

# Kill any existing broker/dashboard on our ports
lsof -ti:3100 | xargs kill 2>/dev/null || true
lsof -ti:3200 | xargs kill 2>/dev/null || true
sleep 1

# Start broker
echo "🔧 Starting broker..."
cd "$SCRIPT_DIR/broker"
npm install --silent 2>/dev/null
WORKSPACE_DIR="$WORKSPACE" AGENTS_DIR="$SCRIPT_DIR/agents" node server.js &
BROKER_PID=$!

echo -n "   Waiting for broker"
for i in $(seq 1 30); do
  if curl -s http://localhost:3100/health > /dev/null 2>&1; then
    echo " ok"
    break
  fi
  echo -n "."
  sleep 1
  if [ $i -eq 30 ]; then
    echo " failed"
    kill $BROKER_PID 2>/dev/null
    exit 1
  fi
done

# Start dashboard
echo "🖥️  Starting dashboard..."
cd "$SCRIPT_DIR/dashboard"
npm install --silent 2>/dev/null
npm run dev > /dev/null 2>&1 &
DASHBOARD_PID=$!

echo -n "   Waiting for dashboard"
for i in $(seq 1 60); do
  if curl -s http://localhost:3200 > /dev/null 2>&1; then
    echo " ok"
    break
  fi
  echo -n "."
  sleep 1
done

# Open browser
echo ""
open http://localhost:3200 2>/dev/null || true

echo "════════════════════════════════════"
echo "  🐝 HIVEMIND IS RUNNING"
echo ""
echo "  Dashboard: http://localhost:3200"
echo "  Broker:    http://localhost:3100"
echo "  Workspace: $WORKSPACE"
echo ""
echo "  Press Ctrl+C to shut down."
echo "════════════════════════════════════"

cleanup() {
  echo ""
  echo "🛑 Shutting down..."
  curl -s -X POST http://localhost:3100/agents/stop > /dev/null 2>&1 || true
  sleep 1
  kill $DASHBOARD_PID 2>/dev/null || true
  kill $BROKER_PID 2>/dev/null || true
  echo "   Done."
}
trap cleanup EXIT INT TERM

wait
