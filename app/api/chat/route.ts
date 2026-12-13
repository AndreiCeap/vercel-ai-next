import { chat, validate } from "../../../lib/chat.ts";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const result = await chat(validate(await req.json().catch(() => null)));
    return result.toUIMessageStreamResponse();
  } catch (e) {
    const status = (e as { status?: number }).status;
    return Response.json({ error: (e as Error).message }, { status: status === 402 ? 402 : (e as Error).message === "invalid messages" ? 400 : 502 });
  }
}
