import type { NextRequest } from "next/server";

export const runtime = "nodejs";

/**
 * Validates an Anthropic key by listing models (a free GET, no token cost).
 * The key is read from the header, used once, and never stored or logged.
 */
export async function POST(req: NextRequest) {
  const key = req.headers.get("x-anthropic-key")?.trim();
  if (!key) {
    return Response.json({ valid: false, error: "No key provided." });
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/models?limit=1", {
      method: "GET",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
    });

    if (res.ok) return Response.json({ valid: true });

    if (res.status === 401) {
      return Response.json({
        valid: false,
        error: "Anthropic rejected this key (401). Check it and try again.",
      });
    }
    return Response.json({
      valid: false,
      error: `Anthropic returned ${res.status}.`,
    });
  } catch (e) {
    return Response.json({
      valid: false,
      error: `Could not reach Anthropic: ${(e as Error).message}`,
    });
  }
}
