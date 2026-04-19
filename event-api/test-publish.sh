#!/bin/bash
# Test publishing to AppSync Event API
# Usage: ./test-publish.sh <HTTP_ENDPOINT> <API_KEY>

HTTP_ENDPOINT="${1:?Usage: $0 <HTTP_ENDPOINT> <API_KEY>}"
API_KEY="${2:?Usage: $0 <HTTP_ENDPOINT> <API_KEY>}"

echo "Publishing event to tasks/updates channel..."

curl -X POST "${HTTP_ENDPOINT}/event" \
  -H "Content-Type: application/json" \
  -H "x-api-key: ${API_KEY}" \
  -d '{
    "channel": "tasks/updates",
    "events": [
      "{\"taskId\": \"123\", \"action\": \"created\", \"title\": \"New task from Event API\"}"
    ]
  }'

echo ""
echo "Event published. Subscribe via the AppSync console to see it."
