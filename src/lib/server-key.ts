import type { NextRequest } from "next/server";

/**
 * Resolve the Anthropic key for a request.
 *
 * Priority:
 *   1. The user's own key, sent over HTTPS in the `x-anthropic-key` header.
 *   2. The owner's server env key (so local/dev keeps working without BYOK).
 *
 * The key is used only for the lifetime of this request and is never persisted
 * or logged. Returning `null` means the caller should respond 401.
 */
export function resolveAnthropicKey(req: NextRequest): string | null {
  const header = req.headers.get("x-anthropic-key")?.trim();
  if (header) return header;
  const env = process.env.ANTHROPIC_API_KEY?.trim();
  return env || null;
}

export const MISSING_KEY_RESPONSE = {
  error:
    "No Anthropic API key provided. Add your key to run — it stays encrypted in your browser and is never stored on our servers.",
};
