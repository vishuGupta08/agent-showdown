"use client";

import { useCallback, useRef, useState } from "react";
import type { AgentEvent } from "./types";

export type AgentRunState = {
  status: "idle" | "running" | "done" | "error";
  events: AgentEvent[];
  finalText: string;
  liveText: string;
  metrics: { tokens?: number; toolCalls?: number; latencyMs?: number };
  activeNodes: Set<string>;
  visitedNodes: Set<string>;
  searcherCount: number;
  searcherActive: number;
  llmIterations: number;
  toolInvocations: number;
  startedAt?: number;
};

const empty: AgentRunState = {
  status: "idle",
  events: [],
  finalText: "",
  liveText: "",
  metrics: {},
  activeNodes: new Set(),
  visitedNodes: new Set(),
  searcherCount: 0,
  searcherActive: 0,
  llmIterations: 0,
  toolInvocations: 0,
};

export function useAgentStream(endpoint: string) {
  const [state, setState] = useState<AgentRunState>(empty);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState(empty);
  }, []);

  const run = useCallback(
    async (query: string, apiKey?: string | null) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setState({ ...empty, status: "running", startedAt: Date.now() });

      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        // Sent over HTTPS, used server-side for this request only, never stored.
        if (apiKey) headers["x-anthropic-key"] = apiKey;

        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({ query }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          setState((s) => ({ ...s, status: "error" }));
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const frames = buf.split("\n\n");
          buf = frames.pop() ?? "";
          for (const frame of frames) {
            const line = frame.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;
            const json = line.slice(6);
            try {
              const ev = JSON.parse(json) as AgentEvent;
              setState((s) => applyEvent(s, ev));
            } catch {}
          }
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setState((s) => ({ ...s, status: "error" }));
        }
      }
    },
    [endpoint],
  );

  return { state, run, reset };
}

function applyEvent(s: AgentRunState, ev: AgentEvent): AgentRunState {
  const events = [...s.events, ev];
  let {
    activeNodes,
    visitedNodes,
    searcherCount,
    searcherActive,
    llmIterations,
    toolInvocations,
  } = s;
  let liveText = s.liveText;
  let finalText = s.finalText;
  let metrics = s.metrics;
  let status = s.status;

  switch (ev.type) {
    case "node_enter":
      if (ev.node) {
        activeNodes = new Set(activeNodes);
        activeNodes.add(ev.node);
        visitedNodes = new Set(visitedNodes);
        visitedNodes.add(ev.node);
        if (ev.node === "searcher") {
          searcherCount += 1;
          searcherActive += 1;
        }
        if (ev.node === "llm") llmIterations += 1;
        if (ev.node === "tool") toolInvocations += 1;
      }
      break;
    case "node_exit":
      if (ev.node) {
        if (ev.node === "searcher") {
          searcherActive = Math.max(0, searcherActive - 1);
          if (searcherActive === 0) {
            activeNodes = new Set(activeNodes);
            activeNodes.delete("searcher");
          }
        } else {
          activeNodes = new Set(activeNodes);
          activeNodes.delete(ev.node);
        }
      }
      break;
    case "text":
      liveText += ev.text ?? "";
      break;
    case "done":
      status = "done";
      finalText = ev.text ?? liveText;
      metrics = ev.metric ?? metrics;
      activeNodes = new Set();
      break;
    case "error":
      status = "error";
      break;
  }

  return {
    ...s,
    events,
    activeNodes,
    visitedNodes,
    searcherCount,
    searcherActive,
    llmIterations,
    toolInvocations,
    liveText,
    finalText,
    metrics,
    status,
  };
}
