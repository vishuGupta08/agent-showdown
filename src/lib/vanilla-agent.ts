import { ChatAnthropic } from "@langchain/anthropic";
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
  type BaseMessage,
} from "@langchain/core/messages";
import { callToolByName, tools } from "./tools";
import type { EventEmitter } from "./sse";

const MAX_ITERATIONS = 8;

const SYSTEM = `You are a helpful research assistant. You can call tools to look things up.
When you have enough information, write a clear, concise final answer.
Rules:
- Make ONE tool call per turn at most.
- Do not call the same tool with the same arguments twice.
- Stop calling tools as soon as you can answer the question.`;

function getModel(apiKey?: string) {
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-4-5";
  return new ChatAnthropic({
    model,
    temperature: 0,
    streaming: true,
    ...(apiKey ? { apiKey } : {}),
  }).bindTools(tools);
}

export async function runVanilla(
  query: string,
  emit: EventEmitter,
  apiKey?: string,
) {
  const started = Date.now();
  let totalTokens = 0;
  let toolCalls = 0;

  emit({ type: "start", node: "vanilla", text: query });

  const llm = getModel(apiKey);
  const messages: BaseMessage[] = [
    new SystemMessage(SYSTEM),
    new HumanMessage(query),
  ];

  for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
    emit({
      type: "node_enter",
      node: "llm",
      text: `Step ${iter + 1}: thinking…`,
    });

    const ai = (await llm.invoke(messages)) as AIMessage;
    messages.push(ai);

    const usage = ai.usage_metadata;
    if (usage?.total_tokens) totalTokens += usage.total_tokens;

    const calls = ai.tool_calls ?? [];

    // Emit any text content the model produced this step
    const textContent =
      typeof ai.content === "string"
        ? ai.content
        : Array.isArray(ai.content)
          ? ai.content
              .filter((c): c is { type: "text"; text: string } =>
                typeof c === "object" &&
                c !== null &&
                "type" in c &&
                (c as { type: string }).type === "text",
              )
              .map((c) => c.text)
              .join("")
          : "";

    if (textContent) emit({ type: "text", text: textContent });

    emit({ type: "node_exit", node: "llm" });

    if (calls.length === 0) {
      emit({
        type: "done",
        text: textContent || "(no answer)",
        metric: {
          tokens: totalTokens,
          toolCalls,
          latencyMs: Date.now() - started,
        },
      });
      return;
    }

    // Vanilla limitation: handle tool calls sequentially, one at a time.
    for (const call of calls) {
      toolCalls += 1;
      emit({ type: "node_enter", node: "tool", text: call.name });
      emit({
        type: "tool_call",
        tool: call.name,
        args: call.args,
        node: "tool",
      });
      let result = "";
      try {
        result = await callToolByName(
          call.name,
          (call.args ?? {}) as Record<string, unknown>,
        );
      } catch (e) {
        result = `error: ${(e as Error).message}`;
      }
      emit({
        type: "tool_result",
        tool: call.name,
        result: result.slice(0, 600),
      });
      emit({ type: "node_exit", node: "tool", text: call.name });
      messages.push(
        new ToolMessage({
          content: result,
          tool_call_id: call.id ?? `${call.name}-${iter}`,
          name: call.name,
        }),
      );
    }
  }

  emit({
    type: "done",
    text: "(hit iteration limit without a final answer — vanilla agent has no recovery)",
    metric: {
      tokens: totalTokens,
      toolCalls,
      latencyMs: Date.now() - started,
    },
  });
}
