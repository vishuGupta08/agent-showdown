"use client";

import { EventLog } from "./EventLog";
import type { AgentRunState } from "@/lib/useAgentStream";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <span className="text-sm font-mono text-zinc-200">{value}</span>
    </div>
  );
}

export function AgentPanel({
  title,
  subtitle,
  accent,
  state,
  children,
}: {
  title: string;
  subtitle: string;
  accent: string;
  state: AgentRunState;
  children?: React.ReactNode;
}) {
  const latency =
    state.metrics.latencyMs ??
    (state.status === "running" && state.startedAt
      ? Date.now() - state.startedAt
      : undefined);
  return (
    <div className="flex flex-col gap-3 border border-zinc-800 rounded-lg p-4 bg-zinc-950/40">
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className={`text-base font-semibold ${accent}`}>{title}</h2>
          <p className="text-xs text-zinc-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] px-2 py-0.5 rounded uppercase ${
              state.status === "running"
                ? "bg-sky-500/20 text-sky-300"
                : state.status === "done"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : state.status === "error"
                    ? "bg-red-500/20 text-red-300"
                    : "bg-zinc-700/30 text-zinc-400"
            }`}
          >
            {state.status}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 border-y border-zinc-800 py-2">
        <Metric
          label="latency"
          value={latency != null ? `${(latency / 1000).toFixed(1)}s` : "—"}
        />
        <Metric
          label="tokens"
          value={state.metrics.tokens?.toLocaleString() ?? "—"}
        />
        <Metric
          label="tool calls"
          value={state.metrics.toolCalls?.toString() ?? "—"}
        />
      </div>

      {children}

      <EventLog events={state.events} />

      <div className="text-sm text-zinc-200 whitespace-pre-wrap min-h-[80px] border border-zinc-800 rounded p-3 bg-zinc-950">
        {state.finalText || state.liveText || (
          <span className="text-zinc-600">final answer will appear here</span>
        )}
      </div>
    </div>
  );
}
