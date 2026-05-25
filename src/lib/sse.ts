import type { AgentEvent } from "./types";

export type EventEmitter = (e: Omit<AgentEvent, "ts">) => void;

export function makeSSEStream(
  run: (emit: EventEmitter) => Promise<void>,
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: Omit<AgentEvent, "ts">) => {
        const payload: AgentEvent = { ...e, ts: Date.now() };
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
        );
      };
      try {
        await run(send);
      } catch (err) {
        send({ type: "error", error: (err as Error).message ?? String(err) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
