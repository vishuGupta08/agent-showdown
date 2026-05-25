import { tool } from "@langchain/core/tools";
import { tavily } from "@tavily/core";
import { z } from "zod";

const tvlyClient = () => {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error("TAVILY_API_KEY missing");
  return tavily({ apiKey: key });
};

export async function runWebSearch(
  query: string,
  maxResults = 4,
): Promise<string> {
  const client = tvlyClient();
  const res = await client.search(query, {
    maxResults,
    searchDepth: "basic",
  });
  const hits = (res.results ?? [])
    .slice(0, maxResults)
    .map(
      (r, i) =>
        `[${i + 1}] ${r.title}\n${r.url}\n${(r.content ?? "").slice(0, 350)}`,
    )
    .join("\n\n");
  return hits || "(no results)";
}

function safeEval(expr: string): string {
  if (!/^[\d+\-*/().\s,%^]+$/.test(expr)) return "error: invalid characters";
  try {
    const sanitized = expr.replace(/\^/g, "**");
    // eslint-disable-next-line @typescript-eslint/no-implied-eval, no-new-func
    const fn = new Function(`"use strict"; return (${sanitized});`);
    const out = fn();
    return typeof out === "number" && Number.isFinite(out)
      ? String(out)
      : "error: non-finite";
  } catch (e) {
    return `error: ${(e as Error).message}`;
  }
}

export const webSearchTool = tool(
  async ({ query }: { query: string }) => runWebSearch(query, 4),
  {
    name: "web_search",
    description:
      "Search the public web for up-to-date information. Returns top results with snippets.",
    schema: z.object({ query: z.string().describe("Search query") }),
  },
);

export const calculatorTool = tool(
  async ({ expression }: { expression: string }) => safeEval(expression),
  {
    name: "calculator",
    description:
      "Evaluate a numeric arithmetic expression (e.g. '12500 * 0.07 + 200').",
    schema: z.object({ expression: z.string() }),
  },
);

export const tools = [webSearchTool, calculatorTool];

export async function callToolByName(
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  if (name === "web_search")
    return runWebSearch(String(args.query ?? ""), 4);
  if (name === "calculator") return safeEval(String(args.expression ?? ""));
  return `error: unknown tool ${name}`;
}
