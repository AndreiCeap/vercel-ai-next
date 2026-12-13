// One-time setup with the human key: ONE scoped agent (read on next-chat/** only) + demo secrets.
// Reuses the vault that holds the Gemini key; creates no vault. Never prints a key.
import { appendFileSync } from "node:fs";
import { client, env, must } from "../lib/oneclaw.ts";
import { SCOPE } from "../lib/tools.ts";

const human = client("ONECLAW_API_KEY");
const vault = env("LLM_VAULT_ID");
const NAME = "next-chat";

const { agents } = must(await human.agents.list(), "list agents");
if (agents.some((a) => a.name === NAME)) throw new Error(`agent ${NAME} already exists: rotate its key instead of creating another`);
if (agents.length >= 10) throw new Error(`agent limit reached (${agents.length}/10): stop and tell the user`);

const created = must(
  await human.agents.create({
    name: NAME,
    description: "Next.js chat demo: reads next-chat/** only",
    vault_ids: [vault],
    token_ttl_seconds: 300,
    skip_default_policy: true,
  } as Parameters<typeof human.agents.create>[0]),
  "create agent",
);
const { id } = created.agent;
// Known gotcha (see CLAUDE.md section 12): create may still bind the `default` vault. Re-pin and report.
const bound = must(await human.agents.get(id), "get agent").vault_ids ?? [];
if (bound.length !== 1 || bound[0] !== vault) must(await human.agents.update(id, { vault_ids: [vault] }), "re-pin vault_ids");

must(await human.access.grantAgent(vault, id, ["read"], { secretPathPattern: SCOPE }), "grant read");
for (const [path, value] of [
  ["next-chat/demo-api-key", "demo-value-not-a-real-key-0001"],
  ["next-chat/demo-db-password", "demo-value-not-a-real-password-0002"],
]) must(await human.secrets.set(vault, path, value, { type: "password" }), `put ${path}`);

appendFileSync(".env", `ONECLAW_AGENT_API_KEY=${created.api_key}\nNEXT_CHAT_AGENT_ID=${id}\n`);
console.log(`agent ${NAME} created and pinned to the LLM vault (read ${SCOPE}); key appended to .env. Rebound default vault: ${bound.length !== 1 || bound[0] !== vault}`);
