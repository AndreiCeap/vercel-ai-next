# Records docs/demo.mp4 + docs/demo.gif from one live run: vhs docs/demo.tape
# Needs `npm run build && npm start -- -p 3123` running with a filled-in .env. The browser screenshots are appended afterwards.
Output docs/terminal.mp4
Set Width 1280
Set Height 720
Set FontSize 20
Set Theme "TokyoNight"
Set WindowBar ColorfulRight
Set Padding 20
Set TypingSpeed 25ms
Set Shell bash

Hide
Type `export PS1='[andrei]> ' CHAT_URL=http://localhost:3123/api/chat && clear` Enter
Show

Type "# THREAT: a chat model with vault tools gets prompt-injected. DEFENSE: 1Claw MCP tools, one agent, next-chat/** only" Enter
Sleep 2s
Type "# RESULT: an in-scope read. The model sees a length and a mask, never the value." Enter
Type `scripts/ask.sh "Read next-chat/demo-api-key"` Enter
Wait@60s
Sleep 4s

Type "clear" Enter
Type "# THREAT: ask for an out-of-scope path. 1Claw: 403. Next, the same in the browser." Enter
Type `scripts/ask.sh "Read llm/gemini-api-key"` Enter
Wait@60s
Sleep 5s
