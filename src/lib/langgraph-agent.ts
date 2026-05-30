import { ChatAnthropic } from "@langchain/anthropic";
import { Annotation, END, START, Send, StateGraph } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import { runWebSearch } from "./tools";
import type { EventEmitter } from "./sse";

const MAX_RETRIES = 1;

const State = Annotation.Root({
  question: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  plan: Annotation<string[]>({ reducer: (_, b) => b, default: () => [] }),
  currentQuery: Annotation<string>({
    reducer: (_, b) => b,
    default: () => "",
  }),
  findings: Annotation<{ query: string; content: string }[]>({
    reducer: (a, b) => [...a, ...b],
    default: () => [],
  }),
  critique: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  verdict: Annotation<"good" | "retry" | "">({
    reducer: (_, b) => b,
    default: () => "",
  }),
  retries: Annotation<number>({ reducer: (_, b) => b, default: () => 0 }),
  answer: Annotation<string>({ reducer: (_, b) => b, default: () => "" }),
  tokensUsed: Annotation<number>({
    reducer: (a, b) => a + b,
    default: () => 0,
  }),
  toolCalls: Annotation<number>({
    reducer: (a, b) => a + b,
    default: () => 0,
  }),
});

type StateType = typeof State.State;

function getModel(apiKey?: string) {
  return new ChatAnthropic({
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-4-5",
    temperature: 0,
    ...(apiKey ? { apiKey } : {}),
  });
}

const PlanSchema = z.object({
  queries: z
    .array(z.string())
    .min(1)
    .max(4)
    .describe("Independent search queries that cover the question."),
});

const CritiqueSchema = z.object({
  verdict: z.enum(["good", "retry"]),
  reason: z.string(),
  follow_up_queries: z
    .array(z.string())
    .default([])
    .describe("If verdict=retry, queries that would fill the gaps."),
});

