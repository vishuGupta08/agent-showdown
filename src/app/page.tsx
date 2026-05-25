"use client";

import { useState } from "react";
import { useAgentStream } from "@/lib/useAgentStream";
import { AgentPanel } from "@/components/AgentPanel";
import { GraphView } from "@/components/GraphView";
import { VanillaGraphView } from "@/components/VanillaGraphView";
import { PRESETS, type Preset } from "@/lib/presets";

export default function Home() {
  const vanilla = useAgentStream("/api/run/vanilla");
  const lang = useAgentStream("/api/run/langgraph");
  const [query, setQuery] = useState(PRESETS[1].query);
  const [activePreset, setActivePreset] = useState<Preset["key"]>("multi");

  const running = vanilla.state.status === "running" || lang.state.status === "running";

  const onRun = () => {
    if (!query.trim()) return;
    vanilla.reset();
    lang.reset();
    vanilla.run(query);
    lang.run(query);
  };

  const onPick = (p: Preset) => {
    setActivePreset(p.key);
    setQuery(p.query);
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold">Agent Showdown</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Same question, two agents, side by side. A plain ReAct loop on the
            left, a LangGraph with parallel search + critic on the right. Watch
            where each one wins.
          </p>
        </header>

        <section className="mb-4">
          <div className="flex flex-wrap gap-2 mb-3">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                onClick={() => onPick(p)}
                className={`text-xs px-3 py-1.5 rounded border transition-colors ${
                  activePreset === p.key
                    ? "bg-zinc-100 text-black border-zinc-100"
                    : "bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-500"
                }`}
                title={p.hint}
              >
                {p.label}
                <span className="ml-2 text-[10px] opacity-70">{p.hint}</span>
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything…"
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:outline-none focus:border-zinc-500"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !running) onRun();
              }}
            />
            <button
              onClick={onRun}
              disabled={running || !query.trim()}
              className="px-4 py-2 rounded bg-sky-500 text-black text-sm font-medium hover:bg-sky-400 disabled:bg-zinc-700 disabled:text-zinc-500 disabled:cursor-not-allowed"
            >
              {running ? "Running…" : "Run both"}
            </button>
          </div>
        </section>

        <section className="grid md:grid-cols-2 gap-4">
          <AgentPanel
            title="Vanilla ReAct"
            subtitle="while-loop · one tool call per step · no retry"
            accent="text-amber-300"
            state={vanilla.state}
          >
            <VanillaGraphView
              active={vanilla.state.activeNodes}
              visited={vanilla.state.visitedNodes}
              iterations={vanilla.state.llmIterations}
              toolInvocations={vanilla.state.toolInvocations}
              done={vanilla.state.status === "done"}
            />
          </AgentPanel>
          <AgentPanel
            title="LangGraph"
            subtitle="planner → parallel search → critic → synth · retry on weak findings"
            accent="text-sky-300"
            state={lang.state}
          >
            <GraphView
              active={lang.state.activeNodes}
              visited={lang.state.visitedNodes}
              searcherCount={lang.state.searcherCount}
              searcherActive={lang.state.searcherActive}
            />
          </AgentPanel>
        </section>

        <footer className="mt-8 text-xs text-zinc-500 leading-relaxed">
          <p>
            <span className="text-amber-300">Vanilla</span> is intentionally
            minimal: a single LLM in a loop with tools, executing one call at a
            time, no recovery on failure.
          </p>
          <p>
            <span className="text-sky-300">LangGraph</span> plans first,
            fans out searches in parallel, critiques the findings, retries with
            a refined plan if they&apos;re weak, then synthesizes.
          </p>
          <p className="mt-2">
            Tradeoff: vanilla wins on simple lookups (less overhead). LangGraph
            wins on multi-hop and ambiguous queries (parallelism + recovery).
          </p>
        </footer>
      </div>
    </div>
  );
}
