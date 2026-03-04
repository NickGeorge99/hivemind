#!/bin/bash
# Hivemind Control
# Usage: ./control.sh pause|resume|stop|redirect [message]

if [ -z "$1" ]; then
  echo "Usage: ./control.sh <command> [payload]"
  echo "Commands: pause, resume, stop, redirect"
  exit 1
fi

RESPONSE=$(curl -s -X POST http://localhost:3100/control \
  -H "Content-Type: application/json" \
  -d "{\"command\":\"$1\",\"payload\":\"${2:-}\"}")

echo "Control command: $1"
echo "Response: $RESPONSE"
