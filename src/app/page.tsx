"use client";

import { useState } from "react";
import {
  KeyRound,
  ShieldCheck,
  Lock,
  Play,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

import { useAgentStream } from "@/lib/useAgentStream";
import { useApiKey } from "@/lib/useApiKey";
import { AgentPanel } from "@/components/AgentPanel";
import { GraphView } from "@/components/GraphView";
import { VanillaGraphView } from "@/components/VanillaGraphView";
import { ApiKeyDialog } from "@/components/ApiKeyDialog";
import { PRESETS, type Preset } from "@/lib/presets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function Home() {
  const vanilla = useAgentStream("/api/run/vanilla");
  const lang = useAgentStream("/api/run/langgraph");
  const [query, setQuery] = useState(PRESETS[1].query);
  const [activePreset, setActivePreset] = useState<Preset["key"]>("multi");
  const [keyOpen, setKeyOpen] = useState(false);

  const key = useApiKey();
  const running =
    vanilla.state.status === "running" || lang.state.status === "running";

  const onRun = async () => {
    if (!query.trim() || running) return;
    if (!key.canRun) {
      toast.info("Add your Anthropic API key to run.");
      setKeyOpen(true);
      return;
    }
    const apiKey = key.hasKey ? await key.getApiKey() : null;
    vanilla.reset();
    lang.reset();
    vanilla.run(query, apiKey);
    lang.run(query, apiKey);
  };

  const onPick = (p: Preset) => {
    setActivePreset(p.key);
    setQuery(p.query);
  };

  return (
    <div className="min-h-screen">
      {/* Top trust bar */}
      <div className="border-b bg-card/40">
        <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-6 py-1.5 text-center text-xs text-muted-foreground">
          <Lock className="size-3 text-emerald-400" />
          Bring your own Anthropic key — AES-256 encrypted in your browser,
          never stored on our servers.
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <header className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Agent Showdown
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Same question, two agents, side by side. A plain ReAct loop on the
              left, a LangGraph with parallel search + critic on the right.
              Watch where each one wins.
            </p>
          </div>
          <KeyButton
            hydrated={key.hydrated}
            hasKey={key.hasKey}
            last4={key.meta?.last4}
            serverKeyAvailable={key.serverKeyAvailable}
            onClick={() => setKeyOpen(true)}
          />
        </header>

        {/* Presets */}
        <div className="mb-3 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => onPick(p)}
              title={p.hint}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs transition-colors",
                activePreset === p.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-ring hover:text-foreground",
              )}
            >
              <span className="font-medium">{p.label}</span>
              <span className="ml-2 opacity-70">{p.hint}</span>
            </button>
          ))}
        </div>

        {/* Query bar */}
        <div className="mb-6 flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask anything…"
            className="h-11 flex-1 text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !running) onRun();
            }}
          />
          <Button
            onClick={onRun}
            disabled={running || !query.trim()}
            size="lg"
            className="h-11 px-5"
          >
            {running ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Running
              </>
            ) : (
              <>
                <Play className="size-4" />
                Run both
              </>
            )}
          </Button>
        </div>

        {/* Panels */}
        <section className="grid gap-4 md:grid-cols-2">
          <AgentPanel
            title="Vanilla ReAct"
            subtitle="while-loop · one tool call per step · no retry"
            accent="text-amber-400"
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
            accent="text-sky-400"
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

        <footer className="mt-10 space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            <span className="text-amber-400">Vanilla</span> is intentionally
            minimal: a single LLM in a loop with tools, executing one call at a
            time, no recovery on failure.
          </p>
          <p>
            <span className="text-sky-400">LangGraph</span> plans first, fans
            out searches in parallel, critiques the findings, retries with a
            refined plan if they&apos;re weak, then synthesizes.
          </p>
          <p className="flex items-center gap-1.5 pt-1">
            <ShieldCheck className="size-3.5 text-emerald-400" />
            Your key is used in-memory for each request and never logged or
            persisted server-side.
          </p>
        </footer>
      </div>

      <ApiKeyDialog
        open={keyOpen}
        onOpenChange={setKeyOpen}
        meta={key.meta}
        serverKeyAvailable={key.serverKeyAvailable}
        onSave={key.save}
        onClear={key.clear}
        validate={key.validate}
      />
    </div>
  );
}

function KeyButton({
  hydrated,
  hasKey,
  last4,
  serverKeyAvailable,
  onClick,
}: {
  hydrated: boolean;
  hasKey: boolean;
  last4?: string;
  serverKeyAvailable: boolean;
  onClick: () => void;
}) {
  if (!hydrated) {
    return (
      <Button variant="outline" size="sm" onClick={onClick}>
        <KeyRound className="size-4" />
        API key
      </Button>
    );
  }

  if (hasKey) {
    return (
      <Button variant="outline" size="sm" onClick={onClick}>
        <CheckCircle2 className="size-4 text-emerald-400" />
        <span className="font-mono">…{last4}</span>
        <Badge
          variant="outline"
          className="ml-1 border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
        >
          encrypted
        </Badge>
      </Button>
    );
  }

  return (
    <Button
      variant={serverKeyAvailable ? "outline" : "default"}
      size="sm"
      onClick={onClick}
    >
      <KeyRound className="size-4" />
      {serverKeyAvailable ? "Add your key" : "Add API key"}
    </Button>
  );
}
