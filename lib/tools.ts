// The model's whole toolbox: two SDK MCP tools (getMcpToolDefinitions) run by McpHandler as ONE scoped agent.
// The agent's 1Claw policy is the real fence (read on next-chat/** only); this file keeps values out of the model.
import { getMcpToolDefinitions, McpHandler } from "@1claw/sdk/mcp";
import { jsonSchema, tool, type ToolSet } from "ai";
import type { Client } from "./oneclaw.ts";

export const SCOPE = "next-chat/**";
// Explicit allowlist: set/delete/share/pay/approval tools from the SDK never reach the model.
export const MCP_ALLOWLIST = new Set(["1claw_list_secret_keys", "1claw_get_secret"]);

const PATH = /^[\w.\/-]{1,200}$/;
const REASON = /^[\w .,:;'()\/-]{1,200}$/;
// Every tool argument the model may send. vault_id is not one of them: the vault is pinned server-side.
const RULES: Record<string, (v: unknown) => boolean> = {
  key: (v) => typeof v === "string" && PATH.test(v) && !v.includes(".."),
  prefix: (v) => typeof v === "string" && PATH.test(v) && !v.includes(".."),
  reason: (v) => typeof v === "string" && REASON.test(v),
};

type Args = Record<string, unknown>;

/** Trust boundary: validate model-supplied arguments before they reach a URL. */
export function check(args: Args): Args {
  const out: Args = {};
  for (const [k, v] of Object.entries(args ?? {})) {
    if (v === undefined || v === null) continue;
    if (!RULES[k]?.(v)) throw new Error(`invalid argument ${k}=${JSON.stringify(v)}`);
    out[k] = v;
  }
  return out;
}

/** What the model may know about a secret it read: its length and a mask. Never a character of the value. */
export function mask(result: { value?: unknown; [k: string]: unknown }): Record<string, unknown> {
  const { value, id: _id, ...rest } = result;
  const length = typeof value === "string" ? value.length : 0;
  return { ...rest, length, masked: "*".repeat(Math.min(length, 12)) };
}

/** Deep copy without any `value` field (defence in depth for the list tool). */
const scrub = (x: unknown): unknown =>
  Array.isArray(x) ? x.map(scrub)
  : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== "value").map(([k, v]) => [k, scrub(v)]))
  : x;

export const halted = { reason: "" };
// shortcut: McpHandler hides the HTTP status, so a 402 is spotted from the message text; use a fetch hook if that proves flaky.
const is402 = (t: string) => /\b402\b|payment required|quota/i.test(t);

export function buildTools(agent: Client, vaultId: string, log: (s: string) => void = () => {}): ToolSet {
  const mcp = new McpHandler(agent);
  const tools: ToolSet = {};
  for (const d of getMcpToolDefinitions().filter((d) => MCP_ALLOWLIST.has(d.name))) {
    const name = d.name.replace(/^1claw_/, "oneclaw_"); // Gemini rejects function names that start with a digit
    const { vault_id: _v, ...properties } = (d.inputSchema as { properties: Record<string, object> }).properties;
    const required = ((d.inputSchema as { required?: string[] }).required ?? []).filter((r) => r !== "vault_id");
    tools[name] = tool({
      description: `${d.description} Scoped to one vault; allowed paths: ${SCOPE}. Values are never returned.`,
      inputSchema: jsonSchema<Args>({ type: "object", properties, required }),
      execute: async (args: Args) => {
        log(`${name} ${JSON.stringify(args)}`);
        if (halted.reason) return { error: halted.reason };
        try {
          const r = await mcp.handle(d.name, { ...check(args), vault_id: vaultId });
          const text = r.content[0]?.text ?? "";
          if (r.isError) {
            if (is402(text)) halted.reason = "1Claw returned 402 (quota or payment). Stopped; not retried.";
            return { error: text }; // e.g. a 403 from the agent's path policy: the model explains it
          }
          const out = JSON.parse(text) as Args;
          return d.name === "1claw_get_secret" ? mask(out) : scrub(out);
        } catch (e) {
          return { error: (e as Error).message };
        }
      },
    });
  }
  return tools;
}
