#!/bin/bash
# Script to create Monocle 24 widget in second row, last column
# Position: x=2, y=1 (second row, last column - column index 2)

API_URL="${API_URL:-https://localhost:3001/api}"

echo "Creating Monocle 24 widget at position (x: 2, y: 1)..."
echo "API URL: $API_URL"
echo ""

# Use curl with -k to ignore SSL certificate errors for self-signed certs
curl -k -X POST "$API_URL/widgets" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "monocle24",
    "title": "Monocle 24",
    "position": { "x": 2, "y": 1 },
    "size": { "width": 1, "height": 1 },
    "dataSource": {
      "type": "monocle24",
      "config": {}
    },
    "refreshInterval": 3600
  }' \
  -w "\n\nHTTP Status: %{http_code}\n" \
  -s | jq '.' 2>/dev/null || cat

echo ""
echo "Done!"
