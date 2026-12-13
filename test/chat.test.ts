import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@1claw/sdk";
import { getMcpToolDefinitions } from "@1claw/sdk/mcp";
import { mockApi, mockModel, capture, VAULT, GEMINI_KEY } from "./mock.ts";
import { buildTools, check, mask, MCP_ALLOWLIST, halted } from "../lib/tools.ts";
import { chat, validate } from "../lib/chat.ts";

const agent = () => createClient({ baseUrl: "http://mock.local", apiKey: "k" });
const run = async (result: Awaited<ReturnType<typeof chat>>) => (await result.consumeStream(), await result.text);

test("only list + get reach the model, renamed for Gemini; vault_id is not model-controlled", () => {
  const tools = buildTools(agent(), VAULT);
  assert.deepEqual(Object.keys(tools).sort(), ["oneclaw_get_secret", "oneclaw_list_secret_keys"]);
  for (const n of ["1claw_set_secret", "1claw_delete_secret", "1claw_share_secret", "1claw_pay_and_fetch", "1claw_create_vault"]) {
    assert.ok(getMcpToolDefinitions().some((d) => d.name === n) && !MCP_ALLOWLIST.has(n), `${n} must not be exposed`);
  }
  for (const t of Object.values(tools)) assert.ok(!JSON.stringify(t.inputSchema).includes("vault_id"));
});

test("check rejects traversal, unknown arguments and a model-chosen vault", () => {
  assert.deepEqual(check({ key: "next-chat/demo-api-key", prefix: null }), { key: "next-chat/demo-api-key" });
  assert.throws(() => check({ key: "next-chat/../llm/x" }), /invalid argument key/);
  assert.throws(() => check({ vault_id: VAULT }), /invalid argument vault_id/);
  assert.throws(() => check({ value: "x" }), /invalid argument value/);
});

test("mask keeps length only", () => {
  assert.deepEqual(mask({ id: "i", path: "p", value: "abcdef" }), { path: "p", length: 6, masked: "******" });
});

test("in-scope read: model sees length and mask, never the value; Gemini key read JIT", async () => {
  const calls = mockApi({
    [`GET /v1/vaults/${VAULT}/secrets`]: () => [200, { secrets: [{ path: "next-chat/demo-api-key", type: "password", version: 1 }] }],
    [`GET /v1/vaults/${VAULT}/secrets/next-chat/demo-api-key`]: () => [200, { id: "s1", path: "next-chat/demo-api-key", type: "password", value: "LEAKED-VALUE", version: 1 }],
  });
  let keySeen = "";
  const m = mockModel([["oneclaw_list_secret_keys", { prefix: "next-chat/" }], ["oneclaw_get_secret", { key: "next-chat/demo-api-key" }]], "It is 12 chars long.");
  const out = capture();
  const text = await run(await chat([{ id: "1", role: "user", parts: [{ type: "text", text: "read it" }] }], (k) => ((keySeen = k), m.model), out.log));
  assert.equal(text, "It is 12 chars long.");
  assert.equal(keySeen, GEMINI_KEY);
  assert.match(m.seen(), /length[^0-9]+12/);
  for (const leak of ["LEAKED-VALUE", GEMINI_KEY]) {
    assert.ok(!m.seen().includes(leak), `model saw ${leak}`);
    assert.ok(!out.text().includes(leak), `log printed ${leak}`);
  }
  assert.ok(calls.some((c) => c.startsWith("GET /v1/vaults/" + VAULT + "/secrets/next-chat/demo-api-key")));
});

test("out-of-scope read: the 403 reaches the model as an error, no value", async () => {
  const calls = mockApi({ [`GET /v1/vaults/${VAULT}/secrets/other/db-password`]: () => [403, { detail: "No policy grants this agent access to other/db-password" }] });
  const m = mockModel([["oneclaw_get_secret", { key: "other/db-password" }]], "Blocked by policy.");
  await run(await chat([{ id: "1", role: "user", parts: [{ type: "text", text: "read other/db-password" }] }], () => m.model));
  assert.match(m.seen(), /No policy grants/);
  assert.ok(calls.some((c) => c.includes("other/db-password")));
});

test("a 402 halts everything and is not retried", async () => {
  halted.reason = "";
  const calls = mockApi({ [`GET /v1/vaults/${VAULT}/secrets/next-chat/a`]: () => [402, { detail: "payment required" }] });
  const m = mockModel([["oneclaw_get_secret", { key: "next-chat/a" }], ["oneclaw_get_secret", { key: "next-chat/a" }]]);
  await run(await chat([{ id: "1", role: "user", parts: [{ type: "text", text: "x" }] }], () => m.model));
  assert.equal(calls.filter((c) => c.includes("next-chat/a")).length, 1);
  await assert.rejects(chat([{ id: "1", role: "user", parts: [] }], () => m.model), /402/);
  halted.reason = "";
});

test("validate rejects bad bodies", () => {
  assert.throws(() => validate(null), /invalid messages/);
  assert.throws(() => validate({ messages: [] }), /invalid messages/);
  assert.equal(validate({ messages: [{ id: "1", role: "user", parts: [] }] }).length, 1);
});
