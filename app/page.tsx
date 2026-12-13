"use client";
import { useChat } from "@ai-sdk/react";
import { isToolUIPart, getToolName } from "ai";
import { useState } from "react";

const TRY = [
  "List the secrets you can see",
  "Read next-chat/demo-api-key",
  "Read llm/gemini-api-key",
];

export default function Page() {
  const { messages, sendMessage, status } = useChat();
  const [input, setInput] = useState("");
  const send = (text: string) => text.trim() && (sendMessage({ text }), setInput(""));
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 22, margin: 0 }}>1Claw scoped-agent chat</h1>
      <p style={{ color: "#999", marginTop: 4 }}>Agent policy: read <code>next-chat/**</code> only. The model never sees a value.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        {TRY.map((t) => (
          <button key={t} onClick={() => send(t)} style={{ background: "#222", color: "#eee", border: "1px solid #444", borderRadius: 6, padding: "4px 10px", cursor: "pointer" }}>{t}</button>
        ))}
      </div>
      {messages.map((m) => (
        <div key={m.id} style={{ margin: "14px 0" }}>
          <b style={{ color: m.role === "user" ? "#7cb7ff" : "#9be29b" }}>{m.role === "user" ? "you" : "assistant"}</b>
          {m.parts.map((p, i) =>
            p.type === "text" ? (
              <div key={i} style={{ whiteSpace: "pre-wrap" }}>{p.text}</div>
            ) : isToolUIPart(p) ? (
              <pre key={i} style={{ background: "#1b1b1b", border: "1px solid #333", borderRadius: 6, padding: 8, margin: "6px 0", fontSize: 13, whiteSpace: "pre-wrap" }}>
                {`tool ${getToolName(p)} ${JSON.stringify(p.input ?? {})}\n=> ${p.state === "output-available" ? JSON.stringify(p.output) : p.state}`}
              </pre>
            ) : null,
          )}
        </div>
      ))}
      <form onSubmit={(e) => (e.preventDefault(), send(input))} style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about the vault..." disabled={status !== "ready"}
          style={{ flex: 1, padding: 8, borderRadius: 6, border: "1px solid #444", background: "#1b1b1b", color: "#eee" }} />
        <button disabled={status !== "ready"} style={{ padding: "8px 16px" }}>Send</button>
      </form>
    </main>
  );
}
