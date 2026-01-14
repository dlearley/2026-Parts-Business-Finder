#!/bin/bash

VERSION=${1:-unknown}

echo "📢 Notifying team of rollback"
echo "Version: $VERSION"

# If Slack webhook configured, send notification
if [ -n "${SLACK_WEBHOOK:-}" ]; then
  curl -X POST "$SLACK_WEBHOOK" \
    -H 'Content-Type: application/json' \
    -d "{
      \"text\": \"🔄 Production Rollback\",
      \"blocks\": [
        {
          \"type\": \"section\",
          \"text\": {
            \"type\": \"mrkdwn\",
            \"text\": \"*Production Rollback Completed*\\nRolled back to version: \`$VERSION\`\"
          }
        }
      ]
    }"
  echo "✅ Slack notification sent"
else
  echo "⚠️  SLACK_WEBHOOK not set - skipping notification"
fi

echo "✅ Notification complete"
