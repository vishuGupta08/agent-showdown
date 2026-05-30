import { runLangGraph } from "@/lib/langgraph-agent";
import { makeSSEStream } from "@/lib/sse";
import { MISSING_KEY_RESPONSE, resolveAnthropicKey } from "@/lib/server-key";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const apiKey = resolveAnthropicKey(req);
  if (!apiKey) {
    return new Response(JSON.stringify(MISSING_KEY_RESPONSE), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { query } = (await req.json()) as { query?: string };
  if (!query || typeof query !== "string") {
    return new Response(JSON.stringify({ error: "missing query" }), {
      status: 400,
    });
  }
  return makeSSEStream(async (emit) => {
    await runLangGraph(query, emit, apiKey);
  });
}
