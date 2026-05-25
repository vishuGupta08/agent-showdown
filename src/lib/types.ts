export type AgentEventType =
  | "start"
  | "node_enter"
  | "node_exit"
  | "tool_call"
  | "tool_result"
  | "text"
  | "metric"
  | "done"
  | "error";

export type AgentEvent = {
  type: AgentEventType;
  ts: number;
  node?: string;
  text?: string;
  tool?: string;
  args?: unknown;
  result?: string;
  metric?: { tokens?: number; toolCalls?: number; latencyMs?: number };
  error?: string;
  meta?: Record<string, unknown>;
};

export type RunRequest = { query: string };

export const GRAPH_NODES = [
  "planner",
  "searcher",
  "critic",
  "synthesizer",
] as const;

export type GraphNode = (typeof GRAPH_NODES)[number];
