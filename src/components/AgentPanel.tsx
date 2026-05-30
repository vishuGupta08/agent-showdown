"use client";

import { useEffect, useState } from "react";
import { EventLog } from "./EventLog";
import type { AgentRunState } from "@/lib/useAgentStream";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className="font-mono text-sm tabular-nums">{value}</span>
    </div>
  );
}

const STATUS: Record<
  AgentRunState["status"],
  { label: string; className: string }
> = {
  idle: { label: "idle", className: "bg-secondary text-muted-foreground" },
  running: {
    label: "running",
    className: "bg-sky-500/15 text-sky-400 border-sky-500/20",
  },
  done: {
    label: "done",
    className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
  },
  error: {
    label: "error",
    className: "bg-destructive/15 text-destructive border-destructive/20",
  },
};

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
  // Tick a live elapsed time while running; freeze to the reported latency on done.
  // The tick is keyed to startedAt so a new run self-invalidates the old value
  // (no synchronous reset needed).
  const [tick, setTick] = useState<{ at: number; ms: number } | null>(null);
  useEffect(() => {
    if (state.status !== "running" || !state.startedAt) return;
    const start = state.startedAt;
    const id = setInterval(() => setTick({ at: start, ms: Date.now() - start }), 100);
    return () => clearInterval(id);
  }, [state.status, state.startedAt]);

  const elapsed =
    tick && tick.at === state.startedAt ? tick.ms : undefined;
  const latency =
    state.metrics.latencyMs ??
    (state.status === "running" ? elapsed : undefined);
  const status = STATUS[state.status];

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row items-start justify-between gap-3 border-b py-4">
        <div className="space-y-1">
          <CardTitle className={cn("text-base", accent)}>{title}</CardTitle>
          <CardDescription className="text-xs">{subtitle}</CardDescription>
        </div>
        <Badge
          variant="outline"
          className={cn("uppercase tracking-wide", status.className)}
        >
          {state.status === "running" ? (
            <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-current" />
          ) : null}
          {status.label}
        </Badge>
      </CardHeader>

      <CardContent className="grid grid-cols-3 gap-3 border-b py-3">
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
      </CardContent>

      <CardContent className="flex flex-col gap-3 py-4">
        {children}

        <EventLog events={state.events} />

        <div className="min-h-[88px] whitespace-pre-wrap rounded-lg border bg-background p-3 text-sm leading-relaxed">
          {state.finalText || state.liveText || (
            <span className="text-muted-foreground">
              final answer will appear here
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
