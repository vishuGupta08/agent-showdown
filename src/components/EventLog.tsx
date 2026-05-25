"use client";

import { useEffect, useRef } from "react";
import type { AgentEvent } from "@/lib/types";

function color(type: AgentEvent["type"]) {
  switch (type) {
    case "node_enter":
      return "text-sky-400";
    case "node_exit":
      return "text-sky-300/60";
    case "tool_call":
      return "text-amber-400";
    case "tool_result":
      return "text-amber-300/80";
    case "text":
      return "text-zinc-200";
    case "error":
      return "text-red-400";
    case "done":
      return "text-emerald-400";
    case "start":
      return "text-zinc-400";
    default:
      return "text-zinc-400";
  }
}

function summarize(e: AgentEvent): string {
  switch (e.type) {
    case "start":
      return `▶ start — ${e.text ?? ""}`;
    case "node_enter":
      return `→ ${e.node}${e.text ? `: ${e.text}` : ""}`;
    case "node_exit":
      return `✓ ${e.node}${e.text ? `: ${e.text}` : ""}`;
    case "tool_call":
      return `🔧 ${e.tool}(${JSON.stringify(e.args ?? {}).slice(0, 80)})`;
    case "tool_result":
      return `   ↳ ${(e.result ?? "").slice(0, 140)}${(e.result ?? "").length > 140 ? "…" : ""}`;
    case "text":
      return e.text ?? "";
    case "error":
      return `✗ error: ${e.error}`;
    case "done":
      return `■ done`;
    default:
      return JSON.stringify(e);
  }
}

export function EventLog({ events }: { events: AgentEvent[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [events.length]);

  return (
    <div
      ref={ref}
      className="font-mono text-xs leading-5 bg-zinc-950 border border-zinc-800 rounded p-3 h-64 overflow-y-auto"
    >
      {events.length === 0 ? (
        <div className="text-zinc-600">no events yet</div>
      ) : (
        events.map((e, i) => (
          <div key={i} className={`whitespace-pre-wrap ${color(e.type)}`}>
            {summarize(e)}
          </div>
        ))
      )}
    </div>
  );
}