export function buildGraph(emit: EventEmitter, apiKey?: string) {
  const llm = getModel(apiKey);

  async function planner(state: StateType): Promise<Partial<StateType>> {
    emit({ type: "node_enter", node: "planner" });
    const structured = llm.withStructuredOutput(PlanSchema, {
      name: "make_plan",
    });
    const prompt = state.critique
      ? `Question: ${state.question}\n\nA previous attempt was insufficient. Critique: ${state.critique}\nPrevious queries: ${state.plan.join(" | ")}\n\nProduce a NEW set of search queries that address the gaps.`
      : `Question: ${state.question}\n\nBreak this into 2-3 independent search queries that can run in parallel.`;
    const out = await structured.invoke([
      new SystemMessage(
        "You produce focused web-search queries. Each query stands alone.",
      ),
      new HumanMessage(prompt),
    ]);
    emit({
      type: "node_exit",
      node: "planner",
      text: `plan: ${out.queries.join(" | ")}`,
    });
    return { plan: out.queries, currentQuery: "" };
  }

  function fanOutToSearchers(state: StateType) {
    return state.plan.map((q) => new Send("searcher", { currentQuery: q }));
  }

  async function searcher(state: StateType): Promise<Partial<StateType>> {
    const q = state.currentQuery;
    emit({ type: "node_enter", node: "searcher", text: q });
    emit({ type: "tool_call", tool: "web_search", args: { query: q } });
    let content = "";
    try {
      content = await runWebSearch(q, 3);
    } catch (e) {
      content = `error: ${(e as Error).message}`;
    }
    emit({
      type: "tool_result",
      tool: "web_search",
      result: content.slice(0, 400),
    });
    emit({ type: "node_exit", node: "searcher", text: q });
    return {
      findings: [{ query: q, content }],
      toolCalls: 1,
    };
  }

  async function critic(state: StateType): Promise<Partial<StateType>> {
    emit({ type: "node_enter", node: "critic" });
    const structured = llm.withStructuredOutput(CritiqueSchema, {
      name: "critique",
    });
    const findingsText = state.findings
      .map((f, i) => `### Finding ${i + 1} (query: ${f.query})\n${f.content}`)
      .join("\n\n");
    const out = await structured.invoke([
      new SystemMessage(
        `You judge whether search findings sufficiently answer the user's question.
- "good": findings contain enough information to write a confident answer.
- "retry": findings are weak, contradictory, or off-topic. Suggest follow-up queries.
Retries used so far: ${state.retries}. Max retries: ${MAX_RETRIES}. If at max retries, prefer "good".`,
      ),
      new HumanMessage(
        `Question: ${state.question}\n\nFindings:\n${findingsText}`,
      ),
    ]);
    emit({
      type: "node_exit",
      node: "critic",
      text: `${out.verdict}: ${out.reason}`,
    });
    return {
      verdict: out.verdict,
      critique: out.reason,
      // if retry is needed, feed follow-up queries into a fresh plan
      ...(out.verdict === "retry" && state.retries < MAX_RETRIES
        ? { plan: out.follow_up_queries, retries: 1 }
        : {}),
    };
  }

  function routeFromCritic(state: StateType): "synthesizer" | "planner" {
    if (state.verdict === "retry" && state.retries <= MAX_RETRIES) {
      // Re-plan with the critique feedback already populated by critic
      return "planner";
    }
    return "synthesizer";
  }

  async function synthesizer(state: StateType): Promise<Partial<StateType>> {
    emit({ type: "node_enter", node: "synthesizer" });
    const findingsText = state.findings
      .map((f, i) => `### Finding ${i + 1} (query: ${f.query})\n${f.content}`)
      .join("\n\n");
    const stream = await llm.stream([
      new SystemMessage(
        "Write a clear, well-cited answer using the findings. Be concise. Cite sources by their [#] index from snippets.",
      ),
      new HumanMessage(
        `Question: ${state.question}\n\nFindings:\n${findingsText}`,
      ),
    ]);
    let full = "";
    let tokens = 0;
    for await (const chunk of stream) {
      const text =
        typeof chunk.content === "string"
          ? chunk.content
          : Array.isArray(chunk.content)
            ? chunk.content
                .map((c) =>
                  typeof c === "object" &&
                  c !== null &&
                  "type" in c &&
                  (c as { type: string }).type === "text"
                    ? (c as { text: string }).text
                    : "",
                )
                .join("")
            : "";
      if (text) {
        full += text;
        emit({ type: "text", text });
      }
      if (chunk.usage_metadata?.total_tokens)
        tokens += chunk.usage_metadata.total_tokens;
    }
    emit({ type: "node_exit", node: "synthesizer" });
    return { answer: full, tokensUsed: tokens };
  }

  const graph = new StateGraph(State)
    .addNode("planner", planner)
    .addNode("searcher", searcher)
    .addNode("critic", critic)
    .addNode("synthesizer", synthesizer)
    .addEdge(START, "planner")
    .addConditionalEdges("planner", fanOutToSearchers, ["searcher"])
    .addEdge("searcher", "critic")
    .addConditionalEdges("critic", routeFromCritic, ["planner", "synthesizer"])
    .addEdge("synthesizer", END)
    .compile();

  return graph;
}

export async function runLangGraph(
  query: string,
  emit: EventEmitter,
  apiKey?: string,
) {
  const started = Date.now();
  emit({ type: "start", node: "langgraph", text: query });
  const graph = buildGraph(emit, apiKey);
  const final = await graph.invoke(
    { question: query },
    { recursionLimit: 12 },
  );
  emit({
    type: "done",
    text: final.answer || "(no answer)",
    metric: {
      tokens: final.tokensUsed,
      toolCalls: final.toolCalls,
      latencyMs: Date.now() - started,
    },
  });
}

export const GRAPH_TOPOLOGY = {
  nodes: ["planner", "searcher", "critic", "synthesizer"] as const,
  edges: [
    { from: "planner", to: "searcher", label: "fan-out (parallel)" },
    { from: "searcher", to: "critic" },
    { from: "critic", to: "synthesizer", label: "good" },
    { from: "critic", to: "planner", label: "retry" },
  ],
};
