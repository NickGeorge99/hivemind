#!/bin/bash
# Hivemind Message Injector
# Usage: ./inject.sh "your message here" [recipient]
# Sends a message from "human" to the specified recipient (default: "all")

if [ -z "$1" ]; then
  echo "Usage: ./inject.sh \"message\" [recipient]"
  echo "Recipients: all, architect, frontend, backend, qa, devops"
  exit 1
fi

RECIPIENT="${2:-all}"

RESPONSE=$(curl -s -X POST http://localhost:3100/messages \
  -H "Content-Type: application/json" \
  -d "{\"from\":\"human\",\"to\":\"$RECIPIENT\",\"content\":\"$1\",\"type\":\"chat\"}")

echo "Sent to $RECIPIENT: $1"
echo "Response: $RESPONSE"
