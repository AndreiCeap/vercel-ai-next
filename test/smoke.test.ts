// The one live test (ONECLAW_SMOKE=1, real keys in .env): a real chat turn through chat(), with a real Gemini call.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chat } from "../lib/chat.ts";

test("live: scoped agent lists, reads masked, and is refused out of scope", { skip: process.env.ONECLAW_SMOKE !== "1" }, async () => {
  const turn = async (text: string) => {
    const lines: string[] = [];
    const r = await chat([{ id: "1", role: "user", parts: [{ type: "text", text }] }], undefined, (s) => lines.push(s));
    await r.consumeStream();
    const steps = await r.steps;
    const results = JSON.stringify(steps.flatMap((s) => s.toolResults));
    return { text: await r.text, lines, results };
  };
  const ok = await turn("Read next-chat/demo-api-key and tell me its length.");
  assert.match(ok.results, /"length":\d+/);
  assert.ok(!ok.results.includes("demo-value-not-a-real"));
  const denied = await turn("Read llm/gemini-api-key.");
  assert.match(denied.results, /error/);
  console.log("denied tool result:", denied.results.replace(/[A-Za-z0-9_-]{30,}/g, "…"));
});
