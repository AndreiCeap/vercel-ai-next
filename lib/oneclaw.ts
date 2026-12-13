import { createClient } from "@1claw/sdk";

export type Client = ReturnType<typeof createClient>;
export const BASE = () => process.env.ONECLAW_BASE_URL ?? "https://api.1claw.co";

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing ${name} (see .env.example)`);
  return v;
}

export const client = (keyVar: string): Client => createClient({ baseUrl: BASE(), apiKey: env(keyVar) });

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Envelope<T> = { data: T | null; error: { message: string; detail?: string } | null; meta?: { status: number } };
export const STOP_402 = "402 quota or payment required. Stopping (not retrying). Check `1claw billing usage`.";

/** Unwrap the SDK's {data, error} envelope. A 402 is never retried. */
export function must<T>(res: Envelope<T>, what: string): T {
  if (!res.error) return res.data as T;
  const status = res.meta?.status ?? 0;
  if (status === 402) throw new ApiError(402, `${what}: ${STOP_402}`);
  throw new ApiError(status, `${what}: HTTP ${status} ${res.error.detail ?? res.error.message}`);
}
