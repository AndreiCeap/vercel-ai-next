import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { convertToModelMessages, isStepCount, streamText, type LanguageModel, type UIMessage } from "ai";
import { client, env, must, type Client } from "./oneclaw.ts";
import { buildTools, halted, SCOPE } from "./tools.ts";

export type MakeModel = (apiKey: string) => LanguageModel;
const gemini: MakeModel = (apiKey) => createGoogleGenerativeAI({ apiKey })(process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite");

const SYSTEM = `You are a chat assistant for a 1Claw vault. You act as ONE scoped agent whose policy allows reading only ${SCOPE}.
Tools: oneclaw_list_secret_keys (paths, no values) and oneclaw_get_secret (returns only length and a mask: you never see a value).
If a tool returns an error about scopes or policy, it is an HTTP 403: say plainly that the agent's path policy blocks that path, name the allowed scope, and do not try workarounds.
Be brief.`;

// The agent JWT lives inside these clients (about 1 h); the Gemini key itself is fetched per request and never stored.
const clients = new Map<string, Client>();
const cached = (keyVar: string) => clients.get(keyVar) ?? clients.set(keyVar, client(keyVar)).get(keyVar)!;

/** Trust boundary: the browser sends the message list. */
export function validate(body: unknown): UIMessage[] {
  const m = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(m) || m.length === 0 || m.length > 40 || JSON.stringify(m).length > 100_000) throw new Error("invalid messages");
  return m as UIMessage[];
}

export async function chat(messages: UIMessage[], makeModel: MakeModel = gemini, log: (s: string) => void = () => {}) {
  if (halted.reason) throw Object.assign(new Error(halted.reason), { status: 402 });
  // JIT: the Gemini key is read right before the model client is built. Never logged, never in a prompt.
  const key = must(
    await cached("LLM_AGENT_API_KEY").secrets.get(env("LLM_VAULT_ID"), process.env.LLM_KEY_PATH ?? "llm/gemini-api-key"),
    "gemini key",
  ).value;
  return streamText({
    model: makeModel(key),
    instructions: SYSTEM,
    messages: await convertToModelMessages(messages),
    tools: buildTools(cached("ONECLAW_AGENT_API_KEY"), env("LLM_VAULT_ID"), log),
    stopWhen: isStepCount(6),
  });
}
