# vercel-ai-next

> **Threat:** a chat model with vault tools gets prompt-injected. **Result:** it sees masks for `next-chat/**` and a 403 for everything else.

A Next.js chat (App Router, one page, `useChat` and one route handler) where a Gemini model, driven by the
Vercel AI SDK, gets [1Claw](https://1claw.co) MCP tools for **one path-scoped agent**. The agent's policy is the
fence: it may read `next-chat/**` and nothing else. Whatever it reads, the model only ever sees a length and a mask.

![demo: the chat lists secrets, reads one as length and mask, and is refused outside next-chat/**](docs/demo.gif)

## How 1Claw is used

| 1Claw feature | Where | Endpoint / tool |
|---|---|---|
| SDK MCP tool definitions turned into AI SDK tools, through an **explicit allowlist** (`list_secret_keys`, `get_secret`) | `lib/tools.ts` `buildTools` | `getMcpToolDefinitions()` + `McpHandler` |
| One **scoped agent**: read on `next-chat/**` only, `vault_ids` pinned, 300 s token TTL, no default policy | `scripts/setup.ts` | `POST /v1/agents`, `POST /v1/vaults/:id/policies` |
| In-scope read returns a masked result (`length`, `masked`), the value is dropped before the model sees it | `lib/tools.ts` `mask` | `GET /v1/vaults/:id/secrets/*path` |
| Out-of-scope read is refused by 1Claw (403); the model explains it | live in the browser | `GET /v1/vaults/:id/secrets/llm/gemini-api-key` |
| Just-in-time LLM key: the Gemini key is read from the vault per request, never logged, prompted or put in `.env` | `lib/chat.ts` `chat()` | `GET /v1/vaults/:id/secrets/llm/gemini-api-key` (separate agent key) |
| 402 = stop, never retried | `lib/tools.ts` `halted`, `lib/oneclaw.ts` `must` | any |

The SDK ships ten MCP tools. Eight (`set_secret`, `delete_secret`, `share_secret`, `create_vault`, `pay_and_fetch`,
approvals) are never given to the model, and a unit test fails if one leaks in. `vault_id` is not a model argument:
the vault is pinned server-side. Gemini rejects function names that start with a digit, so the tools reach the model
as `oneclaw_list_secret_keys` and `oneclaw_get_secret`.

## Run it

Node 22+, a [1Claw](https://1claw.co) account, and a vault that already holds a Gemini key at `llm/gemini-api-key`.

```bash
npm install
cp .env.example .env        # fill ONECLAW_API_KEY (human), LLM_VAULT_ID, LLM_AGENT_API_KEY
npm run setup               # creates the ONE agent + its read policy + 2 demo secrets, appends its key to .env
npm run dev                 # http://localhost:3000, use the three buttons
```

Try: "List the secrets you can see", "Read next-chat/demo-api-key" (length and mask only), "Read llm/gemini-api-key"
(refused: the token carries only `next-chat/**`). Without a browser: `scripts/ask.sh "Read llm/gemini-api-key"`
drives the route with curl and prints the tool calls and the answer.

### Two agent keys, on purpose
- `ONECLAW_AGENT_API_KEY`: the chat agent. Reads `next-chat/**` only. It is what the model's tools run as.
- `LLM_AGENT_API_KEY`: a different agent that may read `llm/**` and nothing else. The server uses it to fetch the
  Gemini key per request. The model's agent cannot reach that key, which is exactly what the 403 demo shows.

Browser screenshots: ![masked read](docs/chat-masked.png) ![403](docs/chat-403.png)

## Tests

`npm test` runs mocked tests (fake 1Claw API, fake model; no network). `npm run smoke` (`ONECLAW_SMOKE=1`, real keys)
runs one live chat turn: an in-scope read and a refused out-of-scope read.

## Limits
- `McpHandler` hides the HTTP status, so the model sees 1Claw's message (for an out-of-scope path: "Agent token
  scopes do not cover this secret path") and the system prompt tells it that this is a 403.
- Demo-grade UI: no auth on the route, so do not expose it publicly; anyone who can reach it can use the agent.
