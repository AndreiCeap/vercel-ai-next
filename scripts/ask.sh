#!/usr/bin/env bash
# Drive the chat route from a terminal and print the tool calls and the answer. Usage: scripts/ask.sh "Read next-chat/demo-api-key"
curl -sN "${CHAT_URL:-http://localhost:3000/api/chat}" -H 'content-type: application/json' \
  -d "$(jq -n --arg t "$1" '{messages:[{id:"1",role:"user",parts:[{type:"text",text:$t}]}]}')" |
  jq -rjR 'select(startswith("data: {")) | .[6:] | fromjson |
    if .type=="tool-input-available" then "tool \(.toolName) \(.input|tojson)\n"
    elif .type=="tool-output-available" then "  => \(.output|tojson|.[:170])\n"
    elif .type=="text-delta" then .delta
    elif .type=="finish" then "\n" else empty end'
