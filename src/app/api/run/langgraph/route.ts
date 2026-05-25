import { runLangGraph } from "@/lib/langgraph-agent";
import { makeSSEStream } from "@/lib/sse";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { query } = (await req.json()) as { query?: string };
  if (!query || typeof query !== "string") {
    return new Response(JSON.stringify({ error: "missing query" }), {
      status: 400,
    });
  }
  return makeSSEStream(async (emit) => {
    await runLangGraph(query, emit);
  });
}
