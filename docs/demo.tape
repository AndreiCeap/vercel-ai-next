# Records docs/demo.mp4 + docs/demo.gif from one live run: vhs docs/demo.tape
# Needs `npm run build && npm start -- -p 3123` running with a filled-in .env. The browser screenshots are appended afterwards.
Output docs/demo.mp4
Output docs/demo.gif
Set Width 1280
Set Height 720
Set FontSize 20
Set Theme "Dracula"
Set WindowBar Colorful
Set Padding 20
Set TypingSpeed 25ms
Set Shell bash

Hide
Type `export PS1='andrei ~ ' CHAT_URL=http://localhost:3123/api/chat && clear` Enter
Show

Type "# vercel-ai-next: a Next.js chat. The model gets 1Claw MCP tools for ONE agent: read next-chat/** only." Enter
Sleep 2s
Type "# Same route the browser calls. An in-scope read: the model sees a length and a mask, never the value." Enter
Type `scripts/ask.sh "Read next-chat/demo-api-key"` Enter
Wait@60s
Sleep 4s

Type "clear" Enter
Type "# Out of scope: 1Claw refuses (403) and the model explains it. Next, the same in the browser." Enter
Type `scripts/ask.sh "Read llm/gemini-api-key"` Enter
Wait@60s
Sleep 5s
